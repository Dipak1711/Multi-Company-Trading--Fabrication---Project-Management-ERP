import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ClipboardList, Clock, HardHat, LayoutDashboard, Receipt, Bell, Check, ChevronDown, ChevronRight, ChevronsUpDown, Command, LogOut, Menu, Search, X } from 'lucide-react'
import { useApp, lowStock, homeFor } from '../lib/domain'
import { roleMods } from '../lib/perms'
import { setSession, toast } from '../lib/store'
import { cn, today } from '../lib/utils'
import { Avatar, Modal } from '../components/ui'
import { FLAT, matchNav, canSee } from './nav'
import Sidebar from './Sidebar'
import { Logo } from './Logo'
import { useAlerts } from '../lib/alerts'

export const COMPANY_COLORS = ['#3a67f2', '#C9A24B', '#14B8A6', '#8B5CF6']
export const coColor = (app: any, id: string) => COMPANY_COLORS[Math.max(0, app.d.companies.findIndex((c: any) => c.id === id)) % 4]

function CompanySwitcher() {
  const app = useApp(); const [open, setOpen] = useState(false)
  const cur = app.isAll ? { name: 'All Companies', short: 'ALL', sub: 'Consolidated group view' } : { ...app.company, sub: app.company?.type }
  const pick = (id: string) => { setSession({ companyId: id }); setOpen(false); toast.info(id === 'all' ? 'Showing consolidated group data' : `Switched to ${app.d.companies.find((c) => c.id === id)?.name}`) }
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} onBlur={() => setTimeout(() => setOpen(false), 160)} className="flex items-center gap-3 pl-2 pr-3 h-11 rounded-2xl bg-white border border-line hover:border-brand-300 hover:shadow-soft transition">
        <span className="size-8 rounded-xl grid place-items-center text-white text-[11px] font-extrabold" style={{ background: app.isAll ? 'linear-gradient(135deg,#0B1B3A,#2850DD)' : coColor(app, app.cid) }}>{cur.short}</span>
        <span className="text-left hidden sm:block leading-tight"><span className="block text-[13px] font-bold text-ink max-w-[190px] truncate">{cur.name}</span><span className="block text-[11px] text-muted max-w-[190px] truncate">{cur.sub}</span></span>
        <ChevronsUpDown size={15} className="text-slate-400" />
      </button>
      <AnimatePresence>{open && (
        <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} className="absolute left-0 top-full mt-2 w-[310px] z-50 bg-white rounded-2xl border border-line shadow-lift p-2">
          <p className="px-3 pt-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">Switch company</p>
          {app.canAll && <button onMouseDown={() => pick('all')} className={cn('w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50', app.isAll && 'bg-brand-50/70')}><span className="size-9 rounded-xl grid place-items-center text-white text-[11px] font-extrabold bg-gradient-to-br from-navy-900 to-brand-600">ALL</span><span className="flex-1 text-left leading-tight"><span className="block text-sm font-semibold">All Companies</span><span className="block text-xs text-muted">Consolidated group view</span></span>{app.isAll && <Check size={16} className="text-brand-600" />}</button>}
          {app.allowed.map((c) => (
            <button key={c.id} onMouseDown={() => pick(c.id)} className={cn('w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50', app.cid === c.id && 'bg-brand-50/70')}>
              <span className="size-9 rounded-xl grid place-items-center text-white text-[11px] font-extrabold" style={{ background: coColor(app, c.id) }}>{c.short}</span>
              <span className="flex-1 text-left leading-tight"><span className="block text-sm font-semibold">{c.name}</span><span className="block text-xs text-muted">{c.type} · {c.city}</span></span>{app.cid === c.id && <Check size={16} className="text-brand-600" />}
            </button>
          ))}
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}

