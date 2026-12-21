import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation, useParams } from 'react-router-dom'
import { lazy, Suspense, useEffect, type ReactElement } from 'react'
import { useApp, homeFor } from './lib/domain'
import { roleMods } from './lib/perms'
import { setRouter } from './router'
import { getSession, setSession } from './lib/store'
import { Overlays } from './components/ui'
import { PayHost } from './pages/common'
import Shell from './layout/Shell'
import { FLAT, matchNav, canSee } from './layout/nav'
import Login from './pages/Login'
import Home from './pages/home'
import { FabricationDashboard, FinanceDashboard, GroupDashboard, ProjectDashboard, TradingDashboard } from './pages/dashboards'
import { Comms, Customers, Followups, Invoices, Leads, Quotations, SalesOrders } from './pages/crm'
import { MaterialInward, PurchaseBills, PurchaseOrders, PurchaseRequests, PurchaseReturns, Suppliers } from './pages/purchase'
import { Categories, IntercompanyTransfers, Items, LowStockAlerts, MovementHistory, PipeInventory, StockAdjustment, StockInward, StockOutward, StockOverview, StockTransfer } from './pages/inventory'
import { DailyProduction, FabricationStages, MaterialPlanning, ProductionCompletion, ProductionCosting, ProductionEntries, ProductionOrders } from './pages/fabrication'
import { AttrManager, PipeAttributes, FabMaterialConsumption, QualityControl } from './pages/fabrication2'
import { DailySiteProgress, MaterialConsumption, ProjectDetail, ProjectWorkOrders, ProjectsList } from './pages/projects'
import { ClientManagement, PipelineTracking, ProjectDocuments, ProjectPlanning, Profitability, SiteManagement } from './pages/projects2'
import { Advances, Reimbursements, SiteExpenses, SiteOverview } from './pages/siteexp'
import { BusinessExpenses, CashBank, ChartOfAccounts, CustomerPayments, Journal, Outstanding, Statement, SupplierPayments } from './pages/accounting'
import { Allocation, Attendance, Departments, EmployeeDocs, Employees, Leaves, Payroll, SalaryStructure, Statutory } from './pages/hr'
import { BackupRestore, Companies, DropdownLists, RolesPermissions, UsersPage } from './pages/settings'
import { Documents, GeneralSettings, Notifications } from './pages/common2'
import { MobileAttendance, MobileHome, MobileMore, MobileProject, MobileProjects, MobileReportPage, MobileExpensePage } from './pages/mobile'
const ReportStudio = lazy(() => import('./pages/studio'))
const Reports = lazy(() => import('./pages/reports'))
const L = (el: ReactElement) => <Suspense fallback={<div className="skeleton h-64" />}>{el}</Suspense>

