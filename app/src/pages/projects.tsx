import { usePerm } from '../lib/perms'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FormPage, FormSection } from '../components/FormPage'
import { motion } from 'framer-motion'
import { ArrowLeft, Banknote, Boxes, CalendarDays, Camera, ClipboardCheck, FileSpreadsheet, FileText, HardHat, Image as ImageIcon, MapPin, Pencil, Plus, Ruler, Trash2, User, Users, Wallet } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useApp, projectStats, woStats, runningReports, cfg } from '../lib/domain'
import { db, toast, confirmDialog, type Rec } from '../lib/store'
import { cn, fmtDate, groupBy, money, moneyShort, num, pct, sum, today, daysAgo } from '../lib/utils'
import { Badge, Button, Card, CardHeader, Empty, Modal, PageHeader, Progress, StatCard, Tabs, Reveal } from '../components/ui'
import { CrudPage, DataTable, type ColDef, type CrudConfig } from '../components/Crud'
import { FormBody, FieldWrap, FilesInput, Thumbs, initialValues, validate, type FieldDef } from '../components/forms'
import { ChartTip, Bars, PALETTE } from '../components/charts'
import { woFields } from './crm'
import { refCol } from './common'
import { download, b64ToBlob } from '../lib/utils'

/* ----------------------------------------------------- Daily report form */
export const REPORT_STATUS = ['In Progress', 'Completed Today', 'Delayed', 'Weather Hold', 'Stopped']
export function DailyReportForm({ initial, onSaved, mobile, onCancel }: { initial?: Rec | null; onSaved: (r: Rec) => void; mobile?: boolean; onCancel?: () => void }) {
  const app = useApp(); const emp = db.get('employees', app.user?.employeeId)
  const projects = app.scoped('projects').filter((p) => p.status !== 'Completed' || initial?.projectId === p.id)
  const [v, setV] = useState<any>(() => initial ? { ...initial } : { date: today(), status: 'In Progress', manpower: '', metersToday: '', pipesInstalled: '', photos: [], docs: [], projectId: projects.length === 1 ? projects[0].id : '', engineerId: emp?.id || '' })
  const [err, setErr] = useState<Record<string, string>>({}); const [touchedPipes, setTP] = useState(!!initial)
  const wos = db.all('workOrders').filter((w) => w.projectId === v.projectId && w.status !== 'Completed')
  const wo = db.get('workOrders', v.woId); const proj = db.get('projects', v.projectId)
  const calc = useMemo(() => {
    if (!wo) return null
    const prev = sum(db.all('siteReports').filter((r) => r.woId === wo.id && r.id !== initial?.id && (r.date < v.date || (r.date === v.date && !initial))), (r) => r.metersToday)
    const t = Number(v.metersToday) || 0; const total = prev + t; return { prev, today: t, total, remaining: Math.max(0, wo.contractedQty - total), pct: pct(total, wo.contractedQty), contracted: wo.contractedQty, over: total > wo.contractedQty }
  }, [wo?.id, v.date, v.metersToday, app.d.siteReports])
  const set = (p: any) => setV((s: any) => ({ ...s, ...p }))
  const pickWO = (id: string) => { const w = db.get('workOrders', id); set({ woId: id, pipeSize: w ? `${w.pipeSize} mm` : '', location: v.location || w?.site || '' }) }
  const pickProject = (id: string) => { const ws = db.all('workOrders').filter((w) => w.projectId === id && w.status !== 'Completed'); const p = db.get('projects', id); set({ projectId: id, woId: ws.length === 1 ? ws[0].id : '', pipeSize: ws.length === 1 ? `${ws[0].pipeSize} mm` : '', location: ws.length === 1 ? ws[0].site || p?.location : p?.location }) }
  const onMeters = (x: string) => { const m = x === '' ? '' : +x; const it = wo && db.all('items').find((i) => i.isPipe && i.pipeType === wo.pipeCategory && i.dia === wo.pipeSize); set({ metersToday: m, ...(!touchedPipes && it && m !== '' ? { pipesInstalled: Math.round(+m / it.length) } : {}) }) }
  const submit = () => {
    const e: Record<string, string> = {}
    if (!v.projectId) e.projectId = 'Select a project'; if (!v.woId) e.woId = 'Select a work order'; if (!v.date) e.date = 'Select the date'
    if (v.metersToday === '' || +v.metersToday < 0) e.metersToday = 'Enter meters completed today (0 if none)'; if (v.manpower === '' || +v.manpower < 0) e.manpower = 'Enter manpower on site'
    setErr(e); if (Object.keys(e).length) return toast.error('Please complete the highlighted fields')
    const rec = { ...v, workDescription: v.workDescription?.trim() || 'Daily work executed', companyId: proj!.companyId, metersToday: +v.metersToday, pipesInstalled: +v.pipesInstalled || 0, manpower: +v.manpower, submittedAt: initial?.submittedAt || new Date().toISOString() }
    const saved = initial ? (db.update('siteReports', initial.id, rec), db.get('siteReports', initial.id)!) : db.insert('siteReports', rec)
    toast.success(initial ? 'Report updated' : 'Daily report submitted ✓'); onSaved(saved)
  }
  const inp = mobile ? 'input !py-3.5 !text-base !rounded-2xl' : 'input'
  const [more, setMore] = useState(!!(initial && (initial.location || initial.machinery || initial.remarks || initial.docs?.length)))
  const Fw = ({ k, label, children, req, hint }: any) => <FieldWrap label={label} required={req} error={err[k]} hint={hint}>{children}</FieldWrap>
  const errKeys = (keys: string[]) => keys.some((k) => err[k])
  return (
    <div className="space-y-5">
      <FormSection n={1} title="Work details" desc="Which project and work order is this report for?" error={errKeys(['projectId', 'woId', 'date'])}>
        <div className={cn('grid gap-5', mobile ? 'grid-cols-1' : 'sm:grid-cols-3')}>
          <Fw k="projectId" label="Project" req><select className={cn(inp, err.projectId && 'err')} value={v.projectId || ''} onChange={(e) => pickProject(e.target.value)}><option value="">Select project…</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Fw>
          <Fw k="woId" label="Work order" req><select className={cn(inp, err.woId && 'err')} value={v.woId || ''} onChange={(e) => pickWO(e.target.value)} disabled={!v.projectId}><option value="">{v.projectId ? 'Select work order…' : 'Choose a project first'}</option>{wos.map((w) => <option key={w.id} value={w.id}>{w.woNumber} · {w.pipeCategory} {w.pipeSize}mm</option>)}</select></Fw>
          <Fw k="date" label="Date" req><input type="date" className={inp} value={v.date || ''} max={today()} onChange={(e) => set({ date: e.target.value })} /></Fw>
        </div>
      </FormSection>

      <FormSection n={2} title="Today's progress" desc="Meters laid and people on site" error={errKeys(['metersToday', 'manpower'])}>
        <div className={cn('grid gap-5', mobile ? 'grid-cols-1' : 'sm:grid-cols-3')}>
          <Fw k="metersToday" label="Meters completed today" req><input type="number" inputMode="decimal" className={cn(inp, err.metersToday && 'err', '!font-bold !text-lg')} value={v.metersToday} onChange={(e) => onMeters(e.target.value)} placeholder="0" /></Fw>
          <Fw k="manpower" label="Manpower on site" req><input type="number" inputMode="numeric" className={cn(inp, err.manpower && 'err', '!font-bold !text-lg')} value={v.manpower} onChange={(e) => set({ manpower: e.target.value })} placeholder="0" /></Fw>
          <Fw k="status" label="Work status"><select className={inp} value={v.status} onChange={(e) => set({ status: e.target.value })}>{REPORT_STATUS.map((s) => <option key={s}>{s}</option>)}</select></Fw>
        </div>
        {calc && (
          <div className="mt-5 rounded-2xl p-4 bg-white border border-brand-100">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700 mb-3">Calculated automatically</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              {[['Done before', calc.prev], ['Today', calc.today], ['Total done', calc.total], ['Remaining', calc.remaining]].map(([l, x]: any) => <div key={l} className="rounded-xl bg-slate-50 py-2.5"><p className="text-[11px] text-muted">{l}</p><p className="font-display font-extrabold text-lg">{num(x)} m</p></div>)}
            </div>
            <div className="mt-3 flex items-center gap-3"><Progress value={calc.pct} /><b className="text-sm w-14 text-right">{calc.pct}%</b></div>
            {calc.over && <p className="text-xs text-amber-700 mt-2 font-medium">Total exceeds the contracted {num(calc.contracted)} m — please check the number.</p>}
          </div>
        )}
      </FormSection>

      <FormSection n={3} title="Description & photos" desc="What was done today, with site photos" error={errKeys(['workDescription'])}>
        <div className="space-y-5">
          <Fw k="workDescription" label="What work was done?"><textarea className={cn(inp, 'min-h-[90px]', err.workDescription && 'err')} value={v.workDescription || ''} onChange={(e) => set({ workDescription: e.target.value })} placeholder="e.g. Trenching, laying and jointing of pipes" /></Fw>
          <Fw k="photos" label="Site photos"><FilesInput value={v.photos || []} onChange={(x) => set({ photos: x })} capture big={mobile} imagesOnly /></Fw>
        </div>
      </FormSection>

      <button type="button" onClick={() => setMore(!more)} className="flex items-center gap-2 text-sm font-semibold text-brand-700 hover:text-brand-800 px-1"><span className={cn('size-6 rounded-full bg-brand-50 grid place-items-center transition-transform', more && 'rotate-45')}><Plus size={14} /></span>{more ? 'Hide extra details' : 'Add more details (location, machinery, remarks, documents)'}</button>
      {more && (
        <FormSection n={4} title="More details" desc="Optional — fill only if needed">
          <div className={cn('grid gap-5', mobile ? 'grid-cols-1' : 'sm:grid-cols-2')}>
            <Fw k="location" label="Site location / chainage"><input className={inp} value={v.location || ''} onChange={(e) => set({ location: e.target.value })} placeholder="e.g. Ch. 4+200 – 4+450" /></Fw>
            <Fw k="machinery" label="Machinery used"><input className={inp} value={v.machinery || ''} onChange={(e) => set({ machinery: e.target.value })} placeholder="e.g. JCB, Excavator" /></Fw>
            <Fw k="pipesInstalled" label="Pipes installed" hint="Filled automatically from meters"><input type="number" inputMode="numeric" className={inp} value={v.pipesInstalled} onChange={(e) => { setTP(true); set({ pipesInstalled: e.target.value }) }} placeholder="0" /></Fw>
            <Fw k="remarks" label="Remarks"><input className={inp} value={v.remarks || ''} onChange={(e) => set({ remarks: e.target.value })} placeholder="Any issue, delay or instruction" /></Fw>
            <div className="sm:col-span-2"><Fw k="docs" label="Supporting documents"><FilesInput value={v.docs || []} onChange={(x) => set({ docs: x })} /></Fw></div>
          </div>
        </FormSection>
      )}

      <div className={cn('flex gap-3 pt-1', mobile ? 'sticky bottom-0 bg-white/90 backdrop-blur py-3' : 'justify-end')}>
        {onCancel && <Button variant="outline" size={mobile ? 'lg' : 'md'} onClick={onCancel}>Cancel</Button>}
        <Button size={mobile ? 'lg' : 'md'} className={mobile ? 'flex-1' : ''} onClick={submit} icon={<ClipboardCheck size={18} />}>{initial ? 'Save changes' : 'Submit daily report'}</Button>
      </div>
    </div>
  )
}