function Notifications() {
  const nav = useNavigate(); const [open, setOpen] = useState(false); const items = useAlerts()
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} onBlur={() => setTimeout(() => setOpen(false), 160)} className="relative size-11 rounded-2xl bg-white border border-line grid place-items-center text-slate-500 hover:text-brand-600 hover:border-brand-300 transition"><Bell size={18} />{items.length > 0 && <span className="absolute top-2.5 right-2.5 size-2.5 rounded-full bg-rose-500 ring-2 ring-white" />}</button>
      <AnimatePresence>{open && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute right-0 top-full mt-2 w-[330px] bg-white border border-line rounded-2xl shadow-lift p-2 z-50">
          <p className="px-3 pt-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">Notifications</p>
          {items.length ? items.map((n) => <button key={n.id} onMouseDown={() => nav(n.to)} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 text-left"><span className={cn('size-2 rounded-full shrink-0', n.tone)} /><span className="text-sm text-slate-700 flex-1">{n.text}<span className="block text-[11px] text-muted">{n.division}</span></span></button>) : <p className="p-4 text-sm text-muted text-center">You're all caught up 🎉</p>}
          <button onMouseDown={() => nav('/common/notifications')} className="w-full text-center text-sm font-semibold text-brand-600 py-2.5 border-t border-line mt-1">View all notifications</button>
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp(); const nav = useNavigate(); const [q, setQ] = useState(''); const [sel, setSel] = useState(0)
  const mods = roleMods(app.role)
  const all = [{ path: '/home', label: 'Dashboard', group: 'Overview' }, ...FLAT.filter((f) => canSee(f, app.role, mods)).map((f) => ({ path: f.path, label: f.label, group: f.section.short + ' › ' + f.group.label }))]
  const res = all.filter((i) => (i.label + ' ' + i.group).toLowerCase().includes(q.toLowerCase())).slice(0, 9)
  useEffect(() => { setSel(0) }, [q]); useEffect(() => { if (open) setQ('') }, [open])
  const go = (p: string) => { nav(p); onClose() }
  return (
    <Modal open={open} onClose={onClose} title="Quick navigation" width="max-w-lg">
      <input autoFocus className="input mb-3" placeholder="Jump to any page… (e.g. stock, payroll, invoices)" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowDown') setSel((s) => Math.min(res.length - 1, s + 1)); if (e.key === 'ArrowUp') setSel((s) => Math.max(0, s - 1)); if (e.key === 'Enter' && res[sel]) go(res[sel].path) }} />
      <div className="space-y-1">{res.map((r, i) => <button key={r.path} onMouseEnter={() => setSel(i)} onClick={() => go(r.path)} className={cn('w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm text-left', i === sel ? 'bg-brand-50 text-brand-700' : 'hover:bg-slate-50')}><span className="font-semibold">{r.label}</span><span className="text-xs text-muted">{r.group}</span></button>)}{!res.length && <p className="text-sm text-muted text-center py-6">No matching pages</p>}</div>
    </Modal>
  )
}

export default function Shell() {
  const app = useApp(); const loc = useLocation(); const nav = useNavigate()
  const [drawer, setDrawer] = useState(false); const [cmd, setCmd] = useState(false); const [menu, setMenu] = useState(false)
  useEffect(() => { setDrawer(false) }, [loc.pathname])
  useEffect(() => { const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmd((c) => !c) } }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [])
  useEffect(() => { document.getElementById('main-scroll')?.scrollTo({ top: 0 }) }, [loc.pathname])
  useEffect(() => { // label table cells so wide tables can stack as cards on phones
    const root = document.getElementById('main-scroll'); if (!root) return
    let raf = 0
    const run = () => root.querySelectorAll('table.tbl').forEach((t) => {
      const ths = [...t.querySelectorAll('thead th')].map((h) => (h.textContent || '').trim())
      if (ths.length > 3 && !t.classList.contains('hidden')) t.classList.add('tbl-stack')
      t.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => { if (!td.hasAttribute('data-label')) td.setAttribute('data-label', ths[i] ?? '') }))
    })
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(run) })
    mo.observe(root, { childList: true, subtree: true }); run()
    return () => { mo.disconnect(); cancelAnimationFrame(raf) }
  }, [loc.pathname])
  const [qs] = useSearchParams(); const cur = matchNav(loc.pathname); const sec = cur?.section
  const crumbs: { label: string; to?: string }[] = loc.pathname.startsWith('/home') ? [{ label: 'Dashboard' }] : cur ? [{ label: 'Dashboard', to: homeFor(app.role) }, ...(sec!.id === 'mywork' ? [] : [{ label: sec!.label }]), ...(cur.group.path ? [] : [{ label: cur.group.label }]), { label: cur.label, to: qs.has('new') || qs.has('edit') ? loc.pathname : undefined }, ...(qs.has('new') ? [{ label: 'New' }] : qs.has('edit') ? [{ label: 'Edit' }] : [])] : []
  return (
    <div className="h-dvh flex bg-surface print-root">
      <aside className="hidden lg:block w-[304px] shrink-0 h-full"><Sidebar /></aside>
      <AnimatePresence>{drawer && <>
        <motion.div className="fixed inset-0 z-40 bg-navy-950/60 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
        <motion.aside className="fixed inset-y-0 left-0 w-[290px] z-50 lg:hidden shadow-2xl" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: 'spring', stiffness: 340, damping: 34 }}><Sidebar onNavigate={() => setDrawer(false)} /><button onClick={() => setDrawer(false)} className="absolute top-5 right-4 text-slate-400"><X /></button></motion.aside>
      </>}</AnimatePresence>
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="topbar h-[72px] shrink-0 px-4 sm:px-7 flex items-center gap-3 bg-surface/80 backdrop-blur-xl z-30 border-b border-line/60">
          <button className="lg:hidden size-11 rounded-2xl bg-white border border-line grid place-items-center" onClick={() => setDrawer(true)}><Menu size={19} /></button>
          <CompanySwitcher />
          <button onClick={() => setCmd(true)} className="hidden md:flex items-center gap-3 h-11 px-4 ml-2 flex-1 max-w-md rounded-2xl bg-white border border-line text-sm text-slate-400 hover:border-brand-300 transition"><Search size={16} />Search pages, modules…<span className="ml-auto flex items-center gap-1 text-[11px] bg-slate-100 rounded-md px-1.5 py-0.5 font-semibold text-slate-500"><Command size={10} />K</span></button>
          <div className="ml-auto flex items-center gap-2.5">
            <button onClick={() => setCmd(true)} className="md:hidden size-11 rounded-2xl bg-white border border-line grid place-items-center text-slate-500"><Search size={18} /></button>
            <Notifications />
            <div className="relative">
              <button onClick={() => setMenu(!menu)} onBlur={() => setTimeout(() => setMenu(false), 160)} className="flex items-center gap-2.5 pl-1.5 pr-3 h-11 rounded-2xl bg-white border border-line hover:border-brand-300 transition"><Avatar name={app.user?.name || 'U'} size={32} /><span className="hidden sm:block text-left leading-tight"><span className="block text-[13px] font-bold">{app.user?.name}</span><span className="block text-[11px] text-muted">{app.role}</span></span></button>
              <AnimatePresence>{menu && <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute right-0 top-full mt-2 w-56 bg-white border border-line rounded-2xl shadow-lift p-2 z-50"><div className="px-3 py-2"><p className="text-sm font-bold">{app.user?.name}</p><p className="text-xs text-muted">{app.user?.title}</p></div><button onMouseDown={() => { setSession({ userId: null }); nav('/login') }} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50"><LogOut size={16} />Sign out</button></motion.div>}</AnimatePresence>
            </div>
          </div>
        </header>
        <main id="main-scroll" className={cn('flex-1 overflow-y-auto scroll-smooth-y px-4 sm:px-7 py-6', app.role === 'Site Engineer' && 'pb-28 lg:pb-6')}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={loc.pathname + app.cid} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }} className="max-w-[1500px] mx-auto pb-10" style={{ ['--d1' as any]: sec?.c1 || '#2850DD', ['--d2' as any]: sec?.c2 || '#0B1B3A' }}>
              {crumbs.length > 1 && <div className="flex items-center gap-2 text-[12.5px] mb-4 no-print flex-wrap">{sec && <span className="size-2.5 rounded-full" style={{ background: sec.c1 }} />}{crumbs.map((c, i) => <span key={i} className="flex items-center gap-2">{i > 0 && <ChevronRight size={12} className="text-slate-300" />}{c.to ? <Link to={c.to} className="text-muted hover:text-brand-700 font-medium">{c.label}</Link> : <span className={i === crumbs.length - 1 ? 'font-bold text-ink' : 'text-muted font-medium'}>{c.label}</span>}</span>)}</div>}
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      {app.role === 'Site Engineer' && <BottomBar />}
      <CommandPalette open={cmd} onClose={() => setCmd(false)} />
    </div>
  )
}
export { Link, Logo }

