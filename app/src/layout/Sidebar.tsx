import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Camera, ListChecks, ArrowRight, Handshake, Wrench as WrenchIcon, AlertTriangle, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BarChart3, Bell, BookOpen, Boxes, Briefcase, Building2, CalendarDays, Calculator, CheckCircle2, ChevronDown, ChevronRight, Circle, ClipboardCheck, ClipboardList, Clock, Database, FileSpreadsheet, FileText, FolderOpen, HandCoins, HardHat, History, Landmark, LayoutDashboard, Layers, MapPin, MessageSquare, Package, PackageCheck, PackageMinus, PackagePlus, Phone, Receipt, Ruler, Scale, Settings, ShieldCheck, ShoppingCart, SlidersHorizontal, Tag, Target, TrendingUp, Truck, Undo2, User, Users, Factory, Banknote, Wallet } from 'lucide-react'
import { useApp, homeFor } from '../lib/domain'
import { roleMods } from '../lib/perms'
import { useAlerts } from '../lib/alerts'
import { cn } from '../lib/utils'
import { fmtDate, moneyShort, today } from '../lib/utils'
import { NAV, HOME_ICON, matchNav, canSee } from './nav'
import { Logo } from './Logo'

const RULES: [RegExp, any][] = [
  [/dashboard/i, LayoutDashboard], [/lead/i, Target], [/customer comm/i, MessageSquare], [/customers|client mana/i, Users], [/follow/i, Phone], [/quotation/i, FileText], [/sales order/i, ClipboardList], [/invoice/i, Receipt], [/supplier/i, Truck], [/request/i, ClipboardList], [/purchase order/i, ShoppingCart], [/inward/i, PackagePlus], [/outward/i, PackageMinus], [/bill/i, Receipt], [/return/i, Undo2], [/stock overview/i, Boxes], [/transfer|intercompany/i, ArrowLeftRight], [/adjust/i, SlidersHorizontal], [/alert/i, AlertTriangle], [/movement/i, History],
  [/item|product master/i, Package], [/categor/i, Tag], [/raw material inv/i, Boxes], [/pipe inv/i, Ruler], [/size|thick/i, Layers], [/brand/i, Tag], [/planning/i, CalendarDays], [/production orders/i, Factory], [/consumption/i, Boxes], [/entries/i, ClipboardCheck], [/stages/i, Layers], [/completion/i, CheckCircle2], [/finished/i, PackageCheck], [/quality/i, ShieldCheck], [/costing/i, Calculator], [/daily/i, ClipboardCheck],
  [/project master/i, HardHat], [/work order/i, ClipboardCheck], [/site manage/i, MapPin], [/engineer/i, User], [/attendance/i, Clock], [/progress|profitab/i, TrendingUp], [/meter/i, Ruler], [/advance/i, HandCoins], [/approval/i, CheckCircle2], [/reimburs/i, Banknote], [/document/i, FolderOpen], [/studio|excel/i, FileSpreadsheet],
  [/chart of/i, BookOpen], [/supplier pay/i, ArrowUpRight], [/customer pay/i, ArrowDownLeft], [/bank/i, Landmark], [/expense/i, Receipt], [/journal/i, FileText], [/receivable|payable/i, Wallet], [/profit/i, TrendingUp], [/balance/i, Scale], [/cash flow/i, Banknote], [/employee/i, Users], [/department/i, Briefcase], [/leave/i, CalendarDays], [/salary|payroll/i, Wallet], [/pf/i, ShieldCheck], [/notif/i, Bell], [/compan/i, Building2], [/role|permission/i, ShieldCheck], [/user/i, Users], [/backup/i, Database], [/setting/i, Settings], [/report/i, BarChart3],
]
const TONES = ['bg-amber-100 text-amber-700', 'bg-rose-100 text-rose-600', 'bg-violet-100 text-violet-600', 'bg-emerald-100 text-emerald-600', 'bg-sky-100 text-sky-600', 'bg-orange-100 text-orange-700', 'bg-blue-100 text-blue-600', 'bg-teal-100 text-teal-600']
const TONE: Record<string, string> = { blue: 'bg-blue-100 text-blue-600', amber: 'bg-amber-100 text-amber-700', violet: 'bg-violet-100 text-violet-600', orange: 'bg-orange-100 text-orange-700', emerald: 'bg-emerald-100 text-emerald-600', teal: 'bg-teal-100 text-teal-600', rose: 'bg-rose-100 text-rose-600', sky: 'bg-sky-100 text-sky-600', slate: 'bg-slate-200 text-slate-600' }
const GS: Record<string, [any, string]> = {
  't-dash': [LayoutDashboard, 'blue'], 't-crm': [Handshake, 'emerald'], 't-purchase': [ShoppingCart, 'amber'], 't-inv': [Boxes, 'violet'], 't-rep': [BarChart3, 'orange'],
  'f-dash': [LayoutDashboard, 'orange'], 'f-prod': [Package, 'amber'], 'f-raw': [Boxes, 'teal'], 'f-production': [Factory, 'rose'], 'f-qc': [ShieldCheck, 'emerald'], 'f-rep': [BarChart3, 'violet'],
  'p-dash': [LayoutDashboard, 'teal'], 'p-proj': [HardHat, 'blue'], 'p-wo': [ClipboardCheck, 'violet'], 'p-site': [WrenchIcon, 'amber'], 'p-daily': [ClipboardList, 'emerald'], 'p-exp': [Wallet, 'rose'], 'p-rep': [BarChart3, 'orange'],
  'm-report': [ClipboardList, 'blue'], 'm-expense': [Receipt, 'amber'], 'm-bill': [Camera, 'violet'], 'm-att': [Clock, 'emerald'], 'm-hist': [History, 'sky'], 'm-proj': [HardHat, 'teal'], 's-org': [Building2, 'blue'], 's-data': [Database, 'teal'], 's-lists': [ListChecks, 'violet'], 's-gen': [Settings, 'slate'], 'c-acc': [Banknote, 'emerald'], 'c-hr': [Users, 'blue'], 'c-studio': [FileSpreadsheet, 'teal'], 'c-rep': [FolderOpen, 'amber'],
}
const iconFor = (label: string) => RULES.find(([r]) => r.test(label))?.[1] || Circle
const toneFor = (label: string) => TONES[[...label].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length]