export function ReportView({ r, onClose }: { r: Rec | null; onClose: () => void }) {
  if (!r) return null
  const run = runningReports(db.all('siteReports').filter((x) => x.woId === r.woId))[r.id]; const wo = db.get('workOrders', r.woId)
  return (
    <Modal open onClose={onClose} title={`Daily report · ${fmtDate(r.date)}`} subtitle={`${db.get('projects', r.projectId)?.name} — ${wo?.woNumber}`} width="max-w-2xl">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">{[['Previous', run?.prev], ['Today', r.metersToday], ['Total', run?.total], ['Remaining', run?.remaining]].map(([l, x]: any) => <div key={l} className="rounded-2xl bg-slate-50 p-3 text-center"><p className="text-[11px] text-muted">{l}</p><p className="font-display font-extrabold text-xl">{num(x)} m</p></div>)}</div>
      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">{[['Location', r.location], ['Pipe size', r.pipeSize], ['Pipes installed', r.pipesInstalled], ['Manpower', r.manpower], ['Machinery', r.machinery], ['Engineer', db.get('employees', r.engineerId)?.name], ['Status', <Badge>{r.status}</Badge>], ['Progress', `${run?.pct}%`]].map(([k, x]: any) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium">{x || '—'}</dd></div>)}</dl>
      <div className="mt-4 text-sm"><p className="text-xs text-muted">Work description</p><p className="mt-1">{r.workDescription}</p>{r.remarks && <><p className="text-xs text-muted mt-3">Remarks</p><p className="mt-1">{r.remarks}</p></>}</div>
      {(r.photos?.length > 0 || r.docs?.length > 0) && <div className="mt-4"><p className="text-xs text-muted mb-2">Attachments</p><FilesInput value={[...(r.photos || []), ...(r.docs || [])]} onChange={() => {}} /></div>}
    </Modal>
  )
}

