import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { hiddenFields } from '../lib/features'
import { resolveOptions } from '../lib/lists'
import { useSearchParams } from 'react-router-dom'
import { FormPage, FormSection } from './FormPage'
import { ListChecks, Paperclip, StickyNote } from 'lucide-react'
import { motion } from 'framer-motion'
import { ChevronDown, Filter, X as XIcon, ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { db, confirmDialog, toast, type Rec } from '../lib/store'
import { useApp, nextNo } from '../lib/domain'
import { cn, fmtDate, money, num } from '../lib/utils'
import { exportXlsx } from '../lib/exporter'
import { Badge, Button, Card, Empty, Modal, PageHeader, StatCard, toneOf, TONE_CLASS } from './ui'
import { COL_MODULE, usePerm } from '../lib/perms'
import { Eye } from 'lucide-react'
import { FormBody, Thumbs, initialValues, validate, type FieldDef } from './forms'

export type ColDef = { key: string; label: string; type?: 'money' | 'date' | 'num' | 'badge' | 'ref' | 'files' | 'text' | 'pct'; ref?: { col: string; key?: string }; render?: (r: Rec, app: ReturnType<typeof useApp>) => ReactNode; value?: (r: Rec, app: any) => any; align?: 'right'; sortable?: boolean; className?: string; hideOnAll?: boolean }
export type RowAction = { label: string; icon?: ReactNode; onClick: () => void; danger?: boolean }
export type CrudConfig = {
  col: string; title: string; subtitle?: string; singular: string; icon?: ReactNode; scoped?: boolean; filter?: (r: Rec, app: any) => boolean
  fields: FieldDef[]; columns: ColDef[]; filters?: { key: string; label: string; options: string[] }[]; searchKeys?: string[]
  numbering?: { key?: string; prefix: string }; fixed?: Partial<Rec>
  beforeSave?: (rec: any, prev: Rec | null, app: any) => any | string
  afterSave?: (rec: Rec, prev: Rec | null, app: any) => void; afterDelete?: (rec: Rec) => void; canDelete?: (r: Rec) => string | true; canEdit?: (r: Rec) => boolean
  stats?: (rows: Rec[], app: any) => { label: string; value: number; format?: (n: number) => string; icon: ReactNode; tone?: any; sub?: ReactNode }[]
  actions?: (r: Rec, app: any) => RowAction[]; headerActions?: ReactNode; readOnly?: boolean; modalWidth?: string; canCreate?: boolean; defaultSort?: { key: string; dir: 'asc' | 'desc' }; empty?: { title: string; hint: string }; extra?: ReactNode
  openNew?: any; toForm?: (r: Rec) => any; sections?: { title: string; desc?: string; keys: string[] }[]
}

export function cellValue(c: ColDef, r: Rec, app: any): ReactNode {
  if (c.render) return c.render(r, app)
  const v = r[c.key]
  switch (c.type) {
    case 'money': return <span className="font-semibold tabular-nums">{money(v)}</span>
    case 'num': return <span className="tabular-nums">{num(v, 2)}</span>
    case 'pct': return <span className="tabular-nums">{num(v, 1)}%</span>
    case 'date': return <span className="text-slate-600">{fmtDate(v)}</span>
    case 'badge': return v ? <Badge>{v}</Badge> : <span className="text-slate-300">—</span>
    case 'files': return <Thumbs files={v} />
    case 'ref': { const x = db.get(c.ref!.col, v); return x ? <span>{x[c.ref!.key || 'name']}</span> : <span className="text-slate-300">—</span> }
    default: return v === undefined || v === '' || v === null ? <span className="text-slate-300">—</span> : String(v)
  }
}
export const rawValue = (c: ColDef, r: Rec, app: any) => (c.value ? c.value(r, app) : c.type === 'ref' ? db.get(c.ref!.col, r[c.key])?.[c.ref!.key || 'name'] ?? '' : r[c.key] ?? '')

/* ---------------------------------------------------------- DataTable */
export function DataTable({ columns, rows, app, pageSize = 12, onRowClick, rowActions, toolbar, filters, searchText, defaultSort, empty, exportName, title }: { columns: ColDef[]; rows: Rec[]; app: any; pageSize?: number; onRowClick?: (r: Rec) => void; rowActions?: (r: Rec) => ReactNode; toolbar?: ReactNode; filters?: { key: string; label: string; options: string[] }[]; searchText?: (r: Rec) => string; defaultSort?: { key: string; dir: 'asc' | 'desc' }; empty?: ReactNode; exportName?: string; title?: string }) {
  const [q, setQ] = useState(''); const [page, setPage] = useState(0); const [sort, setSort] = useState(defaultSort || null); const [fv, setFv] = useState<Record<string, string>>({})
  const cols = columns.filter((c) => !(c.hideOnAll && !app.isAll) )
  const statusFilter = filters?.find((f) => f.key === 'status' && f.options.length <= 8) || null
  const others = filters?.filter((f) => f !== statusFilter)
  const activeCount = Object.values(fv).filter(Boolean).length
  const DOT: Record<string, string> = { green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-rose-500', blue: 'bg-brand-500', slate: 'bg-slate-400', violet: 'bg-violet-500', gold: 'bg-gold-500', teal: 'bg-teal-500', sky: 'bg-sky-500', orange: 'bg-orange-500', pink: 'bg-pink-500' }
  const statusBase = useMemo(() => (q.trim() ? rows.filter((x) => (searchText ? searchText(x) : cols.map((c) => String(rawValue(c, x, app))).join(' ') + ' ' + JSON.stringify(x).slice(0, 400)).toLowerCase().includes(q.toLowerCase())) : rows), [rows, q])
  const filtered = useMemo(() => {
    let r = rows
    if (q.trim()) { const s = q.toLowerCase(); r = r.filter((x) => (searchText ? searchText(x) : cols.map((c) => String(rawValue(c, x, app))).join(' ') + ' ' + JSON.stringify(x).slice(0, 400)).toLowerCase().includes(s)) }
    for (const [k, v] of Object.entries(fv)) if (v) r = r.filter((x) => String(x[k]) === v)
    if (sort) { const c = cols.find((c) => c.key === sort.key); r = [...r].sort((a, b) => { const A = c ? rawValue(c, a, app) : a[sort.key], B = c ? rawValue(c, b, app) : b[sort.key]; const cmp = typeof A === 'number' && typeof B === 'number' ? A - B : String(A).localeCompare(String(B), undefined, { numeric: true }); return sort.dir === 'asc' ? cmp : -cmp }) }
    return r
  }, [rows, q, fv, sort])
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize)); const pg = Math.min(page, pages - 1); const view = filtered.slice(pg * pageSize, pg * pageSize + pageSize)
  const toggle = (k: string) => setSort((s) => (s?.key === k ? (s.dir === 'asc' ? { key: k, dir: 'desc' } : null) : { key: k, dir: 'asc' }))
  const doExport = () => exportXlsx(exportName || title || 'export', title || 'Export', cols.map((c) => ({ key: c.key, label: c.label, align: c.align === 'right' ? 'right' : 'left', fmt: c.type === 'money' ? 'money' : 'num' })), filtered.map((r) => Object.fromEntries(cols.map((c) => [c.key, rawValue(c, r, app)]))))
  return (
    <Card className="overflow-hidden print-area">
      <div className="p-4 border-b border-line no-print space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-sm"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Search anything…" className="input !pl-10 !pr-9 !py-2.5 bg-slate-50 border-transparent focus:bg-white" />{q && <button onClick={() => setQ('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 size-6 rounded-full grid place-items-center text-slate-400 hover:bg-slate-200"><XIcon size={13} /></button>}</div>
          {others?.map((f) => { const on = !!fv[f.key]; return (
            <div key={f.key} className="relative"><Filter size={13} className={cn('absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none', on ? 'text-brand-600' : 'text-slate-400')} />
              <select className={cn('h-10 pl-8 pr-8 rounded-xl border text-[13px] font-semibold appearance-none outline-none cursor-pointer transition', on ? 'bg-brand-50 border-brand-300 text-brand-700' : 'bg-white border-line text-slate-600 hover:border-brand-200')} value={fv[f.key] || ''} onChange={(e) => { setFv({ ...fv, [f.key]: e.target.value }); setPage(0) }}><option value="">{f.label}: All</option>{resolveOptions(f.options).map((o) => <option key={o} value={o}>{o}</option>)}</select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" /></div>) })}
          {(activeCount > 0 || q) && <button onClick={() => { setFv({}); setQ(''); setPage(0) }} className="h-10 px-3 rounded-xl text-[13px] font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-1.5"><XIcon size={14} />Clear filters</button>}
          <div className="ml-auto flex items-center gap-2.5"><span className="text-[12.5px] text-muted hidden md:block"><b className="text-ink">{filtered.length}</b> {filtered.length === 1 ? 'record' : 'records'}</span>{toolbar}<Button variant="outline" size="sm" icon={<Download size={15} />} onClick={doExport}>Excel</Button></div>
        </div>
        {statusFilter && (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => { setFv({ ...fv, [statusFilter.key]: '' }); setPage(0) }} className={cn('h-8 px-3 rounded-full text-[12.5px] font-semibold border transition flex items-center gap-1.5', !fv[statusFilter.key] ? 'bg-navy-900 text-white border-navy-900' : 'bg-white border-line text-slate-600 hover:border-slate-300')}>All<span className={cn('text-[11px] px-1.5 rounded-full', !fv[statusFilter.key] ? 'bg-white/20' : 'bg-slate-100')}>{statusBase.length}</span></button>
            {statusFilter.options.map((o) => { const on = fv[statusFilter.key] === o; const n = statusBase.filter((r) => String(r[statusFilter.key]) === o).length; return (
              <button key={o} onClick={() => { setFv({ ...fv, [statusFilter.key]: on ? '' : o }); setPage(0) }} className={cn('h-8 px-3 rounded-full text-[12.5px] font-semibold ring-1 ring-inset transition flex items-center gap-1.5', on ? TONE_CLASS[toneOf(o)] + ' shadow-sm' : 'bg-white ring-line text-slate-600 hover:ring-slate-300')}><span className={cn('size-2 rounded-full', on ? 'bg-current' : DOT[toneOf(o)])} />{o}<span className={cn('text-[11px] px-1.5 rounded-full', on ? 'bg-white/60' : 'bg-slate-100')}>{n}</span></button>) })}
          </div>)}
      </div>
      <div className="table-wrap">
        <div className="sm:hidden divide-y divide-line">
          {view.map((r) => { const ti = Math.max(0, cols.findIndex((c) => c.label !== 'Company')); const t = cols[ti], st = cols.filter((_, i) => i !== ti)[0]; const rest = cols.filter((c) => c !== t && c !== st).slice(0, 6); return (
            <div key={r.id} onClick={() => onRowClick?.(r)} className={cn('p-4', onRowClick && 'active:bg-slate-50 cursor-pointer')}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1"><div className="font-bold text-[15px] leading-snug text-ink break-words">{t && cellValue(t, r, app)}</div>{st && <div className="text-[13px] text-muted mt-0.5 break-words">{cellValue(st, r, app)}</div>}</div>
                {rowActions && <div className="no-print shrink-0" onClick={(e) => e.stopPropagation()}>{rowActions(r)}</div>}
              </div>
              {rest.length > 0 && <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 mt-3 pt-3 border-t border-dashed border-line">{rest.map((c) => <div key={c.key} className="min-w-0"><dt className="text-[10.5px] uppercase tracking-wide text-slate-400 font-semibold">{c.label}</dt><dd className="text-[13px] text-slate-700 mt-0.5 break-words">{cellValue(c, r, app)}</dd></div>)}</dl>}
            </div>) })}
        </div>
        <table className="tbl hidden sm:table">
          <thead><tr>{cols.map((c) => (
            <th key={c.key} className={cn(c.align === 'right' && 'text-right', 'select-none cursor-pointer hover:text-ink')} onClick={() => toggle(c.key)}>
              <span className="inline-flex items-center gap-1">{c.label}{sort?.key === c.key && (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}</span>
            </th>))}{rowActions && <th className="w-24 no-print sticky right-0 !bg-slate-50" />}</tr></thead>
          <tbody>
            {view.map((r, i) => (
              <motion.tr key={r.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.02, duration: 0.3 }} onClick={() => onRowClick?.(r)} className={onRowClick ? 'cursor-pointer' : ''}>
                {cols.map((c) => <td key={c.key} className={cn(c.align === 'right' && 'text-right', c.className)}>{cellValue(c, r, app)}</td>)}
                {rowActions && <td className="no-print text-right sticky right-0 bg-white act-cell" onClick={(e) => e.stopPropagation()}>{rowActions(r)}</td>}
              </motion.tr>
            ))}
          </tbody>
        </table>
        {!view.length && (empty || <Empty title="No records found" hint={q || Object.values(fv).some(Boolean) ? 'Try clearing the search or filters.' : 'Records you add will appear here.'} />)}
      </div>
      {filtered.length > pageSize && (
        <div className="px-4 py-3 border-t border-line flex items-center justify-between text-sm text-muted no-print">
          <span>Showing {pg * pageSize + 1}–{Math.min(filtered.length, (pg + 1) * pageSize)} of {filtered.length}</span>
          <div className="flex items-center gap-1"><button disabled={pg === 0} onClick={() => setPage(pg - 1)} className="size-8 grid place-items-center rounded-lg hover:bg-slate-100 disabled:opacity-30"><ChevronLeft size={16} /></button><span className="px-2 font-medium text-ink">{pg + 1} / {pages}</span><button disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)} className="size-8 grid place-items-center rounded-lg hover:bg-slate-100 disabled:opacity-30"><ChevronRight size={16} /></button></div>
        </div>
      )}
    </Card>
  )
}

export function RowMenu({ actions }: { actions: RowAction[] }) {
  const [pos, setPos] = useState<{ x: number; y: number; up: boolean } | null>(null); const btn = useRef<HTMLButtonElement>(null)
  const close = () => setPos(null)
  const toggle = () => {
    if (pos) return close()
    const r = btn.current!.getBoundingClientRect(); const h = actions.length * 40 + 16; const up = r.bottom + h > window.innerHeight - 12
    setPos({ x: Math.max(8, r.right - 208), y: up ? r.top - 6 : r.bottom + 6, up })
  }
  useEffect(() => {
    if (!pos) return
    const h = () => setPos(null); const k = (e: KeyboardEvent) => e.key === 'Escape' && setPos(null)
    window.addEventListener('resize', h); window.addEventListener('scroll', h, true); window.addEventListener('keydown', k)
    return () => { window.removeEventListener('resize', h); window.removeEventListener('scroll', h, true); window.removeEventListener('keydown', k) }
  }, [pos])
  return (
    <>
      <button ref={btn} onClick={toggle} title="More actions" className={cn('size-8 rounded-lg grid place-items-center transition', pos ? 'bg-slate-200 text-slate-700' : 'bg-slate-100 text-slate-500 hover:bg-slate-200')}><MoreHorizontal size={17} /></button>
      {pos && createPortal(
        <>
          <div className="fixed inset-0 z-[90]" onClick={close} onContextMenu={(e) => { e.preventDefault(); close() }} />
          <motion.div initial={{ opacity: 0, y: pos.up ? 6 : -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.14 }} style={{ position: 'fixed', left: pos.x, top: pos.y, width: 208, transform: pos.up ? 'translateY(-100%)' : undefined }} className="z-[91] bg-white rounded-xl border border-line shadow-lift p-1.5 text-left">
            {actions.map((a) => <button key={a.label} onClick={() => { close(); a.onClick() }} className={cn('w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-semibold transition', a.danger ? 'text-rose-600 hover:bg-rose-50' : 'text-slate-700 hover:bg-brand-50 hover:text-brand-700')}>{a.icon}<span className="truncate">{a.label}</span></button>)}
          </motion.div>
        </>, document.body)}
    </>
  )
}

/* ---------------------------------------------------------- CrudPage */
type Sec = { title: string; desc?: string; keys: string[] }
const SEC_ICON: Record<string, ReactNode> = { Items: <ListChecks size={18} />, Attachments: <Paperclip size={18} />, Notes: <StickyNote size={18} /> }

/** Builds the numbered sections of a form page: configured sections first, otherwise sensible automatic grouping. */
export function buildSections(fields: FieldDef[], custom?: Sec[]) {
  const byKey = (k: string) => fields.find((f) => f.key === k)
  let secs: { title: string; desc?: string; fields: FieldDef[] }[]
  if (custom?.length) {
    const used = new Set<string>(); secs = custom.map((s) => ({ title: s.title, desc: s.desc, fields: s.keys.map(byKey).filter(Boolean).map((f) => (used.add(f!.key), f!)) }))
    const rest = fields.filter((f) => !used.has(f.key) && f.key !== 'companyId')
    const files = rest.filter((f) => f.type === 'files'), notes = rest.filter((f) => f.type === 'textarea'), lines = rest.filter((f) => f.type === 'lines'), other = rest.filter((f) => !['files', 'textarea', 'lines'].includes(f.type || ''))
    if (other.length) secs.push({ title: 'Other details', fields: other })
    if (lines.length) secs.push({ title: 'Items', desc: 'Add every item with quantity and rate', fields: lines })
    if (notes.length) secs.push({ title: 'Notes', fields: notes })
    if (files.length) secs.push({ title: 'Attachments', desc: 'Photos, bills and supporting documents', fields: files })
    const co = byKey('companyId'); if (co) secs[0].fields.unshift(co)
  } else {
    const lines = fields.filter((f) => f.type === 'lines'), files = fields.filter((f) => f.type === 'files'), notes = fields.filter((f) => f.type === 'textarea')
    const gst = lines.length ? fields.filter((f) => f.key === 'gstPct') : []
    const main = fields.filter((f) => !['lines', 'files', 'textarea'].includes(f.type || '') && !gst.includes(f))
    secs = [{ title: 'Details', desc: 'Fill in the main information', fields: main }]
    if (lines.length) secs.push({ title: 'Items', desc: 'Add every item with quantity and rate', fields: [...lines, ...gst] })
    if (notes.length) secs.push({ title: 'Notes', fields: notes })
    if (files.length) secs.push({ title: 'Attachments', desc: 'Photos, bills and supporting documents', fields: files })
  }
  return secs.filter((s) => s.fields.length)
}

export function CrudPage({ cfg }: { cfg: CrudConfig }) {
  const app = useApp(); const { cid, isAll } = app
  const [sp, setSp] = useSearchParams()
  const mod = (cfg as any).module || COL_MODULE[cfg.col]; const p0 = usePerm(mod || 'crm'); const perm = mod ? p0 : { v: true, a: true, e: true, d: true }
  const canAdd = !cfg.readOnly && cfg.canCreate !== false && perm.a; const canEditAny = !cfg.readOnly && perm.e; const canDelAny = !cfg.readOnly && perm.d; const viewOnly = !cfg.readOnly && !perm.a && !perm.e && !perm.d
  const isNew = sp.has('new'); const editId = sp.get('edit'); const formOpen = isNew || !!editId; const formKey = isNew ? 'new' : editId || ''
  const editing: Rec | null = editId ? db.get(cfg.col, editId) || null : null
  const [values, setValues] = useState<any>({}); const [errors, setErrors] = useState<Record<string, string>>({}); const [ready, setReady] = useState('')
  const scoped = cfg.scoped !== false
  const rows = useMemo(() => (scoped ? app.scoped(cfg.col) : app.d[cfg.col] || []).filter((r) => (cfg.filter ? cfg.filter(r, app) : true)), [app.d, cid])
  const fields: FieldDef[] = useMemo(() => {
    const hid = hiddenFields(cfg.col); const base = cfg.fields.filter((f) => !hid.includes(f.key))
    if (scoped && isAll) base.unshift({ key: 'companyId', label: 'Company', type: 'select', required: true, options: app.allowed.map((c) => ({ value: c.id, label: c.name })) })
    return base
  }, [cfg, isAll, app.allowed])
  const formCompany = (f: any) => (isAll ? f.companyId : cid)
  const refRows = (f: FieldDef, form: any) => {
    const all = app.d[f.ref!.col] || []; const comp = formCompany(form)
    return all.filter((r) => (f.ref!.scoped === false || !scoped || !r.companyId || !comp || r.companyId === comp) && (!f.ref!.filter || f.ref!.filter(r, form)))
  }
  const close = () => setSp({}, { replace: true })
  const openNew = () => setSp({ new: '1' })
  const openEdit = (r: Rec) => setSp({ edit: r.id })
  // initialise the form whenever the URL asks for a new / edit form
  useEffect(() => {
    if (!formOpen) { setReady(''); return }
    if (isNew) {
      if (!canAdd) return close()
      const base: any = { ...cfg.fixed }; if (cfg.numbering) base[cfg.numbering.key || 'no'] = nextNo(cfg.col, cfg.numbering.prefix, isAll ? app.allowed[0]?.id : cid)
      sp.forEach((v, k) => { if (k !== 'new') base[k] = v })
      setValues(initialValues(fields, base)); setErrors({}); setReady(formKey)
    } else if (editing) {
      if (!canEditAny) return close()
      setValues(cfg.toForm ? cfg.toForm(editing) : { ...editing }); setErrors({}); setReady(formKey)
    } else close()
  }, [formKey])
  const save = () => {
    const e = validate(fields, values); setErrors(e)
    if (Object.keys(e).length) { toast.error('Please fix the highlighted fields'); document.getElementById('main-scroll')?.scrollTo({ top: 0, behavior: 'smooth' }); return }
    let rec: any = { ...values, ...(scoped ? { companyId: formCompany(values) } : {}) }
    if (cfg.numbering && isAll && !editing) rec[cfg.numbering.key || 'no'] = nextNo(cfg.col, cfg.numbering.prefix, rec.companyId)
    if (cfg.beforeSave) { const out = cfg.beforeSave(rec, editing, app); if (typeof out === 'string') { toast.error(out); document.getElementById('main-scroll')?.scrollTo({ top: 0, behavior: 'smooth' }); return } rec = out || rec }
    let saved: Rec
    if (editing) { db.update(cfg.col, editing.id, rec); saved = db.get(cfg.col, editing.id)! } else saved = db.insert(cfg.col, rec)
    cfg.afterSave?.(saved, editing, app)
    toast.success(`${cfg.singular} ${editing ? 'updated' : 'created'} successfully`); close()
  }
  const remove = async (r: Rec) => {
    const ok = cfg.canDelete?.(r); if (typeof ok === 'string') { toast.error(ok); return }
    if (!(await confirmDialog({ title: `Delete ${cfg.singular}?`, message: `This will permanently remove this ${cfg.singular.toLowerCase()}${cfg.afterDelete ? ' and its linked entries' : ''}. This action cannot be undone.`, confirmText: 'Delete', danger: true }))) return
    db.remove(cfg.col, r.id); cfg.afterDelete?.(r); toast.success(`${cfg.singular} deleted`)
  }
  const stats = cfg.stats?.(rows, app)
  const columns = useMemo(() => (scoped && isAll ? [{ key: 'companyId', label: 'Company', render: (r: Rec) => <span className="text-xs font-semibold text-brand-700 bg-brand-50 rounded-md px-2 py-0.5">{db.get('companies', r.companyId)?.short}</span> } as ColDef, ...cfg.columns.filter((c) => !hiddenFields(cfg.col).includes(c.key))] : cfg.columns.filter((c) => !hiddenFields(cfg.col).includes(c.key))), [cfg, isAll])
  const sections = useMemo(() => buildSections(fields, cfg.sections), [fields, cfg.sections])

  if (formOpen) {
    if (ready !== formKey) return <div className="max-w-5xl mx-auto"><div className="skeleton h-10 w-48 mb-6" /><div className="skeleton h-72" /></div>
    const errCount = Object.keys(errors).length
    return (
      <FormPage title={`${editing ? 'Edit' : 'New'} ${cfg.singular}`} subtitle={editing ? `Update the details below and save your changes.` : cfg.subtitle} icon={cfg.icon} backLabel={cfg.title} onBack={close} onSave={save} saveLabel={editing ? 'Save changes' : `Create ${cfg.singular}`} errorCount={errCount}>
        {sections.map((sec, i) => {
          const visible = sec.fields.filter((f) => !f.show || f.show(values)); if (!visible.length) return null
          const hasErr = visible.some((f) => errors[f.key])
          return <FormSection key={sec.title} n={i + 1} title={sec.title} desc={sec.desc} icon={SEC_ICON[sec.title]} error={hasErr}><FormBody fields={sec.fields} values={values} setValues={setValues} errors={errors} companyId={formCompany(values)} refRows={refRows} cols={sec.fields.some((f) => ['lines', 'files', 'textarea'].includes(f.type || '')) ? 2 : 3} hideLabels={visible.filter((f) => ['lines', 'files', 'textarea'].includes(f.type || '')).length === 1 && visible.filter((f) => f.type !== 'checkbox').length <= 2 && sec.title !== 'Details'} /></FormSection>
        })}
      </FormPage>
    )
  }
  return (
    <div>
      <PageHeader title={cfg.title} subtitle={cfg.subtitle} icon={cfg.icon} actions={<>{cfg.headerActions}{viewOnly && <Badge tone="amber" dot={false}><Eye size={12} className="mr-1 inline" />View only</Badge>}{canAdd && <Button icon={<Plus size={17} />} onClick={openNew}>New {cfg.singular}</Button>}</>} />
      {stats && <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">{stats.map((s, i) => <StatCard key={s.label} {...s} delay={i * 0.05} />)}</div>}
      {cfg.extra}
      <DataTable columns={columns} rows={rows} app={app} filters={cfg.filters} defaultSort={cfg.defaultSort || { key: 'createdAt', dir: 'desc' }} title={cfg.title} onRowClick={canEditAny ? openEdit : undefined}
        empty={<Empty title={cfg.empty?.title || `No ${cfg.title.toLowerCase()} yet`} hint={cfg.empty?.hint || `Create your first ${cfg.singular.toLowerCase()} to get started.`} action={canAdd ? <Button icon={<Plus size={16} />} onClick={openNew}>New {cfg.singular}</Button> : undefined} />}
        rowActions={(r) => {
          const extra = (cfg.actions?.(r, app) || []).filter((a) => canEditAny || /download|pdf/i.test(a.label)); const hasExtras = !!cfg.actions
          return <div className="inline-flex items-center gap-1.5">
            {canEditAny && (cfg.canEdit ? cfg.canEdit(r) : true) && <button title="Edit" onClick={() => openEdit(r)} className="size-8 rounded-lg grid place-items-center bg-brand-50 text-brand-600 hover:bg-brand-100 hover:scale-110 transition"><Pencil size={15} /></button>}
            {canDelAny && <button title="Delete" onClick={() => remove(r)} className="size-8 rounded-lg grid place-items-center bg-rose-50 text-rose-500 hover:bg-rose-100 hover:scale-110 transition"><Trash2 size={15} /></button>}
            {extra.length > 0 ? <RowMenu actions={extra} /> : hasExtras && <span className="size-8" />}
          </div>
        }} />
    </div>
  )
}
