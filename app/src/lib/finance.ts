import { db, type Rec } from './store'
import { groupBy, lastMonths, monthKey, sum } from './utils'
import { payState, paidFor, stockByItem, cfg, projectStats } from './domain'

export type Range = { from?: string; to?: string }
const inR = (d: string, r: Range) => (!r.from || d >= r.from) && (!r.to || d <= r.to)
const costOf = (m: Rec) => Math.abs(m.qty) * (db.get('items', m.itemId)?.purchaseRate || 0)

export function bankBalances(ids: string[]) {
  return db.all('banks').filter((b) => ids.includes(b.companyId!)).map((b) => {
    const rec = sum(db.all('payments').filter((p) => p.bankId === b.id && p.type === 'Receipt'), (p) => p.amount)
    const pay = sum(db.all('payments').filter((p) => p.bankId === b.id && p.type === 'Payment'), (p) => p.amount)
    const exp = sum(db.all('bizExpenses').filter((e) => b.type === 'Bank' ? e.bankId === b.id && e.payMode !== 'Cash' : e.companyId === b.companyId && e.payMode === 'Cash'), (e) => e.amount)
    const adv = b.type === 'Cash' ? sum(db.all('advances').filter((a) => a.companyId === b.companyId && a.mode === 'Cash'), (a) => a.amount) : sum(db.all('advances').filter((a) => a.companyId === b.companyId && a.mode !== 'Cash'), (a) => a.amount) * (b.id === 'bk_' + b.companyId ? 1 : 0)
    const sal = b.type === 'Bank' ? sum(db.all('payroll').filter((p) => p.companyId === b.companyId && p.status === 'Paid'), (p) => p.net) : 0
    return { ...b, receipts: rec, payments: pay + exp + adv + sal, balance: (b.opening || 0) + rec - pay - exp - adv - sal }
  })
}

export function ledger(ids: string[], range: Range = {}, excludeInterco = false) {
  const ok = (r: Rec) => ids.includes(r.companyId!) && inR(r.date, range) && !(excludeInterco && r.intercompany)
  const invs = db.all('invoices').filter(ok), bills = db.all('bills').filter(ok)
  const sales = sum(invs.filter((i) => !i.projectId), (i) => i.subtotal), contract = sum(invs.filter((i) => i.projectId), (i) => i.subtotal)
  const purchases = sum(bills, (b) => b.subtotal)
  const moves = db.all('stockMoves').filter((m) => ids.includes(m.companyId!) && inR(m.date, range))
  const cogs = sum(moves.filter((m) => m.type === 'Sale' || m.type === 'Sales Return' || (m.type === 'Intercompany Out' && !excludeInterco) || false), (m) => (m.qty < 0 ? 1 : -1) * costOf(m)) * 1
  const ratio = (pid: string) => { const p = db.get('projects', pid); if (!p) return 0; const s = projectStats(p); return s.earned ? Math.min(1, (s.cost - s.exp) / s.earned) : 0 }
  const projCogs = sum(invs.filter((i) => i.projectId), (i) => i.subtotal * ratio(i.projectId))
  const biz = sum(db.all('bizExpenses').filter(ok), (e) => e.amount)
  const site = sum(db.all('expenses').filter((e) => ok(e) && e.status !== 'Rejected'), (e) => e.amount)
  const months = new Set<string>(); for (let d = range.from || '2000-01'; ; ) { break }
  const pay = db.all('payroll').filter((p) => ids.includes(p.companyId!) && inR(p.month + '-28', range))
  const payroll = sum(pay, (p) => p.gross + p.pfEmpr + p.esicEmpr)
  const jr = sum(db.all('journals').filter((j) => ok(j) && db.get('accounts', j.debitId)?.type === 'Expense'), (j) => j.amount)
  const cogsAll = cogs + projCogs
  const revenue = sales + contract, gross = revenue - cogsAll, opex = biz + site + payroll + jr, net = gross - opex
  const allInv = db.all('invoices').filter((r) => ids.includes(r.companyId!) && !(excludeInterco && r.intercompany)), allBills = db.all('bills').filter((r) => ids.includes(r.companyId!) && !(excludeInterco && r.intercompany))
  const receivable = sum(allInv, (i) => payState(i).bal), payable = sum(allBills, (b) => payState(b).bal)
  const allMoves = db.all('stockMoves').filter((m) => ids.includes(m.companyId!)); const sb = stockByItem(allMoves)
  const stock = sum(db.all('items'), (i) => (sb[i.id] || 0) * (i.purchaseRate || 0))
  const banks = bankBalances(ids); const cash = sum(banks, (b) => b.balance)
  void months
  return { revenue, sales, contract, purchases, cogs: cogsAll, gross, biz, site, payroll, journalExp: jr, opex, net, receivable, payable, stock, cash, banks, invs, bills, moves }
}

export function monthly(ids: string[], n = 6, excludeInterco = false) {
  return lastMonths(n).map((m) => {
    const inv = db.all('invoices').filter((r) => ids.includes(r.companyId!) && monthKey(r.date) === m && !(excludeInterco && r.intercompany))
    const bl = db.all('bills').filter((r) => ids.includes(r.companyId!) && monthKey(r.date) === m && !(excludeInterco && r.intercompany))
    const ex = sum(db.all('bizExpenses').filter((r) => ids.includes(r.companyId!) && monthKey(r.date) === m), (e) => e.amount) + sum(db.all('expenses').filter((r) => ids.includes(r.companyId!) && monthKey(r.date) === m && r.status !== 'Rejected'), (e) => e.amount)
    const rc = sum(db.all('payments').filter((r) => ids.includes(r.companyId!) && r.type === 'Receipt' && monthKey(r.date) === m), (p) => p.amount)
    const py = sum(db.all('payments').filter((r) => ids.includes(r.companyId!) && r.type === 'Payment' && monthKey(r.date) === m), (p) => p.amount) + ex
    return { month: m, sales: sum(inv, (i) => i.subtotal), purchases: sum(bl, (b) => b.subtotal), expenses: ex, receipts: rc, payments: py }
  })
}

export function ageing(docs: Rec[]) {
  const b = { current: 0, d30: 0, d60: 0, d90: 0 }; const now = Date.now()
  for (const d of docs) { const s = payState(d); if (s.bal <= 0.5) continue; const od = Math.floor((now - new Date((d.dueDate || d.date) + 'T00:00:00').getTime()) / 864e5); if (od <= 0) b.current += s.bal; else if (od <= 30) b.d30 += s.bal; else if (od <= 60) b.d60 += s.bal; else b.d90 += s.bal }
  return b
}
export const partyOf = (r: Rec) => r.partyName || r.supplierName || db.get('customers', r.customerId)?.name || db.get('suppliers', r.supplierId)?.name || '—'
export const outstandingBy = (docs: Rec[]) => {
  const g = groupBy(docs.filter((d) => payState(d).bal > 0.5), partyOf)
  return Object.entries(g).map(([name, ds]) => ({ name, bal: sum(ds, (d) => payState(d).bal), count: ds.length, billed: sum(ds, (d) => d.amount), paid: sum(ds, (d) => paidFor(d.id)) })).sort((a, b) => b.bal - a.bal)
}
export const labourRate = () => cfg().labourRate || 700