/* ------------------------------------------------------- Work orders page */
const woCfg: CrudConfig = {
  col: 'workOrders', sections: [{ title: 'Work order', desc: 'Order and client', keys: ['woNumber', 'date', 'projectId', 'customerId', 'status'] }, { title: 'Pipeline specification', desc: 'What is to be laid', keys: ['pipeCategory', 'pipeSize', 'thickness', 'contractedQty', 'rate'] }, { title: 'Schedule & site', desc: 'Where and when', keys: ['site', 'startDate', 'dueDate', 'description'] }], title: 'Project Work Orders', singular: 'Work Order', subtitle: 'Contracted length, completed and pending — updated live from daily site reports', icon: <ClipboardCheck size={22} />,
  fields: woFields, beforeSave: (r) => ({ ...r, unit: 'Mtr', value: (+r.contractedQty || 0) * (+r.rate || 0) }),
  canDelete: (r) => (db.all('siteReports').some((s) => s.woId === r.id) ? 'Site reports exist for this work order and it cannot be deleted.' : true),
  columns: [
    { key: 'woNumber', label: 'Work order', render: (r) => <div><p className="font-semibold">{r.woNumber}</p><p className="text-xs text-muted">{db.get('projects', r.projectId)?.name}</p></div> },
    { key: 'pipe', label: 'Pipe', value: (r) => `${r.pipeCategory} ${r.pipeSize}`, render: (r) => <span><b>{r.pipeSize} mm</b> <span className="text-muted">{r.pipeCategory}</span></span> },
    { key: 'contractedQty', label: 'Contracted (m)', type: 'num', align: 'right' },
    { key: 'done', label: 'Completed (m)', align: 'right', value: (r) => woStats(r).done, render: (r) => <b className="tabular-nums text-emerald-600">{num(woStats(r).done)}</b> },
    { key: 'pending', label: 'Pending (m)', align: 'right', value: (r) => woStats(r).pending, render: (r) => <span className="tabular-nums text-amber-600 font-semibold">{num(woStats(r).pending)}</span> },
    { key: 'pct', label: 'Progress', value: (r) => woStats(r).pct, render: (r) => <div className="flex items-center gap-2 w-40"><Progress value={woStats(r).pct} tone={woStats(r).pct >= 100 ? 'green' : 'brand'} /><b className="text-xs w-12 text-right">{woStats(r).pct}%</b></div> },
    { key: 'status', label: 'Status', type: 'badge' },
  ],
  filters: [{ key: 'status', label: 'Status', options: ['Active', 'Completed', 'On Hold'] }, { key: 'pipeCategory', label: 'Pipe', options: ['HDPE', 'uPVC', 'MS', 'DI', 'GI', 'CPVC'] }],
  stats: (rows) => { const tot = sum(rows, (r) => r.contractedQty), dn = sum(rows, (r) => woStats(r).done); return [{ label: 'Work orders', value: rows.length, icon: <ClipboardCheck size={22} /> }, { label: 'Contracted', value: tot, format: (n) => num(n) + ' m', icon: <Ruler size={22} />, tone: 'violet' }, { label: 'Completed', value: dn, format: (n) => num(n) + ' m', icon: <HardHat size={22} />, tone: 'green' }, { label: 'Pending', value: Math.max(0, tot - dn), format: (n) => num(n) + ' m', icon: <CalendarDays size={22} />, tone: 'gold' }] },
}
export const ProjectWorkOrders = () => <CrudPage cfg={woCfg} />

