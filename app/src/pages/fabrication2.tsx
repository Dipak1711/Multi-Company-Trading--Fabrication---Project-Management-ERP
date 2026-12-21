import { Fragment, useMemo, useState } from 'react'
import { Pencil, Trash2, ChevronRight, Download, Search, AlertTriangle, Boxes, CheckCircle2, Layers, Package, Plus, Ruler, ShieldCheck, Tag, XCircle } from 'lucide-react'
import { CrudPage, DataTable, type ColDef, type CrudConfig } from '../components/Crud'
import { db, toast, confirmDialog } from '../lib/store'
import { useApp, stockByItem } from '../lib/domain'
import { cn, fmtDate, groupBy, money, moneyShort, num, sum, today } from '../lib/utils'
import { Badge, Button, Card, CardHeader, Empty, Modal, PageHeader, Progress, StatCard, Tabs } from '../components/ui'
import { FieldWrap, FormBody, validate, type FieldDef } from '../components/forms'
import { Bars, PALETTE } from '../components/charts'
import { go } from '../router'
import { usePerm } from '../lib/perms'
import { exportXlsx } from '../lib/exporter'
import { refCol } from './common'
import { STAGES } from './fabrication'

const qc: CrudConfig = {
  col: 'qcChecks', title: 'Quality Control', singular: 'Inspection', subtitle: 'Inspect production lots — failed units are flagged for rework or rejection', icon: <ShieldCheck size={22} />, numbering: { prefix: 'QC' },
  fields: [{ key: 'no', label: 'Inspection no.', readOnly: () => true }, { key: 'orderId', label: 'Production order', type: 'ref', required: true, ref: { col: 'productionOrders', label: (r) => `${r.no} — ${db.get('items', r.finishedItemId)?.name}` } }, { key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'stage', label: 'Stage inspected', type: 'select', options: STAGES, default: 'Testing' }, { key: 'inspector', label: 'Inspector', required: true }, { key: 'checkedQty', label: 'Units checked', type: 'number', required: true, min: 1 }, { key: 'passedQty', label: 'Units passed', type: 'number', required: true, min: 0 }, { key: 'defect', label: 'Main defect', type: 'select', options: ['None', 'Weld porosity', 'Dimension mismatch', 'Surface damage', 'Leak at hydro-test', 'Coating defect', 'Other'], default: 'None' }, { key: 'result', label: 'Result', type: 'select', options: ['Passed', 'Rework', 'Rejected'], default: 'Passed' }, { key: 'photos', label: 'Photos', type: 'files', capture: true, imagesOnly: true }, { key: 'remarks', label: 'Remarks', span: 2 }],
  beforeSave: (r) => (+r.passedQty > +r.checkedQty ? 'Units passed cannot exceed units checked.' : { ...r, checkedQty: +r.checkedQty, passedQty: +r.passedQty, failedQty: +r.checkedQty - +r.passedQty }),
  columns: [{ key: 'no', label: 'Inspection', className: 'font-semibold' }, { key: 'date', label: 'Date', type: 'date' }, { key: 'order', label: 'Order', value: (r) => db.get('productionOrders', r.orderId)?.no, render: (r) => <div><p className="font-semibold">{db.get('productionOrders', r.orderId)?.no}</p><p className="text-xs text-muted max-w-[200px] truncate">{db.get('items', db.get('productionOrders', r.orderId)?.finishedItemId)?.name}</p></div> }, { key: 'stage', label: 'Stage', type: 'badge' }, { key: 'checkedQty', label: 'Checked', type: 'num', align: 'right' }, { key: 'passedQty', label: 'Passed', align: 'right', render: (r) => <b className="text-emerald-600">{r.passedQty}</b> }, { key: 'failedQty', label: 'Failed', align: 'right', render: (r) => <b className={r.failedQty ? 'text-rose-600' : 'text-slate-300'}>{r.failedQty || '—'}</b> }, { key: 'defect', label: 'Defect' }, { key: 'result', label: 'Result', render: (r) => <Badge tone={r.result === 'Passed' ? 'green' : r.result === 'Rework' ? 'amber' : 'red'}>{r.result}</Badge>, value: (r) => r.result }],
  filters: [{ key: 'result', label: 'Result', options: ['Passed', 'Rework', 'Rejected'] }], defaultSort: { key: 'date', dir: 'desc' },
  stats: (rows) => { const c = sum(rows, (r) => r.checkedQty), p = sum(rows, (r) => r.passedQty); return [{ label: 'Inspections', value: rows.length, icon: <ShieldCheck size={22} /> }, { label: 'First-pass yield', value: c ? (p / c) * 100 : 0, format: (n) => n.toFixed(1) + '%', icon: <CheckCircle2 size={22} />, tone: 'green' }, { label: 'Units failed', value: c - p, icon: <XCircle size={22} />, tone: 'red' }, { label: 'Rework / reject lots', value: rows.filter((r) => r.result !== 'Passed').length, icon: <AlertTriangle size={22} />, tone: 'gold' }] },
}
export const QualityControl = () => <CrudPage cfg={qc} />

