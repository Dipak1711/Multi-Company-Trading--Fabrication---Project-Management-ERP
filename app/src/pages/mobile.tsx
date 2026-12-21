import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, AlertTriangle, Layers, Pencil, Search, Trash2, Bed, Camera, CheckCircle2, ChevronRight, ClipboardList, Clock, Coffee, FileText, Fuel, HardHat, Home, LogIn, LogOut, MapPin, Plus, Receipt, Ruler, Truck, User, Wallet, Wrench, Hammer, MoreHorizontal, History } from 'lucide-react'
import { useApp, empBalance, projectStats, woStats, runningReports } from '../lib/domain'
import { db, setSession, toast, confirmDialog, type Rec } from '../lib/store'
import { cn, fmtDate, money, moneyShort, num, sum, today, daysAgo } from '../lib/utils'
import { Avatar, Badge, Button, Card, CardHeader, CountUp, Empty, PageHeader, Progress, Reveal, StatCard, Tabs } from '../components/ui'
import { AreaTrend, Donut, PALETTE } from '../components/charts'
import { Spark } from './home'
import { FieldWrap, FilesInput, Thumbs } from '../components/forms'
import { Logo } from '../layout/Logo'
import { FormPage, FormSection } from '../components/FormPage'
import { DailyReportForm, ReportView } from './projects'
import { getList } from '../lib/lists'

const useMe = () => { const app = useApp(); const emp = db.get('employees', app.user?.employeeId); return { app, emp } }
const useMyProjects = () => {
  const { app, emp } = useMe()
  return useMemo(() => { const ids = new Set(app.d.allocations.filter((a) => a.employeeId === emp?.id).map((a) => a.projectId)); const mine = app.d.projects.filter((p) => ids.has(p.id) && p.status !== 'Completed'); return mine.length ? mine : app.d.projects.filter((p) => p.companyId === emp?.companyId && p.status === 'Active') }, [app.d, emp?.id])
}
const Page = ({ title, subtitle, back, children, action }: { title: string; subtitle?: string; back?: boolean; children: ReactNode; action?: ReactNode }) => {
  const nav = useNavigate()
  return (
    <div className="px-4 lg:px-0 pb-6 animate-[pagein_.3s_ease-out]">
      <div className="flex items-center gap-3 py-4 sticky top-0 z-10 bg-surface/90 backdrop-blur -mx-4 px-4 lg:mx-0 lg:px-0">{back && <button onClick={() => nav(-1)} className="size-10 rounded-2xl bg-white border border-line grid place-items-center text-lg">‹</button>}<div className="flex-1 min-w-0"><h1 className="font-display font-extrabold text-[22px] lg:text-[28px] leading-tight">{title}</h1>{subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}</div>{action}</div>
      <div className="lg:max-w-5xl">{children}</div>
    </div>
  )
}

/* ----------------------------------------------------------------- shell */
const useDesktop = () => {
  const q = '(min-width: 1024px)'; const [d, setD] = useState(() => window.matchMedia(q).matches)
  useEffect(() => { const m = window.matchMedia(q); const h = () => setD(m.matches); m.addEventListener('change', h); return () => m.removeEventListener('change', h) }, [])
  return d
}
const ENG_LINKS: [string, string, any, boolean?][] = [['/m', 'Home', Home, true], ['/m/report', 'Daily Report', ClipboardList], ['/m/expense', 'Add Expense', Receipt], ['/m/bill', 'Upload Bill', Camera], ['/m/attendance', 'Attendance', Clock], ['/m/history', 'My Entries', History], ['/m/projects', 'My Projects', HardHat]]

export function MobileShell() {
  const { app } = useMe(); const loc = useLocation(); const nav = useNavigate(); const desktop = useDesktop()
  const tabs = [{ to: '/m', label: 'Home', icon: Home, end: true }, { to: '/m/history', label: 'Entries', icon: History }, { to: '/m/report', label: 'Report', icon: ClipboardList, fab: true }, { to: '/m/expense', label: 'Expense', icon: Receipt }, { to: '/m/attendance', label: 'Attendance', icon: Clock }]
  const content = <AnimatePresence mode="wait"><motion.div key={loc.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}><Outlet /></motion.div></AnimatePresence>
  if (desktop) return (
    <div className="min-h-dvh bg-surface">
      <header className="h-[72px] bg-white/90 backdrop-blur border-b border-line px-8 flex items-center gap-6 sticky top-0 z-30">
        <Logo light />
        <nav className="flex items-center gap-1 ml-6 flex-1 overflow-x-auto">{ENG_LINKS.map(([to, label, Icon, end]) => <NavLink key={to} to={to} end={!!end} className={({ isActive }) => cn('flex items-center gap-2 h-10 px-3.5 rounded-xl text-[13.5px] font-semibold whitespace-nowrap transition', isActive ? 'bg-brand-600 text-white shadow-[0_6px_16px_-6px_rgba(40,80,221,.7)]' : 'text-slate-600 hover:bg-slate-100')}><Icon size={16} />{label}</NavLink>)}</nav>
        <div className="flex items-center gap-3 shrink-0"><div className="text-right leading-tight hidden xl:block"><p className="text-[13px] font-bold">{app.user?.name}</p><p className="text-[11px] text-muted">{app.company?.name}</p></div><Avatar name={app.user?.name || 'U'} size={38} /><button onClick={() => { setSession({ userId: null }); nav('/login') }} className="h-10 px-3 rounded-xl border border-line text-sm font-semibold text-slate-600 hover:text-rose-600 hover:border-rose-200 flex items-center gap-2"><LogOut size={15} />Sign out</button></div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-4">{content}</main>
    </div>
  )
  return (
    <div className="h-dvh bg-surface flex flex-col overflow-hidden">
      <div className="shrink-0 bg-gradient-to-br from-navy-900 to-navy-700 text-white px-5 pt-5 pb-5 relative overflow-hidden">
        <div className="absolute -right-10 -top-14 size-44 rounded-full bg-brand-500/30 blur-2xl" />
        <div className="relative flex items-center gap-3"><Avatar name={app.user?.name || 'U'} size={44} className="ring-2 ring-white/30" /><div className="flex-1 min-w-0"><p className="text-[11px] text-white/55 font-semibold tracking-wide truncate">NEXORA · {app.company?.name}</p><p className="font-display font-bold text-[17px] truncate">{app.user?.name}</p></div><Link to="/m/more" className="size-10 rounded-2xl bg-white/10 grid place-items-center"><MoreHorizontal size={20} /></Link></div>
      </div>
      <div className="flex-1 overflow-y-auto scroll-smooth-y">{content}</div>
      <nav className="mobile-nav shrink-0 bg-white border-t border-line grid grid-cols-5 safe-bottom relative">
        {tabs.map((t) => t.fab ? (
          <NavLink key={t.to} to={t.to} className="relative flex flex-col items-center -mt-6"><span className="size-[58px] rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white grid place-items-center shadow-glow pulse-ring ring-4 ring-white"><Plus size={28} strokeWidth={2.5} /></span><span className="text-[10.5px] font-bold mt-1 text-brand-700">Daily Report</span></NavLink>
        ) : (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cn('flex flex-col items-center justify-center gap-1 py-2.5 text-[10.5px] font-semibold transition', isActive ? 'text-brand-600' : 'text-slate-400')}>{({ isActive }) => <><motion.span animate={{ scale: isActive ? 1.15 : 1, y: isActive ? -2 : 0 }}><t.icon size={22} strokeWidth={isActive ? 2.5 : 2} /></motion.span>{t.label}</>}</NavLink>
        ))}
      </nav>
    </div>
  )
}