/* ----------------------------------------------------- Daily site progress */
export function DailySiteProgress() {
  const app = useApp(); const perm = usePerm('project'); const [sp, setSp] = useSearchParams(); const [view, setView] = useState<Rec | null>(null)
  const rows = app.scoped('siteReports'); const run = useMemo(() => runningReports(db.all('siteReports')), [app.d.siteReports, app.d.workOrders])
  const [proj, setProj] = useState('')
  const list = rows.filter((r) => !proj || r.projectId === proj)
  const cols: ColDef[] = [{ key: 'date', label: 'Date', type: 'date' }, { key: 'proj', label: 'Project / Work order', value: (r) => db.get('projects', r.projectId)?.name, render: (r) => <div><p className="font-semibold max-w-[260px] truncate">{db.get('projects', r.projectId)?.name}</p><p className="text-xs text-muted">{db.get('workOrders', r.woId)?.woNumber}</p></div> }, { key: 'pipeSize', label: 'Pipe' }, { key: 'metersToday', label: 'Today (m)', align: 'right', render: (r) => <b className="tabular-nums">{num(r.metersToday)}</b> }, { key: 'total', label: 'Total (m)', align: 'right', value: (r) => run[r.id]?.total, render: (r) => <span className="tabular-nums">{num(run[r.id]?.total)}</span> }, { key: 'rem', label: 'Remaining (m)', align: 'right', value: (r) => run[r.id]?.remaining, render: (r) => <span className="tabular-nums text-amber-600">{num(run[r.id]?.remaining)}</span> }, { key: 'pc', label: '%', value: (r) => run[r.id]?.pct, render: (r) => <span className="font-semibold">{run[r.id]?.pct}%</span> }, { key: 'manpower', label: 'Manpower', align: 'right' }, { key: 'status', label: 'Status', type: 'badge' }, { key: 'photos', label: 'Photos', type: 'files' }, { key: 'eng', label: 'Engineer', value: (r) => db.get('employees', r.engineerId)?.name || '' , render: (r) => db.get('employees', r.engineerId)?.name || '—' }]
  const td = rows.filter((r) => r.date === today() || r.date === daysAgo(1))
  if (sp.has('new') || sp.get('edit')) { const rec = sp.get('edit') ? db.get('siteReports', sp.get('edit')!) : null; const back = () => setSp({}, { replace: true }); return <FormPage title={rec ? 'Edit Daily Site Report' : 'New Daily Site Report'} subtitle="Meters laid, manpower, machinery, photos and remarks — progress is calculated automatically" icon={<HardHat size={24} />} backLabel="Daily Site Progress" onBack={back} hideFooter><DailyReportForm initial={rec} onSaved={back} onCancel={back} /></FormPage> }
  return (
    <div>
      <PageHeader title="Daily Site Progress" icon={<HardHat size={22} />} subtitle="Reports submitted by site engineers · previous, today, total and remaining calculated automatically" actions={<><select className="input !w-auto" value={proj} onChange={(e) => setProj(e.target.value)}><option value="">All projects</option>{app.scoped('projects').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>{perm.a && <Button icon={<Plus size={17} />} onClick={() => setSp({ new: '1' })}>New daily report</Button>}</>} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5"><StatCard label="Reports (all time)" value={rows.length} icon={<FileText size={22} />} /><StatCard label="Meters last 2 days" value={sum(td, (r) => r.metersToday)} format={(n) => num(n) + ' m'} icon={<Ruler size={22} />} tone="green" delay={0.05} /><StatCard label="Manpower last 2 days" value={sum(td, (r) => r.manpower)} icon={<Users size={22} />} tone="violet" delay={0.1} /><StatCard label="Delayed / stopped" value={rows.filter((r) => r.date >= daysAgo(7) && ['Delayed', 'Stopped', 'Weather Hold'].includes(r.status)).length} icon={<CalendarDays size={22} />} tone="gold" delay={0.15} sub="Last 7 days" /></div>
      <DataTable columns={cols} rows={list} app={app} title="Daily Site Reports" defaultSort={{ key: 'date', dir: 'desc' }} onRowClick={setView} filters={[{ key: 'status', label: 'Status', options: REPORT_STATUS }]}
        rowActions={(r) => <div className="inline-flex">{perm.e && <button onClick={() => setSp({ edit: r.id })} className="size-8 rounded-lg grid place-items-center bg-brand-50 text-brand-600 hover:bg-brand-100"><Pencil size={15} /></button>}{perm.d && <button onClick={async () => { if (await confirmDialog({ title: 'Delete this report?', message: 'Progress totals will be recalculated.', danger: true, confirmText: 'Delete' })) { db.remove('siteReports', r.id); toast.success('Report deleted') } }} className="size-8 rounded-lg grid place-items-center bg-rose-50 text-rose-500 hover:bg-rose-100"><Trash2 size={15} /></button>}</div>} />
      <ReportView r={view} onClose={() => setView(null)} />
    </div>
  )
}

/* ---------------------------------------------------------- Projects list */
const projFields: FieldDef[] = [
  { key: 'name', label: 'Project name', required: true, span: 2 }, { key: 'code', label: 'Project code', required: true, placeholder: 'e.g. LK-NRM-02' }, { key: 'customerId', label: 'Client', type: 'ref', required: true, ref: { col: 'customers' }, onChange: (f, v) => ({ clientName: db.get('customers', v)?.name || f.clientName }) },
  { key: 'location', label: 'Project location', required: true }, { key: 'managerId', label: 'Project manager', type: 'ref', ref: { col: 'employees', scoped: false, filter: (r) => /Manager|Engineer/.test(r.designation) } }, { key: 'startDate', label: 'Start date', type: 'date', required: true, default: today }, { key: 'endDate', label: 'Expected completion', type: 'date', required: true },
  { key: 'contractValue', label: 'Contract value (₹)', type: 'number', required: true, min: 0, prefix: '₹' }, { key: 'woNumber', label: 'Primary work order no.' }, { key: 'status', label: 'Project status', type: 'select', options: ['Planning', 'Active', 'On Hold', 'Completed'], default: 'Active', required: true },
]

function ProjectForm({ editId, onClose }: { editId: string | null; onClose: () => void }) {
  const app = useApp(); const editing = editId ? db.get('projects', editId) : null
  const fields = app.isAll ? [{ key: 'companyId', label: 'Company', type: 'select', required: true, options: app.allowed.map((c) => ({ value: c.id, label: c.name })) } as FieldDef, ...projFields] : projFields
  const [v, setV] = useState<any>(() => (editing ? { ...editing } : initialValues(projFields))); const [err, setErr] = useState<any>({})
  const save = () => {
    const e = validate(fields, v); setErr(e); if (Object.keys(e).length) { toast.error('Please fix the highlighted fields'); document.getElementById('main-scroll')?.scrollTo({ top: 0, behavior: 'smooth' }); return }
    if (v.endDate < v.startDate) { setErr({ endDate: 'Completion date cannot be before the start date' }); return toast.error('Completion date cannot be before the start date') }
    const cid = app.isAll ? v.companyId : app.cid; if (!cid) return toast.error('Select a company')
    if (db.all('projects').some((p) => p.code === v.code && p.id !== editId)) { setErr({ code: 'This project code is already used' }); return toast.error('Project code must be unique') }
    if (editing) db.update('projects', editing.id, v); else db.insert('projects', { ...v, companyId: cid }); toast.success(`Project ${editing ? 'updated' : 'created'} successfully`); onClose()
  }
  const sec = (keys: string[]) => fields.filter((f) => keys.includes(f.key))
  const secs: [string, string, string[]][] = [['Project details', 'Name, code, client and status', [...(app.isAll ? ['companyId'] : []), 'name', 'code', 'customerId', 'status']], ['Location & team', 'Where the work happens and who manages it', ['location', 'managerId']], ['Contract & schedule', 'Value, work order and dates', ['contractValue', 'startDate', 'endDate']]]
  return (
    <FormPage title={editing ? 'Edit Project' : 'New Project'} subtitle={editing ? 'Update the project details and save.' : 'Create a pipeline or infrastructure project'} icon={<HardHat size={24} />} backLabel="Projects" onBack={onClose} onSave={save} saveLabel={editing ? 'Save changes' : 'Create project'} errorCount={Object.keys(err).length}>
      {secs.map(([t, d, keys], i) => <FormSection key={t} n={i + 1} title={t} desc={d} error={sec(keys).some((f) => err[f.key])}><FormBody fields={sec(keys)} values={v} setValues={setV} errors={err} cols={3} /></FormSection>)}
    </FormPage>
  )
}

export function ProjectsList() {
  const app = useApp(); const perm = usePerm('project'); const nav = useNavigate(); const [sp, setSp] = useSearchParams(); const [f, setF] = useState('')
  const projects = app.scoped('projects').filter((p) => !f || p.status === f)
  const openNew = () => setSp({ new: '1' })
  const all = app.scoped('projects'); const st = all.map((p) => projectStats(p))
  if (sp.has('new') || sp.get('edit')) return <ProjectForm key={sp.get('edit') || 'new'} editId={sp.get('edit')} onClose={() => setSp({}, { replace: true })} />
  return (
    <div>
      <PageHeader title="Projects" icon={<HardHat size={22} />} subtitle="Pipeline installation and infrastructure projects" actions={<><select className="input !w-auto" value={f} onChange={(e) => setF(e.target.value)}><option value="">All statuses</option>{['Planning', 'Active', 'On Hold', 'Completed'].map((s) => <option key={s}>{s}</option>)}</select>{perm.a && <Button icon={<Plus size={17} />} onClick={openNew}>New project</Button>}</>} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6"><StatCard label="Projects" value={all.length} icon={<HardHat size={22} />} sub={`${all.filter((p) => p.status === 'Active').length} active`} /><StatCard label="Contract value" value={sum(all, (p) => p.contractValue)} format={moneyShort} icon={<Banknote size={22} />} tone="gold" delay={0.05} /><StatCard label="Pipeline laid" value={sum(st, (s) => s.done)} format={(n) => num(n) + ' m'} icon={<Ruler size={22} />} tone="green" delay={0.1} /><StatCard label="Pending" value={sum(st, (s) => s.pending)} format={(n) => num(n) + ' m'} icon={<CalendarDays size={22} />} tone="red" delay={0.15} /></div>
      {projects.length === 0 ? <Card><Empty title="No projects found" hint="Create a project to start tracking work orders and daily progress." action={<Button icon={<Plus size={16} />} onClick={openNew}>New project</Button>} /></Card> :
        <div className="grid md:grid-cols-2 2xl:grid-cols-3 gap-5">{projects.map((p, i) => { const s = projectStats(p); const mgr = db.get('employees', p.managerId); return (
          <motion.div key={p.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
            <Card hover className="p-5 cursor-pointer h-full group" onClick={() => nav(`/projects/master/${p.id}`)}>
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[11px] font-bold tracking-wider text-brand-600">{p.code}</p><h3 className="font-display font-bold text-[17px] leading-snug mt-0.5 group-hover:text-brand-700 transition">{p.name}</h3></div><Badge>{p.status}</Badge></div>
              <div className="mt-3 space-y-1.5 text-[13px] text-slate-600"><p className="flex items-center gap-2"><User size={14} className="text-slate-400" />{p.clientName}</p><p className="flex items-center gap-2"><MapPin size={14} className="text-slate-400" />{p.location}</p><p className="flex items-center gap-2"><HardHat size={14} className="text-slate-400" />{mgr?.name || '—'}</p></div>
              <div className="mt-5"><div className="flex justify-between items-end mb-2"><span className="text-xs text-muted">{num(s.done)} of {num(s.qty)} m</span><span className="font-display font-extrabold text-2xl text-ink">{s.pct}<span className="text-sm text-muted">%</span></span></div><Progress value={s.pct} tone={s.pct >= 100 ? 'green' : 'brand'} height={10} /></div>
              <div className="mt-5 pt-4 border-t border-dashed border-line grid grid-cols-3 text-center"><div><p className="text-[11px] text-muted">Contract</p><p className="text-sm font-bold">{moneyShort(p.contractValue)}</p></div><div><p className="text-[11px] text-muted">Work orders</p><p className="text-sm font-bold">{s.wos.length}</p></div><div><p className="text-[11px] text-muted">Due</p><p className="text-sm font-bold">{fmtDate(p.endDate).slice(0, 6)}</p></div></div>
            </Card>
          </motion.div>) })}</div>}
    </div>
  )
}

/* ---------------------------------------------------------- Project detail */
export function ProjectDetail() {
  const { id } = useParams(); const app = useApp(); const perm = usePerm('project'); const nav = useNavigate(); const p = app.d.projects.find((x) => x.id === id)
  const [tab, setTab] = useState('overview'); const [view, setView] = useState<Rec | null>(null); const [woOpen, setWoOpen] = useState(false); const [woV, setWoV] = useState<any>({}); const [woErr, setWoErr] = useState<any>({}); const [editP, setEditP] = useState(false); const [pv, setPv] = useState<any>({})
  if (!p) return <Card><Empty title="Project not found" action={<Button onClick={() => nav('/projects/master')}>Back to projects</Button>} /></Card>
  const s = projectStats(p); const run = runningReports(s.reports)
  const sorted = [...s.reports].sort((a, b) => a.date.localeCompare(b.date)); let cum = 0
  const curve = Object.entries(groupBy(sorted, (r) => r.date)).map(([d, rs]) => { cum += sum(rs, (r) => r.metersToday); return { name: d.slice(5), meters: sum(rs, (r) => r.metersToday), cum } })
  const exps = db.all('expenses').filter((e) => e.projectId === p.id); const mats = db.all('stockMoves').filter((m) => m.projectId === p.id && m.type === 'Outward')
  const docs = db.all('generatedReports').filter((g) => g.projectId === p.id)
  const mgr = db.get('employees', p.managerId)
  const saveWO = () => { const e = validate(woFields.filter((f) => f.key !== 'projectId'), woV); setWoErr(e); if (Object.keys(e).length) return toast.error('Please fix the highlighted fields'); db.insert('workOrders', { ...woV, projectId: p.id, companyId: p.companyId, unit: 'Mtr', customerId: p.customerId, value: (+woV.contractedQty || 0) * (+woV.rate || 0) }); toast.success('Work order added'); setWoOpen(false) }
  const tabs = [{ id: 'overview', label: 'Overview' }, { id: 'wo', label: 'Work orders', count: s.wos.length }, { id: 'reports', label: 'Daily reports', count: s.reports.length }, { id: 'expenses', label: 'Expenses', count: exps.length }, { id: 'materials', label: 'Materials', count: mats.length }, { id: 'docs', label: 'Documents', count: docs.length }]
  return (
    <div>
      <button onClick={() => nav('/projects/master')} className="flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-brand-700 mb-4"><ArrowLeft size={16} />All projects</button>
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 text-white p-7 mb-6">
        <div className="absolute -right-16 -top-20 size-72 rounded-full bg-brand-500/30 blur-3xl" /><div className="absolute right-1/3 -bottom-24 size-64 rounded-full bg-gold-500/15 blur-3xl" />
        <div className="relative flex flex-wrap justify-between gap-6">
          <div className="max-w-2xl"><div className="flex items-center gap-3 mb-2"><span className="text-gold-400 text-xs font-bold tracking-widest">{p.code}</span><Badge>{p.status}</Badge></div><h1 className="font-display font-extrabold text-2xl sm:text-3xl">{p.name}</h1>
            <div className="flex flex-wrap gap-x-6 gap-y-2 mt-3 text-sm text-white/65"><span className="flex items-center gap-1.5"><User size={14} />{p.clientName}</span><span className="flex items-center gap-1.5"><MapPin size={14} />{p.location}</span><span className="flex items-center gap-1.5"><HardHat size={14} />{mgr?.name || '—'}</span><span className="flex items-center gap-1.5"><CalendarDays size={14} />{fmtDate(p.startDate)} → {fmtDate(p.endDate)}</span></div></div>
          <div className="text-right"><p className="text-white/50 text-xs">Overall completion</p><p className="font-display font-extrabold text-5xl">{s.pct}<span className="text-2xl text-white/50">%</span></p><div className="w-56 mt-2 ml-auto"><div className="h-2 rounded-full bg-white/15 overflow-hidden"><motion.div initial={{ width: 0 }} animate={{ width: `${s.pct}%` }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }} className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-500" /></div></div></div>
        </div>
        <div className="relative mt-6 flex flex-wrap gap-2.5">{perm.a && <Button variant="gold" size="sm" onClick={() => nav('/projects/daily')} icon={<Plus size={15} />}>Daily report</Button>}<Button variant="soft" size="sm" className="!bg-white/10 !text-white hover:!bg-white/20" onClick={() => nav('/common/studio')} icon={<FileSpreadsheet size={15} />}>Client Excel report</Button>{perm.e && <Button variant="soft" size="sm" className="!bg-white/10 !text-white hover:!bg-white/20" icon={<Pencil size={15} />} onClick={() => nav(`/projects/master?edit=${p.id}`)}>Edit project</Button>}</div>
      </motion.div>
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-4 mb-6"><StatCard label="Contract value" value={p.contractValue} format={moneyShort} icon={<Banknote size={22} />} tone="gold" /><StatCard label="Laid / Contracted" value={s.done} format={(n) => num(n) + ' m'} icon={<Ruler size={22} />} tone="green" delay={0.05} sub={`of ${num(s.qty)} m`} /><StatCard label="Pending" value={s.pending} format={(n) => num(n) + ' m'} icon={<CalendarDays size={22} />} tone="red" delay={0.1} /><StatCard label="Project cost" value={s.cost} format={moneyShort} icon={<Wallet size={22} />} tone="violet" delay={0.15} sub="Material + labour + expenses" /><StatCard label="Profit (earned − cost)" value={s.profit} format={moneyShort} icon={<Banknote size={22} />} tone={s.profit >= 0 ? 'blue' : 'red'} delay={0.2} sub={`Earned ${moneyShort(s.earned)}`} /></div>
      <Tabs tabs={tabs} value={tab} onChange={setTab} className="mb-5" />
      {tab === 'overview' && <div className="grid xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2"><CardHeader title="Cumulative progress" subtitle="Meters laid over time" icon={<Ruler size={18} />} /><div className="px-3 pb-4 h-[270px]"><ResponsiveContainer><AreaChart data={curve} margin={{ top: 8, right: 8, left: -10 }}><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2850DD" stopOpacity={0.3} /><stop offset="100%" stopColor="#2850DD" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 6" stroke="#e8ecf4" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11, fill: '#8693ab' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 11, fill: '#8693ab' }} axisLine={false} tickLine={false} width={50} /><Tooltip content={<ChartTip money={false} unit=" m" />} /><Area type="monotone" dataKey="cum" name="Total laid" stroke="#2850DD" strokeWidth={2.5} fill="url(#cg)" animationDuration={1200} /></AreaChart></ResponsiveContainer></div></Card>
        <Card><CardHeader title="Cost breakdown" icon={<Wallet size={18} />} /><div className="px-5 pb-5 space-y-4">{[['Pipe & material cost', s.mat, 'brand'], ['Labour (manpower days)', s.labour, 'gold'], ['Machinery', s.machinery, 'violet' as any], ['Site expenses', s.exp, 'green']].map(([l, v, t]: any) => <div key={l}><div className="flex justify-between text-sm mb-1.5"><span className="text-slate-600">{l}</span><b>{money(v)}</b></div><Progress value={(v / (s.cost || 1)) * 100} tone={t} /></div>)}<div className="pt-3 border-t border-dashed border-line flex justify-between"><b>Total cost</b><b className="font-display">{money(s.cost)}</b></div><p className="text-xs text-muted">Labour = {num(s.manDays)} man-days × ₹{cfg().labourRate}/day</p></div></Card>
        <Card className="xl:col-span-3"><CardHeader title="Work order progress" icon={<ClipboardCheck size={18} />} /><div className="px-5 pb-5 grid md:grid-cols-2 gap-5">{s.wos.map((w) => { const ws = woStats(w, s.reports); return <div key={w.id} className="rounded-2xl border border-line p-4"><div className="flex justify-between"><div><p className="font-semibold text-sm">{w.woNumber}</p><p className="text-xs text-muted">{w.pipeCategory} · {w.pipeSize} mm · {w.site}</p></div><Badge>{w.status}</Badge></div><div className="flex items-end justify-between mt-4 mb-2"><span className="text-xs text-muted">{num(ws.done)} / {num(ws.qty)} m · pending {num(ws.pending)} m</span><b className="font-display text-xl">{ws.pct}%</b></div><Progress value={ws.pct} tone={ws.pct >= 100 ? 'green' : 'brand'} /></div> })}{!s.wos.length && <Empty title="No work orders yet" />}</div></Card>
      </div>}
      {tab === 'wo' && <Card><CardHeader title="Work orders" action={perm.a ? <Button size="sm" icon={<Plus size={15} />} onClick={() => nav(`/projects/work-orders?new=1&projectId=${p.id}&companyId=${p.companyId}`)}>Add work order</Button> : undefined} /><div className="table-wrap"><table className="tbl"><thead><tr><th>WO number</th><th>Pipe</th><th className="text-right">Contracted</th><th className="text-right">Completed</th><th className="text-right">Pending</th><th>Progress</th><th className="text-right">Value</th></tr></thead><tbody>{s.wos.map((w) => { const ws = woStats(w, s.reports); return <tr key={w.id}><td className="font-semibold">{w.woNumber}</td><td>{w.pipeCategory} {w.pipeSize}mm</td><td className="text-right tabular-nums">{num(ws.qty)} m</td><td className="text-right tabular-nums text-emerald-600 font-semibold">{num(ws.done)} m</td><td className="text-right tabular-nums text-amber-600">{num(ws.pending)} m</td><td className="w-44"><div className="flex items-center gap-2"><Progress value={ws.pct} /><b className="text-xs">{ws.pct}%</b></div></td><td className="text-right tabular-nums">{money(w.value)}</td></tr> })}</tbody></table></div></Card>}
      {tab === 'reports' && <Card><div className="table-wrap"><table className="tbl"><thead><tr><th>Date</th><th>Work order</th><th className="text-right">Today</th><th className="text-right">Total</th><th className="text-right">Remaining</th><th className="text-right">Manpower</th><th>Status</th><th>Photos</th></tr></thead><tbody>{[...s.reports].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60).map((r) => <tr key={r.id} className="cursor-pointer" onClick={() => setView(r)}><td>{fmtDate(r.date)}</td><td>{db.get('workOrders', r.woId)?.woNumber}</td><td className="text-right font-bold tabular-nums">{num(r.metersToday)} m</td><td className="text-right tabular-nums">{num(run[r.id]?.total)}</td><td className="text-right tabular-nums text-amber-600">{num(run[r.id]?.remaining)}</td><td className="text-right">{r.manpower}</td><td><Badge>{r.status}</Badge></td><td><Thumbs files={r.photos} /></td></tr>)}</tbody></table>{!s.reports.length && <Empty title="No reports yet" />}</div></Card>}
      {tab === 'expenses' && <Card><div className="table-wrap"><table className="tbl"><thead><tr><th>Date</th><th>Engineer</th><th>Category</th><th>Description</th><th className="text-right">Amount</th><th>Receipt</th><th>Status</th></tr></thead><tbody>{[...exps].sort((a, b) => b.date.localeCompare(a.date)).map((e) => <tr key={e.id}><td>{fmtDate(e.date)}</td><td>{db.get('employees', e.employeeId)?.name}</td><td>{e.category}</td><td className="text-slate-600">{e.description}</td><td className="text-right font-semibold tabular-nums">{money(e.amount)}</td><td><Thumbs files={e.receipts} /></td><td><Badge>{e.status}</Badge></td></tr>)}</tbody></table>{!exps.length && <Empty title="No expenses recorded" />}</div></Card>}
      {tab === 'materials' && <Card><div className="table-wrap"><table className="tbl"><thead><tr><th>Date</th><th>Item</th><th className="text-right">Qty</th><th className="text-right">Value</th><th>Issued to</th></tr></thead><tbody>{[...mats].sort((a, b) => b.date.localeCompare(a.date)).map((m) => <tr key={m.id}><td>{fmtDate(m.date)}</td><td className="font-medium">{db.get('items', m.itemId)?.name}</td><td className="text-right tabular-nums">{Math.abs(m.qty)}</td><td className="text-right tabular-nums">{money(Math.abs(m.qty) * (db.get('items', m.itemId)?.purchaseRate || 0))}</td><td>{m.issuedTo || '—'}</td></tr>)}</tbody></table>{!mats.length && <Empty title="No material issued" hint="Use Stock Outward and select this project." />}</div></Card>}
      {tab === 'docs' && <Card><CardHeader title="Generated client reports" subtitle="Saved from Custom Report Studio" action={<Button size="sm" icon={<FileSpreadsheet size={15} />} onClick={() => nav('/common/studio')}>Open Report Studio</Button>} /><div className="table-wrap"><table className="tbl"><thead><tr><th>Report</th><th>Client</th><th>Period</th><th>Generated</th><th /></tr></thead><tbody>{docs.map((g) => <tr key={g.id}><td className="font-semibold">{g.name}</td><td>{g.clientName}</td><td>{g.period}</td><td>{fmtDate(g.createdAt)}</td><td className="text-right"><Button size="sm" variant="soft" onClick={() => download(g.fileName, b64ToBlob(g.fileB64))}>Download</Button></td></tr>)}</tbody></table>{!docs.length && <Empty title="No generated reports" hint="Generate a client-format Excel from Report Studio and it will be saved here." />}</div></Card>}
      <ReportView r={view} onClose={() => setView(null)} />
    </div>
  )
}

