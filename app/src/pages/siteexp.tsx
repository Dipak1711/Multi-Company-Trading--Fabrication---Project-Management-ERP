import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Banknote, Check, CheckCircle2, Download, Fuel, HandCoins, ImageOff, Receipt, Wallet, X, XCircle } from 'lucide-react'
import { CrudPage, type CrudConfig } from '../components/Crud'
import { useApp, empBalance } from '../lib/domain'
import { db, toast, confirmDialog, type Rec } from '../lib/store'
import { exportXlsx } from '../lib/exporter'
import { fmtDate, groupBy, money, moneyShort, sum, today } from '../lib/utils'
import { Avatar, Badge, Button, Card, CardHeader, Empty, Modal, PageHeader, Progress, StatCard, Tabs } from '../components/ui'
import { Donut, Legends, PALETTE } from '../components/charts'
import { Thumbs, type FieldDef } from '../components/forms'
import { refCol } from './common'

export const EXPENSE_CATS = ['Petrol / Fuel', 'Food & Refreshments', 'Transportation', 'Labour Payment', 'Site Material (Local)', 'Accommodation', 'Tools & Repairs', 'Other']
export const PAY_MODES = ['Cash', 'UPI', 'Card', 'Own Pocket']
const empRef = (label = 'Employee'): FieldDef => ({ key: 'employeeId', label, type: 'ref', required: true, ref: { col: 'employees', label: (r) => `${r.name} — ${r.designation}`, filter: (r) => r.status === 'Active' } })
const projRef = (req = false): FieldDef => ({ key: 'projectId', label: 'Project', type: 'ref', required: req, ref: { col: 'projects' } })

export const siteEmployees = (app: any) => app.scoped('employees').filter((e: Rec) => ['Site Engineer', 'Project Manager', 'Surveyor', 'Foreman'].includes(e.designation))

