import { Fragment, useMemo, useState } from 'react'
import { ChevronRight, Download, Search, AlertTriangle, Boxes, CheckCircle2, Layers, Package, Plus, Ruler, ShieldCheck, Tag, XCircle } from 'lucide-react'
import { CrudPage, DataTable, type ColDef, type CrudConfig } from '../components/Crud'
import { db } from '../lib/store'
import { useApp, stockByItem } from '../lib/domain'
import { cn, fmtDate, groupBy, money, moneyShort, num, sum, today } from '../lib/utils'
import { Badge, Button, Card, CardHeader, Empty, PageHeader, Progress, StatCard } from '../components/ui'
import { Bars, PALETTE } from '../components/charts'
import { go } from '../router'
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
export function AttrManager({ attr }: { attr: 'dia' | 'thickness' | 'brand' }) {
  const app = useApp(); const [open, setOpen] = useState<string | null>(null); const [q, setQ] = useState(''); const [dir, setDir] = useState<'asc' | 'desc'>('asc')
  const sb = useMemo(() => stockByItem(app.scoped('stockMoves')), [app.d, app.cid])
  const pipes = app.d.items.filter((i) => i.isPipe).map((i) => ({ ...i, qty: sb[i.id] || 0, meters: (sb[i.id] || 0) * i.length, kg: (sb[i.id] || 0) * (i.weight || 0), value: (sb[i.id] || 0) * i.purchaseRate }))
  const T = { dia: ['Pipe Size Management', 'Pipe sizes (diameter in mm) and the stock held in each', 'Size', 'mm', Ruler], thickness: ['Thickness Management', 'Wall thicknesses and the stock held in each', 'Thickness', 'mm', Layers], brand: ['Brand / Manufacturer Management', 'Brands and manufacturers with their pipe ranges', 'Brand', '', Tag] }[attr] as any; const Icon = T[4]
  const all = Object.entries(groupBy(pipes, (p) => String(p[attr]))).map(([k, ps]) => ({ k, ps, qty: sum(ps, (p) => p.qty), meters: sum(ps, (p) => p.meters), kg: sum(ps, (p) => p.kg), value: sum(ps, (p) => p.value), variants: new Set(ps.map((p) => (attr === 'dia' ? p.thickness : p.dia))).size, brands: new Set(ps.map((p) => p.brand)).size }))
  const groups = all.filter((g) => !q || g.k.toLowerCase().includes(q.toLowerCase()) || g.ps.some((p) => p.name.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => (attr === 'brand' ? a.k.localeCompare(b.k) : +a.k - +b.k) * (dir === 'asc' ? 1 : -1))
  const max = Math.max(1, ...all.map((g) => g.qty))
  const doExport = () => exportXlsx(T[0].toLowerCase().replace(/\W+/g, '-'), T[0], [{ key: 'k', label: T[2] + (T[3] ? ' (' + T[3] + ')' : '') }, { key: 'items', label: 'Items', align: 'right', fmt: 'num' }, { key: 'qty', label: 'Stock (pcs)', align: 'right', fmt: 'num' }, { key: 'meters', label: 'Meters', align: 'right', fmt: 'num' }, { key: 'kg', label: 'Weight (kg)', align: 'right', fmt: 'num' }, { key: 'value', label: 'Value', align: 'right', fmt: 'money' }], groups.map((g) => ({ k: g.k, items: g.ps.length, qty: g.qty, meters: g.meters, kg: g.kg, value: g.value })))
  return (
    <div><PageHeader title={T[0]} icon={<Icon size={22} />} subtitle={T[1]} actions={<Button icon={<Plus size={16} />} onClick={() => go('/fabrication/products')}>Add pipe item</Button>} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5"><StatCard label={attr === 'thickness' ? 'Thicknesses' : T[2] + 's'} value={all.length} icon={<Icon size={22} />} /><StatCard label="Pipe items" value={pipes.length} icon={<Package size={22} />} tone="violet" delay={0.05} /><StatCard label="Stock (pcs)" value={sum(pipes, (p) => p.qty)} icon={<Boxes size={22} />} tone="teal" delay={0.1} /><StatCard label="Stock value" value={sum(pipes, (p) => p.value)} format={moneyShort} icon={<Layers size={22} />} tone="gold" delay={0.15} /></div>
      <Card className="overflow-hidden">
        <div className="p-4 flex flex-wrap items-center gap-2.5 border-b border-line">
          <div className="relative flex-1 min-w-[200px] max-w-sm"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input className="input !pl-10 !py-2.5 bg-slate-50 border-transparent focus:bg-white" placeholder={`Search ${T[2].toLowerCase()} or item…`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <span className="text-xs text-muted">Click a row to see its items</span>
          <Button variant="outline" size="sm" className="ml-auto" icon={<Download size={15} />} onClick={doExport}>Excel</Button>
        </div>
        <div className="table-wrap"><table className="tbl">
          <thead><tr><th className="w-10" /><th className="cursor-pointer select-none" onClick={() => setDir(dir === 'asc' ? 'desc' : 'asc')}>{T[2]}{T[3] ? ` (${T[3]})` : ''} {dir === 'asc' ? '↑' : '↓'}</th><th className="text-right">Items</th><th className="text-right">{attr === 'dia' ? 'Thickness variants' : attr === 'thickness' ? 'Size variants' : 'Sizes'}</th><th className="w-56">Stock level</th><th className="text-right">Stock (pcs)</th><th className="text-right">Meters</th><th className="text-right">Weight (kg)</th><th className="text-right">Value</th></tr></thead>
          <tbody>
            {groups.map((g) => { const isOpen = open === g.k; return (
              <Fragment key={g.k}>
                <tr onClick={() => setOpen(isOpen ? null : g.k)} className={cn('cursor-pointer', isOpen && 'bg-amber-50/50')}>
                  <td><ChevronRight size={16} className={cn('text-slate-400 transition-transform', isOpen && 'rotate-90 text-amber-600')} /></td>
                  <td><span className="font-display font-extrabold text-[16px]">{g.k}</span>{T[3] && <span className="text-muted text-xs font-semibold ml-1">{T[3]}</span>}</td>
                  <td className="text-right tabular-nums">{g.ps.length}</td><td className="text-right tabular-nums">{attr === 'brand' ? g.variants : g.variants}</td>
                  <td><div className="flex items-center gap-2.5"><Progress value={(g.qty / max) * 100} tone="gold" height={7} /></div></td>
                  <td className="text-right font-bold tabular-nums">{num(g.qty)}</td><td className="text-right tabular-nums">{num(g.meters)}</td><td className="text-right tabular-nums">{num(g.kg)}</td><td className="text-right font-semibold tabular-nums">{money(g.value)}</td>
                </tr>
                {isOpen && <tr><td colSpan={9} className="!p-0 bg-slate-50/70"><div className="px-6 py-4"><table className="w-full text-[13px]"><thead><tr className="text-[11px] uppercase tracking-wide text-muted"><th className="text-left py-1.5 font-semibold">Item</th><th className="text-left font-semibold">Type</th><th className="text-left font-semibold">Brand</th><th className="text-right font-semibold">Size</th><th className="text-right font-semibold">Thickness</th><th className="text-right font-semibold">Length</th><th className="text-right font-semibold">Stock (pcs)</th><th className="text-right font-semibold">Meters</th><th className="text-right font-semibold">Value</th></tr></thead><tbody>{g.ps.map((p) => <tr key={p.id} className="border-t border-line/70"><td className="py-2 font-medium max-w-[280px] truncate">{p.name}</td><td>{p.pipeType}</td><td>{p.brand}</td><td className="text-right tabular-nums">{p.dia} mm</td><td className="text-right tabular-nums">{p.thickness} mm</td><td className="text-right tabular-nums">{p.length} m</td><td className={cn('text-right font-bold tabular-nums', p.qty <= p.reorder && 'text-rose-600')}>{num(p.qty)}</td><td className="text-right tabular-nums">{num(p.meters)}</td><td className="text-right tabular-nums">{money(p.value)}</td></tr>)}</tbody></table></div></td></tr>}
              </Fragment>) })}
            {groups.length > 0 && <tr className="bg-slate-50 font-bold"><td /><td>Total</td><td className="text-right tabular-nums">{sum(groups, (g) => g.ps.length)}</td><td /><td /><td className="text-right tabular-nums">{num(sum(groups, (g) => g.qty))}</td><td className="text-right tabular-nums">{num(sum(groups, (g) => g.meters))}</td><td className="text-right tabular-nums">{num(sum(groups, (g) => g.kg))}</td><td className="text-right tabular-nums">{money(sum(groups, (g) => g.value))}</td></tr>}
          </tbody></table>{!groups.length && <Empty title="No matches" hint="Try a different search." />}</div>
      </Card></div>
  )
}
