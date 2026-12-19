import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Handshake, Wrench as WrenchIcon, AlertTriangle, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BarChart3, Bell, BookOpen, Boxes, Briefcase, Building2, CalendarDays, Calculator, CheckCircle2, ChevronDown, ChevronRight, Circle, ClipboardCheck, ClipboardList, Clock, Database, FileSpreadsheet, FileText, FolderOpen, HandCoins, HardHat, History, Landmark, LayoutDashboard, Layers, MapPin, MessageSquare, Package, PackageCheck, PackageMinus, PackagePlus, Phone, Receipt, Ruler, Scale, Settings, ShieldCheck, ShoppingCart, SlidersHorizontal, Tag, Target, TrendingUp, Truck, Undo2, User, Users, Factory, Banknote, Wallet } from 'lucide-react'
import { useApp } from '../lib/domain'
import { roleMods } from '../lib/perms'
import { useAlerts } from '../lib/alerts'
import { cn } from '../lib/utils'
import { Avatar } from '../components/ui'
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
  's-org': [Building2, 'blue'], 's-data': [Database, 'teal'], 's-gen': [Settings, 'slate'], 'c-acc': [Banknote, 'emerald'], 'c-hr': [Users, 'blue'], 'c-studio': [FileSpreadsheet, 'teal'], 'c-rep': [FolderOpen, 'amber'],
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

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const app = useApp(); const loc = useLocation(); const alerts = useAlerts()
  const badges: Record<string, number> = Object.fromEntries(alerts.map((a) => [a.to, a.count]))
  const mods = roleMods(app.role)
  const sections = NAV.map((s) => ({ ...s, groups: s.groups.filter((g) => (g.path ? canSee({ modules: g.modules, roles: g.roles }, app.role, mods) : g.modules.some((m) => mods.includes(m)) && (g.items || []).some((i) => !i.roles || i.roles.includes(app.role)))).map((g) => (g.items ? { ...g, items: g.items.filter((i) => !i.roles || i.roles.includes(app.role)) } : g)) })).filter((s) => s.groups.length)
  const cur = matchNav(loc.pathname); const homeActive = loc.pathname.startsWith('/home'); const activeSection = homeActive ? null : cur?.section.id
  const [openSec, setOpenSec] = useState<string | null>(activeSection || null)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(cur ? { [cur.group.id]: true } : {})
  useEffect(() => { if (activeSection) setOpenSec(activeSection); if (cur) setOpenGroups((o) => ({ ...o, [cur.group.id]: true })) }, [activeSection, cur?.group.id])
  return (
    <div className="h-full flex flex-col bg-[#f8f9fc] border-r border-slate-200/80 relative">
      <div className="px-5 h-[76px] flex items-center shrink-0"><Logo light /></div>
      <nav className="flex-1 overflow-y-auto thin-scroll px-3 pb-4 space-y-1.5">
        <NavLink to="/home" end onClick={onNavigate} className="block">
          {({ isActive }) => <div className={cn('flex items-center gap-3 rounded-2xl px-2 py-2 transition-all', isActive ? 'bg-white shadow-soft border border-slate-200 text-ink' : 'text-slate-700 hover:bg-white/70')}><span className={cn('size-10 rounded-2xl grid place-items-center border', isActive ? 'bg-gradient-to-br from-gold-400 to-gold-600 text-white border-transparent' : 'bg-white border-slate-200 text-slate-500')}>{HOME_ICON}</span><span className="font-bold text-[14.5px]">Home Dashboard</span></div>}
        </NavLink>
        {sections.map((s) => {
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
      <div className="p-3 shrink-0"><div className="rounded-2xl bg-white border border-slate-200 shadow-soft p-3 flex items-center gap-3"><Avatar name={app.user?.name || 'U'} size={38} /><div className="min-w-0 flex-1"><p className="text-[13px] font-bold truncate">{app.user?.name}</p><p className="text-[11px] text-slate-400 truncate">{app.role}</p></div></div></div>
    </div>
  )
}
export { Layers, Clock }
