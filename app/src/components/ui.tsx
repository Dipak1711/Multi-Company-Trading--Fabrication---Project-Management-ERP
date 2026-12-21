import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, animate, motion, useInView } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Info, Inbox, X, XCircle } from 'lucide-react'
import { cn } from '../lib/utils'

/* ------------------------------------------------------------ Button */
type BtnProps = { variant?: 'primary' | 'soft' | 'ghost' | 'danger' | 'outline' | 'gold'; size?: 'sm' | 'md' | 'lg'; icon?: ReactNode; loading?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>
export function Button({ variant = 'primary', size = 'md', icon, loading, className, children, ...p }: BtnProps) {
  const v = {
    primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-[0_6px_16px_-6px_rgba(40,80,221,.7)] hover:shadow-[0_10px_22px_-8px_rgba(40,80,221,.8)]',
    gold: 'bg-gradient-to-b from-gold-400 to-gold-500 text-navy-950 hover:from-gold-500 hover:to-gold-600 shadow-[0_6px_16px_-6px_rgba(201,162,75,.8)]',
    soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
    ghost: 'text-slate-600 hover:bg-slate-100',
    outline: 'bg-white border border-slate-200 text-slate-700 hover:border-brand-300 hover:text-brand-700 hover:bg-brand-50/40',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
  }[variant]
  const s = { sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-[10px]', md: 'h-10 px-4 text-sm gap-2 rounded-xl', lg: 'h-12 px-6 text-base gap-2 rounded-2xl' }[size]
  return (
    <motion.button whileTap={{ scale: 0.97 }} {...(p as any)} disabled={p.disabled || loading} className={cn('inline-flex items-center justify-center font-semibold transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none select-none whitespace-nowrap', v, s, className)}>
      {loading ? <span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" /> : icon}
      {children}
    </motion.button>
  )
}

/* ------------------------------------------------------------- Badge */
const TONES: Record<string, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15', amber: 'bg-amber-50 text-amber-700 ring-amber-600/20', red: 'bg-rose-50 text-rose-700 ring-rose-600/15',
  blue: 'bg-brand-50 text-brand-700 ring-brand-600/15', slate: 'bg-slate-100 text-slate-600 ring-slate-500/10', violet: 'bg-violet-50 text-violet-700 ring-violet-600/15', sky: 'bg-sky-50 text-sky-700 ring-sky-600/15', orange: 'bg-orange-50 text-orange-700 ring-orange-600/20', pink: 'bg-pink-50 text-pink-700 ring-pink-600/15', gold: 'bg-gold-100 text-gold-600 ring-gold-500/25', teal: 'bg-teal-50 text-teal-700 ring-teal-600/15',
}
const STATUS_TONE: Record<string, string> = {
  Active: 'green', Approved: 'green', Paid: 'green', Completed: 'green', Delivered: 'green', Received: 'green', Done: 'green', Present: 'green', Won: 'green', Accepted: 'green', Closed: 'slate', Reimbursed: 'green', Processed: 'blue', 'Completed Today': 'green', Open: 'blue',
  Pending: 'amber', Partial: 'amber', 'In Progress': 'blue', Sent: 'blue', Planned: 'slate', Draft: 'slate', Planning: 'violet', New: 'blue', Contacted: 'violet', Qualified: 'teal', Proposal: 'gold', 'Half Day': 'amber', 'On Hold': 'amber', Delayed: 'amber', 'Weather Hold': 'violet', Medium: 'amber',
  Rejected: 'red', Overdue: 'red', Unpaid: 'red', Lost: 'red', Absent: 'red', Cancelled: 'red', Expired: 'red', High: 'red', Low: 'slate', Missed: 'red', Stopped: 'red', 'Paid Leave': 'violet', Permanent: 'blue', Contract: 'gold', Inactive: 'slate', Low_: 'slate', Passed: 'green', Rework: 'amber', Healthy: 'green', 'Low stock': 'amber', 'Out of stock': 'red', Ongoing: 'green', 'On track': 'green', 'Super Admin': 'gold', 'Company Admin': 'violet', 'Accounts Manager': 'teal', 'Purchase Manager': 'orange', 'Sales Manager': 'blue', 'Project Manager': 'green', 'Site Engineer': 'sky', 'Fabrication Supervisor': 'pink', 'Store Manager': 'amber', Rejected_: 'red', Day: 'sky', Night: 'violet', Cash: 'green', Account: 'blue', HDPE: 'blue', uPVC: 'teal', MS: 'slate', DI: 'violet', GI: 'sky', CPVC: 'pink', Bank: 'blue', Call: 'blue', Visit: 'green', Email: 'violet', Meeting: 'orange', WhatsApp: 'green', Referral: 'teal',
}
const HASH_TONES = ['blue', 'teal', 'violet', 'orange', 'sky', 'pink', 'green', 'amber']
export const toneOf = (label: string) => STATUS_TONE[label] || HASH_TONES[[...label].reduce((a, c) => a + c.charCodeAt(0), 0) % HASH_TONES.length]
export const TONE_CLASS = TONES
export function Badge({ children, tone, dot = true, className }: { children: ReactNode; tone?: string; dot?: boolean; className?: string }) {
  const t = tone || toneOf(String(children))
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11.5px] font-semibold ring-1 ring-inset whitespace-nowrap', TONES[t], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current opacity-80" />}{children}
    </span>
  )
}

