import { db, useDB, useSession, type Rec } from './store'
import { sum, today, groupBy } from './utils'

/* ------------------------------------------------------------------ roles */
export const ROLES = ['Super Admin', 'Company Admin', 'Accounts Manager', 'Purchase Manager', 'Sales Manager', 'Project Manager', 'Site Engineer', 'Fabrication Supervisor', 'Store Manager'] as const
export type Role = (typeof ROLES)[number]
export const ROLE_MODULES: Record<string, string[]> = {
  'Super Admin': ['home', 'dash', 'crm', 'purchase', 'inventory', 'fab', 'project', 'studio', 'siteexp', 'accounts', 'hr', 'reports', 'settings'],
  'Company Admin': ['home', 'dash', 'crm', 'purchase', 'inventory', 'fab', 'project', 'studio', 'siteexp', 'accounts', 'hr', 'reports', 'settings'],
  'Accounts Manager': ['home', 'dash', 'accounts', 'siteexp', 'hr', 'reports'],
  'Purchase Manager': ['home', 'dash', 'purchase', 'inventory', 'reports'],
  'Sales Manager': ['home', 'dash', 'crm', 'reports'],
  'Project Manager': ['home', 'dash', 'project', 'studio', 'siteexp', 'hr', 'inventory', 'reports'],
  'Fabrication Supervisor': ['home', 'dash', 'fab', 'inventory'],
  'Store Manager': ['home', 'dash', 'inventory', 'purchase'],
  'Site Engineer': ['mobile'],
}
export const ROLE_BLURB: Record<string, string> = {
  'Super Admin': 'Full access to every company and setting',
  'Company Admin': 'Runs the day-to-day for assigned companies',
  'Accounts Manager': 'Finance, payments, payroll and expense approvals',
  'Purchase Manager': 'Suppliers, purchase orders and material inward',
  'Sales Manager': 'Leads, quotations, orders and invoices',
  'Project Manager': 'Projects, work orders, site reports and client reports',
  'Site Engineer': 'Mobile app: daily work, expenses and attendance',
  'Fabrication Supervisor': 'Production orders, stages and pipe stock',
  'Store Manager': 'Stock inward, outward, transfers and alerts',
}
export const homeFor = (role: string) => (role === 'Site Engineer' ? '/m' : '/home')

/* ---------------------------------------------------------------- context */
export function useApp() {
  const d = useDB(); const s = useSession()
  const user = d.users.find((u) => u.id === s.userId)
  const allowed = user ? (user.companyIds?.includes('*') ? d.companies : d.companies.filter((c) => user.companyIds?.includes(c.id))) : []
  const canAll = !!user && (user.companyIds?.includes('*') || allowed.length > 1)
  let cid = s.companyId
  if (cid !== 'all' && !allowed.find((c) => c.id === cid)) cid = allowed[0]?.id || ''
  if (cid === 'all' && !canAll) cid = allowed[0]?.id || ''
  const isAll = cid === 'all'
  const company = d.companies.find((c) => c.id === cid)
  const scoped = (col: string): Rec[] => (isAll ? (d[col] || []).filter((r) => !r.companyId || allowed.some((a) => a.id === r.companyId)) : (d[col] || []).filter((r) => r.companyId === cid))
  const nm = (col: string, id?: string, key = 'name') => d[col]?.find((r) => r.id === id)?.[key] ?? '—'
  return { d, user, role: user?.role as string, allowed, canAll, cid, isAll, company, scoped, nm, cname: (id?: string) => d.companies.find((c) => c.id === id)?.name || '—' }
}
export const cfg = () => db.get('settings', 'cfg') || { id: 'cfg' }

/* ----------------------------------------------------------- numbering */
export function nextNo(col: string, prefix: string, companyId?: string, key = 'no') {
  const yr = new Date().getFullYear()
  const rows = db.all(col).filter((r) => !companyId || r.companyId === companyId)
  const max = rows.reduce((m, r) => { const n = parseInt(String(r[key] || '').split('-').pop() || '0', 10); return isNaN(n) ? m : Math.max(m, n) }, 0)
  const cc = db.get('companies', companyId)?.short || ''
  return `${prefix}${cc ? '-' + cc : ''}-${yr}-${String(max + 1).padStart(4, '0')}`
}

