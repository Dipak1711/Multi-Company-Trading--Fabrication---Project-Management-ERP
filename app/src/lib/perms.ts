import { db } from './store'
import { ROLES, ROLE_MODULES, useApp } from './domain'

export type Action = 'v' | 'a' | 'e' | 'd'
export type Perm = { v: boolean; a: boolean; e: boolean; d: boolean }
export const ACTIONS: { key: Action; label: string; hint: string }[] = [
  { key: 'v', label: 'View', hint: 'Open pages and see records' }, { key: 'a', label: 'Add', hint: 'Create new records' }, { key: 'e', label: 'Edit', hint: 'Change, approve or process records' }, { key: 'd', label: 'Delete', hint: 'Delete records permanently' },
]
export const PERM_MODULES: { key: string; label: string; desc: string; area: 'Trading' | 'Fabrication' | 'Projects' | 'Common' }[] = [
  { key: 'crm', label: 'CRM & Sales', desc: 'Leads, customers, quotations, sales orders, invoices', area: 'Trading' },
  { key: 'purchase', label: 'Purchase & Procurement', desc: 'Suppliers, purchase orders, material inward, bills', area: 'Trading' },
  { key: 'inventory', label: 'Inventory & Stock', desc: 'Stock inward / outward / adjustment, transfers, intercompany', area: 'Trading' },
  { key: 'catalog', label: 'Item & Product Master', desc: 'Items, categories, pipe sizes, thickness, brands', area: 'Fabrication' },
  { key: 'fab', label: 'Production & Quality', desc: 'Production orders, entries, stages, quality control', area: 'Fabrication' },
  { key: 'project', label: 'Projects & Daily Reports', desc: 'Projects, work orders, site reports, allocation, documents', area: 'Projects' },
  { key: 'siteexp', label: 'Site Expenses', desc: 'Advances, expenses, approvals, reimbursements', area: 'Projects' },
  { key: 'studio', label: 'Report Studio', desc: 'Client Excel templates and generated reports', area: 'Common' },
  { key: 'accounts', label: 'Accounting & Finance', desc: 'Payments, bank, journals, ledgers, statements', area: 'Common' },
  { key: 'hr', label: 'HR & Payroll', desc: 'Employees, attendance, leave, payroll, PF/ESIC', area: 'Common' },
  { key: 'reports', label: 'Reports', desc: 'Reports Centre and exports', area: 'Common' },
  { key: 'dash', label: 'Division Dashboards', desc: 'Trading, Fabrication, Project and Finance dashboards', area: 'Common' },
  { key: 'settings', label: 'Settings & Users', desc: 'Companies, users, backup & restore, defaults', area: 'Common' },
]
export const MODULE_KEYS = PERM_MODULES.map((m) => m.key)
/** which stored collection belongs to which permission module */
export const COL_MODULE: Record<string, string> = {
  leads: 'crm', customers: 'crm', followups: 'crm', quotations: 'crm', salesOrders: 'crm', comms: 'crm', invoices: 'crm',
  suppliers: 'purchase', purchaseRequests: 'purchase', purchaseOrders: 'purchase', grns: 'purchase', bills: 'purchase', purchaseReturns: 'purchase',
  stockMoves: 'inventory', transfers: 'inventory', locations: 'inventory', items: 'catalog', categories: 'catalog', pipeAttrs: 'catalog',
  productionOrders: 'fab', productionEntries: 'fab', qcChecks: 'fab',
  projects: 'project', workOrders: 'project', siteReports: 'project', projectDocs: 'project', allocations: 'project',
  advances: 'siteexp', expenses: 'siteexp', reimbursements: 'siteexp',
  accounts: 'accounts', payments: 'accounts', banks: 'accounts', bizExpenses: 'accounts', journals: 'accounts',
  employees: 'hr', departments: 'hr', attendance: 'hr', leaves: 'hr', salary: 'hr', payroll: 'hr', empDocs: 'hr',
  reportTemplates: 'studio', generatedReports: 'studio', companies: 'settings', users: 'settings',
}
/** roles that run (own) a module by default: full rights. Others with access get view-only. */
const OWNERS: Record<string, string[]> = {
  crm: ['Sales Manager'], purchase: ['Purchase Manager'], inventory: ['Store Manager'], catalog: ['Store Manager', 'Fabrication Supervisor'], fab: ['Fabrication Supervisor'],
  project: ['Project Manager'], siteexp: ['Project Manager', 'Accounts Manager'], studio: ['Project Manager'], accounts: ['Accounts Manager'], hr: ['Accounts Manager'],
}
const ALL: Perm = { v: true, a: true, e: true, d: true }, NONE: Perm = { v: false, a: false, e: false, d: false }, VIEW: Perm = { v: true, a: false, e: false, d: false }
export function defaultPerm(role: string, module: string): Perm {
  if (role === 'Super Admin') return ALL
  const base = ROLE_MODULES[role] || []
  const hasView = module === 'catalog' ? ['inventory', 'fab', 'purchase', 'project'].some((m) => base.includes(m)) : base.includes(module)
  if (!hasView) return NONE
  if (role === 'Company Admin') return ALL
  return (OWNERS[module] || []).includes(role) ? ALL : VIEW
}
const overrides = () => (db.get('rolePerms', 'perms')?.roles || {}) as Record<string, Record<string, string>>
export function effective(role: string, module: string): Perm {
  if (role === 'Super Admin') return ALL
  if (role === 'Site Engineer') return module === 'mobile' ? ALL : NONE
  const o = overrides()[role]?.[module]
  if (o !== undefined) return { v: o.includes('v'), a: o.includes('a'), e: o.includes('e'), d: o.includes('d') }
  return defaultPerm(role, module)
}
export const isCustom = (role: string, module: string) => overrides()[role]?.[module] !== undefined
export const can = (role: string, module: string, action: Action) => effective(role, module)[action]
export const canAny = (role: string, modules: string[], action: Action) => modules.some((m) => can(role, m, action))
export function roleMods(role: string): string[] {
  if (role === 'Site Engineer') return ['mobile']
  return ['home', ...MODULE_KEYS.filter((m) => effective(role, m).v)]
}
export function setPerm(role: string, module: string, p: Perm) {
  const cur = db.get('rolePerms', 'perms'); const roles = { ...(cur?.roles || {}) }
  const next = { ...p, v: p.v || p.a || p.e || p.d }
  const code = (next.v ? 'v' : '') + (next.a ? 'a' : '') + (next.e ? 'e' : '') + (next.d ? 'd' : '')
  const d = defaultPerm(role, module); const same = d.v === next.v && d.a === next.a && d.e === next.e && d.d === next.d
  roles[role] = { ...(roles[role] || {}) }
  if (same) delete roles[role][module]; else roles[role][module] = code
  cur ? db.update('rolePerms', 'perms', { roles }) : db.insert('rolePerms', { id: 'perms', roles })
}
export function resetRole(role: string) { const cur = db.get('rolePerms', 'perms'); if (!cur) return; const roles = { ...cur.roles }; delete roles[role]; db.update('rolePerms', 'perms', { roles }) }
export const roleLevel = (p: Perm) => (!p.v ? 'None' : p.a && p.e && p.d ? 'Full' : p.a || p.e || p.d ? 'Partial' : 'View')
/** Hook: permissions of the signed-in user for a module (re-renders when permissions change). */
export function usePerm(module: string | string[]): Perm {
  const app = useApp(); const mods = Array.isArray(module) ? module : [module]
  const ps = mods.map((m) => effective(app.role, m))
  return { v: ps.some((p) => p.v), a: ps.some((p) => p.a), e: ps.some((p) => p.e), d: ps.some((p) => p.d) }
}
export { ROLES }
