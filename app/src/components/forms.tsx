import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search as SearchIcon } from 'lucide-react'
import { resolveOptions } from '../lib/lists'
import { Camera, FileText, ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react'
import { cn, money, uid } from '../lib/utils'
import { compressImage } from '../lib/exporter'
import { db, useDB, toast } from '../lib/store'
import { docTotals, lineTotal, stockOf } from '../lib/domain'
import { Lightbox } from './ui'

export type Opt = string | { value: string; label: string }
export type FieldDef = {
  key: string; label: string
  type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'tel' | 'email' | 'ref' | 'lines' | 'files' | 'time' | 'checkbox' | 'password'
  required?: boolean; options?: Opt[]; ref?: { col: string; label?: (r: any) => string; scoped?: boolean; filter?: (r: any, form: any) => boolean }
  default?: any | (() => any); span?: 1 | 2; placeholder?: string; hint?: string; min?: number; step?: string; prefix?: string
  readOnly?: (f: any) => boolean; show?: (f: any) => boolean; onChange?: (f: any, v: any) => any
  lines?: { rateKey?: 'purchaseRate' | 'saleRate' | null; itemOnly?: boolean; showStock?: boolean }
  capture?: boolean; imagesOnly?: boolean
}
export const optVal = (o: Opt) => (typeof o === 'string' ? o : o.value)
export const optLab = (o: Opt) => (typeof o === 'string' ? o : o.label)

export function FieldWrap({ label, required, error, hint, children, className }: { label: string; required?: boolean; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      {label && <label className="label">{label}{required && <span className="text-rose-500 ml-0.5">*</span>}</label>}
      {children}
      {error ? <p className="text-xs text-rose-600 mt-1.5 font-medium">{error}</p> : hint ? <p className="text-xs text-muted mt-1.5">{hint}</p> : null}
    </div>
  )
}


/* ------------------------------------------------- searchable dropdown */
export type SOpt = { value: string; label: string; sub?: string }
export function SearchSelect({ value, onChange, options, placeholder = 'Select…', disabled, error, compact }: { value: string; onChange: (v: string) => void; options: SOpt[]; placeholder?: string; disabled?: boolean; error?: boolean; compact?: boolean }) {
  const [open, setOpen] = useState(false); const [q, setQ] = useState(''); const [hi, setHi] = useState(0); const [pos, setPos] = useState({ x: 0, y: 0, w: 300, up: false }); const btn = useRef<HTMLButtonElement>(null)
  const cur = options.find((o) => o.value === value)
  const list = useMemo(() => { const t = q.trim().toLowerCase(); return t ? options.filter((o) => (o.label + ' ' + (o.sub || '')).toLowerCase().includes(t)) : options }, [q, options])
  const openIt = () => { if (disabled) return; const r = btn.current!.getBoundingClientRect(); const up = r.bottom + 340 > window.innerHeight && r.top > 340; setPos({ x: r.left, y: up ? r.top - 6 : r.bottom + 6, w: Math.max(r.width, 280), up }); setQ(''); setHi(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true) }
  const pick = (v: string) => { onChange(v); setOpen(false) }
  useEffect(() => { if (!open) return; const h = () => setOpen(false); window.addEventListener('resize', h); window.addEventListener('scroll', h, true); return () => { window.removeEventListener('resize', h); window.removeEventListener('scroll', h, true) } }, [open])
  useEffect(() => { document.getElementById('ss-active')?.scrollIntoView({ block: 'nearest' }) }, [hi, open])
  return (
    <>
      <button type="button" ref={btn} disabled={disabled} onClick={() => (open ? setOpen(false) : openIt())} className={cn('input flex items-center gap-2 text-left', compact && '!py-2', error && 'err', disabled && 'opacity-60 cursor-not-allowed', open && '!border-brand-500 shadow-[0_0_0_4px_rgba(58,103,242,.12)]')}>
        <span className={cn('flex-1 truncate', !cur && 'text-slate-400')}>{cur ? cur.label : placeholder}</span><ChevronDown size={16} className={cn('text-slate-400 shrink-0 transition-transform', open && 'rotate-180')} />
      </button>
      {open && createPortal(
        <>
          <div className="fixed inset-0 z-[90]" onClick={() => setOpen(false)} />
          <div style={{ position: 'fixed', left: pos.x, top: pos.y, width: pos.w, transform: pos.up ? 'translateY(-100%)' : undefined }} className="z-[91] bg-white rounded-2xl border border-line shadow-lift overflow-hidden">
            <div className="p-2.5 border-b border-line relative"><SearchIcon size={15} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" /><input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setHi(0) }} placeholder={`Search ${options.length} options…`} className="input !pl-9 !py-2 !text-[13px]" onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(list.length - 1, h + 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)) } else if (e.key === 'Enter') { e.preventDefault(); if (list[hi]) pick(list[hi].value) } else if (e.key === 'Escape') setOpen(false) }} /></div>
            <div className="max-h-[280px] overflow-y-auto thin-scroll p-1.5">
              {list.map((o, i) => (
                <button type="button" key={o.value} id={i === hi ? 'ss-active' : undefined} onMouseEnter={() => setHi(i)} onClick={() => pick(o.value)} className={cn('w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-[13px] transition', i === hi ? 'bg-brand-50 text-brand-800' : 'text-slate-700', o.value === value && 'font-semibold')}>
                  <span className="flex-1 min-w-0"><span className="block truncate">{o.label}</span>{o.sub && <span className="block text-[11px] text-muted truncate">{o.sub}</span>}</span>{o.value === value && <Check size={15} className="text-brand-600 shrink-0" />}
                </button>))}
              {!list.length && <p className="text-center text-sm text-muted py-8">No match for “{q}”</p>}
            </div>
            {value && <button type="button" onClick={() => pick('')} className="w-full text-xs font-semibold text-slate-500 hover:text-rose-600 py-2 border-t border-line">Clear selection</button>}
          </div>
        </>, document.body)}
    </>
  )
}

/* ---------------------------------------------------------- files input */
export type FileItem = { name: string; type: string; data: string }
export function FilesInput({ value = [], onChange, capture, imagesOnly, big }: { value: FileItem[]; onChange: (v: FileItem[]) => void; capture?: boolean; imagesOnly?: boolean; big?: boolean }) {
  const camRef = useRef<HTMLInputElement>(null), fileRef = useRef<HTMLInputElement>(null); const [view, setView] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  const add = async (files: FileList | null) => {
    if (!files?.length) return; setBusy(true)
    try {
      const out: FileItem[] = []
      for (const f of Array.from(files)) { if (f.size > 6e6 && !f.type.startsWith('image/')) { toast.error(`${f.name} is larger than 6 MB`); continue } out.push({ name: f.name, type: f.type, data: await compressImage(f) }) }
      onChange([...(value || []), ...out])
    } finally { setBusy(false) }
  }
  const btn = cn('flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-200 text-brand-700 bg-brand-50/50 font-semibold hover:bg-brand-50 hover:border-brand-400 transition', big ? 'h-14 text-[15px] flex-1 min-w-0 whitespace-nowrap px-2' : 'h-10 text-sm px-4')
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {(capture || big) && <button type="button" className={btn} onClick={() => camRef.current?.click()}><Camera size={big ? 22 : 17} />Take Photo</button>}
        <button type="button" className={btn} onClick={() => fileRef.current?.click()}>{imagesOnly ? <ImagePlus size={big ? 22 : 17} /> : <Upload size={big ? 22 : 17} />}{imagesOnly ? 'Gallery' : 'Attach Files'}</button>
        {busy && <span className="self-center text-xs text-muted animate-pulse">Processing…</span>}
      </div>
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = '' }} />
      <input ref={fileRef} type="file" multiple accept={imagesOnly ? 'image/*' : 'image/*,.pdf,.xlsx,.xls,.doc,.docx'} hidden onChange={(e) => { add(e.target.files); e.target.value = '' }} />
      {value?.length > 0 && (
        <div className="flex flex-wrap gap-2.5 mt-3">
          {value.map((f, i) => (
            <div key={i} className="relative group">
              {f.type.startsWith('image/') || f.data.startsWith('data:image') ? <button type="button" onClick={() => setView(f.data)}><img src={f.data} className="size-16 rounded-xl object-cover border border-line group-hover:shadow-lift transition" /></button> : <a href={f.data} download={f.name} className="size-16 rounded-xl border border-line bg-slate-50 grid place-items-center text-slate-500" title={f.name}><FileText size={22} /></a>}
              <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-rose-600 text-white grid place-items-center shadow opacity-0 group-hover:opacity-100 transition"><X size={12} /></button>
            </div>
          ))}
        </div>
      )}
      <Lightbox src={view} onClose={() => setView(null)} />
    </div>
  )
}
export function Thumbs({ files = [] }: { files?: FileItem[] }) {
  const [view, setView] = useState<string | null>(null)
  if (!files?.length) return <span className="text-slate-300">—</span>
  return (
    <div className="flex -space-x-2">
      {files.slice(0, 3).map((f, i) => f.data?.startsWith('data:image') ? <button key={i} onClick={(e) => { e.stopPropagation(); setView(f.data) }}><img src={f.data} className="size-8 rounded-lg object-cover border-2 border-white shadow-sm hover:scale-110 transition" /></button> : <a key={i} href={f.data} download={f.name} className="size-8 rounded-lg bg-slate-100 border-2 border-white grid place-items-center text-slate-500"><FileText size={14} /></a>)}
      {files.length > 3 && <span className="size-8 rounded-lg bg-slate-100 border-2 border-white grid place-items-center text-[11px] font-bold text-slate-500">+{files.length - 3}</span>}
      <Lightbox src={view} onClose={() => setView(null)} />
    </div>
  )
}

