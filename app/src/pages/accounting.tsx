import { useMemo, useState } from 'react'
import { Banknote, BookOpen, Download, FileSpreadsheet, FileText, Landmark, Printer, Receipt, Scale, Wallet, TrendingUp, ArrowDownLeft, ArrowUpRight, Building } from 'lucide-react'
import { CrudPage, DataTable, type ColDef, type CrudConfig } from '../components/Crud'
import { db, type Rec } from '../lib/store'
import { useApp, payState, paidFor } from '../lib/domain'
import { ledger, bankBalances, ageing, outstandingBy, monthly, partyOf } from '../lib/finance'
import { exportPdf, exportXlsx, printPage } from '../lib/exporter'
import { daysAgo, fmtDate, money, moneyShort, monthLabel, sum, today } from '../lib/utils'
import { Badge, Button, Card, CardHeader, Empty, PageHeader, Progress, StatCard, Tabs } from '../components/ui'
import { AreaTrend, Bars, PALETTE } from '../components/charts'
import { refCol } from './common'
import { toast } from '../lib/store'

const accts: CrudConfig = {
  col: 'accounts', title: 'Chart of Accounts', singular: 'Account', subtitle: 'Ledger heads for each company', icon: <BookOpen size={22} />,
  fields: [{ key: 'code', label: 'Account code', required: true }, { key: 'name', label: 'Account name', required: true }, { key: 'type', label: 'Type', type: 'select', required: true, options: ['Asset', 'Liability', 'Equity', 'Income', 'Expense'], onChange: (f, v) => ({ balanceType: v === 'Asset' || v === 'Expense' ? 'Debit' : 'Credit' }) }, { key: 'balanceType', label: 'Normal balance', type: 'select', options: ['Debit', 'Credit'] }],
  columns: [{ key: 'code', label: 'Code', className: 'font-mono font-semibold' }, { key: 'name', label: 'Account' }, { key: 'type', label: 'Type', render: (r) => <Badge tone={({ Asset: 'blue', Liability: 'red', Equity: 'violet', Income: 'green', Expense: 'amber' } as any)[r.type]}>{r.type}</Badge> }, { key: 'balanceType', label: 'Normal balance' }],
  filters: [{ key: 'type', label: 'Type', options: ['Asset', 'Liability', 'Equity', 'Income', 'Expense'] }], defaultSort: { key: 'code', dir: 'asc' }
}
const banks: CrudConfig = {
  col: 'banks', title: 'Cash & Bank', singular: 'Account', subtitle: 'Bank, cash and wallet balances — updated from every receipt and payment', icon: <Landmark size={22} />,
  fields: [{ key: 'name', label: 'Account name', required: true }, { key: 'type', label: 'Type', type: 'select', options: ['Bank', 'Cash'], default: 'Bank', required: true }, { key: 'opening', label: 'Opening balance (₹)', type: 'number', default: 0, prefix: '₹' }],
  columns: [{ key: 'name', label: 'Account', render: (r) => <div className="flex items-center gap-3"><span className={`size-9 rounded-xl grid place-items-center ${r.type === 'Bank' ? 'bg-brand-50 text-brand-600' : 'bg-gold-100 text-gold-600'}`}>{r.type === 'Bank' ? <Landmark size={17} /> : <Wallet size={17} />}</span><b>{r.name}</b></div> }, { key: 'type', label: 'Type', type: 'badge' }, { key: 'opening', label: 'Opening', type: 'money', align: 'right' }, { key: 'rec', label: 'Receipts', align: 'right', value: (r) => bankBalances([r.companyId]).find((b) => b.id === r.id)?.receipts, render: (r) => <span className="text-emerald-600 tabular-nums">{money(bankBalances([r.companyId]).find((b) => b.id === r.id)?.receipts)}</span> }, { key: 'pay', label: 'Payments', align: 'right', value: (r) => bankBalances([r.companyId]).find((b) => b.id === r.id)?.payments, render: (r) => <span className="text-rose-600 tabular-nums">{money(bankBalances([r.companyId]).find((b) => b.id === r.id)?.payments)}</span> }, { key: 'bal', label: 'Current balance', align: 'right', value: (r) => bankBalances([r.companyId]).find((b) => b.id === r.id)?.balance, render: (r) => <b className="font-display tabular-nums">{money(bankBalances([r.companyId]).find((b) => b.id === r.id)?.balance)}</b> }],
  stats: (rows) => { const b = bankBalances([...new Set(rows.map((r) => r.companyId))]).filter((x) => rows.some((r) => r.id === x.id)); return [{ label: 'Accounts', value: rows.length, icon: <Landmark size={22} /> }, { label: 'Bank balance', value: sum(b.filter((x) => x.type === 'Bank'), (x) => x.balance), format: moneyShort, icon: <Banknote size={22} />, tone: 'green' }, { label: 'Cash in hand', value: sum(b.filter((x) => x.type === 'Cash'), (x) => x.balance), format: moneyShort, icon: <Wallet size={22} />, tone: 'gold' }, { label: 'Total liquidity', value: sum(b, (x) => x.balance), format: moneyShort, icon: <TrendingUp size={22} />, tone: 'violet' }] },
  canDelete: (r) => (db.all('payments').some((p) => p.bankId === r.id) ? 'Transactions exist against this account.' : true),
}
const receipts: CrudConfig = {
  col: 'payments', title: 'Customer Payments', singular: 'Receipt', subtitle: 'Money received against sales invoices', icon: <ArrowDownLeft size={22} />, filter: (r) => r.type === 'Receipt', fixed: { type: 'Receipt', refType: 'invoice' },
  fields: [{ key: 'refId', label: 'Against invoice', type: 'ref', required: true, ref: { col: 'invoices', label: (r) => `${r.no} · ${db.get('customers', r.customerId)?.name || r.partyName} · due ${money(payState(r).bal)}`, filter: (r) => payState(r).bal > 0.5 }, onChange: (f, v) => { const d = db.get('invoices', v); return d ? { amount: payState(d).bal, partyName: db.get('customers', d.customerId)?.name || d.partyName } : {} } }, { key: 'amount', label: 'Amount received (₹)', type: 'number', required: true, min: 1, prefix: '₹' }, { key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'mode', label: 'Mode', type: 'select', options: ['NEFT', 'RTGS', 'UPI', 'Cheque', 'Cash'], default: 'NEFT' }, { key: 'bankId', label: 'Deposit to', type: 'ref', required: true, ref: { col: 'banks', label: (r) => r.name } }, { key: 'refNo', label: 'Reference / UTR' }],
  beforeSave: (r, prev) => { const d = db.get('invoices', r.refId); if (!d) return 'Select an invoice'; const max = payState(d).bal + (prev?.amount || 0); return +r.amount > max + 0.5 ? `Amount exceeds the invoice balance of ${money(max)}.` : { ...r, companyId: d.companyId, type: 'Receipt', refType: 'invoice' } },
  columns: [{ key: 'date', label: 'Date', type: 'date' }, { key: 'inv', label: 'Invoice', value: (r) => db.get('invoices', r.refId)?.no, render: (r) => <b>{db.get('invoices', r.refId)?.no}</b> }, { key: 'partyName', label: 'Customer' }, { key: 'amount', label: 'Amount', align: 'right', render: (r) => <b className="text-emerald-600 tabular-nums">{money(r.amount)}</b> }, { key: 'mode', label: 'Mode' }, refCol('bankId', 'Account', 'banks'), { key: 'refNo', label: 'Reference' }], defaultSort: { key: 'date', dir: 'desc' },
  stats: (rows) => [{ label: 'Receipts', value: rows.length, icon: <ArrowDownLeft size={22} /> }, { label: 'Total received', value: sum(rows, (r) => r.amount), format: moneyShort, icon: <Banknote size={22} />, tone: 'green' }, { label: 'This month', value: sum(rows.filter((r) => r.date.slice(0, 7) === today().slice(0, 7)), (r) => r.amount), format: moneyShort, icon: <TrendingUp size={22} />, tone: 'teal' }, { label: 'Outstanding now', value: sum(db.all('invoices').filter((i) => rows.some((r) => r.companyId === i.companyId)), (i) => payState(i).bal), format: moneyShort, icon: <Wallet size={22} />, tone: 'red' }],
}
const supplierPays: CrudConfig = {
  ...receipts, title: 'Supplier Payments', singular: 'Payment', subtitle: 'Money paid against purchase bills', icon: <ArrowUpRight size={22} />, filter: (r) => r.type === 'Payment', fixed: { type: 'Payment', refType: 'bill' },
  fields: [{ key: 'refId', label: 'Against bill', type: 'ref', required: true, ref: { col: 'bills', label: (r) => `${r.no} · ${db.get('suppliers', r.supplierId)?.name || r.supplierName} · due ${money(payState(r).bal)}`, filter: (r) => payState(r).bal > 0.5 }, onChange: (f, v) => { const d = db.get('bills', v); return d ? { amount: payState(d).bal, partyName: db.get('suppliers', d.supplierId)?.name || d.supplierName } : {} } }, { key: 'amount', label: 'Amount paid (₹)', type: 'number', required: true, min: 1, prefix: '₹' }, { key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'mode', label: 'Mode', type: 'select', options: ['NEFT', 'RTGS', 'UPI', 'Cheque', 'Cash'], default: 'NEFT' }, { key: 'bankId', label: 'Paid from', type: 'ref', required: true, ref: { col: 'banks', label: (r) => r.name } }, { key: 'refNo', label: 'Reference / UTR' }],
  beforeSave: (r, prev) => { const d = db.get('bills', r.refId); if (!d) return 'Select a bill'; const max = payState(d).bal + (prev?.amount || 0); return +r.amount > max + 0.5 ? `Amount exceeds the bill balance of ${money(max)}.` : { ...r, companyId: d.companyId, type: 'Payment', refType: 'bill' } },
  columns: [{ key: 'date', label: 'Date', type: 'date' }, { key: 'bill', label: 'Bill', value: (r) => db.get('bills', r.refId)?.no, render: (r) => <b>{db.get('bills', r.refId)?.no}</b> }, { key: 'partyName', label: 'Supplier' }, { key: 'amount', label: 'Amount', align: 'right', render: (r) => <b className="text-rose-600 tabular-nums">{money(r.amount)}</b> }, { key: 'mode', label: 'Mode' }, refCol('bankId', 'Account', 'banks'), { key: 'refNo', label: 'Reference' }],
  stats: (rows) => [{ label: 'Payments', value: rows.length, icon: <ArrowUpRight size={22} /> }, { label: 'Total paid', value: sum(rows, (r) => r.amount), format: moneyShort, icon: <Banknote size={22} />, tone: 'red' }, { label: 'This month', value: sum(rows.filter((r) => r.date.slice(0, 7) === today().slice(0, 7)), (r) => r.amount), format: moneyShort, icon: <TrendingUp size={22} />, tone: 'gold' }, { label: 'Payable now', value: sum(db.all('bills').filter((i) => rows.some((r) => r.companyId === i.companyId)), (i) => payState(i).bal), format: moneyShort, icon: <Wallet size={22} />, tone: 'violet' }],
}
const bizExp: CrudConfig = {
  col: 'bizExpenses', title: 'Business Expenses', singular: 'Expense', subtitle: 'Rent, utilities, fuel, fees and other operating costs', icon: <Receipt size={22} />,
  fields: [{ key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'category', label: 'Category', type: 'select', required: true, options: ['Rent', 'Electricity', 'Fuel & Transport', 'Office Supplies', 'Professional Fees', 'Insurance', 'Repairs & Maintenance', 'Telephone & Internet', 'Other'] }, { key: 'amount', label: 'Amount (₹)', type: 'number', required: true, min: 1, prefix: '₹' }, { key: 'payMode', label: 'Paid via', type: 'select', options: ['Bank', 'Cash', 'UPI'], default: 'Bank' }, { key: 'bankId', label: 'Account', type: 'ref', ref: { col: 'banks', label: (r) => r.name } }, { key: 'description', label: 'Description', span: 2 }],
  columns: [{ key: 'date', label: 'Date', type: 'date' }, { key: 'category', label: 'Category', type: 'badge' }, { key: 'description', label: 'Description' }, { key: 'amount', label: 'Amount', type: 'money', align: 'right' }, { key: 'payMode', label: 'Paid via' }], filters: [{ key: 'category', label: 'Category', options: ['Rent', 'Electricity', 'Fuel & Transport', 'Office Supplies', 'Professional Fees', 'Insurance', 'Repairs & Maintenance', 'Telephone & Internet'] }], defaultSort: { key: 'date', dir: 'desc' },
  stats: (rows) => [{ label: 'Entries', value: rows.length, icon: <Receipt size={22} /> }, { label: 'Total expenses', value: sum(rows, (r) => r.amount), format: moneyShort, icon: <Banknote size={22} />, tone: 'red' }, { label: 'This month', value: sum(rows.filter((r) => r.date.slice(0, 7) === today().slice(0, 7)), (r) => r.amount), format: moneyShort, icon: <TrendingUp size={22} />, tone: 'gold' }, { label: 'Top category', value: 0, format: () => { const g: any = {}; rows.forEach((r) => (g[r.category] = (g[r.category] || 0) + r.amount)); return Object.entries(g).sort((a: any, b: any) => b[1] - a[1])[0]?.[0] as string || '—' }, icon: <FileText size={22} />, tone: 'violet' }],
}
const journal: CrudConfig = {
  col: 'journals', title: 'Journal Entries', singular: 'Journal Entry', subtitle: 'Manual adjustments between ledger accounts', icon: <FileSpreadsheet size={22} />, numbering: { prefix: 'JV' },
  fields: [{ key: 'no', label: 'Voucher no.', readOnly: () => true }, { key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'debitId', label: 'Debit account', type: 'ref', required: true, ref: { col: 'accounts', label: (r) => `${r.code} · ${r.name}` } }, { key: 'creditId', label: 'Credit account', type: 'ref', required: true, ref: { col: 'accounts', label: (r) => `${r.code} · ${r.name}` } }, { key: 'amount', label: 'Amount (₹)', type: 'number', required: true, min: 1, prefix: '₹' }, { key: 'narration', label: 'Narration', span: 2, required: true }],
  beforeSave: (r) => (r.debitId === r.creditId ? 'Debit and credit accounts must be different.' : r),
  columns: [{ key: 'no', label: 'Voucher', className: 'font-semibold' }, { key: 'date', label: 'Date', type: 'date' }, { key: 'dr', label: 'Debit', value: (r) => db.get('accounts', r.debitId)?.name, render: (r) => db.get('accounts', r.debitId)?.name }, { key: 'cr', label: 'Credit', value: (r) => db.get('accounts', r.creditId)?.name, render: (r) => db.get('accounts', r.creditId)?.name }, { key: 'amount', label: 'Amount', type: 'money', align: 'right' }, { key: 'narration', label: 'Narration' }], defaultSort: { key: 'date', dir: 'desc' },
}
export const ChartOfAccounts = () => <CrudPage cfg={accts} />
export const CashBank = () => <CrudPage cfg={banks} />
export const CustomerPayments = () => <CrudPage cfg={receipts} />
export const SupplierPayments = () => <CrudPage cfg={supplierPays} />
export const BusinessExpenses = () => <CrudPage cfg={bizExp} />
export const Journal = () => <CrudPage cfg={journal} />