export function FabMaterialConsumption() {
  const app = useApp(); const rows = app.scoped('stockMoves').filter((m) => m.type === 'Production Out').map((m) => { const o = db.get('productionOrders', db.get('productionEntries', m.refId)?.orderId); const it = db.get('items', m.itemId); return { id: m.id, date: m.date, order: o?.no, product: db.get('items', o?.finishedItemId)?.name, item: it?.name, unit: it?.unit, qty: Math.abs(m.qty), value: Math.abs(m.qty) * (it?.purchaseRate || 0) } })
  const byItem = Object.entries(groupBy(rows, (r) => r.item || '')).map(([name, rs]) => ({ name: name.split('–')[0].slice(0, 22), value: Math.round(sum(rs, (r) => r.value)) })).sort((a, b) => b.value - a.value).slice(0, 6)
  const cols: ColDef[] = [{ key: 'date', label: 'Date', type: 'date' }, { key: 'order', label: 'Production order', className: 'font-semibold' }, { key: 'product', label: 'Product', render: (r) => <span className="block max-w-[200px] truncate">{r.product}</span> }, { key: 'item', label: 'Raw material consumed', render: (r) => <span className="block max-w-[260px] truncate">{r.item}</span> }, { key: 'qty', label: 'Quantity', align: 'right', render: (r) => <b className="tabular-nums">{num(r.qty)} {r.unit}</b> }, { key: 'value', label: 'Value', type: 'money', align: 'right' }]
  return <div><PageHeader title="Material Consumption" icon={<Boxes size={22} />} subtitle="Raw material consumed by production — posted automatically from production entries" />
    <div className="grid xl:grid-cols-3 gap-5 mb-5"><div className="grid gap-4 content-start"><StatCard label="Material consumed" value={sum(rows, (r) => r.value)} format={moneyShort} icon={<Boxes size={22} />} tone="gold" /><StatCard label="Consumption entries" value={rows.length} icon={<Layers size={22} />} tone="violet" delay={0.05} /></div><Card className="xl:col-span-2"><CardHeader title="Top materials consumed" icon={<Boxes size={18} />} /><div className="px-3 pb-4"><Bars horizontal data={byItem} series={[{ key: 'value', label: 'Value', color: PALETTE[1] }]} height={200} /></div></Card></div>
    <DataTable columns={cols} rows={rows} app={app} title="Material Consumption" defaultSort={{ key: 'date', dir: 'desc' }} /></div>
}

