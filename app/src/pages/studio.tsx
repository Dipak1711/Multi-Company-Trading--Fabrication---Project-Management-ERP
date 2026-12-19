import { usePerm } from '../lib/perms'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import ExcelJS from 'exceljs'
import { ArrowDown, ArrowUp, Check, Copy, Download, FileSpreadsheet, FilePlus2, FileUp, Layers, Plus, Save, Sparkles, Trash2, Wand2, Table2, Eye, History } from 'lucide-react'
import { db, toast, confirmDialog, type Rec } from '../lib/store'
import { useApp, runningReports, woStats } from '../lib/domain'
import { b64ToBlob, bufToB64, cn, daysAgo, download, fmtDate, num, sum, today, uid } from '../lib/utils'
import { Badge, Button, Card, CardHeader, Empty, Modal, PageHeader, Tabs } from '../components/ui'
import { FieldWrap } from '../components/forms'
import { SAMPLE_CLIENT_XLSX_B64 } from '../lib/sampleTemplate'

/* ---------------------------------------------------------- data sources */
type F = { key: string; label: string }
const SPECIAL: F[] = [{ key: '#serial', label: 'Serial number (auto 1, 2, 3…)' }, { key: '#blank', label: 'Leave blank' }]
const SOURCES: Record<string, { label: string; fields: F[]; rows: (flt: any) => Rec[] }> = {
  siteReports: {
    label: 'Daily site progress', fields: [{ key: 'date', label: 'Date' }, { key: 'projectName', label: 'Project name' }, { key: 'projectCode', label: 'Project code' }, { key: 'clientName', label: 'Client name' }, { key: 'woNumber', label: 'Work order number' }, { key: 'location', label: 'Site location / chainage' }, { key: 'pipeSize', label: 'Pipe size (text, e.g. 315 mm)' }, { key: 'pipeSizeNum', label: 'Pipe diameter (number)' }, { key: 'pipeCategory', label: 'Pipe category' }, { key: 'metersToday', label: 'Meters completed today' }, { key: 'pipesInstalled', label: 'Number of pipes installed' }, { key: 'previousQty', label: 'Previous completed (m)' }, { key: 'totalQty', label: 'Total / cumulative completed (m)' }, { key: 'remainingQty', label: 'Remaining meters' }, { key: 'contractedQty', label: 'Contracted length (m)' }, { key: 'progressPct', label: 'Progress %' }, { key: 'manpower', label: 'Manpower' }, { key: 'machinery', label: 'Machinery used' }, { key: 'workDescription', label: 'Work description' }, { key: 'status', label: 'Work status' }, { key: 'remarks', label: 'Remarks' }, { key: 'engineer', label: 'Site engineer' }],
    rows: ({ projectId, woId, from, to }) => {
      const all = db.all('siteReports'); const run = runningReports(all)
      return all.filter((r) => (!projectId || r.projectId === projectId) && (!woId || r.woId === woId) && (!from || r.date >= from) && (!to || r.date <= to)).sort((a, b) => a.date.localeCompare(b.date)).map((r) => { const p = db.get('projects', r.projectId), w = db.get('workOrders', r.woId); return { ...r, projectName: p?.name, projectCode: p?.code, clientName: p?.clientName, woNumber: w?.woNumber, pipeSizeNum: w?.pipeSize, pipeCategory: w?.pipeCategory, previousQty: run[r.id]?.prev, totalQty: run[r.id]?.total, remainingQty: run[r.id]?.remaining, progressPct: run[r.id]?.pct, contractedQty: w?.contractedQty, engineer: db.get('employees', r.engineerId)?.name } })
    },
  },
  expenses: {
    label: 'Site expenses', fields: [{ key: 'date', label: 'Date' }, { key: 'engineer', label: 'Engineer' }, { key: 'projectName', label: 'Project' }, { key: 'category', label: 'Category' }, { key: 'description', label: 'Description' }, { key: 'amount', label: 'Amount' }, { key: 'payMode', label: 'Payment mode' }, { key: 'status', label: 'Approval status' }, { key: 'hasBill', label: 'Bill attached' }],
    rows: ({ projectId, from, to }) => db.all('expenses').filter((r) => (!projectId || r.projectId === projectId) && (!from || r.date >= from) && (!to || r.date <= to)).sort((a, b) => a.date.localeCompare(b.date)).map((r) => ({ ...r, engineer: db.get('employees', r.employeeId)?.name, projectName: db.get('projects', r.projectId)?.name, hasBill: r.receipts?.length ? 'Yes' : 'No' })),
  },
  materials: {
    label: 'Material consumption', fields: [{ key: 'date', label: 'Date' }, { key: 'projectName', label: 'Project' }, { key: 'item', label: 'Material' }, { key: 'size', label: 'Size (mm)' }, { key: 'brand', label: 'Brand' }, { key: 'qty', label: 'Quantity' }, { key: 'unit', label: 'Unit' }, { key: 'value', label: 'Value' }, { key: 'issuedTo', label: 'Issued to' }],
    rows: ({ projectId, from, to }) => db.all('stockMoves').filter((r) => r.type === 'Outward' && r.projectId && (!projectId || r.projectId === projectId) && (!from || r.date >= from) && (!to || r.date <= to)).sort((a, b) => a.date.localeCompare(b.date)).map((r) => { const i = db.get('items', r.itemId); return { ...r, projectName: db.get('projects', r.projectId)?.name, item: i?.name, size: i?.dia, brand: i?.brand, qty: Math.abs(r.qty), unit: i?.unit, value: Math.abs(r.qty) * (i?.purchaseRate || 0) } }),
  },
  attendance: {
    label: 'Manpower & attendance', fields: [{ key: 'date', label: 'Date' }, { key: 'employee', label: 'Employee' }, { key: 'designation', label: 'Role' }, { key: 'type', label: 'Employment type' }, { key: 'status', label: 'Attendance' }, { key: 'checkIn', label: 'Check-in' }, { key: 'checkOut', label: 'Check-out' }, { key: 'projectName', label: 'Project / site' }],
    rows: ({ projectId, from, to }) => db.all('attendance').filter((r) => r.projectId && (!projectId || r.projectId === projectId) && (!from || r.date >= from) && (!to || r.date <= to)).sort((a, b) => a.date.localeCompare(b.date)).map((r) => { const e = db.get('employees', r.employeeId); return { ...r, employee: e?.name, designation: e?.designation, type: e?.type, projectName: db.get('projects', r.projectId)?.name } }),
  },
}
const HEADER_FIELDS: F[] = [{ key: 'projectName', label: 'Project name' }, { key: 'projectCode', label: 'Project code' }, { key: 'clientName', label: 'Client name' }, { key: 'woNumber', label: 'Work order number' }, { key: 'location', label: 'Project location' }, { key: 'period', label: 'Reporting period' }, { key: 'generatedOn', label: 'Generated on (date)' }, { key: 'companyName', label: 'Company name' }, { key: 'contractValue', label: 'Contract value' }]
const suggest = (header: string, source: string): string => {
  const h = header.toLowerCase().replace(/[^a-z0-9 ]/g, ' ')
  const rules: [RegExp, string][] = source === 'siteReports' ? [[/\b(sr|s no|sl|serial)\b/, '#serial'], [/date/, 'date'], [/balance|remaining|pending/, 'remainingQty'], [/cumul|upto|up to|to date|till date|total/, 'totalQty'], [/today|laid|executed|completed|progress.*day|length/, 'metersToday'], [/dia|size/, 'pipeSizeNum'], [/categor|type|material/, 'pipeCategory'], [/chainage|location|site|stretch/, 'location'], [/no.*pipe|pipes/, 'pipesInstalled'], [/manpower|labour|workers|man power/, 'manpower'], [/machin|equip/, 'machinery'], [/remark|note/, 'remarks'], [/descr|activity/, 'workDescription'], [/status/, 'status'], [/wo |work order/, 'woNumber'], [/project/, 'projectName'], [/engineer/, 'engineer']] : [[/\b(sr|s no|serial)\b/, '#serial'], [/date/, 'date'], [/amount|value|cost/, source === 'expenses' ? 'amount' : 'value'], [/categor/, 'category'], [/descr|item|material/, source === 'materials' ? 'item' : 'description'], [/qty|quant/, 'qty'], [/status/, 'status'], [/project|site/, 'projectName']]
  return rules.find(([r]) => r.test(h))?.[1] || '#blank'
}
const cellText = (v: any): string => (v == null ? '' : typeof v === 'object' ? (v.richText ? v.richText.map((x: any) => x.text).join('') : v.text ?? v.result ?? '') : String(v)).trim()
const fmtVal = (v: any, key: string) => (key === 'date' && typeof v === 'string' && v.length === 10 ? `${v.slice(8)}-${v.slice(5, 7)}-${v.slice(0, 4)}` : v ?? '')
const colLetter = (n: number) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26) } return s }