/* -------------------------------------------------------------- Card */
export function Card({ children, className, hover, ...p }: { children: ReactNode; className?: string; hover?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cn('card', hover && 'card-hover', className)}>{children}</div>
}
export function CardHeader({ title, subtitle, action, icon }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 sm:px-5 pt-5 pb-3">
      <div className="flex items-center gap-3 min-w-0">
        {icon && <div className="size-9 rounded-xl bg-brand-50 text-brand-600 grid place-items-center shrink-0">{icon}</div>}
        <div className="min-w-0"><h3 className="font-display font-bold text-[15px] text-ink truncate">{title}</h3>{subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}</div>
      </div>
      {action}
    </div>
  )
}

/* -------------------------------------------------------- CountUp / Stat */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null); const inView = useInView(ref, { once: true })
  const [v, setV] = useState(0)
  useEffect(() => { if (!inView) return; const c = animate(0, value, { duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: setV }); return () => c.stop() }, [inView, value])
  return <span ref={ref}>{format(v)}</span>
}
export function StatCard({ label, value, format = (n) => String(Math.round(n)), icon, tone = 'blue', sub, delay = 0, trend }: { label: string; value: number; format?: (n: number) => string; icon: ReactNode; tone?: 'blue' | 'gold' | 'green' | 'red' | 'violet' | 'teal' | 'navy'; sub?: ReactNode; delay?: number; trend?: number }) {
  const tones = { blue: 'bg-brand-50 text-brand-600', gold: 'bg-gold-100 text-gold-600', green: 'bg-emerald-50 text-emerald-600', red: 'bg-rose-50 text-rose-600', violet: 'bg-violet-50 text-violet-600', teal: 'bg-teal-50 text-teal-600', navy: 'bg-navy-900 text-white' }
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="card card-hover p-4 sm:p-5 relative overflow-hidden group">
      <div className="absolute -right-8 -top-8 size-28 rounded-full bg-gradient-to-br from-brand-100/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      <div className="flex items-start justify-between relative gap-2">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-muted uppercase tracking-wide">{label}</p>
          <p className="font-display font-extrabold text-[19px] sm:text-[26px] leading-tight mt-1.5 text-ink sm:truncate break-words"><CountUp value={value} format={format} /></p>
          {sub && <p className="text-xs text-muted mt-1.5 flex items-center gap-1.5">{trend !== undefined && <span className={cn('font-bold', trend >= 0 ? 'text-emerald-600' : 'text-rose-600')}>{trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}%</span>}{sub}</p>}
        </div>
        <div className={cn('size-9 sm:size-11 rounded-xl sm:rounded-2xl grid place-items-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3', tones[tone])}>{icon}</div>
      </div>
    </motion.div>
  )
}
export function Progress({ value, className, tone = 'brand', height = 8 }: { value: number; className?: string; tone?: 'brand' | 'green' | 'gold' | 'red'; height?: number }) {
  const ref = useRef<HTMLDivElement>(null); const inView = useInView(ref, { once: true })
  const bg = { brand: 'from-brand-500 to-brand-400', green: 'from-emerald-500 to-emerald-400', gold: 'from-gold-500 to-gold-400', red: 'from-rose-500 to-rose-400' }[tone]
  return (
    <div ref={ref} className={cn('w-full bg-slate-100 rounded-full overflow-hidden', className)} style={{ height }}>
      <motion.div className={cn('h-full rounded-full bg-gradient-to-r', bg)} initial={{ width: 0 }} animate={{ width: inView ? `${Math.min(100, Math.max(0, value))}%` : 0 }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }} />
    </div>
  )
}