/* ---------------------------------------------------------- lines editor */
export function LinesEditor({ value = [], onChange, gstPct = 18, cfg, companyId, error }: { value: any[]; onChange: (v: any[]) => void; gstPct?: number; cfg?: FieldDef['lines']; companyId?: string; error?: string }) {
  const d = useDB(); const items = d.items; const itemOpts = useMemo(() => items.map((it) => ({ value: it.id, label: it.name, sub: [it.brand, it.unit].filter(Boolean).join(' · ') })), [items])
  const set = (i: number, p: any) => onChange(value.map((l, j) => (j === i ? { ...l, ...p } : l)))
  const pickItem = (i: number, id: string) => { const it = items.find((x) => x.id === id); set(i, it ? { itemId: id, desc: it.name, unit: it.unit, rate: cfg?.rateKey ? it[cfg.rateKey] : value[i].rate } : { itemId: '' }) }
  const t = docTotals(value, gstPct)
  return (
    <div className={cn('rounded-2xl border bg-slate-50/50', error ? 'border-rose-300' : 'border-line')}>
      <div className="hidden sm:grid grid-cols-[1fr_84px_100px_110px_32px] gap-2 px-3 pt-3 text-[11px] font-semibold text-muted uppercase tracking-wide"><span>Item / Description</span><span>Qty</span><span>Rate</span><span className="text-right">Amount</span><span /></div>
      <div className="p-3 space-y-2.5">
        {value.map((l, i) => (
          <div key={i} className="grid grid-cols-2 sm:grid-cols-[1fr_84px_100px_110px_32px] gap-2 items-start bg-white sm:bg-transparent p-2.5 sm:p-0 rounded-xl border sm:border-0 border-line">
            <div className="col-span-2 sm:col-span-1 space-y-1.5">
              <SearchSelect compact value={l.itemId || ''} onChange={(x) => pickItem(i, x)} placeholder={cfg?.itemOnly ? 'Select item…' : 'Custom / select item…'} options={itemOpts} />
              {!cfg?.itemOnly && !l.itemId && <input className="input !py-2" placeholder="Description" value={l.desc || ''} onChange={(e) => set(i, { desc: e.target.value })} />}
              {l.itemId && cfg?.showStock && companyId && <p className="text-[11px] text-muted pl-1">In stock: <b className="text-ink">{stockOf(companyId, l.itemId)} {l.unit}</b></p>}
            </div>
            <input className="input !py-2" type="number" min={0} placeholder="Qty" value={l.qty ?? ''} onChange={(e) => set(i, { qty: e.target.value === '' ? '' : +e.target.value })} />
            <input className="input !py-2" type="number" min={0} placeholder="Rate" value={l.rate ?? ''} onChange={(e) => set(i, { rate: e.target.value === '' ? '' : +e.target.value })} />
            <div className="text-right font-semibold text-sm pt-2.5 col-span-1">{money(lineTotal(l))}</div>
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="size-8 rounded-lg grid place-items-center bg-rose-50 text-rose-500 hover:bg-rose-100 justify-self-end"><Trash2 size={15} /></button>
          </div>
        ))}
        <button type="button" onClick={() => onChange([...value, { qty: 1, rate: 0, desc: '' }])} className="flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-800 px-1 py-1"><Plus size={16} />Add line</button>
      </div>
      <div className="border-t border-line px-4 py-3 text-sm space-y-1 bg-white/60 rounded-b-2xl">
        <div className="flex justify-between text-slate-600"><span>Subtotal</span><b>{money(t.subtotal)}</b></div>
        <div className="flex justify-between text-slate-600"><span>GST ({gstPct || 0}%)</span><b>{money(t.gst)}</b></div>
        <div className="flex justify-between text-ink text-base pt-1 border-t border-dashed border-slate-200"><span className="font-semibold">Total</span><b className="font-display">{money(t.amount)}</b></div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ form body */
export function FormBody({ fields, values, setValues, errors, companyId, refRows, cols = 2, hideLabels }: { fields: FieldDef[]; values: any; setValues: (v: any) => void; errors: Record<string, string>; companyId?: string; refRows?: (f: FieldDef, form: any) => any[]; cols?: 2 | 3; hideLabels?: boolean }) {
  const d = useDB()
  const upd = (f: FieldDef, v: any) => { let nv = { ...values, [f.key]: v }; if (f.onChange) nv = { ...nv, ...f.onChange(nv, v) }; setValues(nv) }
  return (
    <div className={cn('grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-5', cols === 3 && 'xl:grid-cols-3')}>
      {fields.filter((f) => !f.show || f.show(values)).map((f) => {
        const err = errors[f.key]; const ro = f.readOnly?.(values); const v = values[f.key] ?? ''
        const full = f.type === 'lines' || f.type === 'textarea' || f.type === 'files'; const span = full ? (cols === 3 ? 'sm:col-span-2 xl:col-span-3' : 'sm:col-span-2') : f.span === 2 ? 'sm:col-span-2' : ''
        let ctl: ReactNode
        switch (f.type) {
          case 'select': { const base = resolveOptions(f.options) as Opt[]; const opts = v && !base.some((o) => optVal(o) === v) ? [...base, String(v)] : base; ctl = <select className={cn('input', err && 'err')} value={v} disabled={ro} onChange={(e) => upd(f, e.target.value)}><option value="">Select…</option>{opts.map((o) => <option key={optVal(o)} value={optVal(o)}>{optLab(o)}</option>)}</select>; break }
          case 'ref': {
            const rows = refRows ? refRows(f, values) : (d[f.ref!.col] || [])
            const ropts = rows.map((r) => ({ value: r.id, label: f.ref!.label ? f.ref!.label(r) : r.name })); ctl = ropts.length > 6 ? <SearchSelect value={v} onChange={(x) => upd(f, x)} options={ropts} disabled={ro} error={!!err} /> : <select className={cn('input', err && 'err')} value={v} disabled={ro} onChange={(e) => upd(f, e.target.value)}><option value="">Select…</option>{ropts.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select>; break
          }
          case 'textarea': ctl = <textarea className={cn('input min-h-[84px] resize-y', err && 'err')} value={v} placeholder={f.placeholder} disabled={ro} onChange={(e) => upd(f, e.target.value)} />; break
          case 'checkbox': ctl = <label className="flex items-center gap-2.5 h-[42px] cursor-pointer"><input type="checkbox" className="size-[18px] accent-brand-600" checked={!!values[f.key]} onChange={(e) => upd(f, e.target.checked)} /><span className="text-sm text-slate-600">{f.placeholder || 'Yes'}</span></label>; break
          case 'files': ctl = <FilesInput value={values[f.key] || []} onChange={(x) => upd(f, x)} capture={f.capture} imagesOnly={f.imagesOnly} />; break
          case 'lines': ctl = <LinesEditor value={values[f.key] || []} onChange={(x) => upd(f, x)} gstPct={values.gstPct} cfg={f.lines} companyId={companyId} error={err} />; break
          default: ctl = <div className="relative">{f.prefix && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">{f.prefix}</span>}<input className={cn('input', err && 'err', f.prefix && '!pl-7')} type={f.type || 'text'} min={f.min} step={f.step || (f.type === 'number' ? 'any' : undefined)} value={v} readOnly={ro} placeholder={f.placeholder} onChange={(e) => upd(f, f.type === 'number' ? (e.target.value === '' ? '' : +e.target.value) : e.target.value)} /></div>
        }
        return <FieldWrap key={f.key} className={span} label={hideLabels && full ? '' : f.label} required={f.required} error={err} hint={f.hint}>{ctl}</FieldWrap>
      })}
    </div>
  )
}

export function validate(fields: FieldDef[], values: any) {
  const e: Record<string, string> = {}
  for (const f of fields) {
    if (f.show && !f.show(values)) continue
    const v = values[f.key]
    if (f.type === 'lines') { const ok = (v || []).filter((l: any) => (l.itemId || l.desc) && Number(l.qty) > 0); if (f.required && !ok.length) e[f.key] = 'Add at least one line with quantity'; continue }
    if (f.required && (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length))) { e[f.key] = `${f.label} is required`; continue }
    if (f.type === 'number' && v !== '' && v !== undefined) { if (isNaN(+v)) e[f.key] = 'Enter a valid number'; else if (f.min !== undefined && +v < f.min) e[f.key] = `Must be at least ${f.min}` }
    if (f.type === 'email' && v && !/^\S+@\S+\.\S+$/.test(v)) e[f.key] = 'Enter a valid email address'
    if (f.type === 'tel' && v && String(v).replace(/\D/g, '').length < 8) e[f.key] = 'Enter a valid phone number'
  }
  return e
}
export const initialValues = (fields: FieldDef[], base: any = {}) => {
  const v: any = { ...base }
  for (const f of fields) if (v[f.key] === undefined && f.default !== undefined) v[f.key] = typeof f.default === 'function' ? f.default() : f.default
  return v
}
export { uid, db }