/* ------------------------------------------------------------------ home */
export function MobileHome() {
  const { app, emp } = useMe(); const projects = useMyProjects(); const nav = useNavigate()
  const [metric, setMetric] = useState<'meters' | 'workers' | 'spend'>('meters')
  const bal = empBalance(emp?.id)
  const myReports = app.d.siteReports.filter((r) => r.engineerId === emp?.id)
  const myExp = app.d.expenses.filter((e) => e.employeeId === emp?.id)
  const doneToday = myReports.some((r) => r.date === today())
  const att = app.d.attendance.find((a) => a.employeeId === emp?.id && a.date === today())
  const month = today().slice(0, 7)
  const monthReports = myReports.filter((r) => r.date.slice(0, 7) === month)
  const days = Array.from({ length: 14 }, (_, i) => daysAgo(13 - i))
  const series = days.map((d) => ({ name: d.slice(8) + '/' + d.slice(5, 7), meters: sum(myReports.filter((r) => r.date === d), (r) => r.metersToday), workers: sum(myReports.filter((r) => r.date === d), (r) => +r.manpower || 0), spend: sum(myExp.filter((e) => e.date === d && e.status !== 'Rejected'), (e) => +e.amount || 0) }))
  const pendingAmt = sum(myExp.filter((e) => e.status === 'Pending'), (e) => +e.amount || 0)
  const byStatus = ['Approved', 'Pending', 'Rejected'].map((st) => ({ st, n: myExp.filter((e) => e.status === st).length, amt: sum(myExp.filter((e) => e.status === st), (e) => +e.amount || 0) }))
  const totalN = Math.max(1, myExp.length)
  const cat: Record<string, number> = {}; myExp.filter((e) => e.status !== 'Rejected').forEach((e) => { cat[e.category] = (cat[e.category] || 0) + (+e.amount || 0) })
  const catData = Object.entries(cat).sort((x, y) => y[1] - x[1]).map(([name, value], i) => ({ name, value, color: PALETTE[i % PALETTE.length] }))
  const rejected = myExp.filter((e) => e.status === 'Rejected')
  const recent = [
    ...myReports.map((r) => ({ id: r.id, date: r.date, kind: 'report', title: `${num(r.metersToday)} m laid · ${r.manpower} workers`, sub: db.get('workOrders', r.woId)?.woNumber, status: r.status, to: '/m/report' })),
    ...myExp.map((e) => ({ id: e.id, date: e.date, kind: 'expense', title: `${money(e.amount)} · ${e.category}`, sub: e.payMode, status: e.status, to: '/m/expense' })),
  ].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 6)
  const delta = (arr: number[]) => { const h = Math.floor(arr.length / 2); const a = sum(arr.slice(h), (x) => x), b = sum(arr.slice(0, h), (x) => x); return b ? Math.round(((a - b) / b) * 100) : 0 }
  const kpis = [
    { label: 'Meters this month', num: sum(monthReports, (r) => r.metersToday), fmt: (n: number) => num(Math.round(n)) + ' m', series: series.map((x) => x.meters), color: '#14B8A6', icon: Ruler, note: `${monthReports.length} reports submitted`, trend: true },
    { label: 'Avg workers on site', num: monthReports.length ? sum(monthReports, (r) => +r.manpower || 0) / monthReports.length : 0, fmt: (n: number) => String(Math.round(n)), series: series.map((x) => x.workers), color: '#8B5CF6', icon: User, note: 'per working day', trend: true },
    { label: 'Advance in hand', num: bal.balance, fmt: money, series: series.map((x) => x.spend), color: '#2850DD', icon: Wallet, note: `${money(bal.given)} received` },
    { label: 'Pending approval', num: pendingAmt, fmt: money, series: series.map((x) => x.spend), color: '#C9A24B', icon: Clock, note: `${bal.pendingBills} expense${bal.pendingBills === 1 ? '' : 's'} waiting` },
    { label: 'Total spent', num: bal.spent, fmt: money, series: series.map((x) => x.spend), color: '#E5484D', icon: Receipt, note: 'advance + own pocket' },
  ]
  const todo = [
    { label: 'Check in', done: !!att?.checkIn, sub: att?.checkIn ? `at ${att.checkIn}` : 'Start your day', to: '/m/attendance', icon: Clock },
    { label: 'Daily report', done: doneToday, sub: doneToday ? 'Submitted' : 'Meters, workers, photos', to: '/m/report?new=1', icon: ClipboardList },
    { label: 'Check out', done: !!att?.checkOut, sub: att?.checkOut ? `at ${att.checkOut}` : 'End of day', to: '/m/attendance', icon: LogOut },
  ]
  const doneCount = todo.filter((t) => t.done).length
  const pctSpent = bal.given ? Math.min(100, Math.round((bal.fromAdvance / bal.given) * 100)) : 0
  const hour = new Date().getHours(); const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const first = app.user?.name.split(' ')[0]
  const tone = { Approved: '#10b981', Pending: '#f59e0b', Rejected: '#f43f5e' } as Record<string, string>
  const btn = 'inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-line text-sm font-semibold hover:border-brand-300 hover:text-brand-700 transition'
  return (
    <div className="pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div><p className="text-sm text-muted font-medium">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><h1 className="font-display font-extrabold text-[28px] sm:text-[32px] leading-tight mt-1">{greet}, {first} 👋</h1><p className="text-sm text-muted mt-0.5">{emp?.designation || 'Site Engineer'} · {db.get('companies', emp?.companyId)?.name}</p></div>
        <div className="flex flex-wrap gap-2.5"><Link to="/m/attendance" className={btn}><Clock size={16} />{att?.checkIn ? (att.checkOut ? 'Day complete' : 'Check out') : 'Check in'}</Link><Link to="/m/expense?new=1" className={btn}><Receipt size={16} />Add expense</Link><Link to="/m/report?new=1" className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition"><Plus size={16} />Daily work entry</Link></div>
      </div>

      <div className="card grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-line mb-6 overflow-hidden">
        {kpis.map((k) => { const d = delta(k.series); const up = d >= 0; return (
          <div key={k.label} className="p-5 hover:bg-slate-50/60 transition min-w-0">
            <div className="flex items-center justify-between gap-2"><p className="text-[12px] font-semibold text-muted truncate">{k.label}</p><span className="size-7 rounded-lg grid place-items-center shrink-0" style={{ background: k.color + '1a', color: k.color }}><k.icon size={14} /></span></div>
            <p className="font-display font-extrabold text-[24px] mt-1.5 tracking-tight truncate"><CountUp value={k.num} format={k.fmt} /></p>
            <div className="flex items-center gap-1.5 mt-1">{k.trend && <span className={cn('text-[11.5px] font-bold', up ? 'text-emerald-600' : 'text-rose-600')}>{up ? '▲' : '▼'} {Math.abs(d)}%</span>}<span className="text-[11.5px] text-muted font-medium truncate">{k.note}</span></div>
            <div className="mt-2 -mx-1"><Spark data={k.series} color={k.color} /></div>
          </div>) })}
      </div>

      <div className="grid xl:grid-cols-3 gap-5 mb-6">
        <Reveal className="xl:col-span-2"><Card className="h-full"><CardHeader title="My performance" subtitle="Last 14 days" icon={<Activity size={18} />} action={<Tabs value={metric} onChange={setMetric} tabs={[{ id: 'meters', label: 'Meters' }, { id: 'workers', label: 'Workers' }, { id: 'spend', label: 'Spend' }]} />} />
          <div className="px-3 pb-4"><AreaTrend data={series.map((x) => ({ name: x.name, v: (x as any)[metric] }))} money={metric === 'spend'} series={[{ key: 'v', label: metric === 'meters' ? 'Meters laid' : metric === 'workers' ? 'Workers' : 'Spend', color: metric === 'meters' ? PALETTE[2] : metric === 'workers' ? PALETTE[3] : PALETTE[1] }]} height={265} /></div></Card></Reveal>
        <Reveal delay={0.08}><Card className="h-full"><CardHeader title="Where the money went" subtitle="Expenses by category" icon={<Layers size={18} />} />
          {catData.length ? <><Donut height={190} money data={catData.slice(0, 6)} center={{ label: 'Total spent', value: moneyShort(sum(catData, (c) => c.value)) }} />
            <div className="px-5 pb-5 space-y-2">{catData.slice(0, 4).map((c) => <div key={c.name} className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 text-slate-600 min-w-0"><i className="size-2.5 rounded-full shrink-0" style={{ background: c.color }} /><span className="truncate">{c.name}</span></span><b>{money(c.value)}</b></div>)}</div></> : <Empty title="No expenses yet" />}</Card></Reveal>
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mb-6">
        <Reveal><Card className="h-full"><CardHeader title="Today's checklist" subtitle={`${doneCount} of 3 done`} icon={<CheckCircle2 size={18} />} />
          <div className="px-5 pb-5"><Progress value={Math.round((doneCount / 3) * 100)} tone={doneCount === 3 ? 'green' : 'brand'} height={8} />
            <div className="mt-4 space-y-2.5">{todo.map((t) => <Link key={t.label} to={t.to} className="flex items-center gap-3 p-3 rounded-2xl border border-line hover:border-brand-300 hover:bg-brand-50/40 transition"><span className={cn('size-9 rounded-xl grid place-items-center shrink-0', t.done ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400')}>{t.done ? <CheckCircle2 size={18} /> : <t.icon size={18} />}</span><div className="flex-1 min-w-0"><p className="text-sm font-semibold">{t.label}</p><p className="text-xs text-muted">{t.sub}</p></div>{!t.done && <ChevronRight size={16} className="text-slate-300" />}</Link>)}</div></div></Card></Reveal>
        <Reveal delay={0.05}><Card className="h-full"><CardHeader title="Advance balance" subtitle="Cash given by the office" icon={<Wallet size={18} />} />
          <div className="px-5 pb-5"><p className="font-display font-extrabold text-[34px] leading-none">{money(bal.balance)}</p><p className="text-xs text-muted mt-1">available to spend</p>
            <div className="mt-5"><div className="flex justify-between text-xs font-semibold mb-1.5"><span className="text-slate-500">Used {pctSpent}%</span><span className="text-slate-500">{money(bal.fromAdvance)} of {money(bal.given)}</span></div><Progress value={pctSpent} tone={pctSpent > 85 ? 'red' : 'gold'} height={8} /></div>
            <div className="mt-4 divide-y divide-line/70 text-sm"><div className="flex justify-between py-2"><span className="text-slate-500">Received</span><b>{money(bal.given)}</b></div><div className="flex justify-between py-2"><span className="text-slate-500">Spent from advance</span><b>{money(bal.fromAdvance)}</b></div><div className="flex justify-between py-2"><span className="text-slate-500">Own pocket</span><b>{money(bal.ownPocket)}</b></div><div className="flex justify-between py-2"><span className="text-slate-500">To be reimbursed</span><b className="text-amber-600">{money(bal.reimbursable)}</b></div></div></div></Card></Reveal>
        <Reveal delay={0.1}><Card className="h-full"><CardHeader title="Expense approvals" subtitle={`${myExp.length} submitted`} icon={<Receipt size={18} />} action={<Link to="/m/expense" className="text-sm font-semibold text-brand-600">View</Link>} />
          <div className="px-5 pb-5"><div className="flex h-3 rounded-full overflow-hidden bg-slate-100">{byStatus.map((x) => <div key={x.st} style={{ width: `${(x.n / totalN) * 100}%`, background: tone[x.st] }} title={`${x.st}: ${x.n}`} />)}</div>
            <div className="mt-4 space-y-3">{byStatus.map((x) => <div key={x.st} className="flex items-center gap-3"><i className="size-3 rounded-full shrink-0" style={{ background: tone[x.st] }} /><span className="text-sm flex-1">{x.st}</span><span className="text-xs text-muted">{x.n} bill{x.n === 1 ? '' : 's'}</span><b className="text-sm w-24 text-right">{money(x.amt)}</b></div>)}</div></div></Card></Reveal>
      </div>

      <div className="grid xl:grid-cols-3 gap-5">
        <Reveal><Card className="h-full"><CardHeader title="My projects" subtitle="Pipeline progress" icon={<HardHat size={18} />} action={<Link to="/m/projects" className="text-sm font-semibold text-teal-700">All</Link>} />
          <div className="px-5 pb-5 space-y-5">{projects.map((pr) => { const st = projectStats(pr); return <Link key={pr.id} to={`/m/projects/${pr.id}`} className="block group"><div className="flex justify-between text-sm mb-1.5"><span className="font-semibold truncate pr-3 group-hover:text-teal-700">{pr.name}</span><b>{st.pct}%</b></div><Progress value={st.pct} tone="green" height={7} /><div className="flex justify-between text-[11.5px] text-muted mt-1.5"><span>{num(st.done)} m done</span><span>{num(st.pending)} m remaining</span></div></Link> })}{!projects.length && <p className="text-sm text-muted">No projects assigned yet.</p>}</div></Card></Reveal>
        <Reveal delay={0.06}><Card className="h-full"><CardHeader title="Needs attention" subtitle={`${rejected.length + (doneToday ? 0 : 1)} item(s)`} icon={<AlertTriangle size={18} />} />
          <div className="px-5 pb-5 space-y-2">
            {!doneToday && <Link to="/m/report?new=1" className="flex items-center gap-3 p-3 rounded-2xl border border-line hover:border-brand-300 hover:bg-brand-50/40 transition"><span className="size-2.5 rounded-full bg-amber-500" /><span className="text-sm flex-1">Today's daily report is pending</span><ChevronRight size={16} className="text-slate-300" /></Link>}
            {rejected.slice(0, 4).map((e) => <Link key={e.id} to="/m/expense" className="flex items-center gap-3 p-3 rounded-2xl border border-line hover:border-brand-300 hover:bg-brand-50/40 transition"><span className="size-2.5 rounded-full bg-rose-500" /><span className="text-sm flex-1">{money(e.amount)} {e.category} was rejected</span><ChevronRight size={16} className="text-slate-300" /></Link>)}
            {doneToday && !rejected.length && <div className="text-center py-8"><span className="mx-auto size-12 rounded-full bg-emerald-50 text-emerald-600 grid place-items-center"><CheckCircle2 size={24} /></span><p className="text-sm font-semibold mt-3">All caught up</p><p className="text-xs text-muted">Nothing needs your attention.</p></div>}
          </div></Card></Reveal>
        <Reveal delay={0.12}><Card className="h-full"><CardHeader title="Recent activity" subtitle="Reports & expenses" icon={<Activity size={18} />} />
          <div className="px-5 pb-5 space-y-3.5">{recent.map((r) => <Link key={r.kind + r.id} to={r.to} className="flex items-center gap-3"><span className={cn('size-9 rounded-xl grid place-items-center shrink-0', r.kind === 'report' ? 'bg-teal-100 text-teal-600' : 'bg-amber-100 text-amber-700')}>{r.kind === 'report' ? <ClipboardList size={16} /> : <Receipt size={16} />}</span><div className="flex-1 min-w-0"><p className="text-sm font-semibold truncate">{r.title}</p><p className="text-xs text-muted truncate">{fmtDate(r.date)}{r.sub ? ` · ${r.sub}` : ''}</p></div><Badge>{r.status}</Badge></Link>)}{!recent.length && <p className="text-sm text-muted">Nothing yet.</p>}</div></Card></Reveal>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------- projects */
export function MobileProjects() {
  const projects = useMyProjects()
  return <Page title="My Projects">{projects.map((p) => { const s = projectStats(p); return <Link key={p.id} to={`/m/projects/${p.id}`}><div className="card p-4 mb-3.5"><div className="flex justify-between items-start gap-2"><div><p className="text-[11px] font-bold text-brand-600 tracking-wider">{p.code}</p><p className="font-display font-bold leading-snug">{p.name}</p><p className="text-xs text-muted mt-1">{p.clientName}</p></div><Badge>{p.status}</Badge></div><div className="mt-3 flex items-center gap-3"><Progress value={s.pct} /><b>{s.pct}%</b></div><p className="text-xs text-muted mt-2">{num(s.done)} of {num(s.qty)} m laid · {s.wos.length} work order(s)</p></div></Link> })}{!projects.length && <p className="text-center text-muted py-10">No projects assigned yet.</p>}</Page>
}
export function MobileProject() {
  const { id } = useParams(); const p = db.get('projects', id); const [view, setView] = useState<Rec | null>(null)
  if (!p) return <Page title="Project" back><p className="text-muted">Project not found.</p></Page>
  const s = projectStats(p); const rs = [...s.reports].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
  return (
    <Page title="Work Order Details" back>
      <div className="card p-4 mb-4"><p className="text-[11px] font-bold text-brand-600">{p.code}</p><p className="font-display font-bold text-lg leading-snug">{p.name}</p><p className="text-sm text-muted flex items-center gap-1.5 mt-1"><MapPin size={14} />{p.location}</p><div className="grid grid-cols-3 gap-2 mt-4 text-center">{[['Total', s.qty], ['Done', s.done], ['Pending', s.pending]].map(([l, v]: any) => <div key={l} className="rounded-2xl bg-slate-50 py-3"><p className="text-[11px] text-muted">{l}</p><p className="font-display font-extrabold">{num(v)}<span className="text-[10px] text-muted"> m</span></p></div>)}</div><Progress value={s.pct} className="mt-4" height={10} /><p className="text-right text-xs font-bold mt-1.5">{s.pct}% complete</p></div>
      {s.wos.map((w) => { const ws = woStats(w, s.reports); return <div key={w.id} className="card p-4 mb-3"><div className="flex justify-between items-start"><div><p className="font-bold text-sm">{w.woNumber}</p><p className="text-xs text-muted mt-0.5">{w.pipeCategory} · {w.pipeSize} mm · {w.thickness || '—'} mm thick</p></div><Badge>{w.status}</Badge></div><p className="text-xs text-slate-600 mt-2 flex items-center gap-1"><MapPin size={12} />{w.site}</p><div className="flex justify-between text-xs mt-3 mb-1.5"><span className="text-muted">{num(ws.done)} / {num(ws.qty)} m</span><b>{ws.pct}%</b></div><Progress value={ws.pct} /><p className="text-xs text-amber-700 font-semibold mt-2">Remaining: {num(ws.pending)} m</p><Link to="/m/report" className="mt-3 block"><Button size="md" className="w-full" icon={<Plus size={16} />}>Add today's work</Button></Link></div> })}
      <h3 className="font-display font-bold mt-5 mb-3">Recent site reports</h3>{rs.map((r) => <button key={r.id} onClick={() => setView(r)} className="card w-full p-3.5 mb-2.5 flex items-center justify-between text-left"><div><p className="font-semibold text-sm">{fmtDate(r.date)}</p><p className="text-xs text-muted">{r.workDescription?.slice(0, 44)}</p></div><b className="font-display">{num(r.metersToday)} m</b></button>)}
      <ReportView r={view} onClose={() => setView(null)} />
    </Page>
  )
}

/* --------------------------------------------------------------- report */
export function MobileReport({ editId, back = '/m' }: { editId?: string | null; back?: string }) {
  const nav = useNavigate(); const [done, setDone] = useState<Rec | null>(null); const desktop = useDesktop()
  const initial = editId ? db.get('siteReports', editId) : null
  if (done && !editId) return <Success title="Report submitted!" sub={`${num(done.metersToday)} m recorded for ${fmtDate(done.date)}. The office can see it now.`} onAgain={() => setDone(null)} />
  return <div className="px-0 pb-6"><FormPage title={editId ? 'Edit Daily Work Entry' : 'Daily Work Entry'} subtitle="Takes less than 2 minutes" icon={<ClipboardList size={24} />} backLabel={back === '/m' ? 'Dashboard' : 'Daily Work Entry'} onBack={() => nav(back)} hideFooter><DailyReportForm initial={initial} mobile={!desktop} onSaved={(r) => { if (editId) { toast.success('Entry updated'); nav(back) } else setDone(r) }} onCancel={() => nav(back)} /></FormPage></div>
}

/* -------------------------------------------------------------- success */
function Success({ title, sub, onAgain, listTo = '/m/report' }: { title: string; sub: string; onAgain: () => void; listTo?: string }) {
  return (
    <div className="px-6 py-16 text-center"><motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="mx-auto size-24 rounded-full bg-emerald-500 text-white grid place-items-center shadow-[0_16px_40px_-10px_rgba(16,185,129,.7)]"><CheckCircle2 size={52} /></motion.div>
      <motion.h2 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="font-display font-extrabold text-2xl mt-6">{title}</motion.h2><p className="text-muted mt-2">{sub}</p>
      <div className="mt-8 space-y-3"><Link to={listTo}><Button size="lg" className="w-full">View my entries</Button></Link><Button size="lg" variant="outline" className="w-full" onClick={onAgain}>Add another</Button><Link to="/m" className="block text-sm font-semibold text-brand-600 pt-2">Back to home</Link></div></div>
  )
}

/* -------------------------------------------------------------- expense */
const CAT_ICONS: any = { 'Petrol / Fuel': Fuel, 'Food & Refreshments': Coffee, Transportation: Truck, 'Labour Payment': HardHat, 'Site Material (Local)': Hammer, Accommodation: Bed, 'Tools & Repairs': Wrench, Other: FileText }
export function MobileExpense({ photoFirst, back = '/m' }: { photoFirst?: boolean; back?: string }) {
  const { app, emp } = useMe(); const projects = useMyProjects(); const nav = useNavigate()
  const [v, setV] = useState<any>({ date: today(), category: '', amount: '', description: '', payMode: 'Cash', projectId: projects[0]?.id || '', receipts: [] }); const [err, setErr] = useState<any>({}); const [done, setDone] = useState<Rec | null>(null)
  const bal = empBalance(emp?.id); const after = bal.balance - (v.payMode === 'Own Pocket' ? 0 : +v.amount || 0)
  const submit = () => {
    const e: any = {}; if (!v.category) e.category = 'Pick a category'; if (!(+v.amount > 0)) e.amount = 'Enter the amount'; if (!v.projectId) e.projectId = 'Select project'; if (!v.receipts.length) e.receipts = 'Please attach a bill photo'
    setErr(e); if (Object.keys(e).length) { toast.error(e.receipts && Object.keys(e).length === 1 ? 'Please attach a bill photo' : 'Please complete the required fields'); return }
    const rec = db.insert('expenses', { ...v, companyId: emp.companyId, employeeId: emp.id, amount: +v.amount, description: v.description || v.category, status: 'Pending' }); setDone(rec); toast.success('Expense submitted for approval')
  }
  if (done) return <Success title="Expense saved!" sub={`${money(done.amount)} (${done.category}) sent for approval with your bill.`} onAgain={() => { setDone(null); setV({ ...v, amount: '', description: '', category: '', receipts: [] }) }} listTo={back === '/m' ? '/m/expense' : back} />
  const desktop = useDesktop()
  return (
    <div className="px-0 pb-6">
      <FormPage title={photoFirst ? 'Upload Bill Photo' : 'Add Expense'} subtitle="Pick the type, enter the amount and attach the bill" icon={<Receipt size={24} />} backLabel={back === '/m' ? 'Dashboard' : photoFirst ? 'Upload Bill Photo' : 'Add Expense'} onBack={() => nav(back)} hideFooter>
        <div className="rounded-2xl bg-gradient-to-br from-navy-900 to-brand-700 text-white p-4 flex items-center justify-between"><div><p className="text-xs text-white/60">Balance in hand</p><p className="font-display font-extrabold text-2xl">{money(bal.balance)}</p></div><div className="text-right"><p className="text-xs text-white/60">After this expense</p><p className={cn('font-display font-bold text-lg', after < 0 ? 'text-rose-300' : 'text-emerald-300')}>{money(after)}</p></div></div>
        <FormSection n={1} title="What was it for?" desc="Choose a category and enter the amount" error={!!(err.category || err.amount)}>
          <div className="space-y-5">
            <FieldWrap label="Category" error={err.category}><div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">{getList('expenseCat').map((c) => { const I = CAT_ICONS[c] || FileText; const on = v.category === c; return <button type="button" key={c} onClick={() => setV({ ...v, category: c })} className={cn('rounded-2xl py-3.5 px-1 min-h-[84px] flex flex-col items-center justify-center gap-1.5 border-2 transition-all active:scale-95', on ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line bg-white text-slate-500 hover:border-brand-200')}><I size={22} /><span className="text-[10.5px] tracking-tight font-bold leading-tight text-center break-words">{c.replace(/\s*\/\s*/g, ' / ')}</span></button> })}</div></FieldWrap>
            <FieldWrap label="Amount (₹)" error={err.amount}><input type="number" inputMode="decimal" className={cn('input !text-2xl !font-display !font-extrabold !py-3.5 sm:max-w-xs', err.amount && 'err')} placeholder="0" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} /></FieldWrap>
          </div>
        </FormSection>
        <FormSection n={2} title="Payment & project" desc="How it was paid and which project to charge" error={!!err.projectId}>
          <div className="grid sm:grid-cols-2 gap-4 sm:gap-5">
            <FieldWrap label="Paid by"><div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{['Cash', 'UPI', 'Card', 'Own Pocket'].map((m) => <button type="button" key={m} onClick={() => setV({ ...v, payMode: m })} className={cn('py-3 rounded-xl text-xs font-bold border-2 transition active:scale-95', v.payMode === m ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line bg-white text-slate-500 hover:border-brand-200')}>{m === 'Own Pocket' ? 'My pocket' : m}</button>)}</div></FieldWrap>
            <FieldWrap label="Project" error={err.projectId}><select className="input" value={v.projectId} onChange={(e) => setV({ ...v, projectId: e.target.value })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></FieldWrap>
          </div>
        </FormSection>
        <FormSection n={3} title="Bill photo" desc="Attach the receipt so the office can verify it" error={!!err.receipts}>
          <div className="space-y-5">
            <FieldWrap label="Bill / receipt photo" error={err.receipts}><FilesInput value={v.receipts} onChange={(x) => setV({ ...v, receipts: x })} capture imagesOnly big={!desktop} /></FieldWrap>
            <FieldWrap label="Note (optional)"><input className="input" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} placeholder="e.g. Petrol for JCB" /></FieldWrap>
          </div>
        </FormSection>
        <div className="sticky bottom-0 -mx-3 sm:mx-0 px-3 sm:px-0 py-3 sm:py-0 bg-white/90 backdrop-blur sm:bg-transparent border-t border-line sm:border-0 grid grid-cols-[auto_1fr] sm:flex sm:justify-end gap-3"><Button variant="outline" size={desktop ? 'md' : 'lg'} onClick={() => nav(back)}>Cancel</Button><Button size={desktop ? 'md' : 'lg'} className="min-w-0" icon={<Receipt size={18} />} onClick={submit}>Submit expense</Button></div>
      </FormPage>
    </div>
  )
}

/* ----------------------------------------------------------- attendance */
export function MobileAttendance() {
  const { app, emp } = useMe(); const [now, setNow] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t) }, [])
  const rec = app.d.attendance.find((a) => a.employeeId === emp?.id && a.date === today()); const t = now.toTimeString().slice(0, 5)
  const projects = useMyProjects()
  const act = (out: boolean) => { if (rec) db.update('attendance', rec.id, out ? { checkOut: t } : { checkIn: t, status: 'Present' }); else db.insert('attendance', { companyId: emp.companyId, employeeId: emp.id, date: today(), status: 'Present', checkIn: t, checkOut: '', projectId: projects[0]?.id || '' }); toast.success(out ? `Checked out at ${t}` : `Checked in at ${t}`) }
  const hist = app.d.attendance.filter((a) => a.employeeId === emp?.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
  return (
    <Page title="Attendance">
      <div className="card p-6 text-center mb-5"><p className="text-sm text-muted">{now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</p><p className="font-display font-extrabold text-[52px] tracking-tight leading-none mt-2 tabular-nums">{now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })}<span className="text-xl text-muted">:{String(now.getSeconds()).padStart(2, '0')}</span></p>
        <div className="grid grid-cols-2 gap-3 mt-6"><button disabled={!!rec?.checkIn} onClick={() => act(false)} className="rounded-3xl py-6 bg-emerald-500 text-white disabled:bg-slate-100 disabled:text-slate-400 font-bold active:scale-95 transition shadow-[0_12px_28px_-10px_rgba(16,185,129,.8)] disabled:shadow-none flex flex-col items-center gap-2"><LogIn size={30} />Check In{rec?.checkIn && <span className="text-xs font-semibold opacity-80">{rec.checkIn}</span>}</button><button disabled={!rec?.checkIn || !!rec?.checkOut} onClick={() => act(true)} className="rounded-3xl py-6 bg-rose-500 text-white disabled:bg-slate-100 disabled:text-slate-400 font-bold active:scale-95 transition shadow-[0_12px_28px_-10px_rgba(244,63,94,.8)] disabled:shadow-none flex flex-col items-center gap-2"><LogOut size={30} />Check Out{rec?.checkOut && <span className="text-xs font-semibold opacity-80">{rec.checkOut}</span>}</button></div></div>
      <h3 className="font-display font-bold mb-3">Recent days</h3>{hist.map((a) => <div key={a.id} className="card p-3.5 mb-2.5 flex items-center justify-between"><div><p className="font-semibold text-sm">{fmtDate(a.date)}</p><p className="text-xs text-muted">{a.checkIn || '—'} → {a.checkOut || '—'}</p></div><Badge>{a.status}</Badge></div>)}
    </Page>
  )
}

/* -------------------------------------------------------------- history */
export function MobileHistory() {
  const desktop = useDesktop(); const nav = useNavigate(); const { app, emp } = useMe(); const [tab, setTab] = useState<'reports' | 'expenses'>('reports'); const [view, setView] = useState<Rec | null>(null)
  const reports = app.d.siteReports.filter((r) => r.engineerId === emp?.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30)
  const exps = app.d.expenses.filter((e) => e.employeeId === emp?.id).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 40)
  return (
    <Page title="My Entries" subtitle="Your daily reports and expenses" action={<div className="flex gap-2"><Button variant="outline" size="sm" icon={<Receipt size={15} />} onClick={() => nav('/m/expense')}>Add Expense</Button><Button size="sm" icon={<Plus size={15} />} onClick={() => nav('/m/report')}>Daily Work Entry</Button></div>}>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'reports', label: 'Daily reports', count: reports.length }, { id: 'expenses', label: 'Expenses', count: exps.length }]} className="mb-4" />
      {desktop ? (
        <div className="card overflow-hidden"><div className="table-wrap">
          {tab === 'reports' ? (
            <table className="tbl"><thead><tr><th>Date</th><th>Project</th><th>Work order</th><th className="text-right">Meters</th><th className="text-right">Workers</th><th>Status</th><th>Photos</th></tr></thead>
              <tbody>{reports.map((r) => <tr key={r.id} className="cursor-pointer" onClick={() => setView(r)}><td className="font-semibold whitespace-nowrap">{fmtDate(r.date)}</td><td>{db.get('projects', r.projectId)?.code}</td><td className="text-slate-600">{db.get('workOrders', r.woId)?.woNumber}</td><td className="text-right font-bold tabular-nums">{num(r.metersToday)} m</td><td className="text-right tabular-nums">{r.manpower}</td><td><Badge>{r.status}</Badge></td><td><Thumbs files={r.photos} /></td></tr>)}</tbody></table>
          ) : (
            <table className="tbl"><thead><tr><th>Date</th><th>Category</th><th>Note</th><th>Paid by</th><th className="text-right">Amount</th><th>Bill</th><th>Status</th></tr></thead>
              <tbody>{exps.map((e) => { const I = CAT_ICONS[e.category] || FileText; return <tr key={e.id}><td className="font-semibold whitespace-nowrap">{fmtDate(e.date)}</td><td><span className="inline-flex items-center gap-2"><span className="size-7 rounded-lg bg-amber-50 text-amber-600 grid place-items-center"><I size={15} /></span>{e.category}</span></td><td className="text-slate-600">{e.description}</td><td>{e.payMode}</td><td className="text-right font-semibold tabular-nums">{money(e.amount)}</td><td><Thumbs files={e.receipts} /></td><td><Badge>{e.status}</Badge></td></tr> })}</tbody></table>
          )}
        </div></div>
      ) : tab === 'reports' ? reports.map((r) => <button key={r.id} onClick={() => setView(r)} className="card w-full p-4 mb-3 text-left"><div className="flex justify-between"><p className="font-semibold">{fmtDate(r.date)}</p><Badge>{r.status}</Badge></div><p className="text-xs text-muted mt-1 truncate">{db.get('projects', r.projectId)?.code} · {db.get('workOrders', r.woId)?.woNumber}</p><div className="flex gap-5 mt-3 text-sm"><span><b className="font-display text-lg">{num(r.metersToday)}</b> <span className="text-muted text-xs">m</span></span><span><b>{r.manpower}</b> <span className="text-muted text-xs">workers</span></span>{r.photos?.length > 0 && <span className="ml-auto"><Thumbs files={r.photos} /></span>}</div></button>)
        : exps.map((e) => <div key={e.id} className="card p-4 mb-3 flex items-center gap-3"><div className="size-11 rounded-2xl bg-amber-50 text-amber-600 grid place-items-center">{(() => { const I = CAT_ICONS[e.category] || FileText; return <I size={20} /> })()}</div><div className="flex-1 min-w-0"><p className="font-semibold text-sm truncate">{e.category}</p><p className="text-xs text-muted">{fmtDate(e.date)} · {e.payMode}</p></div><div className="text-right"><p className="font-bold">{money(e.amount)}</p><div className="mt-1 flex items-center gap-1.5 justify-end"><Thumbs files={e.receipts} /><Badge>{e.status}</Badge></div></div></div>)}
      {((tab === 'reports' && !reports.length) || (tab === 'expenses' && !exps.length)) && <p className="text-center text-muted py-12">Nothing here yet.</p>}
      <ReportView r={view} onClose={() => setView(null)} />
    </Page>
  )
}
export function MobileMore() {
  const { app } = useMe(); const nav = useNavigate()
  return (
    <Page title="Menu" back>
      <div className="card divide-y divide-line">{[['/m/projects', HardHat, 'My Projects'], ['/m/report', History, 'Previous entries'], ['/m/bill', Camera, 'Upload bill photo'], ['/m/attendance', Clock, 'Attendance']].map(([to, I, l]: any) => <Link key={to} to={to} className="flex items-center gap-4 p-4"><I size={20} className="text-brand-600" /><span className="font-semibold flex-1">{l}</span><ChevronRight className="text-slate-300" /></Link>)}</div>
      <Button variant="danger" size="lg" className="w-full mt-6" icon={<LogOut size={18} />} onClick={() => { setSession({ userId: null }); nav('/login') }}>Sign out</Button>
      <p className="text-center text-xs text-muted mt-6">NEXORA ERP · {app.user?.name}</p>
    </Page>
  )
}
export { User, Ruler, runningReports, daysAgo, sum }

/* ------------------------------------------------ list pages (table + add button) */
function EntryPage({ kind }: { kind: 'report' | 'expense' | 'bill' }) {
  const nav = useNavigate(); const [sp] = useSearchParams(); const { app, emp } = useMe()
  const [q, setQ] = useState(''); const [st, setSt] = useState(''); const [view, setView] = useState<Rec | null>(null)
  const base = kind === 'report' ? '/m/report' : kind === 'expense' ? '/m/expense' : '/m/bill'
  const isNew = sp.get('new'); const editId = sp.get('edit')
  if (kind === 'report' && (isNew || editId)) return <MobileReport editId={editId} back={base} />
  if (kind !== 'report' && isNew) return <MobileExpense photoFirst={isNew === 'bill'} back={base} />
  const isRep = kind === 'report'
  const all: Rec[] = isRep
    ? app.d.siteReports.filter((r) => r.engineerId === emp?.id)
    : app.d.expenses.filter((e) => e.employeeId === emp?.id && (kind === 'expense' || e.receipts?.length))
  const sorted = [...all].sort((a, b) => b.date.localeCompare(a.date))
  const statuses = [...new Set(sorted.map((r) => r.status))]
  const needle = q.trim().toLowerCase()
  const rows = sorted.filter((r) => (!st || r.status === st) && (!needle || JSON.stringify([r.date, r.status, r.category, r.description, r.payMode, db.get('projects', r.projectId)?.code, db.get('workOrders', r.woId)?.woNumber]).toLowerCase().includes(needle)))
  const title = kind === 'report' ? 'Daily Work Entry' : kind === 'expense' ? 'Add Expense' : 'Upload Bill Photo'
  const btn = kind === 'report' ? 'Add Daily Work Entry' : kind === 'expense' ? 'Add Expense' : 'Upload Bill Photo'
  const Icon = kind === 'report' ? ClipboardList : kind === 'expense' ? Receipt : Camera
  const stats = isRep
    ? [{ label: 'Reports', value: all.length, icon: <ClipboardList size={20} />, tone: 'blue' as const }, { label: 'Meters laid', value: sum(all, (r) => r.metersToday), format: (n: number) => num(n) + ' m', icon: <Ruler size={20} />, tone: 'teal' as const }, { label: 'Avg workers', value: all.length ? sum(all, (r) => +r.manpower || 0) / all.length : 0, icon: <User size={20} />, tone: 'violet' as const }, { label: 'This month', value: all.filter((r) => r.date.slice(0, 7) === today().slice(0, 7)).length, icon: <Clock size={20} />, tone: 'gold' as const }]
    : [{ label: 'Entries', value: all.length, icon: <Receipt size={20} />, tone: 'blue' as const }, { label: 'Total spent', value: sum(all, (e) => +e.amount || 0), format: money, icon: <Wallet size={20} />, tone: 'navy' as const }, { label: 'Pending', value: sum(all.filter((e) => e.status === 'Pending'), (e) => +e.amount || 0), format: money, icon: <Clock size={20} />, tone: 'gold' as const }, { label: 'Approved', value: sum(all.filter((e) => e.status === 'Approved'), (e) => +e.amount || 0), format: money, icon: <CheckCircle2 size={20} />, tone: 'green' as const }]
  const del = async (r: Rec) => { if (await confirmDialog({ title: 'Delete this entry?', message: `${fmtDate(r.date)} will be removed permanently.`, confirmText: 'Delete', danger: true })) { db.remove(isRep ? 'siteReports' : 'expenses', r.id); toast.success('Entry deleted') } }
  const actions = (r: Rec) => <div className="flex gap-1.5 justify-end">
    {isRep && <button title="Edit" onClick={() => nav(`${base}?edit=${r.id}`)} className="size-8 rounded-lg grid place-items-center bg-brand-50 text-brand-600 hover:bg-brand-100 hover:scale-110 transition"><Pencil size={15} /></button>}
    {(isRep || r.status === 'Pending') && <button title="Delete" onClick={() => del(r)} className="size-8 rounded-lg grid place-items-center bg-rose-50 text-rose-500 hover:bg-rose-100 hover:scale-110 transition"><Trash2 size={15} /></button>}
  </div>
  return (
    <div className="pb-6 animate-[pagein_.3s_ease-out]">
      <PageHeader icon={<Icon size={24} />} title={title} subtitle={isRep ? 'Your daily site progress reports' : kind === 'expense' ? 'Your site expenses and their approval status' : 'Expenses with a bill or receipt attached'} actions={<Button size="lg" icon={<Plus size={18} />} onClick={() => nav(`${base}?new=1`)}>{btn}</Button>} />
      <div className="hidden sm:grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">{stats.map((s, i) => <StatCard key={s.label} {...s} delay={i * 0.05} />)}</div>
      <Card className="overflow-hidden">
        <div className="p-4 border-b border-line flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-sm"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="input !pl-10 !py-2.5 bg-slate-50 border-transparent focus:bg-white" /></div>
          <select value={st} onChange={(e) => setSt(e.target.value)} className="h-10 px-3 rounded-xl border border-line bg-white text-[13px] font-semibold text-slate-600 outline-none"><option value="">Status: All</option>{statuses.map((x) => <option key={x}>{x}</option>)}</select>
          <span className="ml-auto text-sm text-muted"><b className="text-ink">{rows.length}</b> records</span>
        </div>
        {desktop_(rows, isRep, actions, setView)}
        {!rows.length && <Empty title="Nothing here yet" hint={`Use “${btn}” to add the first one.`} />}
      </Card>
      <ReportView r={view} onClose={() => setView(null)} />
    </div>
  )
}
function desktop_(rows: Rec[], isRep: boolean, actions: (r: Rec) => ReactNode, setView: (r: Rec) => void) {
  if (!rows.length) return null
  return (
    <>
      {/* phones: one compact card per entry */}
      <div className="md:hidden divide-y divide-line">
        {rows.map((r) => isRep ? (
          <div key={r.id} onClick={() => setView(r)} className="p-4 flex items-center gap-3 active:bg-slate-50">
            <div className="flex-1 min-w-0"><p className="font-semibold">{fmtDate(r.date)}</p><p className="text-xs text-muted truncate">{db.get('projects', r.projectId)?.code} · {db.get('workOrders', r.woId)?.woNumber}</p><div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2"><b className="font-display whitespace-nowrap">{num(r.metersToday)} m</b><span className="text-xs text-muted whitespace-nowrap">{r.manpower} workers</span><Badge>{r.status}</Badge></div></div>
            <div onClick={(e) => e.stopPropagation()}>{actions(r)}</div>
          </div>
        ) : (() => { const I = CAT_ICONS[r.category] || FileText; return (
          <div key={r.id} className="p-4 flex items-center gap-3">
            <span className="size-10 rounded-xl bg-amber-50 text-amber-600 grid place-items-center shrink-0"><I size={18} /></span>
            <div className="flex-1 min-w-0"><p className="font-semibold truncate">{r.category}</p><p className="text-xs text-muted truncate">{fmtDate(r.date)} · {r.payMode}</p><div className="mt-1.5"><Badge>{r.status}</Badge></div></div>
            <div className="text-right"><p className="font-bold">{money(r.amount)}</p><div className="mt-1.5">{actions(r)}</div></div>
          </div>) })())}
      </div>
      {/* tablets & desktop: table */}
      <div className="table-wrap hidden md:block">
        {isRep ? (
          <table className="tbl"><thead><tr><th>Date</th><th>Project</th><th>Work order</th><th className="text-right">Meters</th><th className="text-right">Workers</th><th>Status</th><th>Photos</th><th /></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id} className="cursor-pointer" onClick={() => setView(r)}><td className="font-semibold whitespace-nowrap">{fmtDate(r.date)}</td><td>{db.get('projects', r.projectId)?.code}</td><td className="text-slate-600">{db.get('workOrders', r.woId)?.woNumber}</td><td className="text-right font-bold tabular-nums">{num(r.metersToday)} m</td><td className="text-right tabular-nums">{r.manpower}</td><td><Badge>{r.status}</Badge></td><td><Thumbs files={r.photos} /></td><td onClick={(e) => e.stopPropagation()}>{actions(r)}</td></tr>)}</tbody></table>
        ) : (
          <table className="tbl"><thead><tr><th>Date</th><th>Category</th><th>Note</th><th>Paid by</th><th className="text-right">Amount</th><th>Bill</th><th>Status</th><th /></tr></thead>
            <tbody>{rows.map((e) => { const I = CAT_ICONS[e.category] || FileText; return <tr key={e.id}><td className="font-semibold whitespace-nowrap">{fmtDate(e.date)}</td><td><span className="inline-flex items-center gap-2 whitespace-nowrap"><span className="size-7 rounded-lg bg-amber-50 text-amber-600 grid place-items-center"><I size={15} /></span>{e.category}</span></td><td className="text-slate-600">{e.description}</td><td>{e.payMode}</td><td className="text-right font-semibold tabular-nums">{money(e.amount)}</td><td><Thumbs files={e.receipts} /></td><td><Badge>{e.status}</Badge></td><td>{actions(e)}</td></tr> })}</tbody></table>
        )}
      </div>
    </>
  )
}
export const MobileReportPage = () => <EntryPage kind="report" />
export const MobileExpensePage = () => <EntryPage kind="expense" />
export const MobileBillPage = () => <EntryPage kind="bill" />