/* -------------------------------------------------- Material consumption */
export function MaterialConsumption() {
  const app = useApp(); const [pid, setPid] = useState('')
  const moves = app.scoped('stockMoves').filter((m) => m.type === 'Outward' && m.projectId && (!pid || m.projectId === pid))
  const rows = Object.entries(groupBy(moves, (m) => m.projectId + '|' + m.itemId)).map(([k, ms]) => { const [p, i] = k.split('|'); const it = db.get('items', i); return { id: k, project: db.get('projects', p)?.name, item: it?.name, unit: it?.unit, qty: sum(ms, (m) => Math.abs(m.qty)), value: sum(ms, (m) => Math.abs(m.qty) * (it?.purchaseRate || 0)), last: ms.map((m) => m.date).sort().pop() } })
  const byProj = Object.entries(groupBy(rows, (r) => r.project || '')).map(([name, rs]) => ({ name: name.slice(0, 22), value: Math.round(sum(rs, (r) => r.value)) })).sort((a, b) => b.value - a.value)
  const cols: ColDef[] = [{ key: 'project', label: 'Project', className: 'font-semibold' }, { key: 'item', label: 'Material' }, { key: 'qty', label: 'Quantity', align: 'right', render: (r) => <b className="tabular-nums">{num(r.qty)} {r.unit}</b> }, { key: 'value', label: 'Value', type: 'money', align: 'right' }, { key: 'last', label: 'Last issued', type: 'date' }]
  return (
    <div><PageHeader title="Material Consumption" icon={<Boxes size={22} />} subtitle="Project-wise material issued from stores" actions={<select className="input !w-auto" value={pid} onChange={(e) => setPid(e.target.value)}><option value="">All projects</option>{app.scoped('projects').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>} />
      <div className="grid xl:grid-cols-3 gap-5 mb-5"><div className="grid grid-cols-1 gap-4"><StatCard label="Material issued" value={sum(rows, (r) => r.value)} format={moneyShort} icon={<Boxes size={22} />} tone="gold" /><StatCard label="Material lines" value={rows.length} icon={<FileText size={22} />} tone="violet" delay={0.05} /></div><Card className="xl:col-span-2"><CardHeader title="Consumption by project" icon={<Boxes size={18} />} /><div className="px-3 pb-4"><Bars horizontal data={byProj} series={[{ key: 'value', label: 'Material value', color: PALETTE[1] }]} height={190} /></div></Card></div>
      <DataTable columns={cols} rows={rows} app={app} title="Material Consumption" defaultSort={{ key: 'value', dir: 'desc' }} /></div>
  )
}
export { Link }