/* ---------------------------------------------------------- AR / AP */
export function Outstanding({ kind }: { kind: 'receivable' | 'payable' }) {
  const app = useApp(); const [party, setParty] = useState<string | null>(null)
  const docs = app.scoped(kind === 'receivable' ? 'invoices' : 'bills'); const sum_ = outstandingBy(docs); const ag = ageing(docs); const tot = ag.current + ag.d30 + ag.d60 + ag.d90
  const open = docs.filter((d) => payState(d).bal > 0.5 && (!party || partyOf(d) === party)).sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''))
  const cols: ColDef[] = [{ key: 'no', label: kind === 'receivable' ? 'Invoice' : 'Bill', className: 'font-semibold' }, { key: 'p', label: kind === 'receivable' ? 'Customer' : 'Supplier', value: (r) => partyOf(r), render: (r) => partyOf(r) }, { key: 'date', label: 'Date', type: 'date' }, { key: 'dueDate', label: 'Due', render: (r) => <span className={payState(r).label === 'Overdue' ? 'text-rose-600 font-bold' : ''}>{fmtDate(r.dueDate)}</span>, value: (r) => r.dueDate }, { key: 'amount', label: 'Billed', type: 'money', align: 'right' }, { key: 'paid', label: 'Paid', align: 'right', value: (r) => paidFor(r.id), render: (r) => <span className="text-emerald-600 tabular-nums">{money(paidFor(r.id))}</span> }, { key: 'bal', label: 'Balance', align: 'right', value: (r) => payState(r).bal, render: (r) => <b className="tabular-nums">{money(payState(r).bal)}</b> }, { key: 'st', label: 'Status', value: (r) => payState(r).label, render: (r) => <Badge>{payState(r).label}</Badge> }]
  return (
    <div><PageHeader title={kind === 'receivable' ? 'Accounts Receivable' : 'Accounts Payable'} icon={kind === 'receivable' ? <ArrowDownLeft size={22} /> : <ArrowUpRight size={22} />} subtitle={kind === 'receivable' ? 'Who owes you money, and for how long' : 'What you owe suppliers'} actions={party && <Button variant="outline" onClick={() => setParty(null)}>Clear filter: {party}</Button>} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5"><StatCard label="Total outstanding" value={tot} format={moneyShort} icon={<Wallet size={22} />} tone={kind === 'receivable' ? 'green' : 'red'} /><StatCard label="Overdue" value={ag.d30 + ag.d60 + ag.d90} format={moneyShort} icon={<Receipt size={22} />} tone="red" delay={0.05} /><StatCard label="Parties" value={sum_.length} icon={<Building size={22} />} tone="violet" delay={0.1} /><StatCard label="Open documents" value={open.length} icon={<FileText size={22} />} tone="gold" delay={0.15} /></div>
      <div className="grid xl:grid-cols-3 gap-5 mb-5">
        <Card className="xl:col-span-2"><CardHeader title="Outstanding by party" subtitle="Click to filter the list below" icon={<Building size={18} />} /><div className="px-5 pb-5 space-y-3.5 max-h-[320px] overflow-y-auto scroll-smooth-y">{sum_.map((p) => <button key={p.name} onClick={() => setParty(p.name)} className="w-full text-left group"><div className="flex justify-between text-sm mb-1.5"><span className="font-semibold group-hover:text-brand-700">{p.name}</span><b className="tabular-nums">{money(p.bal)}</b></div><Progress value={(p.bal / (sum_[0]?.bal || 1)) * 100} tone={kind === 'receivable' ? 'brand' : 'gold'} /></button>)}{!sum_.length && <Empty title="Nothing outstanding" />}</div></Card>
        <Card><CardHeader title="Ageing" icon={<FileText size={18} />} /><div className="px-5 pb-5 space-y-4">{[['Not due', ag.current, 'green'], ['1–30 days', ag.d30, 'gold'], ['31–60 days', ag.d60, 'brand'], ['60+ days', ag.d90, 'red']].map(([l, v, t]: any) => <div key={l}><div className="flex justify-between text-sm mb-1.5"><span className="text-slate-600">{l}</span><b>{money(v)}</b></div><Progress value={(v / (tot || 1)) * 100} tone={t} /></div>)}</div></Card>
      </div>
      <DataTable columns={cols} rows={open} app={app} title={kind === 'receivable' ? 'Receivables' : 'Payables'} defaultSort={{ key: 'dueDate', dir: 'asc' }} rowActions={(r) => <Button size="sm" variant="soft" onClick={() => window.dispatchEvent(new CustomEvent('nexora:pay', { detail: { doc: r, type: kind === 'receivable' ? 'Receipt' : 'Payment' } }))}>{kind === 'receivable' ? 'Receive' : 'Pay'}</Button>} /></div>
  )
}

