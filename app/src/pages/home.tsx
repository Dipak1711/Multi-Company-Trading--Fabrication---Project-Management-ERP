import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AlertTriangle, ArrowDownLeft as ArrowDownLeft2, ArrowRight, Banknote, Boxes, Factory, HardHat, IndianRupee, Lock, Package, Ruler, ShoppingCart, TrendingUp, Truck, Users, Wallet, Layers, BarChart3, Building2, CalendarDays, CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck, FileText, UserPlus } from 'lucide-react'
import { useApp, stockByItem, projectStats, woStats, lowStock, payState } from '../lib/domain'
import { roleMods } from '../lib/perms'
import { ledger, monthly } from '../lib/finance'
import { useAlerts } from '../lib/alerts'
import { db, setSession, toast } from '../lib/store'
import { cn, groupBy, money, moneyShort, monthLabel, num, sum } from '../lib/utils'
import { Card, CardHeader, CountUp, Progress, Reveal, StatCard } from '../components/ui'
import { AreaTrend, Bars, PALETTE } from '../components/charts'
import { NAV, canSee } from '../layout/nav'

export function useDivisionStats() {
  const app = useApp(); const ids = app.isAll ? app.allowed.map((c) => c.id) : [app.cid]
  return useMemo(() => {
    const L = ledger(ids, {}, ids.length > 1)
    const moves = db.all('stockMoves').filter((m) => ids.includes(m.companyId)); const sb = stockByItem(moves)
    const items = db.all('items'); const catName = (i: any) => db.get('categories', i.categoryId)?.name
    const finished = items.filter((i) => catName(i) === 'Fabricated Products'); const pipes = items.filter((i) => i.isPipe)
    const entries = db.all('productionEntries').filter((e) => ids.includes(e.companyId)); const orders = db.all('productionOrders').filter((o) => ids.includes(o.companyId))
    const projects = db.all('projects').filter((p) => ids.includes(p.companyId)); const wos = db.all('workOrders').filter((w) => ids.includes(w.companyId)); const reports = db.all('siteReports').filter((r) => ids.includes(r.companyId))
    const total = sum(wos, (w) => w.contractedQty), done = sum(wos, (w) => woStats(w, reports).done)
    const siteExp = sum(db.all('expenses').filter((e) => ids.includes(e.companyId) && e.status !== 'Rejected'), (e) => e.amount)
    const nonProjCust = db.all('customers').filter((c) => ids.includes(c.companyId) && c.type !== 'Project / Govt')
    return {
      ids, L, trading: { sales: L.sales, purchases: L.purchases, customers: nonProjCust.length, suppliers: db.all('suppliers').filter((s) => ids.includes(s.companyId)).length, stock: sum(items, (i) => (sb[i.id] || 0) * i.purchaseRate), receivable: L.receivable },
      fab: { open: orders.filter((o) => o.status !== 'Completed').length, orders: orders.length, produced: sum(entries, (e) => e.producedQty), pipePcs: sum(pipes, (i) => sb[i.id] || 0), finishedVal: sum(finished, (i) => (sb[i.id] || 0) * i.purchaseRate), finishedQty: sum(finished, (i) => sb[i.id] || 0), planned: sum(orders, (o) => o.qty) },
      proj: { active: projects.filter((p) => p.status === 'Active').length, wos: wos.length, total, done, pct: total ? Math.round((done / total) * 100) : 0, siteExp, pending: Math.max(0, total - done) },
    }
  }, [app.d, app.cid])
}


import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { Tabs } from '../components/ui'
import { Donut } from '../components/charts'
import { fmtDate, today } from '../lib/utils'
import { FilePlus2, ArrowLeftRight, ClipboardList, Receipt as ReceiptIcon, TrendingDown, ArrowUpRight, Activity } from 'lucide-react'

export const Spark = ({ data, color }: { data: number[]; color: string }) => (
  <div className="h-9 w-full"><ResponsiveContainer><AreaChart data={data.map((v, i) => ({ v, i }))} margin={{ top: 2, bottom: 0, left: 0, right: 0 }}><defs><linearGradient id={'sp' + color.slice(1)} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.35} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs><Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#sp${color.slice(1)})`} dot={false} isAnimationActive /></AreaChart></ResponsiveContainer></div>
)
const delta = (arr: number[]) => { const a = arr[arr.length - 1] || 0, b = arr[arr.length - 2] || 0; return b ? Math.round(((a - b) / b) * 100) : 0 }