/* ------------------------------------------------------------ documents */
export const lineTotal = (l: any) => (Number(l.qty) || 0) * (Number(l.rate) || 0)
export function docTotals(lines: any[] = [], gstPct = 18) {
  const subtotal = sum(lines, lineTotal); const gst = Math.round(subtotal * (Number(gstPct) || 0)) / 100
  return { subtotal, gst, amount: Math.round((subtotal + gst) * 100) / 100 }
}
export const paidFor = (refId: string) => sum(db.all('payments').filter((p) => p.refId === refId), (p) => p.amount)
export function payState(doc: Rec) {
  const paid = paidFor(doc.id); const bal = (doc.amount || 0) - paid
  if (bal <= 0.5) return { label: 'Paid', paid, bal: 0 }
  if (doc.dueDate && doc.dueDate < today()) return { label: 'Overdue', paid, bal }
  return { label: paid > 0 ? 'Partial' : 'Unpaid', paid, bal }
}

/* ----------------------------------------------------------------- stock */
export const MOVE_IN = ['Inward', 'GRN', 'Opening', 'Intercompany In', 'Transfer In', 'Production In', 'Adjustment +', 'Sales Return']
export function stockByItem(moves: Rec[], loc?: string) {
  const m: Record<string, number> = {}
  for (const x of moves) { if (loc && loc !== 'all' && x.loc !== loc) continue; m[x.itemId] = (m[x.itemId] || 0) + (Number(x.qty) || 0) }
  return m
}
export const stockOf = (companyId: string, itemId: string, excludeRef?: string, loc?: string) =>
  sum(db.all('stockMoves').filter((m) => m.companyId === companyId && m.itemId === itemId && (!excludeRef || m.refId !== excludeRef) && (!loc || m.loc === loc)), (m) => m.qty)
export function stockValue(moves: Rec[], items: Rec[]) {
  const s = stockByItem(moves); return sum(items, (i) => (s[i.id] || 0) * (i.purchaseRate || 0))
}
/** Returns error message if any line would drive stock negative. */
export function checkAvail(companyId: string, lines: { itemId?: string; qty: any }[], excludeRef?: string, loc?: string) {
  const need = groupBy(lines.filter((l) => l.itemId), (l) => l.itemId!)
  for (const [id, ls] of Object.entries(need)) {
    const q = sum(ls, (l) => l.qty); const have = stockOf(companyId, id, excludeRef, loc)
    if (q > have + 1e-9) return `Only ${have} ${db.get('items', id)?.unit || ''} of "${db.get('items', id)?.name}" available${loc ? ' at ' + loc : ''}. Required: ${q}.`
  }
  return ''
}
/** Idempotently (re)posts stock movements for a document. Removes previous ones first -> never duplicates. */
export function postDocMoves(refId: string, refType: string, companyId: string, date: string, type: string, sign: 1 | -1, lines: any[], extra: Partial<Rec> = {}) {
  db.removeWhere('stockMoves', (r) => r.refId === refId)
  const rows = (lines || []).filter((l) => l.itemId && Number(l.qty) > 0).map((l) => ({ companyId, itemId: l.itemId, qty: sign * Number(l.qty), rate: Number(l.rate) || db.get('items', l.itemId)?.purchaseRate || 0, date, type, refId, refType, loc: 'Main Warehouse', ...extra }))
  if (rows.length) db.insertMany('stockMoves', rows)
}
export const unpostMoves = (refId: string) => db.removeWhere('stockMoves', (r) => r.refId === refId)

