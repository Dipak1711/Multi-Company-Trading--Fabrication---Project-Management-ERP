import { useSyncExternalStore } from 'react'
import { uid } from './utils'

export type Rec = any
const PREFIX = 'nexora.v1.'

export const COLLECTIONS = [
  'companies', 'users', 'settings', 'locations',
  'leads', 'customers', 'followups', 'quotations', 'salesOrders', 'workOrders', 'invoices', 'comms',
  'suppliers', 'purchaseRequests', 'purchaseOrders', 'grns', 'bills', 'purchaseReturns',
  'categories', 'pipeAttrs', 'items', 'stockMoves', 'transfers',
  'productionOrders', 'productionEntries', 'qcChecks',
  'projects', 'siteReports',
  'advances', 'expenses', 'reimbursements',
  'accounts', 'payments', 'banks', 'bizExpenses', 'journals',
  'departments', 'employees', 'allocations', 'attendance', 'leaves', 'salary', 'payroll', 'empDocs',
  'reportTemplates', 'generatedReports', 'projectDocs', 'backups', 'rolePerms', 'dropdowns',
] as const
export type ColName = (typeof COLLECTIONS)[number]

type DB = Record<string, Rec[]>
let data: DB = {}
const listeners = new Set<() => void>()
let quotaWarned = false

function load(): DB {
  const d: DB = {}
  for (const c of COLLECTIONS) {
    try { d[c] = JSON.parse(localStorage.getItem(PREFIX + c) || '[]') } catch { d[c] = [] }
  }
  return d
}
function persist(c: string) {
  try { localStorage.setItem(PREFIX + c, JSON.stringify(data[c])) }
  catch (e) {
    if (!quotaWarned) { quotaWarned = true; window.dispatchEvent(new CustomEvent('nexora:toast', { detail: { type: 'error', msg: 'Browser storage is almost full. Please export a backup and remove old attachments.' } })) }
  }
}
function emit() { listeners.forEach((l) => l()) }
function commit(c: string, rows: Rec[]) { data = { ...data, [c]: rows }; persist(c); emit() }

export const isSeeded = () => localStorage.getItem(PREFIX + '__seeded') === '1'
export const markSeeded = () => localStorage.setItem(PREFIX + '__seeded', '1')

export const db = {
  init() { data = load() },
  all: (c: ColName | string): Rec[] => data[c] || [],
  get: (c: ColName | string, id?: string) => (data[c] || []).find((r) => r.id === id),
  insert(c: ColName | string, rec: Partial<Rec>): Rec {
    const r = { id: uid(c.slice(0, 3)), createdAt: new Date().toISOString(), ...rec } as Rec
    commit(c, [...(data[c] || []), r]); return r
  },
  insertMany(c: ColName | string, recs: Partial<Rec>[]) {
    const now = new Date().toISOString()
    const rows = recs.map((x) => ({ id: uid(c.slice(0, 3)), createdAt: now, ...x }) as Rec)
    commit(c, [...(data[c] || []), ...rows]); return rows
  },
  update(c: ColName | string, id: string, patch: Partial<Rec>) {
    commit(c, (data[c] || []).map((r) => (r.id === id ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r)))
  },
  remove(c: ColName | string, id: string) { commit(c, (data[c] || []).filter((r) => r.id !== id)) },
  removeWhere(c: ColName | string, pred: (r: Rec) => boolean) {
    const rows = (data[c] || []).filter((r) => !pred(r)); if (rows.length !== (data[c] || []).length) commit(c, rows)
  },
  setAll(c: ColName | string, rows: Rec[]) { commit(c, rows) },
  snapshot(): DB { return data },
  replaceAll(next: DB) {
    const d: DB = {}
    for (const c of COLLECTIONS) d[c] = Array.isArray(next[c]) ? next[c] : []
    data = d; for (const c of COLLECTIONS) persist(c); emit()
  },
  wipe(keep: string[] = ['companies', 'users', 'settings', 'locations', 'categories', 'accounts', 'banks', 'departments']) {
    const d: DB = {}; for (const c of COLLECTIONS) d[c] = keep.includes(c) ? data[c] : []
    data = d; for (const c of COLLECTIONS) persist(c); emit()
  },
  subscribe(l: () => void) { listeners.add(l); return () => listeners.delete(l) },
}
export const useDB = () => useSyncExternalStore(db.subscribe, db.snapshot)

/* ---------- session (user + active company) ---------- */
type Session = { userId: string | null; companyId: string }
let session: Session = (() => { try { return JSON.parse(localStorage.getItem(PREFIX + '__session') || '') } catch { return { userId: null, companyId: '' } } })()
const sListeners = new Set<() => void>()
export const setSession = (p: Partial<Session>) => { session = { ...session, ...p }; localStorage.setItem(PREFIX + '__session', JSON.stringify(session)); sListeners.forEach((l) => l()) }
export const useSession = () => useSyncExternalStore((l) => { sListeners.add(l); return () => sListeners.delete(l) }, () => session)
export const getSession = () => session

/* ---------- toast + confirm bus ---------- */
export const toast = {
  success: (msg: string) => window.dispatchEvent(new CustomEvent('nexora:toast', { detail: { type: 'success', msg } })),
  error: (msg: string) => window.dispatchEvent(new CustomEvent('nexora:toast', { detail: { type: 'error', msg } })),
  info: (msg: string) => window.dispatchEvent(new CustomEvent('nexora:toast', { detail: { type: 'info', msg } })),
}
export type ConfirmOpts = { title: string; message: string; confirmText?: string; danger?: boolean }
export const confirmDialog = (o: ConfirmOpts) => new Promise<boolean>((res) => window.dispatchEvent(new CustomEvent('nexora:confirm', { detail: { ...o, res } })))
