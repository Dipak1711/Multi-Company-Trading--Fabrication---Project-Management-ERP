import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AlertTriangle, ArrowDownLeft as ArrowDownLeft2, ArrowRight, Banknote, Boxes, Factory, HardHat, IndianRupee, Lock, Package, Ruler, ShoppingCart, TrendingUp, Truck, Users, Wallet, Layers } from 'lucide-react'
import { useApp, stockByItem, projectStats, woStats } from '../lib/domain'
import { roleMods } from '../lib/perms'
import { ledger, monthly } from '../lib/finance'
import { useAlerts } from '../lib/alerts'
import { db } from '../lib/store'
import { groupBy, money, moneyShort, monthLabel, num, sum } from '../lib/utils'
import { Card, CardHeader, CountUp, Progress, Reveal, StatCard } from '../components/ui'
import { AreaTrend, PALETTE } from '../components/charts'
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

export default function Home() {
  const app = useApp(); const nav = useNavigate(); const S = useDivisionStats(); const alerts = useAlerts(); const mods = roleMods(app.role)
  const M = useMemo(() => monthly(S.ids, 6, S.ids.length > 1).map((m) => ({ ...m, name: monthLabel(m.month) })), [app.d, app.cid])
  const [metric, setMetric] = useState<'sales' | 'purchases' | 'expenses'>('sales')
  const hour = new Date().getHours(); const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const ids = S.ids
  const kpis: any[] = [
    { label: 'Business revenue', value: moneyShort(S.L.revenue), series: M.map((m) => m.sales), color: '#2850DD', icon: IndianRupee },
    { label: 'Total sales', value: moneyShort(S.L.sales), series: M.map((m) => m.sales), color: '#14B8A6', icon: TrendingUp },
    { label: 'Total purchase', value: moneyShort(S.L.purchases), series: M.map((m) => m.purchases), color: '#C9A24B', icon: ShoppingCart },
    { label: 'Inventory value', value: moneyShort(S.trading.stock), series: M.map((m) => m.sales - m.purchases + 5e6), color: '#8B5CF6', icon: Boxes, note: `${db.all('items').length} items in catalogue` },
    { label: 'Outstanding', value: moneyShort(S.L.receivable), series: M.map((m) => m.sales - m.receipts + 3e6), color: '#E5484D', icon: Wallet, note: `Payable ${moneyShort(S.L.payable)}` },
  ]
  const activity = useMemo(() => {
    const inC = (r: any) => ids.includes(r.companyId)
    const a: { t: string; icon: any; tone: string; title: string; sub: string; div: string; to: string }[] = []
    db.all('invoices').filter(inC).forEach((r) => a.push({ t: r.date, icon: ReceiptIcon, tone: 'bg-blue-100 text-blue-600', title: `Invoice ${r.no} · ${money(r.amount)}`, sub: r.partyName || db.get('customers', r.customerId)?.name || '', div: 'Trading', to: '/trading/crm/invoices' }))
    db.all('siteReports').filter(inC).forEach((r) => a.push({ t: r.date, icon: ClipboardList, tone: 'bg-teal-100 text-teal-600', title: `${num(r.metersToday)} m laid · ${db.get('projects', r.projectId)?.code}`, sub: `${db.get('employees', r.engineerId)?.name || 'Site engineer'} · ${r.status}`, div: 'Projects', to: '/projects/daily' }))
    db.all('productionEntries').filter(inC).forEach((r) => a.push({ t: r.date, icon: Factory, tone: 'bg-amber-100 text-amber-700', title: `${r.producedQty} units produced`, sub: db.get('productionOrders', r.orderId)?.no || '', div: 'Fabrication', to: '/fabrication/entries' }))
    db.all('payments').filter(inC).forEach((r) => a.push({ t: r.date, icon: r.type === 'Receipt' ? ArrowDownLeft2 : ArrowUpRight, tone: r.type === 'Receipt' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600', title: `${r.type === 'Receipt' ? 'Received' : 'Paid'} ${money(r.amount)}`, sub: r.partyName, div: 'Finance', to: '/common/accounts/bank' }))
    const by: Record<string, typeof a> = {}; a.forEach((x) => (by[x.div] ||= []).push(x))
    return Object.values(by).flatMap((xs) => xs.sort((x, y) => y.t.localeCompare(x.t)).slice(0, 2)).sort((x, y) => y.t.localeCompare(x.t) || x.div.localeCompare(y.div)).slice(0, 7)
  }, [app.d, app.cid])
  const activeProjects = db.all('projects').filter((p) => ids.includes(p.companyId) && p.status === 'Active').map((p) => ({ p, s: projectStats(p) })).sort((a, b) => b.s.pct - a.s.pct).slice(0, 4)
  const trendData = M.map((m) => ({ name: m.name, v: (m as any)[metric] }))
  const divs = [
    { id: 'trading', to: '/trading/dashboard', icon: TrendingUp, blurb: 'Purchase, sales & stock', headline: [moneyShort(S.trading.sales), 'Sales'], spark: M.map((m) => m.sales), rows: [['Purchases', moneyShort(S.trading.purchases)], ['Customers · Suppliers', `${S.trading.customers} · ${S.trading.suppliers}`], ['Receivable', moneyShort(S.trading.receivable)]], progress: null as null | number, links: [['Invoices', '/trading/crm/invoices'], ['Stock', '/trading/inventory/overview'], ['Orders', '/trading/purchase/orders']] },
    { id: 'fabrication', to: '/fabrication/dashboard', icon: Factory, blurb: 'Manufacturing & production', headline: [num(S.fab.produced) + ' units', 'Produced'], spark: db.all('productionEntries').filter((e) => ids.includes(e.companyId)).sort((a, b) => a.date.localeCompare(b.date)).slice(-12).map((e) => e.producedQty), rows: [['Open orders', String(S.fab.open)], ['Pipe stock', num(S.fab.pipePcs) + ' pcs'], ['Finished goods', moneyShort(S.fab.finishedVal)]], progress: S.fab.planned ? Math.round((S.fab.produced / S.fab.planned) * 100) : 0, links: [['Orders', '/fabrication/orders'], ['Pipes', '/fabrication/pipes'], ['Entries', '/fabrication/entries']] },
    { id: 'projects', to: '/projects/dashboard', icon: HardHat, blurb: 'Pipelines, sites & daily progress', headline: [num(S.proj.done) + ' m', 'Pipeline laid'], spark: db.all('siteReports').filter((e) => ids.includes(e.companyId)).sort((a, b) => a.date.localeCompare(b.date)).slice(-14).map((e) => e.metersToday), rows: [['Active projects', String(S.proj.active)], ['Work orders', String(S.proj.wos)], ['Site expenses', moneyShort(S.proj.siteExp)]], progress: S.proj.pct, links: [['Work orders', '/projects/work-orders'], ['Daily reports', '/projects/daily'], ['Expenses', '/projects/expenses']] },
  ]
  return (
    <div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div><p className="text-sm text-muted font-medium">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><h1 className="font-display font-extrabold text-[28px] sm:text-[32px] leading-tight mt-1">{greet}, {app.user?.name.split(' ')[0]} <span className="inline-block animate-[wave_2s_ease-in-out_1]">👋</span></h1><p className="text-muted mt-1">Here is how <b className="text-ink">{app.isAll ? 'all your companies are' : app.company?.name + ' is'}</b> performing today.</p></div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/trading/crm/invoices" className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-line text-sm font-semibold hover:border-brand-300 hover:text-brand-700 transition"><FilePlus2 size={16} />New invoice</Link>
          <Link to="/projects/daily" className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-line text-sm font-semibold hover:border-teal-400 hover:text-teal-700 transition"><ClipboardList size={16} />Daily report</Link>
          <Link to="/trading/inventory/intercompany" className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition"><ArrowLeftRight size={16} />Intercompany transfer</Link>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-line mb-6 overflow-hidden">
        {kpis.map((k) => { const d = delta(k.series); const up = d >= 0; const good = k.label === 'Total purchase' ? !up : up; return (
          <div key={k.label} className="p-5 relative group hover:bg-slate-50/60 transition">
            <div className="flex items-center justify-between"><p className="text-[12px] font-semibold text-muted">{k.label}</p><span className="size-7 rounded-lg grid place-items-center" style={{ background: k.color + '1a', color: k.color }}><k.icon size={14} /></span></div>
            <p className="font-display font-extrabold text-[26px] mt-1.5 tracking-tight"><CountUp value={parseFloat(k.value.replace(/[^\d.]/g, ''))} format={(n) => k.value.replace(/[\d.]+/, n.toFixed(k.value.includes('Cr') || k.value.includes(' L') ? 2 : k.value.includes('K') ? 1 : 0))} /></p>
            {k.note ? <p className="text-[11.5px] text-muted mt-1 font-medium">{k.note}</p> : <div className="flex items-center gap-1.5 mt-1"><span className={`inline-flex items-center gap-0.5 text-[11.5px] font-bold ${good ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? <ArrowUpRight size={13} /> : <TrendingDown size={13} />}{Math.abs(d)}%</span><span className="text-[11px] text-muted">vs last month</span></div>}
            <div className="mt-2 -mx-1"><Spark data={k.series} color={k.color} /></div>
          </div>) })}
      </motion.div>

      <div className="grid xl:grid-cols-3 gap-5 mb-6">
        <Reveal className="xl:col-span-2"><Card className="h-full"><CardHeader title="Business performance" subtitle="Last 6 months" icon={<Activity size={18} />} action={<Tabs value={metric} onChange={setMetric} tabs={[{ id: 'sales', label: 'Sales' }, { id: 'purchases', label: 'Purchases' }, { id: 'expenses', label: 'Expenses' }]} />} />
          <div className="px-3 pb-4"><AreaTrend data={trendData} series={[{ key: 'v', label: metric[0].toUpperCase() + metric.slice(1), color: metric === 'sales' ? PALETTE[0] : metric === 'purchases' ? PALETTE[1] : PALETTE[2] }]} height={265} /></div></Card></Reveal>
        <Reveal delay={0.08}><Card className="h-full"><CardHeader title="Revenue mix" subtitle="By source" icon={<Layers size={18} />} />
          <Donut height={190} data={[{ name: 'Trading & fabrication sales', value: Math.max(1, S.L.sales), color: PALETTE[0] }, { name: 'Project billing', value: Math.max(1, S.L.contract), color: PALETTE[2] }]} center={{ label: 'Total revenue', value: moneyShort(S.L.revenue) }} />
          <div className="px-5 pb-5 space-y-2.5">{[['Trading & fabrication sales', S.L.sales, PALETTE[0]], ['Project billing', S.L.contract, PALETTE[2]]].map(([l, v, c]: any) => <div key={l} className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 text-slate-600"><i className="size-2.5 rounded-full" style={{ background: c }} />{l}</span><b>{moneyShort(v)}</b></div>)}<div className="flex items-center justify-between text-sm pt-2.5 border-t border-dashed border-line"><span className="text-slate-600">Net profit</span><b className={S.L.net >= 0 ? 'text-emerald-600' : 'text-rose-600'}>{moneyShort(S.L.net)}</b></div></div></Card></Reveal>
      </div>

      <div className="flex items-end justify-between mb-3"><h2 className="font-display font-bold text-lg">Business divisions</h2><span className="text-xs text-muted">Select a division to open its workspace</span></div>
      <div className="grid lg:grid-cols-3 gap-5 mb-6">
        {divs.map((d, i) => {
          const sec = NAV.find((n) => n.id === d.id)!; const allowed = sec.groups.some((g) => (g.path ? canSee({ modules: g.modules, roles: g.roles }, app.role, mods) : g.modules.some((m) => mods.includes(m)))); const Icon = d.icon
          return (
            <motion.div className="h-full" key={d.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
              <div onClick={() => allowed && nav(d.to)} className={`group card h-full relative overflow-hidden transition-all duration-300 ${allowed ? 'hover:-translate-y-1 hover:shadow-lift cursor-pointer' : 'opacity-60'}`}>
                <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${sec.c1}, ${sec.c2})` }} />
                <div className="p-5">
                  <div className="flex items-center gap-3"><span className="size-11 rounded-2xl grid place-items-center text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${sec.c1}, ${sec.c2})` }}><Icon size={22} /></span><div className="flex-1 min-w-0"><h3 className="font-display font-bold text-[16px] leading-tight">{sec.label}</h3><p className="text-xs text-muted">{d.blurb}</p></div><span className="size-8 rounded-full grid place-items-center bg-slate-100 text-slate-400 group-hover:text-white transition" onMouseEnter={(e) => (e.currentTarget.style.background = sec.c1)} onMouseLeave={(e) => (e.currentTarget.style.background = '')}>{allowed ? <ArrowRight size={15} /> : <Lock size={14} />}</span></div>
                  <div className="flex items-end justify-between mt-5"><div><p className="text-[11px] font-semibold text-muted uppercase tracking-wide">{d.headline[1]}</p><p className="font-display font-extrabold text-[28px] leading-none mt-1">{d.headline[0]}</p></div><div className="w-28"><Spark data={d.spark.length > 1 ? d.spark : [1, 1]} color={sec.c1} /></div></div>
                  {d.progress !== null && <div className="mt-3 flex items-center gap-2.5"><Progress value={d.progress} tone={d.id === 'projects' ? 'green' : 'gold'} height={6} /><span className="text-xs font-bold w-9 text-right">{d.progress}%</span></div>}
                  <div className="mt-4 divide-y divide-line/70 text-sm">{d.rows.map(([l, v]) => <div key={l} className="flex justify-between py-2"><span className="text-slate-500">{l}</span><b>{v}</b></div>)}</div>
                  <div className="flex flex-wrap gap-1.5 mt-3">{d.links.map(([l, to]) => <Link key={l} to={to} onClick={(e) => e.stopPropagation()} className="text-[11.5px] font-semibold px-2.5 py-1 rounded-lg border border-line text-slate-600 hover:text-white transition" onMouseEnter={(e) => { e.currentTarget.style.background = sec.c1; e.currentTarget.style.borderColor = sec.c1 }} onMouseLeave={(e) => { e.currentTarget.style.background = ''; e.currentTarget.style.borderColor = '' }}>{l}</Link>)}</div>
                </div>
              </div>
            </motion.div>
          )
        })}
      </div>

      <div className="grid xl:grid-cols-3 gap-5">
        <Reveal><Card className="h-full"><CardHeader title="Active projects" subtitle="Pipeline progress" icon={<HardHat size={18} />} action={<Link to="/projects/master" className="text-sm font-semibold text-teal-700">All</Link>} />
          <div className="px-5 pb-5 space-y-4">{activeProjects.map(({ p, s }) => <Link key={p.id} to={`/projects/master/${p.id}`} className="block group"><div className="flex justify-between text-sm mb-1.5"><span className="font-semibold truncate pr-3 group-hover:text-teal-700">{p.name}</span><b>{s.pct}%</b></div><Progress value={s.pct} tone="green" height={7} /><p className="text-[11px] text-muted mt-1">{num(s.done)} of {num(s.qty)} m · {p.location}</p></Link>)}{!activeProjects.length && <p className="text-sm text-muted text-center py-8">No active projects</p>}</div></Card></Reveal>
        <Reveal delay={0.06}><Card className="h-full"><CardHeader title="Needs attention" subtitle={`${alerts.length} item(s)`} icon={<AlertTriangle size={18} />} action={<Link to="/common/notifications" className="text-sm font-semibold text-brand-600">All</Link>} />
          <div className="px-5 pb-5 space-y-2">{alerts.slice(0, 5).map((a) => <Link key={a.id} to={a.to} className="flex items-center gap-3 p-3 rounded-2xl border border-line hover:border-brand-300 hover:bg-brand-50/40 transition"><span className={`size-2.5 rounded-full ${a.tone}`} /><span className="text-sm flex-1 leading-snug">{a.text}<span className="block text-[11px] text-muted">{a.division}</span></span><ArrowRight size={14} className="text-slate-300" /></Link>)}{!alerts.length && <p className="text-sm text-muted text-center py-8">Everything is on track 🎉</p>}</div></Card></Reveal>
        <Reveal delay={0.12}><Card className="h-full"><CardHeader title="Recent activity" subtitle="Across all divisions" icon={<Activity size={18} />} />
          <div className="px-5 pb-5 relative"><div className="absolute left-[38px] top-2 bottom-8 w-px bg-line" /><div className="space-y-3.5">{activity.map((a, i) => <Link key={i} to={a.to} className="flex items-start gap-3 relative group"><span className={`size-9 rounded-xl grid place-items-center shrink-0 z-10 ring-4 ring-white ${a.tone}`}><a.icon size={15} /></span><span className="flex-1 min-w-0 pt-0.5"><span className="block text-[13px] font-semibold truncate group-hover:text-brand-700">{a.title}</span><span className="block text-[11px] text-muted truncate">{a.sub} · {a.div}</span></span><span className="text-[11px] text-muted pt-1 shrink-0">{a.t === today() ? 'Today' : fmtDate(a.t).slice(0, 6)}</span></Link>)}</div></div></Card></Reveal>
      </div>
    </div>
  )
}
export { Package, Truck, Users, Layers, groupBy, money, ShoppingCart, Banknote }