function Guard() {
  const app = useApp(); const loc = useLocation()
  if (!app.user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  const mods = roleMods(app.role); const home = homeFor(app.role); const p = loc.pathname
  if (app.role === 'Site Engineer') return p.startsWith('/m') ? <Outlet /> : <Navigate to="/m" replace />
  if (p.startsWith('/m')) return <Navigate to={home} replace />
  if (p === '/home' || p === '/') return <Outlet />
  if (p === '/home/group') return app.canAll || ['Super Admin', 'Company Admin', 'Accounts Manager'].includes(app.role) ? <Outlet /> : <Navigate to={home} replace />
  const f = matchNav(p)
  const ok = FLAT.filter((x) => x.path === f?.path).some((x) => canSee(x, app.role, mods))
  return f && ok ? <Outlet /> : <Navigate to={home} replace />
}
function EngineerFrame() { return <Outlet /> }
function Login_() {
  // opening /login always shows the sign-in page; an active session is signed out so another user can log in
  useEffect(() => { if (getSession().userId) setSession({ userId: null }) }, [])
  return <Login />
}
function Root() { return <><Outlet /><Overlays /><PayHost /></> }
const OldProject = () => { const { id } = useParams(); return <Navigate to={`/projects/master/${id}`} replace /> }
const R = (from: string, to: string) => ({ path: from, element: <Navigate to={to} replace /> })

const OLD = [
  R('/dashboard/group', '/home/group'), R('/dashboard/trading', '/trading/dashboard'), R('/dashboard/fabrication', '/fabrication/dashboard'), R('/dashboard/project', '/projects/dashboard'), R('/dashboard/finance', '/common/accounts/dashboard'),
  R('/crm/leads', '/trading/crm/leads'), R('/crm/customers', '/trading/crm/customers'), R('/crm/followups', '/trading/crm/followups'), R('/crm/quotations', '/trading/crm/quotations'), R('/crm/orders', '/trading/crm/sales-orders'), R('/crm/work-orders', '/projects/work-orders'), R('/crm/invoices', '/trading/crm/invoices'), R('/crm/communication', '/trading/crm/communication'),
  ...['suppliers', 'requests', 'orders', 'inward', 'bills', 'returns'].map((x) => R('/purchase/' + x, '/trading/purchase/' + x)),
  ...['overview', 'inward', 'outward', 'adjustment', 'alerts', 'history', 'intercompany'].map((x) => R('/inventory/' + x, '/trading/inventory/' + x)), R('/inventory/transfer', '/trading/inventory/transfers'), R('/inventory/items', '/fabrication/products'), R('/inventory/categories', '/fabrication/categories'),
  R('/projects', '/projects/master'), { path: '/projects/:id', element: <OldProject /> },
  R('/studio', '/common/studio'), R('/reports', '/common/reports'), R('/site-expenses/overview', '/projects/expenses'), R('/site-expenses/advances', '/projects/advances'), R('/site-expenses/expenses', '/projects/approvals'), R('/site-expenses/reimbursements', '/projects/reimbursements'),
  ...['chart', 'receipts', 'payments', 'bank', 'expenses', 'journal', 'receivable', 'payable', 'pnl', 'balance-sheet', 'cash-flow'].map((x) => R('/accounts/' + x, '/common/accounts/' + x)),
  ...['employees', 'departments', 'attendance', 'leaves', 'salary', 'payroll', 'statutory', 'documents'].map((x) => R('/hr/' + x, '/common/hr/' + x)), R('/hr/allocation', '/projects/engineers'), R('/hr/advances', '/projects/advances'),
  R('/settings/backup', '/common/backup'), R('/settings/companies', '/common/companies'), R('/settings/users', '/common/users'),

]

const router = createBrowserRouter([
  { element: <Root />, children: [
    { path: '/login', element: <Login_ /> },
    ...OLD,
    { element: <Guard />, children: [
      { path: '/', element: <Navigate to="/home" replace /> },
      { element: <Shell />, children: [
        { path: '/home', element: <Home /> }, { path: '/home/group', element: <GroupDashboard /> },
        // ---------------- Trading
        { path: '/trading/dashboard', element: <TradingDashboard /> },
        { path: '/trading/crm/leads', element: <Leads /> }, { path: '/trading/crm/customers', element: <Customers /> }, { path: '/trading/crm/followups', element: <Followups /> }, { path: '/trading/crm/quotations', element: <Quotations /> }, { path: '/trading/crm/sales-orders', element: <SalesOrders /> }, { path: '/trading/crm/invoices', element: <Invoices /> }, { path: '/trading/crm/communication', element: <Comms /> },
        { path: '/trading/purchase/suppliers', element: <Suppliers /> }, { path: '/trading/purchase/requests', element: <PurchaseRequests /> }, { path: '/trading/purchase/orders', element: <PurchaseOrders /> }, { path: '/trading/purchase/inward', element: <MaterialInward /> }, { path: '/trading/purchase/bills', element: <PurchaseBills /> }, { path: '/trading/purchase/returns', element: <PurchaseReturns /> },
        { path: '/trading/inventory/overview', element: <StockOverview /> }, { path: '/trading/inventory/inward', element: <StockInward /> }, { path: '/trading/inventory/outward', element: <StockOutward /> }, { path: '/trading/inventory/transfers', element: <StockTransfer /> }, { path: '/trading/inventory/intercompany', element: <IntercompanyTransfers /> }, { path: '/trading/inventory/adjustment', element: <StockAdjustment /> }, { path: '/trading/inventory/alerts', element: <LowStockAlerts /> }, { path: '/trading/inventory/history', element: <MovementHistory /> },
        { path: '/trading/reports', element: L(<Reports only={['purchase', 'sales', 'out', 'stock']} title="Trading Reports" sub="Purchase, sales, outstanding and stock reports" />) },
        // ---------------- Fabrication
        { path: '/fabrication/dashboard', element: <FabricationDashboard /> },
        { path: '/fabrication/products', element: <Items /> }, { path: '/fabrication/categories', element: <Categories /> },
        { path: '/fabrication/raw-material', element: <StockOverview mode="raw" title="Raw Material Inventory" sub="Pipes, fittings, flanges and consumables available for production" /> }, { path: '/fabrication/pipes', element: <PipeInventory /> }, { path: '/fabrication/pipe-sizes', element: <PipeAttributes /> }, { path: '/fabrication/thickness', element: <AttrManager attr="thickness" /> }, { path: '/fabrication/brands', element: <AttrManager attr="brand" /> },
        { path: '/fabrication/planning', element: <MaterialPlanning /> }, { path: '/fabrication/orders', element: <ProductionOrders /> }, { path: '/fabrication/consumption', element: <FabMaterialConsumption /> }, { path: '/fabrication/entries', element: <ProductionEntries /> }, { path: '/fabrication/stages', element: <FabricationStages /> }, { path: '/fabrication/completion', element: <ProductionCompletion /> }, { path: '/fabrication/finished', element: <StockOverview mode="finished" title="Finished Goods" sub="Fabricated products ready for dispatch or sale" /> },
        { path: '/fabrication/quality', element: <QualityControl /> },
        { path: '/fabrication/daily', element: <DailyProduction /> }, { path: '/fabrication/costing', element: <ProductionCosting /> }, { path: '/fabrication/reports', element: L(<Reports only={['prod', 'stock']} title="Fabrication Reports" sub="Production output and pipe size-wise stock" />) },
        // ---------------- Projects
        { path: '/projects/dashboard', element: <ProjectDashboard /> },
        { path: '/projects/master', element: <ProjectsList /> }, { path: '/projects/master/:id', element: <ProjectDetail /> }, { path: '/projects/clients', element: <ClientManagement /> }, { path: '/projects/planning', element: <ProjectPlanning /> },
        { path: '/projects/work-orders', element: <ProjectWorkOrders /> },
        { path: '/projects/sites', element: <SiteManagement /> }, { path: '/projects/engineers', element: <Allocation /> }, { path: '/projects/progress', element: <PipelineTracking mode="progress" /> }, { path: '/projects/meters', element: <PipelineTracking mode="meters" /> }, { path: '/projects/materials', element: <MaterialConsumption /> },
        { path: '/projects/daily', element: <DailySiteProgress /> },
        { path: '/projects/expenses', element: <SiteOverview /> }, { path: '/projects/advances', element: <Advances /> }, { path: '/projects/approvals', element: <SiteExpenses /> }, { path: '/projects/reimbursements', element: <Reimbursements /> },
        { path: '/projects/profitability', element: <Profitability /> }, { path: '/projects/documents', element: <ProjectDocuments /> }, { path: '/projects/reports', element: L(<Reports only={['proj', 'daily', 'wo', 'exp']} title="Project Reports" sub="Progress, daily site, work order and expense reports" />) },
        // ---------------- Common
        { path: '/common/accounts/dashboard', element: <FinanceDashboard /> }, { path: '/common/accounts/chart', element: <ChartOfAccounts /> }, { path: '/common/accounts/receipts', element: <CustomerPayments /> }, { path: '/common/accounts/payments', element: <SupplierPayments /> }, { path: '/common/accounts/bank', element: <CashBank /> }, { path: '/common/accounts/expenses', element: <BusinessExpenses /> }, { path: '/common/accounts/journal', element: <Journal /> }, { path: '/common/accounts/receivable', element: <Outstanding kind="receivable" /> }, { path: '/common/accounts/payable', element: <Outstanding kind="payable" /> }, { path: '/common/accounts/pnl', element: <Statement kind="pnl" /> }, { path: '/common/accounts/balance-sheet', element: <Statement kind="bs" /> }, { path: '/common/accounts/cash-flow', element: <Statement kind="cf" /> },
        { path: '/common/hr/employees', element: <Employees /> }, { path: '/common/hr/departments', element: <Departments /> }, { path: '/common/hr/attendance', element: <Attendance /> }, { path: '/common/hr/leaves', element: <Leaves /> }, { path: '/common/hr/salary', element: <SalaryStructure /> }, { path: '/common/hr/payroll', element: <Payroll /> }, { path: '/common/hr/statutory', element: <Statutory /> }, { path: '/common/hr/documents', element: <EmployeeDocs /> },
        { path: '/common/studio', element: L(<ReportStudio />) }, { path: '/common/reports', element: L(<Reports />) }, { path: '/common/documents', element: <Documents /> }, { path: '/common/notifications', element: <Notifications /> },
        { path: '/common/companies', element: <Companies /> }, { path: '/common/users', element: <UsersPage /> }, { path: '/common/roles', element: <RolesPermissions /> }, { path: '/common/dropdowns', element: <DropdownLists /> },
        { element: <EngineerFrame />, children: [
          { path: '/m', element: <MobileHome /> }, { path: '/m/projects', element: <MobileProjects /> }, { path: '/m/projects/:id', element: <MobileProject /> }, { path: '/m/report', element: <MobileReportPage /> }, { path: '/m/expense', element: <MobileExpensePage /> }, { path: '/m/bill', element: <Navigate to="/m/expense?new=bill" replace /> }, { path: '/m/attendance', element: <MobileAttendance /> }, { path: '/m/history', element: <Navigate to="/m/report" replace /> }, { path: '/m/more', element: <MobileMore /> },
        ] }, { path: '/common/backup', element: <BackupRestore /> }, { path: '/common/settings', element: <GeneralSettings /> },
      ] },
    ] },
    { path: '*', element: <Navigate to="/" replace /> },
  ] },
])
setRouter(router)
export default function App() { useEffect(() => { document.title = 'NEXORA ERP — Complete Business Management System' }, []); return <RouterProvider router={router} /> }
