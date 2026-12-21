import type { ReactNode } from 'react'
import { Camera, Clock, History, ClipboardList, Receipt } from 'lucide-react'
import { isHiddenPath } from '../lib/features'
import { ListChecks, Gauge, Database, Banknote, BarChart3, Boxes, Building2, ClipboardCheck, Factory, FileSpreadsheet, FolderOpen, HardHat, Home, LayoutDashboard, Layers, Package, Settings, ShieldCheck, ShoppingCart, TrendingUp, Users, Wallet, Wrench } from 'lucide-react'

export type NavItem = { path: string; label: string; roles?: string[] }
export type NavGroup = { id: string; label: string; icon: ReactNode; modules: string[]; path?: string; items?: NavItem[]; roles?: string[] }
export type NavSection = { id: 'trading' | 'fabrication' | 'projects' | 'common' | 'settings' | 'mywork'; label: string; short: string; tagline: string; icon: ReactNode; c1: string; c2: string; groups: NavGroup[] }

const T = ['Super Admin', 'Company Admin', 'Accounts Manager', 'Purchase Manager', 'Sales Manager', 'Store Manager']
const F = ['Super Admin', 'Company Admin', 'Fabrication Supervisor', 'Store Manager']
const P = ['Super Admin', 'Company Admin', 'Project Manager']
export const DIV_COLORS = { trading: ['#2850DD', '#1E3A8A'], fabrication: ['#D97706', '#9A3412'], projects: ['#0D9488', '#115E59'], common: ['#6D28D9', '#4C1D95'], settings: ['#475569', '#1E293B'], mywork: ['#0D9488', '#115E59'] } as const