function Leaf({ to, label, color, onNavigate, badge, indent, tone, icon }: { to: string; label: string; color: string; onNavigate?: () => void; badge?: number; indent?: boolean; tone?: string; icon?: any }) {
  const Icon = icon || iconFor(label)
  return (
    <NavLink to={to} onClick={onNavigate} className="block">
      {({ isActive }) => (
        <div className={cn('relative flex items-center gap-3 rounded-2xl px-2 py-1.5 transition-all duration-200', isActive ? 'text-white' : 'text-slate-600 hover:bg-slate-100/80 hover:translate-x-0.5')}>
          {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-2xl" style={{ background: `linear-gradient(100deg, ${color}, ${color}cc)`, boxShadow: `0 10px 22px -10px ${color}` }} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <span className={cn('relative size-8 rounded-xl grid place-items-center shrink-0 transition', isActive ? 'bg-white/25 text-white' : tone ? TONE[tone] : toneFor(label))}><Icon size={indent ? 16 : 17} /></span>
          <span className={cn('relative flex-1 truncate text-[13px]', isActive ? 'font-bold' : 'font-medium')}>{label}</span>
          {!!badge && <span className={cn('relative min-w-6 h-6 px-1.5 rounded-full grid place-items-center text-[11px] font-bold border', isActive ? 'bg-white/25 border-white/30 text-white' : 'bg-white border-slate-200 text-slate-600')}>{badge}</span>}
        </div>
      )}
    </NavLink>
  )
}

const CO_COLORS = ['#2850DD', '#C9A24B', '#0D9488', '#7C3AED']
function SidebarScene() {
  const app = useApp()
  const reports = app.scoped('siteReports'); const latest = reports.map((r) => r.date).sort().pop()
  const meters = reports.filter((r) => r.date === latest).reduce((s, r) => s + (Number(r.metersToday) || 0), 0)
  const idx = Math.max(0, app.d.companies.findIndex((c: any) => c.id === app.cid)); const color = app.isAll ? '#0B1B3A' : CO_COLORS[idx % 4]
  const name = app.isAll ? 'NEXORA GROUP' : (app.company?.name || '').toUpperCase().split(' ').slice(0, 2).join(' ')
  const short = app.isAll ? 'ALL' : app.company?.short
  const strip = (
    <Link to="/projects/daily" className="hidden [@media(max-height:820px)]:flex group items-center gap-3 rounded-2xl bg-white border border-slate-200 shadow-soft px-3 py-2.5">
      <span className="size-9 rounded-xl grid place-items-center text-white text-[10px] font-extrabold shrink-0" style={{ background: color }}>{short}</span>
      <span className="flex-1 min-w-0 leading-tight"><span className="block text-[10.5px] font-semibold text-slate-400 truncate">{name} · {!latest ? 'no data' : latest === today() ? 'Today' : fmtDate(latest).slice(0, 6)}</span><span className="block text-[13.5px] font-bold text-ink">{meters.toLocaleString('en-IN')} m laid</span></span>
      <ArrowRight size={15} className="text-slate-300 group-hover:text-teal-600 transition" />
    </Link>
  )
  return (
    <div className="p-3 shrink-0 border-t border-slate-200/70 bg-[#f8f9fc]">
      {strip}
      <Link to="/projects/daily" className="group block [@media(max-height:820px)]:hidden rounded-2xl overflow-hidden bg-white border border-slate-200 shadow-soft hover:shadow-lift transition-shadow">
        <div className="relative">
          <svg viewBox="0 12 260 104" className="block w-full h-auto" role="img" aria-label="Animated pipeline illustration">
            <defs>
              <linearGradient id="sc-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dbeafe" /><stop offset="1" stopColor="#f8fbff" /></linearGradient>
              <linearGradient id="sc-pipe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6f95ff" /><stop offset=".55" stopColor="#2850dd" /><stop offset="1" stopColor="#1b3aa6" /></linearGradient>
              <linearGradient id="sc-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f3d27a" /><stop offset="1" stopColor="#c9a24b" /></linearGradient>
            </defs>
            <rect width="260" height="124" fill="url(#sc-bg)" />
            <circle cx="226" cy="26" r="13" fill="#ffe08a"><animate attributeName="r" values="12;14;12" dur="5s" repeatCount="indefinite" /></circle>
            <g fill="#fff" opacity=".95"><g><ellipse cx="52" cy="30" rx="16" ry="7" /><ellipse cx="64" cy="26" rx="11" ry="7" /><ellipse cx="42" cy="27" rx="9" ry="6" /><animateTransform attributeName="transform" type="translate" values="-10 0;20 0;-10 0" dur="14s" repeatCount="indefinite" /></g><g><ellipse cx="170" cy="44" rx="13" ry="5.5" /><ellipse cx="180" cy="41" rx="9" ry="5.5" /><animateTransform attributeName="transform" type="translate" values="12 0;-14 0;12 0" dur="11s" repeatCount="indefinite" /></g></g>
            {/* ground */}
            <rect y="104" width="260" height="20" fill="#cfe0f5" /><rect y="104" width="260" height="3" fill="#b7cfee" />
            {/* main pipe */}
            <rect x="-4" y="84" width="268" height="15" rx="7.5" fill="url(#sc-pipe)" />
            <rect x="-4" y="86" width="268" height="3" rx="1.5" fill="#fff" opacity=".35" />
            {[34, 96, 158, 220].map((x) => <rect key={x} x={x} y="81" width="6" height="21" rx="2" fill="#1b3aa6" />)}
            <line x1="0" y1="91.5" x2="260" y2="91.5" stroke="#bfe9ff" strokeWidth="3" strokeLinecap="round" strokeDasharray="10 14" opacity=".95"><animate attributeName="stroke-dashoffset" from="48" to="0" dur="1.6s" repeatCount="indefinite" /></line>
            {/* riser + top pipe */}
            <rect x="170" y="52" width="12" height="36" fill="url(#sc-pipe)" /><rect x="170" y="45" width="100" height="11" rx="5.5" fill="url(#sc-pipe)" />
            <rect x="167" y="52" width="18" height="5" rx="2" fill="#1b3aa6" /><rect x="167" y="80" width="18" height="5" rx="2" fill="#1b3aa6" />
            <line x1="176" y1="86" x2="176" y2="52" stroke="#bfe9ff" strokeWidth="3" strokeLinecap="round" strokeDasharray="8 10"><animate attributeName="stroke-dashoffset" from="0" to="-36" dur="1.2s" repeatCount="indefinite" /></line>
            <line x1="176" y1="50.5" x2="262" y2="50.5" stroke="#bfe9ff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="8 10"><animate attributeName="stroke-dashoffset" from="36" to="0" dur="1.3s" repeatCount="indefinite" /></line>
            {/* valve wheel */}
            <rect x="174" y="34" width="4" height="12" fill="#8a6a25" />
            <g transform="translate(176 30)"><g stroke="url(#sc-gold)" strokeWidth="2.6" strokeLinecap="round"><line x1="-11" y1="0" x2="11" y2="0" /><line x1="0" y1="-11" x2="0" y2="11" /><line x1="-7.8" y1="-7.8" x2="7.8" y2="7.8" /><line x1="-7.8" y1="7.8" x2="7.8" y2="-7.8" /></g><circle r="11" fill="none" stroke="#c9a24b" strokeWidth="2.2" /><circle r="2.6" fill="#8a6a25" /><animateTransform attributeName="transform" type="rotate" additive="sum" from="0" to="360" dur="9s" repeatCount="indefinite" /></g>
            {/* pressure gauge */}
            <g transform="translate(222 31)"><rect x="-1" y="6" width="2" height="9" fill="#64748b" /><circle r="8" fill="#fff" stroke="#c9a24b" strokeWidth="2" /><line x1="0" y1="0" x2="0" y2="-5.5" stroke="#e5484d" strokeWidth="1.6" strokeLinecap="round"><animateTransform attributeName="transform" type="rotate" values="-50;40;-50" dur="4s" repeatCount="indefinite" /></line><circle r="1.4" fill="#334155" /></g>
            {/* drip */}
            <circle cx="6" cy="102" r="2.4" fill="#4f9cff"><animate attributeName="cy" values="100;118" dur="1.8s" repeatCount="indefinite" /><animate attributeName="opacity" values="1;0" dur="1.8s" repeatCount="indefinite" /></circle>
            </svg>
          {/* company sticker */}
          <div className="absolute left-2.5 top-2.5 -rotate-[4deg] group-hover:rotate-0 transition-transform duration-300">
            <div className="flex items-center gap-1.5 rounded-xl bg-white pl-1.5 pr-2.5 py-1 shadow-[0_6px_14px_-6px_rgba(11,27,58,.45)]" style={{ border: `2px dashed ${color}55` }}>
              <span className="size-6 rounded-lg grid place-items-center text-white text-[9.5px] font-extrabold" style={{ background: color }}>{short}</span>
              <span className="text-[9.5px] font-extrabold tracking-wider max-w-[104px] truncate" style={{ color }}>{name}</span>
            </div>
          </div>
        </div>
        <div className="px-3.5 py-2.5 flex items-center gap-3 border-t border-slate-100">
          <span className="size-8 rounded-lg grid place-items-center bg-teal-100 text-teal-600 shrink-0"><HardHat size={16} /></span>
          <span className="flex-1 min-w-0 leading-tight"><span className="block text-[10.5px] font-semibold text-slate-400">Pipeline laid · {!latest ? 'no data' : latest === today() ? 'Today' : fmtDate(latest).slice(0, 6)}</span><span className="block text-[14px] font-bold text-ink">{meters.toLocaleString('en-IN')} m</span></span>
          <ArrowRight size={15} className="text-slate-300 group-hover:text-teal-600 group-hover:translate-x-0.5 transition" />
        </div>
      </Link>
    </div>
  )
}

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const app = useApp(); const loc = useLocation(); const alerts = useAlerts()
  const badges: Record<string, number> = Object.fromEntries(alerts.map((a) => [a.to, a.count]))
  const mods = roleMods(app.role)
  const sections = NAV.map((s) => ({ ...s, groups: s.groups.filter((g) => (g.path ? canSee({ modules: g.modules, roles: g.roles }, app.role, mods) : g.modules.some((m) => mods.includes(m)) && (g.items || []).some((i) => !i.roles || i.roles.includes(app.role)))).map((g) => (g.items ? { ...g, items: g.items.filter((i) => !i.roles || i.roles.includes(app.role)) } : g)) })).filter((s) => s.groups.length)
  const home = homeFor(app.role); const cur = matchNav(loc.pathname); const homeActive = loc.pathname === home || (home === '/home' && loc.pathname.startsWith('/home')); const activeSection = homeActive ? null : cur?.section.id
  const [openSec, setOpenSec] = useState<string | null>(activeSection || (app.role === 'Site Engineer' ? 'mywork' : null))
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(cur ? { [cur.group.id]: true } : {})
  useEffect(() => { if (activeSection) setOpenSec(activeSection); if (cur) setOpenGroups((o) => ({ ...o, [cur.group.id]: true })) }, [activeSection, cur?.group.id])
  return (
    <div className="h-full flex flex-col bg-[#f8f9fc] border-r border-slate-200/80 relative">
      <div className="px-5 h-[76px] flex items-center shrink-0"><Logo light /></div>
      <div className="relative flex-1 min-h-0 flex flex-col">
      <nav className="flex-1 overflow-y-auto thin-scroll px-3 pb-6 space-y-1.5">
        <NavLink to={home} end onClick={onNavigate} className="block">
          {({ isActive }) => <div className={cn('flex items-center gap-3 rounded-2xl px-2 py-2 transition-all', isActive ? 'bg-white shadow-soft border border-gold-400/50' : 'hover:bg-white/70 border border-transparent')}><span className="size-10 rounded-2xl grid place-items-center text-gold-400 bg-gradient-to-br from-navy-800 to-navy-950 ring-1 ring-gold-500/40 shadow-[0_8px_18px_-8px_rgba(11,27,58,.9)]" style={isActive ? { boxShadow: '0 8px 18px -6px rgba(201,162,75,.65)' } : undefined}>{HOME_ICON}</span><span className="font-bold text-[14.5px] text-ink">Dashboard</span></div>}
        </NavLink>
        {sections.map((s) => {
          if (s.id === 'mywork') return <div key={s.id} className="space-y-1 pt-1">{s.groups.map((g) => <Leaf key={g.id} to={g.path!} label={g.label} color={s.c1} onNavigate={onNavigate} tone={GS[g.id]?.[1]} icon={GS[g.id]?.[0]} />)}</div>
          const isOpen = openSec === s.id; const isActive = activeSection === s.id
          return (
            <div key={s.id} className={s.id === 'settings' ? 'pt-2' : ''}>
              {s.id === 'settings' && <div className="flex items-center gap-2 px-2 pb-2 pt-1"><span className="h-px flex-1 bg-slate-200" /><span className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">System</span><span className="h-px flex-1 bg-slate-200" /></div>}
              <button onClick={() => setOpenSec(isOpen ? null : s.id)} className={cn('w-full flex items-center gap-3 rounded-2xl px-2 py-2 text-left transition-all border', isActive ? 'bg-white shadow-soft' : 'border-transparent hover:bg-white/70')} style={isActive ? { borderColor: s.c1 } : undefined}>
                <span className="size-10 rounded-2xl grid place-items-center text-white shrink-0" style={{ background: `linear-gradient(135deg, ${s.c1}, ${s.c2})`, boxShadow: `0 8px 18px -8px ${s.c1}` }}>{s.icon}</span>
                <span className="flex-1 min-w-0"><span className="block text-[13.5px] font-bold text-ink leading-tight truncate tracking-tight">{s.label}</span><span className="block text-[11px] text-slate-400 truncate">{s.tagline}</span></span>
                {isOpen ? <ChevronDown size={17} className="text-slate-400 mr-1" /> : <ChevronRight size={17} className="text-slate-400 mr-1" />}
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
                    <div className="ml-7 pl-3 border-l-2 my-2 space-y-1" style={{ borderColor: s.c1 + '33' }}>
                      {s.groups.map((g) => {
                        if (g.path) return <Leaf key={g.id} to={g.path} label={g.label} color={s.c1} onNavigate={onNavigate} badge={badges[g.path]} tone={GS[g.id]?.[1]} icon={GS[g.id]?.[0]} />
                        const gOpen = !!openGroups[g.id]; const GI = iconFor(g.label); const [GIcon, gTone] = GS[g.id] || [GI, 'slate']
                        return (
                          <div key={g.id}>
                            <button onClick={() => setOpenGroups((o) => ({ ...o, [g.id]: !gOpen }))} className="w-full flex items-center gap-3 rounded-2xl px-2 py-1.5 text-left hover:bg-slate-100/80 transition">
                              <span className={cn('size-8 rounded-xl grid place-items-center shrink-0', TONE[gTone])}><GIcon size={17} /></span>
                              <span className="flex-1 text-[13.5px] font-bold text-ink leading-tight">{g.label}</span>
                              <ChevronDown size={15} className={cn('text-slate-400 transition-transform duration-300 mr-1', !gOpen && '-rotate-90')} />
                            </button>
                            <AnimatePresence initial={false}>
                              {gOpen && (
                                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                                  <div className="ml-6 pl-3 border-l border-slate-200 my-1 space-y-0.5">{g.items!.map((it) => <Leaf key={it.path} to={it.path} label={it.label} color={s.c1} onNavigate={onNavigate} badge={badges[it.path]} indent tone={gTone} />)}</div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                            <span hidden><GI /></span>
                          </div>
                        )
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </nav>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#f8f9fc] to-transparent" />
      </div>
      <SidebarScene />
    </div>
  )
}
export { Layers, Clock }
