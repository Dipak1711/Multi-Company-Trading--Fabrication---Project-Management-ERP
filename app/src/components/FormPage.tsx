import { type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AlertCircle, ArrowLeft, Save } from 'lucide-react'
import { Button } from './ui'
import { cn } from '../lib/utils'

/** A section shown as a card inside the main form card. */
export function FormSection({ n, title, desc, icon, error, children }: { n: number; title: string; desc?: string; icon?: ReactNode; error?: boolean; children: ReactNode }) {
  return (
    <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.04, duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className={cn('rounded-2xl border bg-slate-50/60 overflow-hidden', error ? 'border-rose-300 bg-rose-50/30' : 'border-line')}>
      <header className="flex items-center gap-3 px-4 sm:px-5 py-3 sm:py-3.5 border-b border-line/80 bg-white/70">
        <span className={cn('w-1 h-6 rounded-full shrink-0', error ? 'bg-rose-500' : 'bg-brand-600')} />
        <div className="min-w-0 flex-1"><h2 className="font-display font-bold text-[15px] leading-tight">{title}</h2>{desc && <p className="text-xs text-muted mt-0.5">{desc}</p>}</div>
        {icon && <span className="hidden sm:grid size-8 rounded-lg bg-white border border-line place-items-center text-slate-400">{icon}</span>}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </motion.section>
  )
}

export function FormPage({ title, subtitle, icon, backLabel, onBack, children, onSave, saveLabel = 'Save', onCancel, errorCount = 0, hideFooter, footerExtra }: { title: string; subtitle?: string; icon?: ReactNode; backLabel: string; onBack: () => void; children: ReactNode; onSave?: () => void; saveLabel?: string; onCancel?: () => void; errorCount?: number; hideFooter?: boolean; footerExtra?: ReactNode }) {
  return (
    <div className="max-w-5xl mx-auto min-w-0">
      <button onClick={onBack} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-brand-700 mb-4 group"><span className="size-8 rounded-full bg-white border border-line grid place-items-center group-hover:border-brand-300 group-hover:-translate-x-0.5 transition"><ArrowLeft size={16} /></span>Back to {backLabel}</button>
      {/* one main card: header, numbered sections, actions */}
      <div className="card overflow-hidden">
        <div className="flex items-center gap-4 px-4 sm:px-8 py-4 sm:py-6 border-b border-line bg-gradient-to-r from-slate-50 to-white">
          {icon && <div className="hidden sm:grid size-14 rounded-2xl text-white place-items-center shadow-lg shrink-0" style={{ background: 'linear-gradient(135deg, var(--d1, #2850DD), var(--d2, #0B1B3A))' }}>{icon}</div>}
          <div className="min-w-0"><h1 className="font-display font-extrabold text-[22px] sm:text-[28px] leading-tight">{title}</h1>{subtitle && <p className="text-sm text-muted mt-1">{subtitle}</p>}</div>
        </div>
        {errorCount > 0 && <div className="flex items-center gap-3 border-b border-rose-200 bg-rose-50 px-6 sm:px-8 py-3 text-sm text-rose-700 font-medium"><AlertCircle size={18} className="shrink-0" />Please correct the {errorCount} highlighted field{errorCount > 1 ? 's' : ''} below, then save again.</div>}
        <div className="p-3 sm:p-7 space-y-4 sm:space-y-5">{children}</div>
        {!hideFooter && (
          <div className="px-6 sm:px-8 py-4 border-t border-line bg-slate-50/80 flex flex-wrap items-center gap-3">
            <p className="text-xs text-muted flex-1 min-w-[160px]"><span className="text-rose-500 font-bold">*</span> Required fields{footerExtra}</p>
            <Button variant="outline" onClick={onCancel || onBack}>Cancel</Button>
            {onSave && <Button icon={<Save size={16} />} onClick={onSave}>{saveLabel}</Button>}
          </div>
        )}
      </div>
    </div>
  )
}