const cleanName = (s: string) => s.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '')

/* ---------------------------------------------------------- generation */
async function generate(t: Rec, flt: any, rows: Rec[]): Promise<{ buffer: ArrayBuffer; fileName: string }> {
  const proj = db.get('projects', flt.projectId); const wo = db.get('workOrders', flt.woId) || db.all('workOrders').find((w) => w.projectId === flt.projectId)
  const period = `${fmtDate(flt.from)} to ${fmtDate(flt.to)}`
  const ctx: any = { projectName: proj?.name, projectCode: proj?.code, clientName: proj?.clientName || t.clientName, woNumber: wo?.woNumber, location: proj?.location, period, generatedOn: fmtDate(today()), companyName: db.get('companies', proj?.companyId)?.name, contractValue: proj?.contractValue }
  const wb = new ExcelJS.Workbook(); const base = `${cleanName(t.clientName || t.name)}_${cleanName(proj?.code || 'Report')}_${flt.to}`
  if (t.mode === 'upload') {
    await wb.xlsx.load(await b64ToBlob(t.fileB64).arrayBuffer())
    const ws = wb.getWorksheet(t.sheetName) || wb.worksheets[0]
    for (const hc of t.headerCells || []) if (hc.cell) ws.getCell(hc.cell.toUpperCase()).value = ctx[hc.field] ?? ''
    const start = t.dataStartRow || 2
    if (rows.length > 1) ws.duplicateRow(start, rows.length - 1, true)
    const mapped = (t.mapping || []).filter((m: any) => m.field && m.field !== '#blank')
    rows.forEach((r, i) => { const row = ws.getRow(start + i); for (const m of mapped) { const v = m.field === '#serial' ? i + 1 : m.field.startsWith('#fixed:') ? m.field.slice(7) : fmtVal(r[m.field], m.field); row.getCell(m.col).value = v as any } row.commit() })
    if (!rows.length) { for (const m of mapped) ws.getRow(start).getCell(m.col).value = null }
    const buffer = await wb.xlsx.writeBuffer(); return { buffer: buffer as ArrayBuffer, fileName: `${base}.xlsx` }
  }
  // builder mode
  const ws = wb.addWorksheet((t.name || 'Report').slice(0, 28)); const cols = t.columns || []; const n = Math.max(cols.length, 4)
  const navy = 'FF0B1B3A', blue = 'FF2850DD'
  ws.mergeCells(1, 1, 1, n); const c1 = ws.getCell(1, 1); c1.value = (t.clientName ? t.clientName.toUpperCase() + ' — ' : '') + t.name; c1.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }; c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: navy } }; c1.alignment = { vertical: 'middle', horizontal: 'center' }; ws.getRow(1).height = 30
  const meta = [['Project', ctx.projectName], ['Work order', ctx.woNumber], ['Period', period]]; meta.forEach(([k, v], i) => { ws.getCell(2 + i, 1).value = k; ws.getCell(2 + i, 1).font = { bold: true }; ws.mergeCells(2 + i, 2, 2 + i, Math.max(3, Math.min(n, 4))); ws.getCell(2 + i, 2).value = v as any })
  const hr = 6; const h = ws.getRow(hr); h.height = 30
  cols.forEach((c: any, i: number) => { const cell = h.getCell(i + 1); cell.value = c.header; cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: blue } }; cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } }; ws.getColumn(i + 1).width = c.width || 16 })
  rows.forEach((r, ri) => { const row = ws.getRow(hr + 1 + ri); cols.forEach((c: any, i: number) => { const v = c.field === '#serial' ? ri + 1 : c.field === '#blank' ? '' : fmtVal(r[c.field], c.field); const cell = row.getCell(i + 1); cell.value = v as any; cell.border = { top: { style: 'thin', color: { argb: 'FFBFBFBF' } }, bottom: { style: 'thin', color: { argb: 'FFBFBFBF' } }, left: { style: 'thin', color: { argb: 'FFBFBFBF' } }, right: { style: 'thin', color: { argb: 'FFBFBFBF' } } }; cell.alignment = { vertical: 'middle', horizontal: typeof v === 'number' ? 'right' : 'left', wrapText: true }; if (typeof v === 'number') cell.numFmt = '#,##0.##' }) })
  if (t.showTotals && rows.length) { const tr = ws.getRow(hr + rows.length + 1); cols.forEach((c: any, i: number) => { const cell = tr.getCell(i + 1); cell.font = { bold: true }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEAF0FF' } }; cell.border = { top: { style: 'medium' } }; if (i === 0) cell.value = 'TOTAL'; else if (['metersToday', 'pipesInstalled', 'manpower', 'amount', 'qty', 'value'].includes(c.field)) { cell.value = sum(rows, (r) => r[c.field]); cell.numFmt = '#,##0.##' } }) }
  ws.views = [{ state: 'frozen', ySplit: hr }]
  const buffer = await wb.xlsx.writeBuffer(); return { buffer: buffer as ArrayBuffer, fileName: `${base}.xlsx` }
}

/* --------------------------------------------------------------- editor */
function Editor({ t0, onClose }: { t0: Rec; onClose: () => void }) {
  const app = useApp(); const perm = usePerm('studio'); const [t, setT] = useState<Rec>(t0); const [tab, setTab] = useState<'setup' | 'map' | 'generate'>('setup'); const [wbSheets, setSheets] = useState<string[]>([]); const [busy, setBusy] = useState(false)
  const [flt, setFlt] = useState<any>({ projectId: t0.projectId || '', woId: '', from: daysAgo(30), to: today() }); const [preview, setPreview] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null); const src = SOURCES[t.source || 'siteReports']; const dirty = JSON.stringify(t) !== JSON.stringify(db.get('reportTemplates', t.id))
  const set = (p: any) => setT((s: Rec) => ({ ...s, ...p }))
  const projects = app.scoped('projects'); const wos = db.all('workOrders').filter((w) => w.projectId === flt.projectId)
  const rows = useMemo(() => src.rows(flt), [flt, t.source, app.d.siteReports, app.d.expenses])
  const fieldOpts = [...SPECIAL, ...src.fields]

  const readHeaders = async (b64: string, sheet?: string, headerRow?: number, keep: any[] = []) => {
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await b64ToBlob(b64).arrayBuffer()); setSheets(wb.worksheets.map((w) => w.name))
    const ws = (sheet && wb.getWorksheet(sheet)) || wb.worksheets[0]; let hr = headerRow || 0
    if (!hr) { for (let r = 1; r <= 20; r++) { let c = 0; ws.getRow(r).eachCell((cell) => { if (cellText(cell.value) && typeof cell.value !== 'number') c++ }); if (c >= 4) { hr = r; break } } hr = hr || 1 }
    const mapping: any[] = []; ws.getRow(hr).eachCell({ includeEmpty: false }, (cell, col) => { const header = cellText(cell.value).replace(/\s+/g, ' '); if (header) { const old = keep.find((k) => k.col === col && k.header === header); mapping.push({ col, header, field: old?.field ?? suggest(header, t.source || 'siteReports') }) } })
    return { sheetName: ws.name, headerRow: hr, dataStartRow: hr + 1, mapping }
  }
  useEffect(() => { if (t.mode === 'upload' && t.fileB64) readHeaders(t.fileB64, t.sheetName, t.headerRow, t.mapping).then((r) => setSheets((x) => x)).catch(() => {}) }, [])
  const onFile = async (f?: File | null) => {
    if (!f) return; if (!/\.xlsx$/i.test(f.name)) return toast.error('Please upload an .xlsx Excel file (save .xls files as .xlsx first).')
    setBusy(true); try { const b64 = bufToB64(await f.arrayBuffer()); const r = await readHeaders(b64); setT((s: Rec) => ({ ...s, mode: 'upload', fileName: f.name, fileB64: b64, ...r, headerCells: s.headerCells || [] })); toast.success(`Detected ${r.mapping.length} columns in "${f.name}"`); setTab('map') } catch (e) { toast.error('Could not read this Excel file. It may be corrupted or password protected.') } finally { setBusy(false) }
  }
  const rescan = async (p: any) => { const r = await readHeaders(t.fileB64, p.sheetName ?? t.sheetName, p.headerRow ?? t.headerRow, t.mapping); setT((s: Rec) => ({ ...s, ...r, ...(p.headerRow ? { dataStartRow: p.headerRow + 1 } : {}) })) }
  const save = () => { if (!t.name?.trim()) return toast.error('Give the template a name'); db.update('reportTemplates', t.id, t); toast.success('Template saved') }
  const move = (i: number, d: number) => { const c = [...t.columns]; const j = i + d; if (j < 0 || j >= c.length) return;[c[i], c[j]] = [c[j], c[i]]; set({ columns: c }) }
  const addCol = () => set({ columns: [...(t.columns || []), { id: uid('c'), header: 'New column', field: src.fields[0].key, width: 16 }] })
  const makeReport = async () => {
    if (!flt.projectId) return toast.error('Select the project for this report'); if (!rows.length) return toast.error('No data found for this project and period. Adjust the dates.')
    if (t.mode === 'upload' && !(t.mapping || []).some((m: any) => m.field && m.field !== '#blank')) return toast.error('Map at least one Excel column to an ERP field first.')
    setBusy(true)
    try {
      const { buffer, fileName } = await generate(t, flt, rows); download(fileName, new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
      const proj = db.get('projects', flt.projectId)
      db.insert('generatedReports', { companyId: proj?.companyId, templateId: t.id, name: t.name, clientName: t.clientName, projectId: flt.projectId, period: `${fmtDate(flt.from)} – ${fmtDate(flt.to)}`, rowsCount: rows.length, fileName, fileB64: bufToB64(buffer), generatedBy: app.user?.name })
      toast.success(`Excel generated with ${rows.length} rows and saved to the project documents`)
    } catch (e: any) { console.error(e); toast.error('Could not generate the report: ' + (e?.message || 'unknown error')) } finally { setBusy(false) }
  }
  const history = app.d.generatedReports.filter((g) => g.templateId === t.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const tabs = [{ id: 'setup', label: '1 · Setup' }, { id: 'map', label: t.mode === 'upload' ? '2 · Map Excel columns' : '2 · Columns' }, { id: 'generate', label: '3 · Generate' }] as const
  const pv = rows.slice(0, 6)
  const pvCols = t.mode === 'upload' ? (t.mapping || []).filter((m: any) => m.field !== '#blank').map((m: any) => ({ h: m.header, f: m.field })) : (t.columns || []).map((c: any) => ({ h: c.header, f: c.field }))
  return (
    <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><button onClick={onClose} className="text-sm font-semibold text-muted hover:text-brand-700">← Templates</button><h2 className="font-display font-extrabold text-xl">{t.name || 'Untitled template'}</h2><Badge tone={t.mode === 'upload' ? 'gold' : 'blue'} dot={false}>{t.mode === 'upload' ? 'Client Excel format' : 'Built in Studio'}</Badge></div><div className="flex gap-2"><Tabs value={tab} onChange={setTab as any} tabs={tabs as any} />{perm.e && <Button onClick={save} icon={<Save size={16} />} variant={dirty ? 'primary' : 'outline'}>{dirty ? 'Save changes' : 'Saved'}</Button>}</div></div>
      <AnimatePresence mode="wait"><motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
        {tab === 'setup' && <Card className="p-6"><div className="grid sm:grid-cols-2 gap-5">
          <FieldWrap label="Template name" required><input className="input" value={t.name || ''} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Daily Progress – Municipal Board" /></FieldWrap>
          <FieldWrap label="Client name"><input className="input" value={t.clientName || ''} onChange={(e) => set({ clientName: e.target.value })} placeholder="Client this format belongs to" /></FieldWrap>
          <FieldWrap label="Data to report"><select className="input" value={t.source || 'siteReports'} onChange={(e) => set({ source: e.target.value, columns: t.mode === 'upload' ? t.columns : [], mapping: (t.mapping || []).map((m: any) => ({ ...m, field: suggest(m.header, e.target.value) })) })}>{Object.entries(SOURCES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></FieldWrap>
          <FieldWrap label="Default project"><select className="input" value={t.projectId || ''} onChange={(e) => { set({ projectId: e.target.value }); setFlt({ ...flt, projectId: e.target.value }) }}><option value="">Choose when generating</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></FieldWrap>
          <div className="sm:col-span-2 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/40 p-6 text-center">
            <div className="mx-auto size-14 rounded-2xl bg-white shadow-soft grid place-items-center text-brand-600 mb-3"><FileUp size={26} /></div>
            <p className="font-display font-bold">{t.mode === 'upload' ? `Client format: ${t.fileName}` : 'Have the client\'s Excel format?'}</p>
            <p className="text-sm text-muted mt-1 max-w-lg mx-auto">Upload it once. NEXORA fills the client's own sheet — headings, merged cells, colours and layout stay exactly as they sent it.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5"><Button icon={<FileUp size={16} />} loading={busy} onClick={() => fileRef.current?.click()}>{t.mode === 'upload' ? 'Replace Excel file' : 'Upload client Excel (.xlsx)'}</Button><a href="/samples/Client_Daily_Progress_Format.xlsx" download><Button variant="outline" icon={<Download size={16} />}>Download a sample client format</Button></a>{t.mode === 'upload' && <Button variant="ghost" onClick={() => set({ mode: 'builder', columns: t.columns?.length ? t.columns : [{ id: uid('c'), header: 'Date', field: 'date', width: 14 }, { id: uid('c'), header: 'Meters today', field: 'metersToday', width: 16 }] })}>Switch to Studio-built format</Button>}</div>
            <input ref={fileRef} hidden type="file" accept=".xlsx" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
          </div>
        </div></Card>}
        {tab === 'map' && (t.mode === 'upload' ? (
          <div className="grid xl:grid-cols-3 gap-5">
            <Card className="xl:col-span-2"><CardHeader title="Match each Excel column to ERP data" subtitle="We guessed the matches from the column headings — change any of them" icon={<Wand2 size={18} />} />
              <div className="px-5 pb-5"><div className="grid grid-cols-3 gap-3 mb-4">
                <FieldWrap label="Excel sheet"><select className="input !py-2" value={t.sheetName} onChange={(e) => rescan({ sheetName: e.target.value, headerRow: 0 })}>{(wbSheets.length ? wbSheets : [t.sheetName]).map((s) => <option key={s}>{s}</option>)}</select></FieldWrap>
                <FieldWrap label="Heading row no."><input type="number" min={1} className="input !py-2" value={t.headerRow} onChange={(e) => rescan({ headerRow: +e.target.value })} /></FieldWrap>
                <FieldWrap label="Data starts at row"><input type="number" min={1} className="input !py-2" value={t.dataStartRow} onChange={(e) => set({ dataStartRow: +e.target.value })} /></FieldWrap></div>
                <div className="rounded-2xl border border-line divide-y divide-line overflow-hidden">{(t.mapping || []).map((m: any, i: number) => (
                  <div key={m.col} className="grid grid-cols-[56px_1fr_1.2fr] items-center gap-3 px-4 py-2.5 hover:bg-slate-50/60"><span className="size-9 rounded-lg bg-emerald-50 text-emerald-700 grid place-items-center font-bold text-sm">{colLetter(m.col)}</span><span className="text-sm font-semibold truncate" title={m.header}>{m.header}</span>
                    <select className="input !py-2 !text-[13px]" value={m.field?.startsWith('#fixed:') ? '#fixed' : m.field} onChange={(e) => { const v = e.target.value; const mp = [...t.mapping]; mp[i] = { ...m, field: v === '#fixed' ? '#fixed:' : v }; set({ mapping: mp }) }}><option value="#blank">— Leave blank —</option>{fieldOpts.filter((f) => f.key !== '#blank').map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}<option value="#fixed">Fixed text…</option></select>
                    {m.field?.startsWith('#fixed') && <input className="input !py-2 col-start-3" placeholder="Text to print in every row" value={m.field.slice(7)} onChange={(e) => { const mp = [...t.mapping]; mp[i] = { ...m, field: '#fixed:' + e.target.value }; set({ mapping: mp }) }} />}</div>))}</div></div></Card>
            <Card><CardHeader title="Fill heading cells" subtitle="Project name, period, work order… printed once at the top" icon={<Sparkles size={18} />} />
              <div className="px-5 pb-5 space-y-3">{(t.headerCells || []).map((h: any, i: number) => <div key={i} className="flex gap-2 items-center"><input className="input !py-2 !w-20 uppercase font-mono" placeholder="C2" value={h.cell} onChange={(e) => { const hc = [...t.headerCells]; hc[i] = { ...h, cell: e.target.value }; set({ headerCells: hc }) }} /><select className="input !py-2 flex-1" value={h.field} onChange={(e) => { const hc = [...t.headerCells]; hc[i] = { ...h, field: e.target.value }; set({ headerCells: hc }) }}>{HEADER_FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select><button onClick={() => set({ headerCells: t.headerCells.filter((_: any, j: number) => j !== i) })} className="size-9 rounded-lg grid place-items-center text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={15} /></button></div>)}
                <Button variant="soft" size="sm" icon={<Plus size={15} />} onClick={() => set({ headerCells: [...(t.headerCells || []), { cell: '', field: 'projectName' }] })}>Add heading cell</Button>
                <p className="text-xs text-muted leading-relaxed">Type the Excel cell address (like <b>C2</b>) where the value should appear, and choose what to print there.</p></div></Card>
          </div>
        ) : (
          <Card><CardHeader title="Report columns" subtitle="Rename headings, choose the ERP field, and drag order with the arrows" icon={<Table2 size={18} />} action={<Button size="sm" icon={<Plus size={15} />} onClick={addCol}>Add column</Button>} />
            <div className="px-5 pb-5 space-y-2.5">{(t.columns || []).map((c: any, i: number) => (
              <motion.div layout key={c.id} className="grid grid-cols-[28px_1fr_1.2fr_80px_auto] gap-3 items-center rounded-2xl border border-line p-3 bg-white"><span className="text-xs font-bold text-muted text-center">{i + 1}</span>
                <input className="input !py-2" value={c.header} onChange={(e) => { const cs = [...t.columns]; cs[i] = { ...c, header: e.target.value }; set({ columns: cs }) }} placeholder="Column heading" />
                <select className="input !py-2" value={c.field} onChange={(e) => { const cs = [...t.columns]; cs[i] = { ...c, field: e.target.value }; set({ columns: cs }) }}>{fieldOpts.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select>
                <input type="number" className="input !py-2" value={c.width} title="Column width" onChange={(e) => { const cs = [...t.columns]; cs[i] = { ...c, width: +e.target.value }; set({ columns: cs }) }} />
                <div className="flex gap-1"><button onClick={() => move(i, -1)} className="size-8 rounded-lg bg-slate-100 grid place-items-center hover:bg-brand-50 hover:text-brand-600"><ArrowUp size={14} /></button><button onClick={() => move(i, 1)} className="size-8 rounded-lg bg-slate-100 grid place-items-center hover:bg-brand-50 hover:text-brand-600"><ArrowDown size={14} /></button><button onClick={() => set({ columns: t.columns.filter((_: any, j: number) => j !== i) })} className="size-8 rounded-lg grid place-items-center text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14} /></button></div></motion.div>))}
              {!(t.columns || []).length && <Empty title="No columns yet" hint="Add the columns this client wants in their report." />}
              <label className="flex items-center gap-2.5 pt-2 text-sm text-slate-600 cursor-pointer"><input type="checkbox" className="size-4 accent-brand-600" checked={!!t.showTotals} onChange={(e) => set({ showTotals: e.target.checked })} />Add a totals row for numeric columns</label></div></Card>
        ))}
        {tab === 'generate' && <div className="grid xl:grid-cols-3 gap-5">
          <Card className="p-6 xl:col-span-1 h-fit"><p className="font-display font-bold mb-4">Report period</p><div className="space-y-4">
            <FieldWrap label="Project" required><select className="input" value={flt.projectId} onChange={(e) => setFlt({ ...flt, projectId: e.target.value, woId: '' })}><option value="">Select project…</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></FieldWrap>
            {(t.source || 'siteReports') === 'siteReports' && <FieldWrap label="Work order"><select className="input" value={flt.woId} onChange={(e) => setFlt({ ...flt, woId: e.target.value })}><option value="">All work orders</option>{wos.map((w) => <option key={w.id} value={w.id}>{w.woNumber}</option>)}</select></FieldWrap>}
            <div className="grid grid-cols-2 gap-3"><FieldWrap label="From"><input type="date" className="input" value={flt.from} onChange={(e) => setFlt({ ...flt, from: e.target.value })} /></FieldWrap><FieldWrap label="To"><input type="date" className="input" value={flt.to} onChange={(e) => setFlt({ ...flt, to: e.target.value })} /></FieldWrap></div>
            <div className="flex gap-2 flex-wrap">{[['Today', 0], ['7 days', 6], ['30 days', 29]].map(([l, d]: any) => <button key={l} onClick={() => setFlt({ ...flt, from: daysAgo(d), to: today() })} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-brand-50 hover:text-brand-700">{l}</button>)}</div>
            <div className="rounded-2xl bg-brand-50 p-4 flex items-center justify-between"><span className="text-sm text-brand-800">Rows found</span><b className="font-display text-2xl text-brand-700">{rows.length}</b></div>
            <Button size="lg" className="w-full" icon={<FileSpreadsheet size={18} />} loading={busy} onClick={makeReport}>Generate Excel</Button>
            <p className="text-xs text-muted">The file downloads and is saved to the project's document history.</p></div></Card>
          <div className="xl:col-span-2 space-y-5">
            <Card><CardHeader title="Data preview" subtitle="First rows that will be written to the Excel" icon={<Eye size={18} />} /><div className="table-wrap px-1 pb-3"><table className="tbl"><thead><tr><th>#</th>{pvCols.map((c: any, i: number) => <th key={i}>{c.h}</th>)}</tr></thead><tbody>{pv.map((r, i) => <tr key={r.id || i}><td className="text-muted">{i + 1}</td>{pvCols.map((c: any, j: number) => <td key={j} className="whitespace-nowrap max-w-[200px] truncate">{c.f === '#serial' ? i + 1 : c.f?.startsWith?.('#fixed') ? c.f.slice(7) : String(fmtVal(r[c.f], c.f) ?? '')}</td>)}</tr>)}</tbody></table>{!pv.length && <Empty title="No data for this selection" hint="Choose a project and a period that has site reports." />}</div></Card>
            <Card><CardHeader title="Previously generated" subtitle="Saved in project document history" icon={<History size={18} />} /><div className="table-wrap"><table className="tbl"><tbody>{history.map((g) => <tr key={g.id}><td><p className="font-semibold text-sm">{g.fileName}</p><p className="text-xs text-muted">{db.get('projects', g.projectId)?.code} · {g.period} · {g.rowsCount} rows</p></td><td className="text-xs text-muted">{fmtDate(g.createdAt)}</td><td className="text-right"><Button size="sm" variant="soft" icon={<Download size={14} />} onClick={() => download(g.fileName, b64ToBlob(g.fileB64))}>Download</Button><button onClick={async () => { if (await confirmDialog({ title: 'Delete generated file?', message: 'This removes it from the project document history.', danger: true, confirmText: 'Delete' })) db.remove('generatedReports', g.id) }} className="size-8 rounded-lg inline-grid place-items-center text-slate-400 hover:text-rose-600"><Trash2 size={15} /></button></td></tr>)}</tbody></table>{!history.length && <Empty title="Nothing generated yet" />}</div></Card>
          </div></div>}
      </motion.div></AnimatePresence>
    </motion.div>
  )
}

/* ------------------------------------------------------------- Studio page */
export default function ReportStudio() {
  const app = useApp(); const perm = usePerm('studio'); const [edit, setEdit] = useState<string | null>(null); const [open, setOpen] = useState(false); const [nv, setNv] = useState({ name: '', clientName: '', mode: 'builder' })
  const tpls = app.scoped('reportTemplates'); const cur = app.d.reportTemplates.find((t) => t.id === edit)
  const create = () => {
    if (!nv.name.trim()) return toast.error('Enter a template name'); const cid = app.isAll ? app.allowed[0]?.id : app.cid
    const t = db.insert('reportTemplates', { companyId: cid, name: nv.name, clientName: nv.clientName, mode: nv.mode === 'upload' ? 'upload' : 'builder', source: 'siteReports', projectId: '', showTotals: true, headerCells: [], mapping: [], columns: nv.mode === 'upload' ? [] : [{ id: uid('c'), header: 'Sr. No.', field: '#serial', width: 8 }, { id: uid('c'), header: 'Date', field: 'date', width: 14 }, { id: uid('c'), header: 'Location', field: 'location', width: 26 }, { id: uid('c'), header: 'Pipe size', field: 'pipeSize', width: 12 }, { id: uid('c'), header: 'Meters today', field: 'metersToday', width: 15 }, { id: uid('c'), header: 'Total meters', field: 'totalQty', width: 15 }, { id: uid('c'), header: 'Remarks', field: 'remarks', width: 28 }] })
    setOpen(false); setEdit(t.id); toast.success('Template created')
  }
  const dup = (t: Rec) => { const { id, createdAt, ...rest } = t; db.insert('reportTemplates', { ...rest, name: t.name + ' (copy)', columns: (t.columns || []).map((c: any) => ({ ...c, id: uid('c') })) }); toast.success('Template duplicated') }
  const del = async (t: Rec) => { if (await confirmDialog({ title: 'Delete template?', message: `"${t.name}" will be removed. Reports already generated stay in the project document history.`, danger: true, confirmText: 'Delete' })) { db.remove('reportTemplates', t.id); toast.success('Template deleted') } }
  if (cur) return <div><Editor key={cur.id} t0={cur} onClose={() => setEdit(null)} /></div>
  const byClient = Object.entries(tpls.reduce((m: any, t) => ((m[t.clientName || 'General'] ||= []).push(t), m), {}))
  return (
    <div>
      <PageHeader title="Custom Report Studio" icon={<FileSpreadsheet size={22} />} subtitle="Give every client their report in their own Excel format — upload once, generate daily" actions={<><a href="/samples/Client_Daily_Progress_Format.xlsx" download><Button variant="outline" icon={<Download size={16} />}>Sample client format</Button></a>{perm.a && <Button icon={<FilePlus2 size={17} />} onClick={() => setOpen(true)}>New client template</Button>}</>} />
      <div className="grid sm:grid-cols-3 gap-4 mb-6">{[[FileUp, '1 · Upload', 'Upload the client\'s Excel once, or build a format here'], [Wand2, '2 · Map', 'Match Excel columns to ERP fields — we suggest the matches'], [FileSpreadsheet, '3 · Generate', 'Pick project & dates. Get the client\'s sheet, filled in']].map(([I, t, s]: any, i) => <motion.div key={t} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className="card p-5 flex gap-4"><div className="size-11 rounded-2xl bg-gradient-to-br from-brand-600 to-navy-800 text-white grid place-items-center shrink-0"><I size={20} /></div><div><p className="font-display font-bold">{t}</p><p className="text-sm text-muted mt-0.5">{s}</p></div></motion.div>)}</div>
      {!tpls.length ? <Card><Empty title="No client templates yet" hint="Create a template for each client who needs reports in their own format." action={<Button icon={<Plus size={16} />} onClick={() => setOpen(true)}>New client template</Button>} /></Card> :
        byClient.map(([client, list]: any) => (
          <div key={client} className="mb-7"><p className="text-xs font-bold uppercase tracking-wider text-muted mb-3">{client}</p>
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">{list.map((t: Rec, i: number) => { const n = app.d.generatedReports.filter((g) => g.templateId === t.id).length; return (
              <motion.div key={t.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}><Card hover className="p-5 h-full flex flex-col">
                <div className="flex items-start justify-between"><div className={cn('size-12 rounded-2xl grid place-items-center', t.mode === 'upload' ? 'bg-emerald-50 text-emerald-600' : 'bg-brand-50 text-brand-600')}><FileSpreadsheet size={24} /></div><Badge tone={t.mode === 'upload' ? 'green' : 'blue'} dot={false}>{t.mode === 'upload' ? 'Client Excel' : 'Studio format'}</Badge></div>
                <h3 className="font-display font-bold mt-4 leading-snug">{t.name}</h3><p className="text-sm text-muted mt-1">{SOURCES[t.source]?.label} · {t.mode === 'upload' ? `${(t.mapping || []).filter((m: any) => m.field !== '#blank').length} mapped columns` : `${(t.columns || []).length} columns`}</p>
                {t.fileName && <p className="text-xs text-slate-500 mt-1 truncate">📎 {t.fileName}</p>}
                <div className="mt-auto pt-5 flex items-center gap-2"><Button size="sm" className="flex-1" onClick={() => setEdit(t.id)}>Open & generate</Button>{perm.a && <button title="Duplicate" onClick={() => dup(t)} className="size-9 rounded-xl grid place-items-center bg-slate-100 text-slate-500 hover:bg-brand-50 hover:text-brand-600"><Copy size={15} /></button>}{perm.d && <button title="Delete" onClick={() => del(t)} className="size-9 rounded-xl grid place-items-center bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={15} /></button>}</div>
                <p className="text-[11px] text-muted mt-3 flex items-center gap-1.5"><Layers size={12} />{n} report{n === 1 ? '' : 's'} generated</p>
              </Card></motion.div>) })}</div></div>))}
      <Modal open={open} onClose={() => setOpen(false)} title="New client template" subtitle="One template per client format" width="max-w-lg" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={create} icon={<Check size={16} />}>Create template</Button></>}>
        <div className="space-y-4"><FieldWrap label="Template name" required><input className="input" autoFocus value={nv.name} onChange={(e) => setNv({ ...nv, name: e.target.value })} placeholder="e.g. Weekly Progress – Metro Water" /></FieldWrap><FieldWrap label="Client"><input className="input" value={nv.clientName} onChange={(e) => setNv({ ...nv, clientName: e.target.value })} /></FieldWrap>
          <div className="grid grid-cols-2 gap-3">{[['upload', FileUp, 'Upload client Excel', 'Keep their exact layout'], ['builder', Table2, 'Build a format', 'Choose columns here']].map(([id, I, t, s]: any) => <button key={id} onClick={() => setNv({ ...nv, mode: id })} className={cn('rounded-2xl border-2 p-4 text-left transition', nv.mode === id ? 'border-brand-500 bg-brand-50' : 'border-line hover:border-brand-200')}><I size={22} className={nv.mode === id ? 'text-brand-600' : 'text-slate-400'} /><p className="font-semibold text-sm mt-2">{t}</p><p className="text-xs text-muted">{s}</p></button>)}</div></div>
      </Modal>
    </div>
  )
}