/* ===================================================================== helpers */
const D = (x: string) => new Date(x + 'T00:00:00Z')
const iso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (x: string, n: number) => { const d = D(x); d.setUTCDate(d.getUTCDate() + n); return iso(d) }
const diffDays = (x: string, y: string) => Math.round((D(y).getTime() - D(x).getTime()) / 864e5)
const inR = (d: string | undefined, r: { from: string; to: string }) => !!d && d >= r.from && d <= r.to
const fyStartOf = (t: string) => { const y = +t.slice(0, 4), m = +t.slice(5, 7); return m >= 4 ? y : y - 1 }
type Preset = 'fy' | 'quarter' | 'month'
function rangeFor(fy: number, preset: Preset) {
  const full = { from: `${fy}-04-01`, to: `${fy + 1}-03-31` }; const t = today()
  if (preset === 'fy') return full
  const ref = t < full.from ? full.from : t > full.to ? full.to : t; const y = +ref.slice(0, 4), m = +ref.slice(5, 7)
  if (preset === 'month') return { from: `${ref.slice(0, 7)}-01`, to: iso(new Date(Date.UTC(y, m, 0))) }
  const qs = [4, 7, 10, 1].filter((q) => q <= m).pop() || 1
  return { from: `${y}-${String(qs).padStart(2, '0')}-01`, to: iso(new Date(Date.UTC(y, qs + 2, 0))) }
}
const prevOf = (r: { from: string; to: string }) => { const n = diffDays(r.from, r.to) + 1; return { from: addDays(r.from, -n), to: addDays(r.from, -1) } }
const monthsIn = (r: { from: string; to: string }) => { const out: string[] = []; const end = r.to < today() ? r.to : today(); let y = +r.from.slice(0, 4), m = +r.from.slice(5, 7); while (`${y}-${String(m).padStart(2, '0')}` <= end.slice(0, 7) && out.length < 14) { out.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++ } } return out }
const pctChange = (cur: number, prev: number) => (prev && isFinite(prev) ? Math.round(((cur - prev) / Math.abs(prev)) * 100) : null)
const ST_DONE = ['Delivered', 'Completed', 'Cancelled', 'Closed', 'Received', 'Rejected', 'Accepted', 'Expired', 'Converted']
function Delta({ v, invert }: { v: number | null; invert?: boolean }) {
  if (v === null) return null
  const good = invert ? v <= 0 : v >= 0
  return <span className={cn('inline-flex items-center gap-0.5 text-[11.5px] font-bold px-1.5 py-0.5 rounded-full', good ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700')}>{v >= 0 ? <ArrowUpRight size={12} /> : <TrendingDown size={12} />}{Math.abs(v)}%</span>
}
const NoData = ({ text = 'No records in this period' }: { text?: string }) => <div className="grid place-items-center text-center py-10 text-sm text-muted"><span className="size-10 rounded-full bg-slate-100 text-slate-400 grid place-items-center mb-2"><BarChart3 size={18} /></span>{text}</div>
const COL = { trading: ['#2850DD', '#EEF2FF'], fabrication: ['#D97706', '#FFF7E6'], projects: ['#0D9488', '#E6F7F5'] } as Record<string, string[]>

/* ===================================================================== dashboard (overview) */
export default function Home() {
  const app = useApp(); const mods = roleMods(app.role); const can = (...m: string[]) => m.some((x) => mods.includes(x))
  const ids = app.isAll ? app.allowed.map((c) => c.id) : [app.cid]; const multi = ids.length > 1; const t0 = today()
  const fyNow = fyStartOf(t0); const [fy, setFy] = useState(fyNow); const [preset, setPreset] = useState<Preset>('fy'); 
  const range = useMemo(() => rangeFor(fy, preset), [fy, preset]); const prev = useMemo(() => prevOf(range), [range])
  const hour = new Date().getHours(); const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const fyLabel = `FY ${fy}-${String(fy + 1).slice(2)}`

  const X = useMemo(() => {
    const sc = (col: string) => app.scoped(col)
    const L = ledger(ids, range, multi); const P = ledger(ids, prev, multi)
    const moves = db.all('stockMoves').filter((m) => ids.includes(m.companyId)); const sb = stockByItem(moves)
    const items = db.all('items'); const catName = (i: any) => db.get('categories', i.categoryId)?.name
    const invs = sc('invoices'); const tradeInvs = invs.filter((i) => !i.projectId && !i.intercompany)
    const so = sc('salesOrders'), po = sc('purchaseOrders'), orders = sc('productionOrders'), entries = sc('productionEntries'), reports = sc('siteReports'), wos = sc('workOrders'), projects = sc('projects')
    const finished = items.filter((i) => catName(i) === 'Fabricated Products'); void finished; void sb
    const entR = entries.filter((e) => inR(e.date, range)); const activeProj = projects.filter((p) => p.status === 'Active')
    const contracted = sum(wos, (w) => w.contractedQty), done = sum(wos, (w) => woStats(w, reports).done)
    const producedBy = (id: string) => sum(entries.filter((e) => e.orderId === id), (e) => e.producedQty)
    const trading = { sales: L.sales, purchases: L.purchases, activeSO: so.filter((s) => !ST_DONE.includes(s.status)).length, pendingPO: po.filter((p) => !ST_DONE.includes(p.status)).length, outstanding: sum(tradeInvs, (i) => payState(i).bal) }
    const fab = { produced: sum(entR, (e) => e.producedQty), active: orders.filter((o) => o.status === 'In Progress').length, pending: sum(orders.filter((o) => o.status !== 'Completed'), (o) => Math.max(0, o.qty - producedBy(o.id))), consumed: sum(entR, (e) => e.rawConsumed) }
    const proj = { active: activeProj.length, wos: wos.length, contracted, done }
    const companies = app.allowed.map((c) => ({ c, l: ledger([c.id], range, false) }))
    const series = monthsIn(range).map((m) => { const k = (d?: string) => d?.slice(0, 7) === m
      return { name: monthLabel(m), sales: sum(invs.filter((i) => k(i.date) && (!multi || !i.intercompany)), (i) => i.subtotal), purchases: sum(sc('bills').filter((b) => k(b.date) && (!multi || !b.intercompany)), (b) => b.subtotal), recv: sum(invs.filter((i) => k(i.date)), (i) => payState(i).bal), pay: sum(sc('bills').filter((b) => k(b.date)), (b) => payState(b).bal) } }).map((r) => ({ ...r, net: r.sales - r.purchases }))
    const projRows = projects.map((p) => { const w = wos.filter((x) => x.projectId === p.id); const q = sum(w, (x) => x.contractedQty); const d = sum(w, (x) => woStats(x, reports).done); return { p, pct: q ? Math.min(100, Math.round((d / q) * 1000) / 10) : 0 } })
      .sort((a, b) => (a.p.status === 'Active' ? 0 : 1) - (b.p.status === 'Active' ? 0 : 1) || b.pct - a.pct)
    const low = lowStock(app.isAll ? 'all' : app.cid)
    const noReportToday = activeProj.filter((p) => !reports.some((r) => r.projectId === p.id && r.date === t0))
    const notStarted = wos.filter((w) => w.status !== 'Completed' && !reports.some((r) => r.woId === w.id))
    const alerts = [
      { id: 'pr', mod: ['purchase'], n: sc('purchaseRequests').filter((r) => r.status === 'Pending').length, text: 'Purchase requests awaiting approval', to: '/trading/purchase/requests', tone: 'bg-amber-500' },
      { id: 'qt', mod: ['crm'], n: sc('quotations').filter((q) => !ST_DONE.includes(q.status)).length, text: 'Quotations awaiting customer decision', to: '/trading/crm/quotations', tone: 'bg-amber-500' },
      { id: 'ex', mod: ['siteexp', 'project'], n: sc('expenses').filter((e) => e.status === 'Pending').length, text: 'Site expenses awaiting approval', to: '/projects/approvals', tone: 'bg-amber-500' },
      { id: 'sr', mod: ['project'], n: noReportToday.length, text: 'Active projects with no site report today', to: '/projects/daily', tone: 'bg-brand-500' },
      { id: 'ls', mod: ['inventory'], n: low.length, text: 'Items at or below reorder level', to: '/trading/inventory/alerts', tone: 'bg-rose-500' },
      { id: 'pd', mod: ['fab'], n: orders.filter((o) => o.status !== 'Completed' && o.dueDate < t0).length, text: 'Production orders past due date', to: '/fabrication/orders', tone: 'bg-rose-500' },
      { id: 'od', mod: ['accounts'], n: invs.filter((i) => payState(i).label === 'Overdue').length, text: 'Customer invoices overdue', to: '/common/accounts/receivable', tone: 'bg-rose-500' },
      { id: 'ob', mod: ['accounts'], n: sc('bills').filter((b) => payState(b).label === 'Overdue').length, text: 'Supplier bills overdue', to: '/common/accounts/payable', tone: 'bg-rose-500' },
      { id: 'wo', mod: ['project'], n: notStarted.length, text: 'Work orders with no progress reported', to: '/projects/work-orders', tone: 'bg-amber-500' },
    ].filter((a) => a.n > 0 && can(...a.mod))
    return { L, P, trading, fab, proj, companies, series, projRows, alerts }
  }, [app.d, app.cid, range])

  const L = X.L, P = X.P
  const kpis = [
    { label: 'Total revenue', v: L.revenue, p: P.revenue, icon: IndianRupee, color: '#14B8A6', sp: 'sales', to: '/common/accounts/pnl', mod: ['accounts'], note: 'Sales + billing' },
    { label: 'Net profit', v: L.net, p: P.net, icon: Activity, color: L.net >= 0 ? '#10B981' : '#E5484D', sp: 'net', to: '/common/accounts/pnl', mod: ['accounts'], note: L.revenue ? `${Math.round((L.net / L.revenue) * 100)}% margin` : 'After all costs' },
    { label: 'Accounts receivable', v: L.receivable, icon: Wallet, color: '#8B5CF6', sp: 'recv', to: '/common/accounts/receivable', mod: ['accounts'], note: 'From customers' },
    { label: 'Accounts payable', v: L.payable, icon: Banknote, color: '#E5484D', sp: 'pay', to: '/common/accounts/payable', mod: ['accounts', 'purchase'], note: 'To suppliers' },
    { label: 'Total sales', v: L.sales, p: P.sales, icon: TrendingUp, color: '#2850DD', sp: 'sales', to: '/trading/crm/invoices', mod: ['crm'], note: 'Trading & fabrication invoices' },
    { label: 'Total purchases', v: L.purchases, p: P.purchases, icon: ShoppingCart, color: '#C9A24B', sp: 'purchases', to: '/trading/purchase/bills', mod: ['purchase'], note: 'Supplier bills', invert: true },
  ].filter((k) => can(...k.mod)).slice(0, 4)
  const divCards = [
    { id: 'trading', show: can('crm', 'purchase', 'inventory'), to: '/trading/dashboard', icon: TrendingUp, title: 'Trading', blurb: 'Purchase, sales & stock', rows: [['Total sales', moneyShort(X.trading.sales), '/trading/crm/invoices'], ['Total purchase', moneyShort(X.trading.purchases), '/trading/purchase/bills'], ['Active sales orders', X.trading.activeSO, '/trading/crm/sales-orders'], ['Pending purchase orders', X.trading.pendingPO, '/trading/purchase/orders']] },
    { id: 'fabrication', show: can('fab'), to: '/fabrication/dashboard', icon: Factory, title: 'Fabrication', blurb: 'Manufacturing & production', rows: [['Total production', num(X.fab.produced) + ' units', '/fabrication/entries'], ['Active production orders', X.fab.active, '/fabrication/orders'], ['Pending production', num(X.fab.pending) + ' units', '/fabrication/orders'], ['Raw material consumed', num(X.fab.consumed) + ' pcs', '/fabrication/entries']] },
    { id: 'projects', show: can('project'), to: '/projects/dashboard', icon: HardHat, title: 'Projects', blurb: 'Pipelines, sites & daily progress', rows: [['Active projects', X.proj.active, '/projects/master'], ['Total work orders', X.proj.wos, '/projects/work-orders'], ['Contracted pipeline', num(X.proj.contracted) + ' m', '/projects/work-orders'], ['Completed', num(X.proj.done) + ' m', '/projects/daily']] },
  ].filter((d) => d.show)
  const quick = [
    { label: 'New customer', to: '/trading/crm/customers?new=1', icon: UserPlus, mod: ['crm'], c: 'trading' }, { label: 'New supplier', to: '/trading/purchase/suppliers?new=1', icon: Building2, mod: ['purchase'], c: 'trading' },
    { label: 'Quotation', to: '/trading/crm/quotations?new=1', icon: FileText, mod: ['crm'], c: 'trading' }, { label: 'Purchase order', to: '/trading/purchase/orders?new=1', icon: ShoppingCart, mod: ['purchase'], c: 'trading' },
    { label: 'Sales order', to: '/trading/crm/sales-orders?new=1', icon: ClipboardList, mod: ['crm'], c: 'trading' }, { label: 'Production', to: '/fabrication/entries?new=1', icon: Factory, mod: ['fab'], c: 'fabrication' },
    { label: 'New project', to: '/projects/master?new=1', icon: HardHat, mod: ['project'], c: 'projects' }, { label: 'Work order', to: '/projects/work-orders?new=1', icon: ClipboardCheck, mod: ['project'], c: 'projects' },
    { label: 'Daily site report', to: '/projects/daily?new=1', icon: Ruler, mod: ['project'], c: 'projects' }, { label: 'Site expense', to: '/projects/approvals?new=1', icon: ReceiptIcon, mod: ['siteexp'], c: 'projects' },
  ].filter((q) => can(...q.mod))
  const sel = 'h-10 pl-3 pr-8 rounded-xl border border-line bg-white text-[13px] font-semibold text-slate-700 outline-none cursor-pointer hover:border-brand-300 appearance-none'
  const hasSales = X.series.some((s) => s.sales > 0 || s.purchases > 0)

  return (
    <div className="pb-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <p className="text-[13px] text-muted font-medium">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {fyLabel}</p>
          <h1 className="font-display font-extrabold text-[26px] sm:text-[30px] leading-tight mt-0.5">{greet}, {app.user?.name.split(' ')[0]}</h1>
          <p className="text-sm text-muted mt-1">Overview of <b className="text-ink font-semibold">{app.isAll ? `all companies (${app.allowed.length})` : app.company?.name}</b></p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative"><CalendarDays size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" /><select value={fy} onChange={(e) => setFy(+e.target.value)} className={cn(sel, '!pl-9')}>{[fyNow, fyNow - 1].map((y) => <option key={y} value={y}>FY {y}-{String(y + 1).slice(2)}</option>)}</select><ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" /></div>
          <Tabs value={preset} onChange={setPreset} tabs={[{ id: 'month', label: 'Month' }, { id: 'quarter', label: 'Quarter' }, { id: 'fy', label: 'Year' }]} />
        </div>
      </motion.div>

      {kpis.length > 0 && <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        {kpis.map((k, i) => { const d = k.p !== undefined ? pctChange(k.v, k.p) : null; const sp = X.series.map((r: any) => r[k.sp]); return (
          <motion.div key={k.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i }}>
            <Link to={k.to} style={{ ['--c' as any]: k.color }} className="group card p-4 sm:p-5 block h-full overflow-hidden relative hover:-translate-y-0.5 hover:shadow-lift transition-all duration-300 after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:bg-[var(--c)] after:scale-x-0 after:origin-left group-hover:after:scale-x-100 hover:after:scale-x-100 after:transition-transform after:duration-300">
              <div className="flex items-start justify-between gap-2"><p className="text-[13px] font-semibold text-slate-500">{k.label}</p><span className="size-9 rounded-xl grid place-items-center shrink-0" style={{ background: k.color + '14', color: k.color }}><k.icon size={17} strokeWidth={2.1} /></span></div>
              <p className="font-display font-extrabold text-[26px] sm:text-[30px] leading-none tracking-tight mt-2 text-ink">{moneyShort(k.v)}</p>
              <div className="flex items-end justify-between gap-3 mt-4">
                <div className="min-w-0 space-y-1.5"><Delta v={d} invert={k.invert} />{d === null && <span className="inline-block h-0" />}<p className="text-[11.5px] text-slate-400 leading-tight">{k.note}</p></div>
                {sp.some((v: number) => v > 0) && <div className="w-[44%] max-w-[120px] shrink-0"><Spark data={sp} color={k.color} /></div>}
              </div>
            </Link>
          </motion.div>) })}
      </div>}

      {quick.length > 0 && <Card className="mb-6 p-5">
        <div className="flex items-center justify-between mb-4"><div><h2 className="font-display font-bold text-[16px] leading-tight">Quick actions</h2><p className="text-xs text-muted mt-0.5">Create a new record in one click</p></div></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {quick.map((q) => { const [c1, bg] = COL[q.c]; return (
            <Link key={q.label} to={q.to} style={{ ['--c' as any]: c1 }} className="group flex items-center gap-3 px-2.5 sm:px-3 min-h-12 py-1.5 rounded-xl border border-line bg-white hover:border-[var(--c)] hover:bg-slate-50/70 hover:shadow-sm transition-all duration-200">
              <span className="size-8 rounded-lg grid place-items-center shrink-0 transition-all duration-200 group-hover:bg-[var(--c)] group-hover:text-white" style={{ background: bg, color: c1 }}><q.icon size={15} /></span>
              <span className="text-[13px] font-medium leading-tight text-slate-700 group-hover:text-ink flex-1 sm:truncate">{q.label}</span>
              <ChevronRight size={14} className="hidden sm:block text-slate-300 group-hover:text-[var(--c)] group-hover:translate-x-0.5 transition-all shrink-0" />
            </Link>) })}
        </div>
      </Card>}

      {divCards.length > 0 && <div className="grid lg:grid-cols-3 gap-4 sm:gap-5 mb-6">
        {divCards.map((d, i) => { const [c1, bg] = COL[d.id]; const sec = NAV.find((n) => n.id === d.id)!; return (
          <motion.div key={d.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i }} className="card overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-lift transition-all duration-300">
            <div className="h-1" style={{ background: `linear-gradient(90deg, ${sec.c1}, ${sec.c2})` }} />
            <div className="p-5 flex flex-col flex-1">
              <div className="flex items-center gap-3"><span className="size-11 rounded-2xl grid place-items-center text-white shadow-lg shrink-0" style={{ background: `linear-gradient(135deg, ${sec.c1}, ${sec.c2})` }}><d.icon size={22} /></span><div className="min-w-0"><h3 className="font-display font-bold text-[17px] leading-tight">{d.title}</h3><p className="text-xs text-muted">{d.blurb}</p></div></div>
              <div className="mt-3 flex-1 divide-y divide-line/70">{d.rows.map(([l, v, to]: any) => <Link key={l} to={to} className="flex items-center justify-between gap-3 py-2.5 text-sm group"><span className="text-slate-500 group-hover:text-ink truncate">{l}</span><b className="shrink-0 tabular-nums">{v}</b></Link>)}</div>
              <Link to={d.to} className="mt-4 h-10 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition hover:opacity-90" style={{ background: bg, color: c1 }}>Open dashboard <ArrowRight size={15} /></Link>
            </div>
          </motion.div>) })}
      </div>}

      <div className="grid xl:grid-cols-3 gap-4 sm:gap-5 mb-6">
        {can('accounts', 'crm', 'purchase') && <Card className="xl:col-span-2"><CardHeader title="Sales vs purchases" subtitle={`${fyLabel} · by month`} icon={<Activity size={18} />} />
          <div className="px-3 sm:px-4 pb-4">{hasSales ? <Bars data={X.series} height={250} series={[{ key: 'sales', label: 'Sales', color: PALETTE[0] }, { key: 'purchases', label: 'Purchases', color: PALETTE[1] }]} /> : <NoData />}</div></Card>}
        {can('accounts') && app.allowed.length > 1 && <Card><CardHeader title="Revenue by company" subtitle={fyLabel} icon={<Building2 size={18} />} />
          <div className="px-4 pb-4">{X.companies.some(({ l }) => l.revenue > 0) ? <Donut height={220} money data={X.companies.filter(({ l }) => l.revenue > 0).map(({ c, l }, i) => ({ name: c.short, value: l.revenue, color: c.color || PALETTE[i] }))} center={{ label: 'Group revenue', value: moneyShort(X.companies.reduce((a, { l }) => a + l.revenue, 0)) }} /> : <NoData />}</div></Card>}
      </div>

      <div className="grid xl:grid-cols-3 gap-4 sm:gap-5 mb-6">
        {can('accounts', 'crm', 'purchase') && <Card className="xl:col-span-2"><CardHeader title="Profit trend" subtitle="Sales minus purchases, by month" icon={<TrendingUp size={18} />} />
          <div className="px-3 sm:px-4 pb-4">{hasSales ? <AreaTrend data={X.series} height={240} series={[{ key: 'net', label: 'Margin', color: '#10B981' }]} /> : <NoData />}</div></Card>}
        <Card><CardHeader title="Needs attention" subtitle={X.alerts.length ? `${X.alerts.length} open` : 'Nothing pending'} icon={<AlertTriangle size={18} />} />
          <div className="px-3 pb-3">{X.alerts.length ? X.alerts.slice(0, 5).map((a: any) => <Link key={a.id} to={a.to} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition"><span className={cn('size-2.5 rounded-full shrink-0', a.tone)} /><span className="flex-1 text-sm leading-snug">{a.text}</span><span className="min-w-7 h-7 px-2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold grid place-items-center">{a.n}</span></Link>) : <div className="text-center py-8"><span className="mx-auto size-12 rounded-full bg-emerald-50 text-emerald-600 grid place-items-center"><CheckCircle2 size={24} /></span><p className="text-sm font-semibold mt-3">All clear</p></div>}</div></Card>
      </div>

      <div className="grid xl:grid-cols-2 gap-4 sm:gap-5">
        {can('accounts') && app.allowed.length > 1 && <Card><CardHeader title="Companies" subtitle="Tap a company to focus the dashboard" icon={<Building2 size={18} />} />
          <div className="px-3 pb-3">{X.companies.map(({ c, l }) => <button key={c.id} onClick={() => { setSession({ companyId: c.id }); toast.success(`Showing ${c.name}`) }} className={cn('w-full flex items-center gap-3 p-2.5 rounded-xl text-left hover:bg-slate-50 transition', app.cid === c.id && 'bg-brand-50/60')}>
            <span className="size-9 rounded-lg grid place-items-center text-[11px] font-bold text-white shrink-0" style={{ background: c.color || '#2850DD' }}>{c.short}</span>
            <span className="flex-1 min-w-0"><span className="block text-sm font-semibold truncate">{c.name}</span><span className="block text-xs text-muted">Revenue {moneyShort(l.revenue)}</span></span>
            <span className={cn('text-xs font-bold px-2 py-1 rounded-full', l.net >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700')}>{moneyShort(l.net)}</span></button>)}</div></Card>}
        {can('project') && <Card><CardHeader title="Pipeline projects" subtitle={`${X.proj.active} active · ${num(X.proj.done)} of ${num(X.proj.contracted)} m laid`} icon={<HardHat size={18} />} action={<Link to="/projects/master" className="text-sm font-semibold text-teal-700">All</Link>} />
          <div className="px-5 pb-5 space-y-4">{X.projRows.length ? X.projRows.slice(0, 4).map(({ p, pct }: any) => <Link key={p.id} to={`/projects/master/${p.id}`} className="block group"><div className="flex justify-between text-sm mb-1.5"><span className="font-semibold truncate pr-3 group-hover:text-teal-700">{p.name}</span><b>{pct}%</b></div><Progress value={pct} tone={pct >= 100 ? 'green' : 'brand'} height={7} /></Link>) : <NoData text="No projects yet" />}</div></Card>}
      </div>
    </div>
  )
}

export { Package, Truck, Users, Layers, groupBy, money, ShoppingCart, Banknote }