/* ------------------------------------------------------- Page structure */
export function PageHeader({ title, subtitle, actions, icon, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; icon?: ReactNode; back?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="flex items-center gap-4 min-w-0">
        {back}
        {icon && <div className="hidden sm:grid size-12 rounded-2xl text-white place-items-center shadow-lg" style={{ background: 'linear-gradient(135deg, var(--d1, #2850DD), var(--d2, #0B1B3A))' }}>{icon}</div>}
        <div className="min-w-0"><h1 className="font-display font-extrabold text-2xl sm:text-[28px] text-ink leading-tight">{title}</h1>{subtitle && <p className="text-sm text-muted mt-1">{subtitle}</p>}</div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  )
}
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return <motion.div className={className} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.55, delay, ease: [0.16, 1, 0.3, 1] }}>{children}</motion.div>
}
export function Empty({ title = 'Nothing here yet', hint, action, icon }: { title?: string; hint?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="py-14 px-6 text-center">
      <div className="mx-auto size-16 rounded-3xl bg-gradient-to-br from-brand-50 to-slate-100 grid place-items-center text-brand-500 mb-4">{icon || <Inbox size={28} />}</div>
      <p className="font-display font-bold text-ink">{title}</p>{hint && <p className="text-sm text-muted mt-1 max-w-sm mx-auto">{hint}</p>}{action && <div className="mt-4">{action}</div>}
    </div>
  )
}
export function Skeleton({ className }: { className?: string }) { return <div className={cn('skeleton', className)} /> }
export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn('inline-flex p-1 bg-slate-100/80 rounded-xl gap-0.5 overflow-x-auto max-w-full thin-scroll', className)}>
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)} className={cn('relative px-3.5 h-8 text-[13px] font-semibold rounded-lg whitespace-nowrap transition-colors', value === t.id ? 'text-brand-700' : 'text-slate-500 hover:text-slate-700')}>
          {value === t.id && <motion.span layoutId={`tab-${tabs.map((x) => x.id).join('')}`} className="absolute inset-0 bg-white rounded-lg shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
          <span className="relative">{t.label}{t.count !== undefined && <span className="ml-1.5 text-[11px] opacity-60">{t.count}</span>}</span>
        </button>
      ))}
    </div>
  )
}
export const Avatar = ({ name, size = 36, className }: { name: string; size?: number; className?: string }) => {
  const h = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
  return <div className={cn('rounded-full grid place-items-center text-white font-bold shrink-0', className)} style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, hsl(${h},55%,48%), hsl(${(h + 40) % 360},60%,36%))` }}>{name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</div>
}

/* ---------------------------------------------------------------- Modal */
export function Modal({ open, onClose, title, subtitle, children, footer, width = 'max-w-2xl' }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEffect(() => { if (!open) return; const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); document.body.style.overflow = 'hidden'; return () => { window.removeEventListener('keydown', h); document.body.style.overflow = '' } }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-6">
          <motion.div className="absolute inset-0 bg-navy-950/55 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div role="dialog" className={cn('relative w-full bg-white sm:rounded-3xl rounded-t-3xl shadow-2xl flex flex-col max-h-[92vh]', width)} initial={{ opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: 0.98 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
            <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-line">
              <div><h2 className="font-display font-bold text-lg text-ink">{title}</h2>{subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}</div>
              <button onClick={onClose} className="size-9 rounded-xl grid place-items-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"><X size={18} /></button>
            </div>
            <div className="px-6 py-5 overflow-y-auto scroll-smooth-y flex-1">{children}</div>
            {footer && <div className="px-6 py-4 border-t border-line bg-slate-50/70 sm:rounded-b-3xl flex flex-wrap items-center justify-end gap-2">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

/* ---------------------------------------------------- Toasts + Confirm */
export function Overlays() {
  const [toasts, setToasts] = useState<{ id: number; type: string; msg: string }[]>([])
  const [conf, setConf] = useState<any>(null)
  useEffect(() => {
    const t = (e: any) => { const id = Math.random(); setToasts((x) => [...x, { id, ...e.detail }]); setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 3800) }
    const c = (e: any) => setConf(e.detail)
    window.addEventListener('nexora:toast', t); window.addEventListener('nexora:confirm', c)
    return () => { window.removeEventListener('nexora:toast', t); window.removeEventListener('nexora:confirm', c) }
  }, [])
  const close = (v: boolean) => { conf?.res(v); setConf(null) }
  const icons: any = { success: <CheckCircle2 className="text-emerald-500" size={20} />, error: <XCircle className="text-rose-500" size={20} />, info: <Info className="text-brand-500" size={20} /> }
  return (
    <>
      <div className="fixed top-4 right-4 z-[120] flex flex-col gap-2 w-[min(92vw,380px)] pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} layout initial={{ opacity: 0, x: 60, scale: 0.95 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 60 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }} className="pointer-events-auto bg-white border border-line shadow-lift rounded-2xl px-4 py-3 flex items-start gap-3">
              {icons[t.type]}<p className="text-sm font-medium text-ink flex-1 leading-snug">{t.msg}</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <Modal open={!!conf} onClose={() => close(false)} title={conf?.title || ''} width="max-w-md" footer={<><Button variant="outline" onClick={() => close(false)}>Cancel</Button><Button variant={conf?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{conf?.confirmText || 'Confirm'}</Button></>}>
        <div className="flex gap-3"><div className={cn('size-10 rounded-xl grid place-items-center shrink-0', conf?.danger ? 'bg-rose-50 text-rose-600' : 'bg-brand-50 text-brand-600')}><AlertTriangle size={20} /></div><p className="text-sm text-slate-600 leading-relaxed pt-1.5">{conf?.message}</p></div>
      </Modal>
    </>
  )
}

/* ---------------------------------------------------------- Lightbox */
export function Lightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {src && (
        <motion.div className="fixed inset-0 z-[110] bg-navy-950/85 backdrop-blur-sm grid place-items-center p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.img src={src} className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl bg-white" initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} />
          <button className="absolute top-5 right-5 size-10 rounded-full bg-white/15 text-white grid place-items-center hover:bg-white/25"><X /></button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