/* ---- Pipe size / thickness / brand management ---- */
const MANAGERS = ['Super Admin', 'Company Admin', 'Fabrication Supervisor', 'Store Manager']
const pipeName = (i: any) => `${i.pipeType} Pipe ${i.dia}mm × ${i.thickness}mm × ${i.length}m${i.brand ? ' – ' + i.brand : ''}`
export function AttrManager({ attr }: { attr: 'dia' | 'thickness' | 'brand' }) {
  const app = useApp(); const [open, setOpen] = useState<string | null>(null); const [q, setQ] = useState(''); const [dir, setDir] = useState<'asc' | 'desc'>('asc')
  const [modal, setModal] = useState<null | { mode: 'add' | 'edit'; old?: string }>(null); const [val, setVal] = useState('')
  const [itemFor, setItemFor] = useState<string | null>(null); const [iv, setIv] = useState<any>({}); const [ie, setIe] = useState<any>({})
  const perm = usePerm('catalog'); const canManage = perm.a || perm.e || perm.d
  const sb = useMemo(() => stockByItem(app.scoped('stockMoves')), [app.d, app.cid])
  const pipes = app.d.items.filter((i) => i.isPipe).map((i) => ({ ...i, qty: sb[i.id] || 0, meters: (sb[i.id] || 0) * i.length, kg: (sb[i.id] || 0) * (i.weight || 0), value: (sb[i.id] || 0) * i.purchaseRate }))
  const T = { dia: ['Pipe Size Management', 'Pipe sizes (diameter in mm) and the stock held in each', 'Size', 'mm', Ruler, 'size'], thickness: ['Thickness Management', 'Wall thicknesses and the stock held in each', 'Thickness', 'mm', Layers, 'thickness'], brand: ['Brand / Manufacturer Management', 'Brands and manufacturers with their pipe ranges', 'Brand', '', Tag, 'brand'] }[attr] as any; const Icon = T[4]; const word = T[5] as string
  const keys = new Set<string>([...app.d.pipeAttrs.filter((a) => a.kind === attr).map((a) => a.value), ...pipes.map((p) => String(p[attr]))])
  const all = [...keys].map((k) => { const ps = pipes.filter((p) => String(p[attr]) === k); return { k, ps, qty: sum(ps, (p) => p.qty), meters: sum(ps, (p) => p.meters), kg: sum(ps, (p) => p.kg), value: sum(ps, (p) => p.value), variants: new Set(ps.map((p) => (attr === 'dia' ? p.thickness : p.dia))).size } })
  const groups = all.filter((g) => !q || g.k.toLowerCase().includes(q.toLowerCase()) || g.ps.some((p) => p.name.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => (attr === 'brand' ? a.k.localeCompare(b.k) : +a.k - +b.k) * (dir === 'asc' ? 1 : -1))
  const max = Math.max(1, ...all.map((g) => g.qty))
  const clean = (v: string) => (attr === 'brand' ? v.trim() : String(parseFloat(v)))
  const saveValue = () => {
    const v = clean(val); if (!v || v === 'NaN') return toast.error(attr === 'brand' ? 'Enter a brand name' : `Enter a valid ${word} in mm`)
    if (attr !== 'brand' && !(parseFloat(v) > 0)) return toast.error('Value must be greater than zero')
    if (keys.has(v) && v !== modal?.old) return toast.error(`${T[2]} "${v}" already exists`)
    if (modal!.mode === 'add') { db.insert('pipeAttrs', { kind: attr, value: v }); toast.success(`${T[2]} ${v}${T[3] ? ' ' + T[3] : ''} added`) }
    else {
      const old = modal!.old!; const rec = app.d.pipeAttrs.find((a) => a.kind === attr && a.value === old); if (rec) db.update('pipeAttrs', rec.id, { value: v }); else db.insert('pipeAttrs', { kind: attr, value: v })
      pipes.filter((p) => String(p[attr]) === old).forEach((p) => { const orig = db.get('items', p.id); const next = { ...orig, [attr]: attr === 'brand' ? v : parseFloat(v) }; db.update('items', p.id, { [attr]: next[attr], ...(orig.name === pipeName(orig) ? { name: pipeName(next) } : {}) }) })
      toast.success(`Renamed to ${v} — ${pipes.filter((p) => String(p[attr]) === old).length} item(s) updated`)
    }
    setModal(null)
  }
  const remove = async (g: (typeof all)[number]) => {
    if (g.ps.length) return toast.error(`${g.ps.length} pipe item(s) use ${g.k}${T[3] ? ' ' + T[3] : ''}. Move or delete them in Item Master first.`)
    if (!(await confirmDialog({ title: `Delete ${word} ${g.k}?`, message: `This removes ${g.k}${T[3] ? ' ' + T[3] : ''} from the ${word} list. No items use it, so no stock is affected.`, confirmText: 'Delete', danger: true }))) return
    db.removeWhere('pipeAttrs', (a) => a.kind === attr && a.value === g.k); toast.success(`${T[2]} deleted`)
  }
  const itemFields: FieldDef[] = [
    { key: 'pipeType', label: 'Pipe type', type: 'select', options: ['HDPE', 'uPVC', 'MS', 'DI', 'GI', 'CPVC'], required: true },
    { key: 'dia', label: 'Size (mm)', type: 'number', required: true, min: 1, readOnly: () => attr === 'dia' }, { key: 'thickness', label: 'Thickness (mm)', type: 'number', required: true, min: 0.1, readOnly: () => attr === 'thickness' },
    { key: 'length', label: 'Length per piece (m)', type: 'number', required: true, min: 0.1 }, { key: 'brand', label: 'Brand / manufacturer', required: true, readOnly: () => attr === 'brand' }, { key: 'grade', label: 'Grade' },
    { key: 'purchaseRate', label: 'Purchase rate (₹)', type: 'number', min: 0, prefix: '₹' }, { key: 'saleRate', label: 'Sale rate (₹)', type: 'number', min: 0, prefix: '₹' }, { key: 'reorder', label: 'Reorder level', type: 'number', min: 0 },
  ]
  const startItem = (k: string) => { setIv({ pipeType: 'HDPE', length: 6, reorder: 20, [attr]: attr === 'brand' ? k : parseFloat(k) }); setIe({}); setItemFor(k) }
  const saveItem = () => {
    const e = validate(itemFields, iv); setIe(e); if (Object.keys(e).length) return toast.error('Please fix the highlighted fields')
    if (db.all('items').some((i) => i.isPipe && i.pipeType === iv.pipeType && +i.dia === +iv.dia && +i.thickness === +iv.thickness && +i.length === +iv.length && i.brand === iv.brand)) return toast.error('This exact pipe item already exists in the Item Master.')
    const cat = db.all('categories').find((c) => c.name.startsWith(iv.pipeType)); const rec = { ...iv, isPipe: true, unit: 'Nos', categoryId: cat?.id, code: 'PIP-' + String(db.all('items').length + 1).padStart(3, '0'), saleRate: iv.saleRate || Math.round((iv.purchaseRate || 0) * 1.14), name: pipeName(iv) }
    db.insert('items', rec); for (const [kind, v] of [['dia', iv.dia], ['thickness', iv.thickness], ['brand', iv.brand]] as const) if (!db.all('pipeAttrs').some((a) => a.kind === kind && a.value === String(v))) db.insert('pipeAttrs', { kind, value: String(v) })
    toast.success('Pipe item added to Item Master'); setItemFor(null)
  }
  const doExport = () => exportXlsx(T[0].toLowerCase().replace(/\W+/g, '-'), T[0], [{ key: 'k', label: T[2] + (T[3] ? ' (' + T[3] + ')' : '') }, { key: 'items', label: 'Items', align: 'right', fmt: 'num' }, { key: 'qty', label: 'Stock (pcs)', align: 'right', fmt: 'num' }, { key: 'meters', label: 'Meters', align: 'right', fmt: 'num' }, { key: 'kg', label: 'Weight (kg)', align: 'right', fmt: 'num' }, { key: 'value', label: 'Value', align: 'right', fmt: 'money' }], groups.map((g) => ({ k: g.k, items: g.ps.length, qty: g.qty, meters: g.meters, kg: g.kg, value: g.value })))
  return (
    <div><PageHeader title={T[0]} icon={<Icon size={22} />} subtitle={T[1]} actions={perm.a ? <Button icon={<Plus size={16} />} onClick={() => { setVal(''); setModal({ mode: 'add' }) }}>Add {word}</Button> : undefined} />
      <div className={cn('flex items-center gap-2.5 rounded-2xl px-4 py-3 mb-5 text-sm border', canManage ? 'bg-emerald-50/60 border-emerald-200 text-emerald-800' : 'bg-amber-50/70 border-amber-200 text-amber-800')}><ShieldCheck size={17} className="shrink-0" />{canManage ? <span>Your role can: {[perm.a && 'add', perm.e && 'rename', perm.d && 'delete'].filter(Boolean).join(', ')} {word}s. Permissions are set by the Super Admin in <b>Roles &amp; Permissions</b>.</span> : <span>View only. Ask the Super Admin to grant <b>Item &amp; Product Master</b> access in <b>Roles &amp; Permissions</b>.</span>}</div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5"><StatCard label={attr === 'thickness' ? 'Thicknesses' : T[2] + 's'} value={all.length} icon={<Icon size={22} />} /><StatCard label="Pipe items" value={pipes.length} icon={<Package size={22} />} tone="violet" delay={0.05} /><StatCard label="Stock (pcs)" value={sum(pipes, (p) => p.qty)} icon={<Boxes size={22} />} tone="teal" delay={0.1} /><StatCard label="Stock value" value={sum(pipes, (p) => p.value)} format={moneyShort} icon={<Layers size={22} />} tone="gold" delay={0.15} /></div>
      <Card className="overflow-hidden">
        <div className="p-4 flex flex-wrap items-center gap-2.5 border-b border-line">
          <div className="relative flex-1 min-w-[200px] max-w-sm"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input className="input !pl-10 !py-2.5 bg-slate-50 border-transparent focus:bg-white" placeholder={`Search ${word} or item…`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <span className="text-xs text-muted">Click a row to see its items</span>
          <Button variant="outline" size="sm" className="ml-auto" icon={<Download size={15} />} onClick={doExport}>Excel</Button>
        </div>
        <div className="table-wrap"><table className="tbl">
          <thead><tr><th className="w-10" /><th className="cursor-pointer select-none" onClick={() => setDir(dir === 'asc' ? 'desc' : 'asc')}>{T[2]}{T[3] ? ` (${T[3]})` : ''} {dir === 'asc' ? '↑' : '↓'}</th><th className="text-right">Items</th><th className="text-right">{attr === 'dia' ? 'Thickness variants' : attr === 'thickness' ? 'Size variants' : 'Sizes'}</th><th className="w-48">Stock level</th><th className="text-right">Stock (pcs)</th><th className="text-right">Meters</th><th className="text-right">Weight (kg)</th><th className="text-right">Value</th>{canManage && <th className="w-36 text-right">Actions</th>}</tr></thead>
          <tbody>
            {groups.map((g) => { const isOpen = open === g.k; return (
              <Fragment key={g.k}>
                <tr onClick={() => setOpen(isOpen ? null : g.k)} className={cn('cursor-pointer', isOpen && 'bg-amber-50/50')}>
                  <td><ChevronRight size={16} className={cn('text-slate-400 transition-transform', isOpen && 'rotate-90 text-amber-600')} /></td>
                  <td><span className="font-display font-extrabold text-[16px]">{g.k}</span>{T[3] && <span className="text-muted text-xs font-semibold ml-1">{T[3]}</span>}{!g.ps.length && <Badge tone="slate" dot={false} className="ml-2">No items yet</Badge>}</td>
                  <td className="text-right tabular-nums">{g.ps.length}</td><td className="text-right tabular-nums">{g.variants}</td>
                  <td><Progress value={(g.qty / max) * 100} tone="gold" height={7} /></td>
                  <td className="text-right font-bold tabular-nums">{num(g.qty)}</td><td className="text-right tabular-nums">{num(g.meters)}</td><td className="text-right tabular-nums">{num(g.kg)}</td><td className="text-right font-semibold tabular-nums">{money(g.value)}</td>
                  {canManage && <td className="text-right" onClick={(e) => e.stopPropagation()}><div className="inline-flex gap-0.5">{perm.a && <button title={`Add pipe item with this ${word}`} onClick={() => startItem(g.k)} className="size-8 rounded-lg grid place-items-center text-slate-400 hover:bg-emerald-50 hover:text-emerald-600"><Plus size={16} /></button>}{perm.e && <button title="Edit / rename" onClick={() => { setVal(g.k); setModal({ mode: 'edit', old: g.k }) }} className="size-8 rounded-lg grid place-items-center bg-brand-50 text-brand-600 hover:bg-brand-100"><Pencil size={15} /></button>}{perm.d && <button title="Delete" onClick={() => remove(g)} className="size-8 rounded-lg grid place-items-center bg-rose-50 text-rose-500 hover:bg-rose-100"><Trash2 size={15} /></button>}</div></td>}
                </tr>
                {isOpen && <tr><td colSpan={canManage ? 10 : 9} className="!p-0 bg-slate-50/70"><div className="px-6 py-4">{g.ps.length ? <table className="w-full text-[13px]"><thead><tr className="text-[11px] uppercase tracking-wide text-muted"><th className="text-left py-1.5 font-semibold">Item</th><th className="text-left font-semibold">Type</th><th className="text-left font-semibold">Brand</th><th className="text-right font-semibold">Size</th><th className="text-right font-semibold">Thickness</th><th className="text-right font-semibold">Length</th><th className="text-right font-semibold">Stock (pcs)</th><th className="text-right font-semibold">Meters</th><th className="text-right font-semibold">Value</th></tr></thead><tbody>{g.ps.map((p) => <tr key={p.id} className="border-t border-line/70"><td className="py-2 font-medium max-w-[280px] truncate">{p.name}</td><td>{p.pipeType}</td><td>{p.brand}</td><td className="text-right tabular-nums">{p.dia} mm</td><td className="text-right tabular-nums">{p.thickness} mm</td><td className="text-right tabular-nums">{p.length} m</td><td className={cn('text-right font-bold tabular-nums', p.qty <= p.reorder && 'text-rose-600')}>{num(p.qty)}</td><td className="text-right tabular-nums">{num(p.meters)}</td><td className="text-right tabular-nums">{money(p.value)}</td></tr>)}</tbody></table> : <p className="text-sm text-muted text-center py-3">No pipe items use this {word} yet.{canManage && <> Use <b>+</b> to add one.</>}</p>}</div></td></tr>}
              </Fragment>) })}
            {groups.length > 0 && <tr className="bg-slate-50 font-bold"><td /><td>Total</td><td className="text-right tabular-nums">{sum(groups, (g) => g.ps.length)}</td><td /><td /><td className="text-right tabular-nums">{num(sum(groups, (g) => g.qty))}</td><td className="text-right tabular-nums">{num(sum(groups, (g) => g.meters))}</td><td className="text-right tabular-nums">{num(sum(groups, (g) => g.kg))}</td><td className="text-right tabular-nums">{money(sum(groups, (g) => g.value))}</td>{canManage && <td />}</tr>}
          </tbody></table>{!groups.length && <Empty title="No matches" hint="Try a different search." />}</div>
      </Card>
      <Modal open={!!modal} onClose={() => setModal(null)} width="max-w-md" title={modal?.mode === 'add' ? `Add ${word}` : `Rename ${word}`} subtitle={modal?.mode === 'edit' ? 'All pipe items using it are updated automatically' : undefined} footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button onClick={saveValue}>{modal?.mode === 'add' ? `Add ${word}` : 'Save changes'}</Button></>}>
        <FieldWrap label={attr === 'brand' ? 'Brand / manufacturer name' : `${T[2]} (mm)`} required><input autoFocus className="input" type={attr === 'brand' ? 'text' : 'number'} step="any" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveValue()} placeholder={attr === 'dia' ? 'e.g. 125' : attr === 'thickness' ? 'e.g. 6.2' : 'e.g. Finolex'} /></FieldWrap>
      </Modal>
      <Modal open={itemFor !== null} onClose={() => setItemFor(null)} width="max-w-2xl" title="Add pipe item" subtitle={`New item with ${word} ${itemFor}${T[3] ? ' ' + T[3] : ''}`} footer={<><Button variant="outline" onClick={() => setItemFor(null)}>Cancel</Button><Button onClick={saveItem}>Add to Item Master</Button></>}><FormBody fields={itemFields} values={iv} setValues={setIv} errors={ie} /></Modal>
    </div>
  )
}

/** One page for the three pipe attributes (replaces three separate pages). */
export function PipeAttributes() {
  const [t, setT] = useState<'dia' | 'thickness' | 'brand'>('dia')
  return (
    <div>
      <Tabs value={t} onChange={setT} tabs={[{ id: 'dia', label: 'Pipe sizes' }, { id: 'thickness', label: 'Thickness' }, { id: 'brand', label: 'Brands' }]} className="mb-5" />
      <AttrManager key={t} attr={t} />
    </div>
  )
}