/** Bottom navigation for phones (Site Engineer): five big icons. */
function BottomBar() {
  const loc = useLocation()
  const tabs = [{ to: '/m', label: 'Home', icon: LayoutDashboard, end: true }, { to: '/m/report', label: 'Work', icon: ClipboardList }, { to: '/m/expense', label: 'Expense', icon: Receipt }, { to: '/m/attendance', label: 'Attendance', icon: Clock }, { to: '/m/projects', label: 'Projects', icon: HardHat }]
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-line grid grid-cols-5 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgba(15,27,58,.18)]">
      {tabs.map((t) => { const on = t.end ? loc.pathname === t.to : loc.pathname.startsWith(t.to); return (
        <NavLink key={t.to} to={t.to} className="flex flex-col items-center gap-0.5 py-1 relative">
          {on && <motion.span layoutId="tab-dot" className="absolute -top-1.5 h-1 w-8 rounded-full bg-brand-600" />}
          <span className={cn('size-9 rounded-2xl grid place-items-center transition', on ? 'bg-brand-50 text-brand-700' : 'text-slate-400')}><t.icon size={21} strokeWidth={on ? 2.4 : 2} /></span>
          <span className={cn('text-[10.5px]', on ? 'font-bold text-brand-700' : 'font-medium text-slate-500')}>{t.label}</span>
        </NavLink>) })}
    </nav>
  )
}