/* ------------------------------------------------- intercompany transfers */
export function postTransfer(t: Rec): string | null {
  if (db.all('stockMoves').some((m) => m.refId === t.id)) return 'This transfer has already been posted.'
  const err = checkAvail(t.fromCompanyId, [{ itemId: t.itemId, qty: t.qty }], undefined, t.fromLoc || undefined)
  if (err) return err
  const item = db.get('items', t.itemId)!; const from = db.get('companies', t.fromCompanyId)!, to = db.get('companies', t.toCompanyId)!
  const line = { itemId: t.itemId, desc: item.name, qty: t.qty, rate: t.rate, unit: item.unit }
  const gstPct = Number(t.gstPct) || 0; const tot = docTotals([line], gstPct)
  const inv = db.insert('invoices', { companyId: from.id, no: nextNo('invoices', 'INV', from.id), date: t.date, partyName: to.name, intercompany: true, transferId: t.id, lines: [line], gstPct, ...tot, dueDate: t.date, notes: `Intercompany sale to ${to.name} (${t.no})`, noStock: true })
  const bill = db.insert('bills', { companyId: to.id, no: nextNo('bills', 'PB', to.id), billNo: inv.no, date: t.date, supplierName: from.name, intercompany: true, transferId: t.id, lines: [line], gstPct, ...tot, dueDate: t.date, notes: `Intercompany purchase from ${from.name} (${t.no})`, noStock: true })
  db.insertMany('stockMoves', [
    { companyId: from.id, itemId: t.itemId, qty: -t.qty, rate: t.rate, date: t.date, type: 'Intercompany Out', refId: t.id, refType: 'transfer', loc: t.fromLoc || 'Main Warehouse', note: `Transferred to ${to.name}`, counterpartyId: to.id },
    { companyId: to.id, itemId: t.itemId, qty: t.qty, rate: t.rate, date: t.date, type: 'Intercompany In', refId: t.id, refType: 'transfer', loc: t.toLoc || 'Main Warehouse', note: `Received from ${from.name}`, counterpartyId: from.id },
  ])
  db.update('transfers', t.id, { status: 'Completed', invoiceId: inv.id, billId: bill.id, invoiceNo: inv.no, billNo: bill.no, postedAt: new Date().toISOString() })
  return null
}
export function reverseTransfer(t: Rec) {
  unpostMoves(t.id); db.removeWhere('invoices', (r) => r.transferId === t.id); db.removeWhere('bills', (r) => r.transferId === t.id)
  db.remove('transfers', t.id)
}

/* ------------------------------------------------------------- projects */
export function runningReports(reports: Rec[]) {
  const out: Record<string, { prev: number; total: number; remaining: number; pct: number }> = {}
  const byWO = groupBy(reports, (r) => r.woId || 'x')
  for (const [woId, rs] of Object.entries(byWO)) {
    const wo = db.get('workOrders', woId); const cap = wo?.contractedQty || 0
    let run = 0
    rs.sort((a, b) => (a.date + (a.createdAt || '')).localeCompare(b.date + (b.createdAt || ''))).forEach((r) => {
      const prev = run; run += Number(r.metersToday) || 0
      out[r.id] = { prev, total: run, remaining: Math.max(0, cap - run), pct: cap ? Math.min(100, Math.round((run / cap) * 1000) / 10) : 0 }
    })
  }
  return out
}
export function woStats(wo: Rec, reports = db.all('siteReports')) {
  const done = sum(reports.filter((r) => r.woId === wo.id), (r) => r.metersToday)
  const qty = Number(wo.contractedQty) || 0
  return { done, qty, pending: Math.max(0, qty - done), pct: qty ? Math.min(100, Math.round((done / qty) * 1000) / 10) : 0, earned: done * (Number(wo.rate) || 0) }
}
export function projectStats(p: Rec) {
  const wos = db.all('workOrders').filter((w) => w.projectId === p.id)
  const reports = db.all('siteReports').filter((r) => r.projectId === p.id)
  const qty = sum(wos, (w) => w.contractedQty), done = sum(wos, (w) => woStats(w, reports).done), earned = sum(wos, (w) => woStats(w, reports).earned)
  const exp = sum(db.all('expenses').filter((e) => e.projectId === p.id && e.status !== 'Rejected'), (e) => e.amount)
  const issued = sum(db.all('stockMoves').filter((m) => m.projectId === p.id && m.type === 'Outward'), (m) => Math.abs(m.qty) * (db.get('items', m.itemId)?.purchaseRate || 0))
  const mat = sum(wos, (w) => { const it = db.all('items').find((i) => i.isPipe && i.pipeType === w.pipeCategory && i.dia === w.pipeSize); return woStats(w, reports).done * (it ? it.purchaseRate / it.length : 0) })
  const manDays = sum(reports, (r) => r.manpower)
  const labour = manDays * (cfg().labourRate || 700)
  const machinery = reports.filter((r) => r.metersToday > 0).length * (cfg().machineryRate || 9000)
  const cost = exp + mat + labour + machinery
  return { wos, reports, qty, done, pending: Math.max(0, qty - done), pct: qty ? Math.min(100, Math.round((done / qty) * 1000) / 10) : 0, earned, exp, mat, issued, machinery, labour, cost, profit: earned - cost, manDays }
}