/* ------------------------------------------------------- Statements */
type SRow = { label: string; v: number[]; bold?: boolean; indent?: number; head?: boolean; hl?: boolean }
export function pnlRows(ids: string[], range: { from?: string; to?: string }): { cols: string[]; rows: SRow[] } {
  const comps = ids.length > 1 ? [...ids] : ids; const Ls = comps.map((c) => ledger([c], range)); const T = ledger(ids, range, true)
  const g = (f: (l: any) => number): number[] => (ids.length > 1 ? [...Ls.map(f), f(T)] : [f(Ls[0])])
  const cols = ids.length > 1 ? [...comps.map((c) => db.get('companies', c)?.short), 'Group*'] : [db.get('companies', ids[0])?.name]
  const rows: SRow[] = [
    { label: 'Income', v: g(() => 0), head: true }, { label: 'Sales – trading & fabrication', v: g((l) => l.sales), indent: 1 }, { label: 'Contract / project revenue', v: g((l) => l.contract), indent: 1 }, { label: 'Total income', v: g((l) => l.revenue), bold: true },
    { label: 'Cost of goods sold (material issued / sold)', v: g((l) => l.cogs), indent: 1 }, { label: 'Gross profit', v: g((l) => l.gross), bold: true, hl: true },
    { label: 'Operating expenses', v: g(() => 0), head: true }, { label: 'Business expenses', v: g((l) => l.biz), indent: 1 }, { label: 'Site & project expenses', v: g((l) => l.site), indent: 1 }, { label: 'Payroll (incl. employer PF / ESIC)', v: g((l) => l.payroll), indent: 1 }, { label: 'Journal adjustments', v: g((l) => l.journalExp), indent: 1 }, { label: 'Total operating expenses', v: g((l) => l.opex), bold: true },
    { label: 'Net profit', v: g((l) => l.net), bold: true, hl: true },
  ]
  return { cols: cols as string[], rows }
}
function bsRows(ids: string[]): { cols: string[]; rows: SRow[] } {
  const Ls = ids.map((c) => ledger([c])); const T = ledger(ids, {}, true)
  const col = (f: (l: any) => number) => (ids.length > 1 ? [...Ls.map(f), f(T)] : [f(Ls[0])])
  const equity = (l: any) => l.cash + l.receivable + l.stock - l.payable - l.net
  const cols = ids.length > 1 ? [...ids.map((c) => db.get('companies', c)?.short), 'Group*'] : [db.get('companies', ids[0])?.name]
  return { cols: cols as string[], rows: [
    { label: 'Assets', v: col(() => 0), head: true }, { label: 'Cash & bank balances', v: col((l) => l.cash), indent: 1 }, { label: 'Accounts receivable', v: col((l) => l.receivable), indent: 1 }, { label: 'Inventory (stock at cost)', v: col((l) => l.stock), indent: 1 }, { label: 'Total assets', v: col((l) => l.cash + l.receivable + l.stock), bold: true, hl: true },
    { label: 'Liabilities', v: col(() => 0), head: true }, { label: 'Accounts payable', v: col((l) => l.payable), indent: 1 }, { label: 'Total liabilities', v: col((l) => l.payable), bold: true },
    { label: "Owner's equity", v: col(() => 0), head: true }, { label: 'Capital & reserves', v: col(equity), indent: 1 }, { label: 'Retained profit (to date)', v: col((l) => l.net), indent: 1 }, { label: 'Total equity', v: col((l) => equity(l) + l.net), bold: true },
    { label: 'Total liabilities & equity', v: col((l) => l.payable + equity(l) + l.net), bold: true, hl: true },
  ] }
}
function cfRows(ids: string[], range: { from?: string; to?: string }): { cols: string[]; rows: SRow[] } {
  const calc = (cids: string[]) => { const inR = (d: string) => (!range.from || d >= range.from) && (!range.to || d <= range.to); const pay = db.all('payments').filter((p) => cids.includes(p.companyId) && inR(p.date)); const rec = sum(pay.filter((p) => p.type === 'Receipt'), (p) => p.amount), sup = sum(pay.filter((p) => p.type === 'Payment'), (p) => p.amount); const biz = sum(db.all('bizExpenses').filter((e) => cids.includes(e.companyId) && inR(e.date)), (e) => e.amount); const adv = sum(db.all('advances').filter((a) => cids.includes(a.companyId) && inR(a.date)), (a) => a.amount); const sal = sum(db.all('payroll').filter((p) => cids.includes(p.companyId) && p.status === 'Paid' && inR(p.paidOn || p.month + '-28')), (p) => p.net); return { rec, sup, biz, adv, sal, net: rec - sup - biz - adv - sal } }
  const per = ids.map((c) => calc([c])); const T = calc(ids); const col = (f: (x: any) => number) => (ids.length > 1 ? [...per.map(f), f(T)] : [f(per[0])])
  const cols = ids.length > 1 ? [...ids.map((c) => db.get('companies', c)?.short), 'Group'] : [db.get('companies', ids[0])?.name]
  return { cols: cols as string[], rows: [{ label: 'Cash inflows', v: col(() => 0), head: true }, { label: 'Receipts from customers', v: col((x) => x.rec), indent: 1 }, { label: 'Cash outflows', v: col(() => 0), head: true }, { label: 'Payments to suppliers', v: col((x) => -x.sup), indent: 1 }, { label: 'Business expenses paid', v: col((x) => -x.biz), indent: 1 }, { label: 'Advances to site staff', v: col((x) => -x.adv), indent: 1 }, { label: 'Salaries paid', v: col((x) => -x.sal), indent: 1 }, { label: 'Net cash flow', v: col((x) => x.net), bold: true, hl: true }] }
}
export function Statement({ kind }: { kind: 'pnl' | 'bs' | 'cf' }) {
  const app = useApp(); const [from, setFrom] = useState(daysAgo(180)); const [to, setTo] = useState(today()); const [scope, setScope] = useState<'cur' | 'all'>(app.isAll ? 'all' : 'cur')
  const ids = scope === 'all' || app.isAll ? app.allowed.map((c) => c.id) : [app.cid]
  const range = { from, to }
  const data = useMemo(() => (kind === 'pnl' ? pnlRows(ids, range) : kind === 'bs' ? bsRows(ids) : cfRows(ids, range)), [app.d, ids.join(), from, to, kind])
  const title = { pnl: 'Profit & Loss', bs: 'Balance Sheet', cf: 'Cash Flow Statement' }[kind]
  const meta = [kind === 'bs' ? `As on ${fmtDate(today())}` : `Period: ${fmtDate(from)} to ${fmtDate(to)}`, ids.length > 1 ? 'Companies: ' + ids.map((i) => db.get('companies', i)?.name).join(', ') : db.get('companies', ids[0])?.name]
  const xcols = [{ key: 'label', label: title }, ...data.cols.map((c, i) => ({ key: 'c' + i, label: String(c), align: 'right' as const, fmt: 'money' as const }))]
  const xrows = data.rows.map((r) => ({ label: (r.indent ? '    ' : '') + r.label, ...Object.fromEntries(r.v.map((v, i) => ['c' + i, r.head ? '' : v])) }))
  const M = useMemo(() => monthly(ids, 6, true).map((m) => ({ ...m, name: monthLabel(m.month) })), [app.d, ids.join()])
  const last = data.rows[data.rows.length - 1]
  return (
    <div className="print-area">
      <PageHeader title={title} icon={<Scale size={22} />} subtitle={meta.join(' · ')} actions={<>
        <Button variant="outline" size="sm" icon={<Download size={15} />} onClick={() => exportXlsx(title, title, xcols, xrows, meta)}>Excel</Button><Button variant="outline" size="sm" icon={<FileText size={15} />} onClick={() => exportPdf(title, title, xcols, xrows, meta)}>PDF</Button><Button variant="outline" size="sm" icon={<Printer size={15} />} onClick={printPage}>Print</Button></>} />
      <Card className="p-4 mb-5 flex flex-wrap items-end gap-4 no-print">
        {kind !== 'bs' && <><div><label className="label">From</label><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div><div><label className="label">To</label><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div></>}
        {app.allowed.length > 1 && <div><label className="label">Companies</label><Tabs value={scope} onChange={setScope} tabs={[{ id: 'cur', label: app.isAll ? 'All companies' : app.company?.short || 'Current' }, { id: 'all', label: 'Company-wise' }]} /></div>}
      </Card>
      <div className="grid xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2 overflow-hidden"><div className="table-wrap"><table className="tbl"><thead><tr><th>{title}</th>{data.cols.map((c) => <th key={c} className="text-right">{c}</th>)}</tr></thead><tbody>
          {data.rows.map((r, i) => <tr key={i} className={r.hl ? 'bg-brand-50/60' : r.head ? 'bg-slate-50/80' : ''}><td className={`${r.bold || r.head ? 'font-bold' : ''} ${r.head ? 'text-[11px] uppercase tracking-wider text-muted' : ''}`} style={{ paddingLeft: 16 + (r.indent || 0) * 20 }}>{r.label}</td>{r.v.map((v, j) => <td key={j} className={`text-right tabular-nums ${r.bold ? 'font-bold' : ''} ${v < 0 && !r.head ? 'text-rose-600' : ''}`}>{r.head ? '' : money(v)}</td>)}</tr>)}
        </tbody></table></div>{ids.length > 1 && <p className="text-[11px] text-muted px-4 py-3 border-t border-line">*Group column eliminates intercompany sales, purchases and stock transfers.</p>}</Card>
        <div className="space-y-5 no-print"><Card className="p-5 bg-gradient-to-br from-navy-900 to-navy-700 text-white border-0"><p className="text-xs text-white/55 font-semibold uppercase">{last.label}</p><p className="font-display font-extrabold text-4xl mt-2">{moneyShort(last.v[last.v.length - 1])}</p></Card>
          {kind !== 'bs' && <Card><CardHeader title={kind === 'pnl' ? 'Sales vs Expenses' : 'Receipts vs Payments'} icon={<TrendingUp size={18} />} /><div className="px-3 pb-4"><AreaTrend data={M} height={220} series={kind === 'pnl' ? [{ key: 'sales', label: 'Sales', color: PALETTE[0] }, { key: 'expenses', label: 'Expenses', color: PALETTE[1] }] : [{ key: 'receipts', label: 'Receipts', color: PALETTE[2] }, { key: 'payments', label: 'Payments', color: PALETTE[1] }]} /></div></Card>}</div>
      </div>
    </div>
  )
}
export { Bars, toast }