/* ---------------------------------------------------------------- Overview */
export function SiteOverview() {
  const app = useApp(); const [sel, setSel] = useState<Rec | null>(null)
  const emps = useMemo(() => siteEmployees(app).filter((e: Rec) => db.all('advances').some((a) => a.employeeId === e.id) || db.all('expenses').some((x) => x.employeeId === e.id)), [app.d, app.cid])
  const bal = emps.map((e: Rec) => ({ e, b: empBalance(e.id) }))
  const exps = app.scoped('expenses'); const noRec = exps.filter((x) => !x.receipts?.length && x.status !== 'Rejected').length
  const cat = Object.entries(groupBy(exps.filter((x) => x.status !== 'Rejected'), (x) => x.category)).map(([name, rs], i) => ({ name, value: sum(rs, (r) => r.amount), color: PALETTE[i % 8] })).sort((a, b) => b.value - a.value)
  return (
    <div>
      <PageHeader title="Site Expenses & Advances" icon={<Wallet size={22} />} subtitle="Know what every engineer received, spent and still holds — with bills attached" />
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
        <StatCard label="Advances given" value={sum(bal, (x) => x.b.given)} format={moneyShort} icon={<HandCoins size={22} />} /><StatCard label="Spent" value={sum(bal, (x) => x.b.spent)} format={moneyShort} icon={<Receipt size={22} />} tone="gold" delay={0.05} />
        <StatCard label="Balance with engineers" value={sum(bal, (x) => x.b.balance)} format={moneyShort} icon={<Wallet size={22} />} tone="teal" delay={0.1} /><StatCard label="Pending approval" value={exps.filter((x) => x.status === 'Pending').length} icon={<AlertTriangle size={22} />} tone="red" delay={0.15} sub={moneyShort(sum(exps.filter((x) => x.status === 'Pending'), (x) => x.amount))} /><StatCard label="Reimbursable" value={sum(bal, (x) => x.b.reimbursable)} format={moneyShort} icon={<Banknote size={22} />} tone="violet" delay={0.2} sub="Own-pocket expenses" />
      </div>
      <div className="grid xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 grid md:grid-cols-2 gap-4 content-start">
          {bal.map(({ e, b }: any, i: number) => { const used = b.given ? (b.fromAdvance / b.given) * 100 : 0; return (
            <motion.div key={e.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card hover className="p-5 cursor-pointer" onClick={() => setSel(e)}>
                <div className="flex items-center gap-3"><Avatar name={e.name} size={44} /><div className="min-w-0 flex-1"><p className="font-display font-bold truncate">{e.name}</p><p className="text-xs text-muted truncate">{e.designation} · {app.d.companies.find((c) => c.id === e.companyId)?.short}</p></div>{b.pendingBills > 0 && <Badge tone="amber">{b.pendingBills} pending</Badge>}</div>
                <div className="mt-4 flex items-end justify-between"><div><p className="text-[11px] text-muted font-semibold uppercase">Balance in hand</p><p className={`font-display font-extrabold text-2xl ${b.balance < 0 ? 'text-rose-600' : 'text-ink'}`}>{money(b.balance)}</p></div><div className="text-right text-xs text-muted"><p>Given {money(b.given)}</p><p>Spent {money(b.fromAdvance)}</p></div></div>
                <Progress value={used} tone={used > 90 ? 'red' : used > 70 ? 'gold' : 'brand'} className="mt-3" />
              </Card>
            </motion.div>) })}
          {!bal.length && <Card className="md:col-span-2"><Empty title="No advances yet" hint="Allocate an advance to an engineer to start tracking." /></Card>}
        </div>
        <div className="space-y-5">
          <Card><CardHeader title="Where the money goes" icon={<Receipt size={18} />} /><Donut data={cat} money center={{ label: 'Total spent', value: moneyShort(sum(cat, (c) => c.value)) }} height={210} /><div className="px-5 pb-5"><Legends data={cat.slice(0, 6)} /></div></Card>
          <Card className={`p-5 ${noRec ? 'border-amber-200 bg-amber-50/40' : ''}`}><div className="flex gap-3"><div className="size-10 rounded-xl bg-amber-100 text-amber-600 grid place-items-center"><ImageOff size={20} /></div><div><p className="font-display font-bold">{noRec} expenses without a bill</p><p className="text-sm text-slate-600 mt-0.5">Ask engineers to upload receipt photos so records stay audit-ready.</p></div></div></Card>
        </div>
      </div>
      <Ledger emp={sel} onClose={() => setSel(null)} />
    </div>
  )
}
export function Ledger({ emp, onClose }: { emp: Rec | null; onClose: () => void }) {
  const app = useApp(); const [proj, setProj] = useState('')
  const rows = useMemo(() => {
    if (!emp) return []
    const a = db.all('advances').filter((x) => x.employeeId === emp.id && (!proj || x.projectId === proj)).map((x) => ({ ...x, kind: 'adv', credit: x.amount, debit: 0, text: `Advance received (${x.mode})` }))
    const e = db.all('expenses').filter((x) => x.employeeId === emp.id && (!proj || x.projectId === proj) && x.status !== 'Rejected').map((x) => ({ ...x, kind: 'exp', credit: 0, debit: x.payMode === 'Own Pocket' ? 0 : x.amount, text: x.description }))
    let run = 0; return [...a, ...e].sort((x, y) => x.date.localeCompare(y.date) || (x.createdAt || '').localeCompare(y.createdAt || '')).map((r) => ({ ...r, run: (run += r.credit - r.debit) })).reverse()
  }, [emp?.id, proj, app.d.expenses, app.d.advances])
  if (!emp) return null
  const b = empBalance(emp.id, proj || undefined); const projs = [...new Set([...db.all('advances'), ...db.all('expenses')].filter((x) => x.employeeId === emp.id).map((x) => x.projectId))]
  return (
    <Modal open onClose={onClose} title={`${emp.name} — expense ledger`} subtitle={`${emp.designation} · all advances, expenses and attached bills`} width="max-w-4xl" footer={<><Button variant="outline" icon={<Download size={15} />} onClick={() => exportXlsx(`ledger-${emp.name}`, `Expense ledger – ${emp.name}`, [{ key: 'date', label: 'Date' }, { key: 'text', label: 'Description' }, { key: 'category', label: 'Category' }, { key: 'credit', label: 'Received', fmt: 'money' }, { key: 'debit', label: 'Spent', fmt: 'money' }, { key: 'run', label: 'Balance', fmt: 'money' }, { key: 'status', label: 'Status' }], [...rows].reverse())}>Export Excel</Button><Button onClick={onClose}>Done</Button></>}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">{[['Received', b.given, 'text-ink'], ['Spent from advance', b.fromAdvance, 'text-amber-600'], ['Balance in hand', b.balance, b.balance < 0 ? 'text-rose-600' : 'text-emerald-600'], ['Own-pocket owed', b.reimbursable, 'text-violet-600']].map(([l, v, c]: any) => <div key={l} className="rounded-2xl bg-slate-50 p-3.5"><p className="text-[11px] text-muted font-semibold">{l}</p><p className={`font-display font-extrabold text-xl ${c}`}>{money(v)}</p></div>)}</div>
      <div className="flex justify-end mb-3"><select className="input !w-auto !py-2" value={proj} onChange={(e) => setProj(e.target.value)}><option value="">All projects</option>{projs.filter(Boolean).map((p) => <option key={p} value={p}>{db.get('projects', p)?.name}</option>)}</select></div>
      <div className="relative pl-6 space-y-3 max-h-[420px] overflow-y-auto scroll-smooth-y pr-2">
        <span className="absolute left-[9px] top-2 bottom-2 w-px bg-line" />
        {rows.map((r) => (
          <div key={r.id} className="relative">
            <span className={`absolute -left-6 top-3 size-[18px] rounded-full grid place-items-center text-white ${r.kind === 'adv' ? 'bg-emerald-500' : 'bg-amber-500'}`}>{r.kind === 'adv' ? <ArrowDownLeft size={11} /> : <ArrowUpRight size={11} />}</span>
            <div className="rounded-2xl border border-line p-3.5 flex items-center gap-4"><div className="flex-1 min-w-0"><div className="flex items-center gap-2 flex-wrap"><p className="font-semibold text-sm">{r.kind === 'adv' ? 'Advance received' : r.category}</p>{r.kind === 'exp' && <Badge>{r.status}</Badge>}{r.payMode === 'Own Pocket' && <Badge tone="violet">Own pocket</Badge>}</div><p className="text-xs text-muted mt-0.5 truncate">{fmtDate(r.date)} · {r.text}{r.projectId ? ' · ' + db.get('projects', r.projectId)?.code : ''}</p></div>{r.kind === 'exp' && (r.receipts?.length ? <Thumbs files={r.receipts} /> : <Badge tone="amber" dot={false}>No bill</Badge>)}<div className="text-right w-28"><p className={`font-bold tabular-nums ${r.kind === 'adv' ? 'text-emerald-600' : 'text-ink'}`}>{r.kind === 'adv' ? '+' : '−'}{money(r.amount)}</p><p className="text-[11px] text-muted">Bal {money(r.run)}</p></div></div>
          </div>))}
        {!rows.length && <Empty title="No transactions" />}
      </div>
    </Modal>
  )
}

/* ----------------------------------------------------------- Advances CRUD */
const advances: CrudConfig = {
  col: 'advances', title: 'Advances', singular: 'Advance', subtitle: 'Cash or bank advances allocated to site staff, project-wise', icon: <HandCoins size={22} />,
  fields: [empRef('Allocate to'), projRef(), { key: 'amount', label: 'Amount (₹)', type: 'number', required: true, min: 1, prefix: '₹' }, { key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'mode', label: 'Given via', type: 'select', options: ['Cash', 'Bank Transfer', 'UPI'], default: 'Cash' }, { key: 'purpose', label: 'Purpose', default: 'Site expenses advance' }],
  columns: [{ key: 'date', label: 'Date', type: 'date' }, refCol('employeeId', 'Employee', 'employees'), refCol('projectId', 'Project', 'projects'), { key: 'amount', label: 'Amount', type: 'money', align: 'right' }, { key: 'mode', label: 'Mode' }, { key: 'purpose', label: 'Purpose' }, { key: 'bal', label: 'Balance now', align: 'right', value: (r) => empBalance(r.employeeId).balance, render: (r) => { const b = empBalance(r.employeeId).balance; return <span className={`font-semibold tabular-nums ${b < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{money(b)}</span> } }],
  filters: [{ key: 'mode', label: 'Mode', options: ['Cash', 'Bank Transfer', 'UPI'] }], defaultSort: { key: 'date', dir: 'desc' },
  stats: (rows) => [{ label: 'Advances', value: rows.length, icon: <HandCoins size={22} /> }, { label: 'Total given', value: sum(rows, (r) => r.amount), format: moneyShort, icon: <Banknote size={22} />, tone: 'gold' }, { label: 'Employees', value: new Set(rows.map((r) => r.employeeId)).size, icon: <Wallet size={22} />, tone: 'violet' }, { label: 'This month', value: sum(rows.filter((r) => r.date.slice(0, 7) === today().slice(0, 7)), (r) => r.amount), format: moneyShort, icon: <ArrowUpRight size={22} />, tone: 'teal' }],
}
const setStatus = async (r: Rec, status: 'Approved' | 'Rejected', by: string) => {
  if (status === 'Rejected' && !(await confirmDialog({ title: 'Reject this expense?', message: `${money(r.amount)} (${r.category}) will be excluded from the engineer's spent amount.`, confirmText: 'Reject', danger: true }))) return
  db.update('expenses', r.id, { status, approvedBy: by, decidedOn: today() }); toast.success(`Expense ${status.toLowerCase()}`)
}
const expenses: CrudConfig = {
  col: 'expenses', title: 'Expenses & Approvals', singular: 'Expense', subtitle: 'Review every claim with its bill photo — approve or reject in one click', icon: <Receipt size={22} />, modalWidth: 'max-w-2xl',
  fields: [empRef(), projRef(true), { key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'category', label: 'Category', type: 'select', options: EXPENSE_CATS, required: true }, { key: 'amount', label: 'Amount (₹)', type: 'number', required: true, min: 1, prefix: '₹' }, { key: 'payMode', label: 'Payment mode', type: 'select', options: PAY_MODES, default: 'Cash', hint: '"Own Pocket" is reimbursed later; others reduce the advance balance' }, { key: 'description', label: 'Description', span: 2, required: true }, { key: 'receipts', label: 'Receipt / bill photos', type: 'files', capture: true }, { key: 'status', label: 'Status', type: 'select', options: ['Pending', 'Approved', 'Rejected'], default: 'Pending' }],
  columns: [{ key: 'date', label: 'Date', type: 'date' }, { key: 'emp', label: 'Engineer', value: (r) => db.get('employees', r.employeeId)?.name, render: (r) => <div className="flex items-center gap-2.5"><Avatar name={db.get('employees', r.employeeId)?.name || '?'} size={30} /><div><p className="font-semibold text-[13px]">{db.get('employees', r.employeeId)?.name}</p><p className="text-[11px] text-muted">{db.get('projects', r.projectId)?.code}</p></div></div> }, { key: 'category', label: 'Category' }, { key: 'description', label: 'Description', className: 'max-w-[220px] truncate' }, { key: 'amount', label: 'Amount', type: 'money', align: 'right' }, { key: 'payMode', label: 'Mode', render: (r) => <Badge tone={r.payMode === 'Own Pocket' ? 'violet' : 'slate'} dot={false}>{r.payMode}</Badge> }, { key: 'receipts', label: 'Bill', value: (r) => (r.receipts?.length ? 'Yes' : 'No'), render: (r) => (r.receipts?.length ? <Thumbs files={r.receipts} /> : <Badge tone="amber" dot={false}>Missing</Badge>) }, { key: 'status', label: 'Status', type: 'badge' }],
  filters: [{ key: 'status', label: 'Status', options: ['Pending', 'Approved', 'Rejected'] }, { key: 'category', label: 'Category', options: EXPENSE_CATS }], defaultSort: { key: 'date', dir: 'desc' },
  stats: (rows) => [{ label: 'Claims', value: rows.length, icon: <Receipt size={22} /> }, { label: 'Pending', value: rows.filter((r) => r.status === 'Pending').length, icon: <AlertTriangle size={22} />, tone: 'gold', sub: moneyShort(sum(rows.filter((r) => r.status === 'Pending'), (r) => r.amount)) }, { label: 'Approved', value: sum(rows.filter((r) => r.status === 'Approved'), (r) => r.amount), format: moneyShort, icon: <CheckCircle2 size={22} />, tone: 'green' }, { label: 'Missing bills', value: rows.filter((r) => !r.receipts?.length && r.status !== 'Rejected').length, icon: <ImageOff size={22} />, tone: 'red' }],
  actions: (r, app) => r.status === 'Pending' ? [{ label: 'Approve', icon: <Check size={15} />, onClick: () => setStatus(r, 'Approved', app.user?.name) }, { label: 'Reject', icon: <X size={15} />, danger: true, onClick: () => setStatus(r, 'Rejected', app.user?.name) }] : [],
  beforeSave: (r) => (r.status === 'Pending' ? r : { ...r, decidedOn: today() }),
}
const reimb: CrudConfig = {
  col: 'reimbursements', title: 'Reimbursements', singular: 'Reimbursement', subtitle: 'Repay expenses engineers paid from their own pocket', icon: <Banknote size={22} />,
  fields: [empRef(), { key: 'amount', label: 'Amount (₹)', type: 'number', required: true, min: 1, prefix: '₹' }, { key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'mode', label: 'Paid via', type: 'select', options: ['Bank Transfer', 'UPI', 'Cash'], default: 'Bank Transfer' }, { key: 'note', label: 'Note', span: 2 }],
  beforeSave: (r, prev) => { const b = empBalance(r.employeeId); const max = b.reimbursable + (prev?.amount || 0); return +r.amount > max ? `Only ${money(max)} is pending reimbursement for this employee.` : r },
  columns: [{ key: 'date', label: 'Date', type: 'date' }, refCol('employeeId', 'Employee', 'employees'), { key: 'amount', label: 'Amount', type: 'money', align: 'right' }, { key: 'mode', label: 'Mode' }, { key: 'note', label: 'Note' }, { key: 'owed', label: 'Still owed', align: 'right', value: (r) => empBalance(r.employeeId).reimbursable, render: (r) => money(empBalance(r.employeeId).reimbursable) }], defaultSort: { key: 'date', dir: 'desc' },
  extra: <PendingReimb />,
}
function PendingReimb() {
  const app = useApp(); const list = siteEmployees(app).map((e: Rec) => ({ e, b: empBalance(e.id) })).filter((x: any) => x.b.reimbursable > 0)
  if (!list.length) return null
  return <Card className="p-5 mb-5"><p className="font-display font-bold mb-3 flex items-center gap-2"><Fuel size={17} className="text-violet-500" />Pending reimbursement</p><div className="flex flex-wrap gap-3">{list.map(({ e, b }: any) => <div key={e.id} className="flex items-center gap-3 rounded-2xl bg-violet-50/60 border border-violet-100 px-4 py-2.5"><Avatar name={e.name} size={32} /><div><p className="text-sm font-semibold">{e.name}</p><p className="text-xs text-violet-700 font-bold">{money(b.reimbursable)} owed</p></div></div>)}</div></Card>
}
export const Advances = () => <CrudPage cfg={advances} />
export const SiteExpenses = () => <CrudPage cfg={expenses} />
export const Reimbursements = () => <CrudPage cfg={reimb} />
export { Tabs, XCircle }