const FULL_NAV: NavSection[] = [
  { id: 'mywork', label: 'My Work', short: 'My Work', tagline: 'Daily work, expenses & attendance', icon: <HardHat size={18} />, c1: '#0D9488', c2: '#115E59', groups: [
    { id: 'm-report', label: 'Daily Work Entry', icon: <ClipboardList size={16} />, modules: ['mobile'], path: '/m/report' },
    { id: 'm-expense', label: 'Add Expense', icon: <Receipt size={16} />, modules: ['mobile'], path: '/m/expense' },
    { id: 'm-att', label: 'Attendance', icon: <Clock size={16} />, modules: ['mobile'], path: '/m/attendance' },
    { id: 'm-proj', label: 'My Projects', icon: <HardHat size={16} />, modules: ['mobile'], path: '/m/projects' },
  ] },
  { id: 'trading', label: 'Trading Management', short: 'Trading', tagline: 'Purchase, sales & stock', icon: <TrendingUp size={18} />, c1: '#2850DD', c2: '#1E3A8A', groups: [
    { id: 't-dash', label: 'Trading Dashboard', icon: <LayoutDashboard size={16} />, modules: ['dash'], path: '/trading/dashboard', roles: T },
    { id: 't-crm', label: 'CRM & Sales', icon: <TrendingUp size={16} />, modules: ['crm'], items: [{ path: '/trading/crm/leads', label: 'CRM & Leads' }, { path: '/trading/crm/customers', label: 'Customers' }, { path: '/trading/crm/followups', label: 'Follow-ups' }, { path: '/trading/crm/quotations', label: 'Quotations' }, { path: '/trading/crm/sales-orders', label: 'Sales Orders' }, { path: '/trading/crm/invoices', label: 'Sales Invoices' }, { path: '/trading/crm/communication', label: 'Customer Communication' }] },
    { id: 't-purchase', label: 'Purchase & Procurement', icon: <ShoppingCart size={16} />, modules: ['purchase'], items: [{ path: '/trading/purchase/suppliers', label: 'Suppliers' }, { path: '/trading/purchase/requests', label: 'Purchase Requests' }, { path: '/trading/purchase/orders', label: 'Purchase Orders' }, { path: '/trading/purchase/inward', label: 'Material Inward' }, { path: '/trading/purchase/bills', label: 'Purchase Bills' }, { path: '/trading/purchase/returns', label: 'Purchase Returns' }] },
    { id: 't-inv', label: 'Inventory & Stock', icon: <Boxes size={16} />, modules: ['inventory'], items: [{ path: '/trading/inventory/overview', label: 'Stock Overview' }, { path: '/trading/inventory/inward', label: 'Stock Inward' }, { path: '/trading/inventory/outward', label: 'Stock Outward' }, { path: '/trading/inventory/transfers', label: 'Stock Transfers' }, { path: '/trading/inventory/intercompany', label: 'Intercompany Transactions' }, { path: '/trading/inventory/adjustment', label: 'Stock Adjustment' }, { path: '/trading/inventory/alerts', label: 'Low Stock Alerts' }, { path: '/trading/inventory/history', label: 'Stock Movement History' }] },
    { id: 't-rep', label: 'Trading Reports', icon: <BarChart3 size={16} />, modules: ['reports', 'crm', 'purchase'], path: '/trading/reports' },
  ] },
  { id: 'fabrication', label: 'Fabrication Management', short: 'Fabrication', tagline: 'Manufacturing & production', icon: <Factory size={18} />, c1: '#D97706', c2: '#9A3412', groups: [
    { id: 'f-dash', label: 'Fabrication Dashboard', icon: <LayoutDashboard size={16} />, modules: ['dash'], path: '/fabrication/dashboard', roles: F },
    { id: 'f-prod', label: 'Product Master', icon: <Package size={16} />, modules: ['catalog'], items: [{ path: '/fabrication/products', label: 'Item & Product Master' }, { path: '/fabrication/categories', label: 'Material Categories' }] },
    { id: 'f-raw', label: 'Raw Material', icon: <Boxes size={16} />, modules: ['catalog'], items: [{ path: '/fabrication/raw-material', label: 'Raw Material Inventory' }, { path: '/fabrication/pipes', label: 'Pipe Inventory' }, { path: '/fabrication/pipe-sizes', label: 'Pipe Size, Thickness & Brand' }, { path: '/fabrication/thickness', label: 'Thickness Management' }, { path: '/fabrication/brands', label: 'Brand / Manufacturer' }] },
    { id: 'f-production', label: 'Production', icon: <Factory size={16} />, modules: ['fab'], items: [{ path: '/fabrication/planning', label: 'Production Planning' }, { path: '/fabrication/orders', label: 'Production Orders' }, { path: '/fabrication/consumption', label: 'Material Consumption' }, { path: '/fabrication/entries', label: 'Production Entries' }, { path: '/fabrication/stages', label: 'Production Stages' }, { path: '/fabrication/completion', label: 'Production Completion' }, { path: '/fabrication/finished', label: 'Finished Goods' }] },
    { id: 'f-qc', label: 'Quality Control', icon: <ShieldCheck size={16} />, modules: ['fab'], path: '/fabrication/quality' },
    { id: 'f-rep', label: 'Fabrication Reports', icon: <BarChart3 size={16} />, modules: ['fab'], items: [{ path: '/fabrication/daily', label: 'Daily Production Report' }, { path: '/fabrication/costing', label: 'Production Costing' }, { path: '/fabrication/reports', label: 'Fabrication Reports' }] },
  ] },
  { id: 'projects', label: 'Project Management', short: 'Projects', tagline: 'Pipelines, sites & daily progress', icon: <HardHat size={18} />, c1: '#0D9488', c2: '#115E59', groups: [
    { id: 'p-dash', label: 'Project Dashboard', icon: <LayoutDashboard size={16} />, modules: ['dash'], path: '/projects/dashboard', roles: P },
    { id: 'p-proj', label: 'Projects', icon: <HardHat size={16} />, modules: ['project'], items: [{ path: '/projects/master', label: 'Project Master' }, { path: '/projects/clients', label: 'Client Management' }, { path: '/projects/planning', label: 'Project Planning' }] },
    { id: 'p-wo', label: 'Work Orders', icon: <ClipboardCheck size={16} />, modules: ['project'], path: '/projects/work-orders' },
    { id: 'p-site', label: 'Site Operations', icon: <Wrench size={16} />, modules: ['project', 'hr'], items: [{ path: '/projects/sites', label: 'Site Management' }, { path: '/projects/engineers', label: 'Engineer Allocation' }, { path: '/projects/progress', label: 'Pipeline Progress' }, { path: '/projects/meters', label: 'Meter-wise Tracking' }, { path: '/projects/materials', label: 'Material Consumption' }] },
    { id: 'p-daily', label: 'Daily Reports', icon: <ClipboardCheck size={16} />, modules: ['project'], path: '/projects/daily' },
    { id: 'p-exp', label: 'Site Expenses', icon: <Wallet size={16} />, modules: ['siteexp'], items: [{ path: '/projects/expenses', label: 'Balances & Ledger' }, { path: '/projects/advances', label: 'Employee Advances' }, { path: '/projects/approvals', label: 'Expense Approvals' }, { path: '/projects/reimbursements', label: 'Reimbursements' }] },
    { id: 'p-rep', label: 'Project Reports', icon: <BarChart3 size={16} />, modules: ['project', 'studio'], items: [{ path: '/projects/profitability', label: 'Project Profitability' }, { path: '/projects/documents', label: 'Project Documents' }, { path: '/common/studio', label: 'Client Excel Reports' }, { path: '/projects/reports', label: 'Project Reports' }] },
  ] },
  { id: 'common', label: 'Common Management', short: 'Common', tagline: 'Shared across all divisions', icon: <Building2 size={18} />, c1: '#6D28D9', c2: '#4C1D95', groups: [
    { id: 'c-acc', label: 'Accounting & Finance', icon: <Banknote size={16} />, modules: ['accounts'], items: [{ path: '/common/accounts/dashboard', label: 'Finance Dashboard', roles: ['Super Admin', 'Company Admin', 'Accounts Manager'] }, { path: '/common/accounts/chart', label: 'Chart of Accounts' }, { path: '/common/accounts/receipts', label: 'Customer Payments' }, { path: '/common/accounts/payments', label: 'Supplier Payments' }, { path: '/common/accounts/bank', label: 'Cash & Bank' }, { path: '/common/accounts/expenses', label: 'Business Expenses' }, { path: '/common/accounts/journal', label: 'Journal Entries' }, { path: '/common/accounts/receivable', label: 'Accounts Receivable' }, { path: '/common/accounts/payable', label: 'Accounts Payable' }, { path: '/common/accounts/pnl', label: 'Profit & Loss' }, { path: '/common/accounts/balance-sheet', label: 'Balance Sheet' }, { path: '/common/accounts/cash-flow', label: 'Cash Flow' }] },
    { id: 'c-hr', label: 'HR & Payroll', icon: <Users size={16} />, modules: ['hr'], items: [{ path: '/common/hr/employees', label: 'Employee Management' }, { path: '/common/hr/departments', label: 'Departments' }, { path: '/common/hr/attendance', label: 'Attendance' }, { path: '/common/hr/leaves', label: 'Leave Management' }, { path: '/common/hr/salary', label: 'Salary Structure' }, { path: '/common/hr/payroll', label: 'Payroll' }, { path: '/common/hr/statutory', label: 'PF & ESIC' }, { path: '/common/hr/documents', label: 'Employee Documents' }] },
    { id: 'c-rep', label: 'Reports & Documents', icon: <FolderOpen size={16} />, modules: ['reports', 'home'], items: [{ path: '/common/reports', label: 'Reports Centre', roles: undefined }, { path: '/common/documents', label: 'Document Management' }, { path: '/common/notifications', label: 'Notifications' }] },
  ] },
  { id: 'settings', label: 'Settings', short: 'Settings', tagline: 'Company, users & data', icon: <Settings size={18} />, c1: '#475569', c2: '#1E293B', groups: [
    { id: 's-org', label: 'Company & Users', icon: <Building2 size={16} />, modules: ['settings'], items: [{ path: '/common/companies', label: 'Company Management' }, { path: '/common/users', label: 'User Management' }, { path: '/common/roles', label: 'Roles & Permissions' }] },
    { id: 's-data', label: 'Backup & Restore', icon: <Database size={16} />, modules: ['settings'], path: '/common/backup' },
    { id: 's-lists', label: 'Dropdown Lists', icon: <ListChecks size={16} />, modules: ['settings'], path: '/common/dropdowns' },
    { id: 's-gen', label: 'General Settings', icon: <Settings size={16} />, modules: ['settings'], path: '/common/settings' },
  ] },
]
/** Navigation actually shown: FULL_NAV minus anything listed in lib/features.ts */
export const NAV: NavSection[] = FULL_NAV.map((sec) => ({ ...sec, groups: sec.groups.filter((g) => !(g.path && isHiddenPath(g.path))).map((g) => (g.items ? { ...g, items: g.items.filter((i) => !isHiddenPath(i.path)) } : g)).filter((g) => g.path || (g.items && g.items.length)) })).filter((sec) => sec.groups.length)
export const HOME_ICON = <Gauge size={20} strokeWidth={2} />
export const ICONS = { Layers }

export type Flat = { path: string; label: string; section: NavSection; group: NavGroup; modules: string[]; roles?: string[] }
export const FLAT: Flat[] = NAV.flatMap((s) => s.groups.flatMap((g) => (g.path ? [{ path: g.path, label: g.label, section: s, group: g, modules: g.modules, roles: g.roles }] : (g.items || []).map((i) => ({ path: i.path, label: i.label, section: s, group: g, modules: g.modules, roles: i.roles || g.roles })))))
export const matchNav = (pathname: string): Flat | undefined => {
  let best: Flat | undefined
  for (const f of FLAT) if ((pathname === f.path || pathname.startsWith(f.path + '/')) && (!best || f.path.length > best.path.length)) best = f
  return best
}
export const canSee = (f: { modules: string[]; roles?: string[] }, role: string, mods: string[]) => f.modules.some((m) => mods.includes(m)) && (!f.roles || f.roles.includes(role))