/* ------------------------------------------------------ advances/expenses */
export function empBalance(employeeId: string, projectId?: string) {
  const adv = db.all('advances').filter((a) => a.employeeId === employeeId && (!projectId || a.projectId === projectId))
  const ex = db.all('expenses').filter((e) => e.employeeId === employeeId && (!projectId || e.projectId === projectId) && e.status !== 'Rejected')
  const given = sum(adv, (a) => a.amount)
  const fromAdvance = sum(ex.filter((e) => e.payMode !== 'Own Pocket'), (e) => e.amount)
  const ownPocket = sum(ex.filter((e) => e.payMode === 'Own Pocket'), (e) => e.amount)
  const reimbursed = sum(db.all('reimbursements').filter((r) => r.employeeId === employeeId), (r) => r.amount)
  return { given, spent: fromAdvance + ownPocket, fromAdvance, ownPocket, balance: given - fromAdvance, reimbursable: Math.max(0, ownPocket - reimbursed), reimbursed, pendingBills: ex.filter((e) => e.status === 'Pending').length }
}

/* -------------------------------------------------------------- misc */
export const lowStock = (companyId: string | 'all') => {
  const moves = db.all('stockMoves').filter((m) => companyId === 'all' || m.companyId === companyId)
  const s = stockByItem(moves)
  return db.all('items').filter((i) => i.reorder > 0 && (s[i.id] || 0) <= i.reorder && moves.some((m) => m.itemId === i.id)).map((i) => ({ item: i, qty: s[i.id] || 0 }))
}
export const interco = (r: Rec) => !!r.intercompany

/* --------------------------------------------------------------- payroll */
export function payrollFor(emp: Rec, month: string, recovery = 0) {
  const c = cfg(); const sal: any = db.all('salary').find((s) => s.employeeId === emp.id) || {}
  const [y, m] = month.split('-').map(Number); const dim = new Date(y, m, 0).getDate()
  const att = db.all('attendance').filter((a) => a.employeeId === emp.id && a.date.startsWith(month))
  let sundays = 0; for (let d = 1; d <= dim; d++) if (new Date(y, m - 1, d).getDay() === 0) sundays++
  const presentEq = att.filter((a) => a.status === 'Present').length + att.filter((a) => a.status === 'Half Day').length * 0.5 + att.filter((a) => a.status === 'Paid Leave').length
  const days = Math.min(dim, presentEq + sundays)
  let basic = 0, hra = 0, allow = 0
  if (sal.payType === 'Daily') { basic = (sal.dailyRate || 0) * days } else { const r = days / dim; basic = (sal.basic || 0) * r; hra = (sal.hra || 0) * r; allow = (sal.allowances || 0) * r }
  const gross = Math.round(basic + hra + allow)
  const pfWage = Math.min(basic, c.pf?.wageCeiling || 15000)
  const pfEmp = sal.pfApplicable ? Math.round(pfWage * (c.pf?.employeeRate ?? 12) / 100) : 0
  const pfEmpr = sal.pfApplicable ? Math.round(pfWage * (c.pf?.employerRate ?? 12) / 100) : 0
  const esicOn = sal.esicApplicable && gross <= (c.esic?.ceiling || 21000)
  const esicEmp = esicOn ? Math.ceil(gross * (c.esic?.employeeRate ?? 0.75) / 100) : 0
  const esicEmpr = esicOn ? Math.ceil(gross * (c.esic?.employerRate ?? 3.25) / 100) : 0
  const net = gross - pfEmp - esicEmp - recovery
  return { employeeId: emp.id, companyId: emp.companyId, month, days, dim, basic: Math.round(basic), hra: Math.round(hra), allow: Math.round(allow), gross, pfEmp, pfEmpr, esicEmp, esicEmpr, recovery, net }
}
