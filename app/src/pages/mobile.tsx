import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Bed, Camera, CheckCircle2, ChevronRight, ClipboardList, Clock, Coffee, FileText, Fuel, HardHat, Home, LogIn, LogOut, MapPin, Plus, Receipt, Ruler, Truck, User, Wallet, Wrench, Hammer, MoreHorizontal, History } from 'lucide-react'
import { useApp, empBalance, projectStats, woStats, runningReports } from '../lib/domain'
import { db, setSession, toast, type Rec } from '../lib/store'
import { cn, fmtDate, money, num, sum, today, daysAgo } from '../lib/utils'
import { Avatar, Badge, Button, Progress, Tabs } from '../components/ui'
import { FieldWrap, FilesInput, Thumbs } from '../components/forms'
import { Logo } from '../layout/Logo'
import { DailyReportForm, ReportView } from './projects'
import { getList } from '../lib/lists'

const useMe = () => { const app = useApp(); const emp = db.get('employees', app.user?.employeeId); return { app, emp } }
const useMyProjects = () => {
  const { app, emp } = useMe()
  return useMemo(() => { const ids = new Set(app.d.allocations.filter((a) => a.employeeId === emp?.id).map((a) => a.projectId)); const mine = app.d.projects.filter((p) => ids.has(p.id) && p.status !== 'Completed'); return mine.length ? mine : app.d.projects.filter((p) => p.companyId === emp?.companyId && p.status === 'Active') }, [app.d, emp?.id])
}
const Page = ({ title, back, children, action }: { title: string; back?: boolean; children: ReactNode; action?: ReactNode }) => {
  const nav = useNavigate()
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="px-4 pb-6">
      <div className="flex items-center gap-3 py-4 sticky top-0 z-10 bg-surface/90 backdrop-blur -mx-4 px-4">{back && <button onClick={() => nav(-1)} className="size-10 rounded-2xl bg-white border border-line grid place-items-center text-lg">‹</button>}<h1 className="font-display font-extrabold text-[22px] flex-1">{title}</h1>{action}</div>
      {children}
    </motion.div>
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
  const bal = empBalance(emp?.id); const myReports = app.d.siteReports.filter((r) => r.engineerId === emp?.id); const doneToday = myReports.some((r) => r.date === today())
  const att = app.d.attendance.find((a) => a.employeeId === emp?.id && a.date === today())
  const Q = ({ to, icon: I, label, sub, tone }: any) => <Link to={to}><motion.div whileTap={{ scale: 0.96 }} className="card p-4 h-full"><div className={cn('size-12 rounded-2xl grid place-items-center mb-3', tone)}><I size={24} /></div><p className="font-display font-bold text-[15px] leading-tight">{label}</p><p className="text-xs text-muted mt-0.5">{sub}</p></motion.div></Link>
  return (
    <div className="px-4 pt-5 pb-8 space-y-5">
      <div><p className="text-sm text-muted">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h2 className="font-display font-extrabold text-2xl">Hello, {app.user?.name.split(' ')[0]} 👋</h2></div>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={cn('rounded-3xl p-4 flex items-center gap-4', doneToday ? 'bg-emerald-50 border border-emerald-200' : 'bg-amber-50 border border-amber-200')}><div className={cn('size-12 rounded-2xl grid place-items-center', doneToday ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white')}>{doneToday ? <CheckCircle2 /> : <ClipboardList />}</div><div className="flex-1"><p className="font-bold">{doneToday ? 'Today\'s report submitted' : 'Today\'s report is pending'}</p><p className="text-xs text-slate-600">{doneToday ? 'Great work! Thank you.' : 'Takes less than 2 minutes'}</p></div>{!doneToday && <Button size="sm" onClick={() => nav('/m/report')}>Submit</Button>}</motion.div>
      <div className="grid grid-cols-2 gap-3.5"><Q to="/m/report" icon={ClipboardList} label="Daily Work Entry" sub="Meters, manpower, photos" tone="bg-brand-50 text-brand-600" /><Q to="/m/expense" icon={Receipt} label="Add Expense" sub="Petrol, food, travel…" tone="bg-amber-50 text-amber-600" /><Q to="/m/bill" icon={Camera} label="Upload Bill Photo" sub="Snap the receipt" tone="bg-violet-50 text-violet-600" /><Q to="/m/attendance" icon={Clock} label="Attendance" sub={att?.checkIn ? `In at ${att.checkIn}${att.checkOut ? ' · Out ' + att.checkOut : ''}` : 'Check in / out'} tone="bg-emerald-50 text-emerald-600" /></div>
      <Link to="/m/expense"><motion.div whileTap={{ scale: 0.98 }} className="rounded-3xl bg-gradient-to-br from-navy-900 to-brand-700 text-white p-5 relative overflow-hidden"><div className="absolute -right-8 -bottom-8 size-32 rounded-full bg-gold-500/25 blur-2xl" /><div className="flex items-center justify-between relative"><div><p className="text-white/60 text-xs font-semibold uppercase tracking-wide">Advance balance in hand</p><p className="font-display font-extrabold text-[34px] mt-1">{money(bal.balance)}</p></div><Wallet size={34} className="text-gold-400" /></div><div className="mt-4 flex gap-6 text-xs relative"><span><span className="text-white/55">Received</span> <b className="text-sm ml-1">{money(bal.given)}</b></span><span><span className="text-white/55">Spent</span> <b className="text-sm ml-1">{money(bal.fromAdvance)}</b></span></div><Progress value={bal.given ? (bal.fromAdvance / bal.given) * 100 : 0} tone="gold" className="mt-3 !bg-white/15" height={6} /></motion.div></Link>
      <div><div className="flex items-center justify-between mb-3"><h3 className="font-display font-bold text-lg">My Projects</h3><Link to="/m/projects" className="text-sm font-semibold text-brand-600">See all</Link></div>
        <div className="space-y-3">{projects.slice(0, 3).map((p) => { const s = projectStats(p); return <Link key={p.id} to={`/m/projects/${p.id}`}><motion.div whileTap={{ scale: 0.98 }} className="card p-4 mb-3"><div className="flex justify-between items-start gap-3"><div className="min-w-0"><p className="text-[11px] font-bold text-brand-600 tracking-wider">{p.code}</p><p className="font-display font-bold leading-snug">{p.name}</p><p className="text-xs text-muted mt-1 flex items-center gap-1"><MapPin size={12} />{p.location}</p></div><ChevronRight className="text-slate-300 shrink-0 mt-2" /></div><div className="flex items-center gap-3 mt-3"><Progress value={s.pct} /><b className="text-sm">{s.pct}%</b></div></motion.div></Link> })}</div></div>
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
export function MobileReport() {
  const nav = useNavigate(); const [done, setDone] = useState<Rec | null>(null)
  if (done) return <Success title="Report submitted!" sub={`${num(done.metersToday)} m recorded for ${fmtDate(done.date)}. The office can see it now.`} onAgain={() => setDone(null)} />
  return <Page title="Daily Work Entry"><DailyReportForm mobile onSaved={setDone} onCancel={() => nav(-1)} /></Page>
}
function Success({ title, sub, onAgain }: { title: string; sub: string; onAgain: () => void }) {
  return (
    <div className="px-6 py-16 text-center"><motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="mx-auto size-24 rounded-full bg-emerald-500 text-white grid place-items-center shadow-[0_16px_40px_-10px_rgba(16,185,129,.7)]"><CheckCircle2 size={52} /></motion.div>
      <motion.h2 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="font-display font-extrabold text-2xl mt-6">{title}</motion.h2><p className="text-muted mt-2">{sub}</p>
      <div className="mt-8 space-y-3"><Link to="/m/history"><Button size="lg" className="w-full">View my entries</Button></Link><Button size="lg" variant="outline" className="w-full" onClick={onAgain}>Add another</Button><Link to="/m" className="block text-sm font-semibold text-brand-600 pt-2">Back to home</Link></div></div>
  )
}

/* -------------------------------------------------------------- expense */
const CAT_ICONS: any = { 'Petrol / Fuel': Fuel, 'Food & Refreshments': Coffee, Transportation: Truck, 'Labour Payment': HardHat, 'Site Material (Local)': Hammer, Accommodation: Bed, 'Tools & Repairs': Wrench, Other: FileText }
export function MobileExpense({ photoFirst }: { photoFirst?: boolean }) {
  const { app, emp } = useMe(); const projects = useMyProjects(); const nav = useNavigate()
  const [v, setV] = useState<any>({ date: today(), category: '', amount: '', description: '', payMode: 'Cash', projectId: projects[0]?.id || '', receipts: [] }); const [err, setErr] = useState<any>({}); const [done, setDone] = useState<Rec | null>(null)
  const bal = empBalance(emp?.id); const after = bal.balance - (v.payMode === 'Own Pocket' ? 0 : +v.amount || 0)
  const submit = () => {
    const e: any = {}; if (!v.category) e.category = 'Pick a category'; if (!(+v.amount > 0)) e.amount = 'Enter the amount'; if (!v.projectId) e.projectId = 'Select project'; if (!v.receipts.length) e.receipts = 'Please attach a bill photo'
    setErr(e); if (Object.keys(e).length) { toast.error(e.receipts && Object.keys(e).length === 1 ? 'Please attach a bill photo' : 'Please complete the required fields'); return }
    const rec = db.insert('expenses', { ...v, companyId: emp.companyId, employeeId: emp.id, amount: +v.amount, description: v.description || v.category, status: 'Pending' }); setDone(rec); toast.success('Expense submitted for approval')
  }
  if (done) return <Success title="Expense saved!" sub={`${money(done.amount)} (${done.category}) sent for approval with your bill.`} onAgain={() => { setDone(null); setV({ ...v, amount: '', description: '', category: '', receipts: [] }) }} />
  return (
    <Page title={photoFirst ? 'Upload Bill' : 'Add Expense'}>
      <div className="space-y-5">
        <div className="rounded-3xl bg-gradient-to-br from-navy-900 to-brand-700 text-white p-4 flex items-center justify-between"><div><p className="text-xs text-white/60">Balance in hand</p><p className="font-display font-extrabold text-2xl">{money(bal.balance)}</p></div><div className="text-right"><p className="text-xs text-white/60">After this expense</p><p className={cn('font-display font-bold text-lg', after < 0 ? 'text-rose-300' : 'text-emerald-300')}>{money(after)}</p></div></div>
        {photoFirst && <FieldWrap label="Bill photo" error={err.receipts}><FilesInput value={v.receipts} onChange={(x) => setV({ ...v, receipts: x })} capture imagesOnly big /></FieldWrap>}
        <FieldWrap label="Category" error={err.category}><div className="grid grid-cols-4 gap-2.5">{getList('expenseCat').map((c) => { const I = CAT_ICONS[c] || FileText; const on = v.category === c; return <button key={c} onClick={() => setV({ ...v, category: c })} className={cn('rounded-2xl py-3 px-1 flex flex-col items-center gap-1.5 border-2 transition-all active:scale-95', on ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line bg-white text-slate-500')}><I size={22} /><span className="text-[10px] font-bold leading-tight text-center">{c.split(' ')[0].replace('/', '')}</span></button> })}</div></FieldWrap>
        <FieldWrap label="Amount (₹)" error={err.amount}><input type="number" inputMode="decimal" className={cn('input !text-3xl !font-display !font-extrabold !py-4 !rounded-2xl text-center', err.amount && 'err')} placeholder="0" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} /></FieldWrap>
        <FieldWrap label="Paid by"><div className="grid grid-cols-4 gap-2">{['Cash', 'UPI', 'Card', 'Own Pocket'].map((m) => <button key={m} onClick={() => setV({ ...v, payMode: m })} className={cn('py-3 rounded-2xl text-xs font-bold border-2 transition active:scale-95', v.payMode === m ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line bg-white text-slate-500')}>{m === 'Own Pocket' ? 'My pocket' : m}</button>)}</div></FieldWrap>
        <FieldWrap label="Project" error={err.projectId}><select className="input !py-3.5 !rounded-2xl !text-base" value={v.projectId} onChange={(e) => setV({ ...v, projectId: e.target.value })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></FieldWrap>
        <FieldWrap label="Note (optional)"><input className="input !py-3.5 !rounded-2xl !text-base" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} placeholder="e.g. Petrol for JCB" /></FieldWrap>
        {!photoFirst && <FieldWrap label="Bill / receipt photo" error={err.receipts}><FilesInput value={v.receipts} onChange={(x) => setV({ ...v, receipts: x })} capture imagesOnly big /></FieldWrap>}
        <div className="sticky bottom-0 bg-white/90 backdrop-blur py-3 -mx-1 px-1"><Button size="lg" className="w-full" icon={<Receipt size={18} />} onClick={submit}>Submit expense</Button></div>
      </div>
    </Page>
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
  const { app, emp } = useMe(); const [tab, setTab] = useState<'reports' | 'expenses'>('reports'); const [view, setView] = useState<Rec | null>(null)
  const reports = app.d.siteReports.filter((r) => r.engineerId === emp?.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30)
  const exps = app.d.expenses.filter((e) => e.employeeId === emp?.id).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 40)
  return (
    <Page title="My Entries">
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'reports', label: 'Daily reports', count: reports.length }, { id: 'expenses', label: 'Expenses', count: exps.length }]} className="mb-4" />
      {tab === 'reports' ? reports.map((r) => <button key={r.id} onClick={() => setView(r)} className="card w-full p-4 mb-3 text-left"><div className="flex justify-between"><p className="font-semibold">{fmtDate(r.date)}</p><Badge>{r.status}</Badge></div><p className="text-xs text-muted mt-1 truncate">{db.get('projects', r.projectId)?.code} · {db.get('workOrders', r.woId)?.woNumber}</p><div className="flex gap-5 mt-3 text-sm"><span><b className="font-display text-lg">{num(r.metersToday)}</b> <span className="text-muted text-xs">m</span></span><span><b>{r.manpower}</b> <span className="text-muted text-xs">workers</span></span>{r.photos?.length > 0 && <span className="ml-auto"><Thumbs files={r.photos} /></span>}</div></button>)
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
      <div className="card divide-y divide-line">{[['/m/projects', HardHat, 'My Projects'], ['/m/history', History, 'Previous entries'], ['/m/bill', Camera, 'Upload bill photo'], ['/m/attendance', Clock, 'Attendance']].map(([to, I, l]: any) => <Link key={to} to={to} className="flex items-center gap-4 p-4"><I size={20} className="text-brand-600" /><span className="font-semibold flex-1">{l}</span><ChevronRight className="text-slate-300" /></Link>)}</div>
      <Button variant="danger" size="lg" className="w-full mt-6" icon={<LogOut size={18} />} onClick={() => { setSession({ userId: null }); nav('/login') }}>Sign out</Button>
      <p className="text-center text-xs text-muted mt-6">NEXORA ERP · {app.user?.name}</p>
    </Page>
  )
}
export { User, Ruler, runningReports, daysAgo, sum }
