import { usePerm } from '../lib/perms'
import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowDownToLine, ArrowLeftRight, ArrowRight, ArrowUpFromLine, Boxes, Building2, CheckCircle2, ClipboardList, Download, FileText, History, Layers, Package, PackagePlus, Plus, Ruler, Scale, SlidersHorizontal, Tag, Trash2, Warehouse } from 'lucide-react'
import { CrudPage, DataTable, type CrudConfig, type ColDef } from '../components/Crud'
import { db, toast, confirmDialog, type Rec } from '../lib/store'
import { useApp, stockByItem, stockOf, postTransfer, reverseTransfer, checkAvail, lowStock, nextNo, unpostMoves } from '../lib/domain'
import { cn, daysAgo, fmtDate, money, moneyShort, num, sum, today, uid } from '../lib/utils'
import { Badge, Button, Card, CardHeader, Empty, Modal, PageHeader, Progress, Reveal, StatCard, Tabs } from '../components/ui'
import { Bars, Donut, Legends, PALETTE } from '../components/charts'
import { FieldWrap } from '../components/forms'
import { FormPage, FormSection } from '../components/FormPage'
import { useSearchParams } from 'react-router-dom'
import { exportXlsx } from '../lib/exporter'
import { refCol } from './common'
import { coColor } from '../layout/Shell'

const locs = () => db.all('locations').map((l) => l.name)
const itemRef = { key: 'itemId', label: 'Item', type: 'ref' as const, required: true, ref: { col: 'items', sections: [{ title: 'Basic details', desc: 'Name, category and unit', keys: ['code', 'name', 'categoryId', 'brand', 'unit', 'hsn', 'isPipe'] }, { title: 'Pipe classification', desc: 'Size, thickness, length and grade', keys: ['pipeType', 'dia', 'thickness', 'length', 'grade', 'weight', 'batch'] }, { title: 'Pricing & stock control', desc: 'Rates and reorder level', keys: ['purchaseRate', 'saleRate', 'reorder'] }], scoped: false } }
const itemCol = refCol('itemId', 'Item', 'items')

/* ------------------------------------------------------------ Item master */
const items: CrudConfig = {
  col: 'items', title: 'Item Master', singular: 'Item', subtitle: 'Every pipe, fitting and product — classified by size, thickness and brand', icon: <Package size={22} />, scoped: false, modalWidth: 'max-w-3xl',
  fields: [
    { key: 'code', label: 'Item code', required: true, default: () => 'ITM-' + String(db.all('items').length + 1).padStart(3, '0') }, { key: 'categoryId', label: 'Category', type: 'ref', required: true, ref: { col: 'categories', scoped: false } },
    { key: 'isPipe', label: 'Pipe material', type: 'checkbox', placeholder: 'This item is a pipe (enable size, thickness & brand classification)', span: 2 },
    { key: 'pipeType', label: 'Pipe type', type: 'select', options: ['HDPE', 'uPVC', 'MS', 'DI', 'GI', 'CPVC'], show: (f) => f.isPipe, required: true }, { key: 'dia', label: 'Pipe size / diameter (mm)', type: 'number', show: (f) => f.isPipe, required: true, min: 1 },
    { key: 'thickness', label: 'Thickness (mm)', type: 'number', show: (f) => f.isPipe, required: true, min: 0.1 }, { key: 'length', label: 'Length per piece (m)', type: 'number', show: (f) => f.isPipe, required: true, min: 0.1, default: 6 },
    { key: 'grade', label: 'Material grade', show: (f) => f.isPipe, placeholder: 'e.g. PE100 PN10' }, { key: 'weight', label: 'Weight per piece (kg)', type: 'number', show: (f) => f.isPipe },
    { key: 'batch', label: 'Batch number', show: (f) => f.isPipe }, { key: 'name', label: 'Item name', hint: 'Leave blank to auto-generate for pipes', span: 2 }, { key: 'brand', label: 'Manufacturer / brand' }, { key: 'unit', label: 'Unit', type: 'select', options: ['Nos', 'Mtr', 'Kg', 'Ltr', 'Set', 'Box'], default: 'Nos', required: true },
    { key: 'hsn', label: 'HSN code' }, { key: 'purchaseRate', label: 'Purchase rate (₹)', type: 'number', min: 0, prefix: '₹' }, { key: 'saleRate', label: 'Sale rate (₹)', type: 'number', min: 0, prefix: '₹' }, { key: 'reorder', label: 'Reorder level', type: 'number', min: 0, hint: 'Low-stock alert triggers at or below this quantity', default: 0 },
  ],
  beforeSave: (r) => { if (!r.name && r.isPipe) r = { ...r, name: `${r.pipeType} Pipe ${r.dia}mm × ${r.thickness}mm × ${r.length}m${r.brand ? ' – ' + r.brand : ''}` }; if (!r.name) return 'Enter an item name'; return { ...r, companyId: undefined } },
  columns: [{ key: 'code', label: 'Code', className: 'font-mono text-xs' }, { key: 'name', label: 'Item', render: (r) => <div><p className="font-semibold max-w-[320px] truncate">{r.name}</p><p className="text-xs text-muted">{db.get('categories', r.categoryId)?.name}</p></div> }, { key: 'dia', label: 'Size', render: (r) => (r.isPipe ? `${r.dia} mm` : '—') }, { key: 'thickness', label: 'Thk.', render: (r) => (r.isPipe ? `${r.thickness} mm` : '—') }, { key: 'brand', label: 'Brand' }, { key: 'unit', label: 'Unit' }, { key: 'purchaseRate', label: 'Purchase', type: 'money', align: 'right' }, { key: 'saleRate', label: 'Sale', type: 'money', align: 'right' }, { key: 'reorder', label: 'Reorder', type: 'num', align: 'right' }],
  filters: [{ key: 'pipeType', label: 'Pipe type', options: ['HDPE', 'uPVC', 'MS', 'DI', 'GI', 'CPVC'] }, { key: 'brand', label: 'Brand', options: ['Astral', 'Supreme', 'Prince', 'Finolex', 'Jindal', 'Tata', 'Electrosteel'] }],
  canDelete: (r) => (db.all('stockMoves').some((m) => m.itemId === r.id) ? 'This item has stock movements and cannot be deleted.' : true), defaultSort: { key: 'code', dir: 'asc' },
  stats: (rows) => [{ label: 'Items', value: rows.length, icon: <Package size={22} /> }, { label: 'Pipe items', value: rows.filter((r) => r.isPipe).length, icon: <Ruler size={22} />, tone: 'violet' }, { label: 'Brands', value: new Set(rows.map((r) => r.brand).filter(Boolean)).size, icon: <Tag size={22} />, tone: 'gold' }, { label: 'Pipe sizes', value: new Set(rows.filter((r) => r.isPipe).map((r) => r.dia)).size, icon: <Layers size={22} />, tone: 'teal' }],
}
const categories: CrudConfig = {
  col: 'categories', title: 'Material Categories', singular: 'Category', subtitle: 'Group items for reporting and filtering', icon: <Tag size={22} />, scoped: false,
  fields: [{ key: 'name', label: 'Category name', required: true }, { key: 'isPipe', label: 'Type', type: 'checkbox', placeholder: 'Pipe category (uses size / thickness classification)' }, { key: 'description', label: 'Description', type: 'textarea', span: 2 }],
  columns: [{ key: 'name', label: 'Category', className: 'font-semibold' }, { key: 'isPipe', label: 'Kind', render: (r) => <Badge tone={r.isPipe ? 'blue' : 'slate'}>{r.isPipe ? 'Pipe' : 'General'}</Badge> }, { key: 'cnt', label: 'Items', align: 'right', value: (r) => db.all('items').filter((i) => i.categoryId === r.id).length, render: (r) => db.all('items').filter((i) => i.categoryId === r.id).length }, { key: 'description', label: 'Description' }],
  canDelete: (r) => (db.all('items').some((i) => i.categoryId === r.id) ? 'Items exist in this category. Move or delete them first.' : true),
}
/* --------------------------------------------------- manual stock entries */
const moveCols = (qtyLabel: string): ColDef[] => [{ key: 'date', label: 'Date', type: 'date' }, itemCol, { key: 'qty', label: qtyLabel, align: 'right', value: (r) => Math.abs(r.qty), render: (r) => <b className={r.qty < 0 ? 'text-rose-600' : 'text-emerald-600'}>{r.qty > 0 ? '+' : ''}{num(r.qty, 2)}</b> }, { key: 'loc', label: 'Location' }, { key: 'note', label: 'Note', className: 'max-w-[240px] truncate' }]
const inward: CrudConfig = {
  col: 'stockMoves', title: 'Stock Inward', singular: 'Stock Inward', subtitle: 'Direct stock receipts (for purchase-based inward use Material Inward)', icon: <ArrowDownToLine size={22} />, filter: (r) => r.type === 'Inward', fixed: { type: 'Inward' },
  fields: [itemRef, { key: 'qty', label: 'Quantity', type: 'number', required: true, min: 0.01 }, { key: 'rate', label: 'Rate (₹)', type: 'number', min: 0 }, { key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'loc', label: 'Location', type: 'select', options: locs(), default: 'Main Warehouse' }, { key: 'note', label: 'Note', default: 'Stock received' }],
  beforeSave: (r) => ({ ...r, type: 'Inward', qty: Math.abs(+r.qty) }), columns: moveCols('Qty in'), defaultSort: { key: 'date', dir: 'desc' },
  stats: (rows) => [{ label: 'Entries', value: rows.length, icon: <ArrowDownToLine size={22} /> }, { label: 'Quantity received', value: sum(rows, (r) => r.qty), icon: <PackagePlus size={22} />, tone: 'green' }, { label: 'Value', value: sum(rows, (r) => r.qty * (r.rate || 0)), format: moneyShort, icon: <FileText size={22} />, tone: 'gold' }, { label: 'Last 30 days', value: rows.filter((r) => r.date >= daysAgo(30)).length, icon: <History size={22} />, tone: 'violet' }],
}
const outward: CrudConfig = {
  col: 'stockMoves', title: 'Stock Outward', singular: 'Stock Outward', subtitle: 'Issue material to sites, production or customers', icon: <ArrowUpFromLine size={22} />, filter: (r) => r.type === 'Outward', fixed: { type: 'Outward' },
  fields: [itemRef, { key: 'qty', label: 'Quantity', type: 'number', required: true, min: 0.01 }, { key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'loc', label: 'Issued from', type: 'select', options: locs(), default: 'Main Warehouse' }, { key: 'projectId', label: 'Issue to project', type: 'ref', ref: { col: 'projects' }, hint: 'Counts as project material consumption' }, { key: 'issuedTo', label: 'Issued to (person)' }, { key: 'note', label: 'Note' }],
  toForm: (r) => ({ ...r, qty: Math.abs(r.qty) }),
  beforeSave: (r, prev) => { const have = stockOf(r.companyId, r.itemId, undefined, r.loc) + (prev ? Math.abs(prev.qty) : 0); if (+r.qty > have) return `Only ${have} available in ${r.loc}. Cannot issue ${r.qty}.`; return { ...r, type: 'Outward', qty: -Math.abs(+r.qty), rate: db.get('items', r.itemId)?.purchaseRate } },
  columns: [...moveCols('Qty out').slice(0, 3), refCol('projectId', 'Project', 'projects'), ...moveCols('x').slice(3)], defaultSort: { key: 'date', dir: 'desc' },
  stats: (rows) => [{ label: 'Issues', value: rows.length, icon: <ArrowUpFromLine size={22} /> }, { label: 'To projects', value: rows.filter((r) => r.projectId).length, icon: <Building2 size={22} />, tone: 'violet' }, { label: 'Material value', value: sum(rows, (r) => Math.abs(r.qty) * (r.rate || 0)), format: moneyShort, icon: <FileText size={22} />, tone: 'gold' }, { label: 'Last 30 days', value: rows.filter((r) => r.date >= daysAgo(30)).length, icon: <History size={22} />, tone: 'teal' }],
}
const adjustment: CrudConfig = {
  col: 'stockMoves', title: 'Stock Adjustment', singular: 'Adjustment', subtitle: 'Correct stock after physical verification, damage or wastage', icon: <SlidersHorizontal size={22} />, filter: (r) => r.type === 'Adjustment', fixed: { type: 'Adjustment' },
  fields: [itemRef, { key: 'adj', label: 'Adjustment', type: 'select', options: ['Increase', 'Decrease'], required: true, default: 'Decrease' }, { key: 'qty', label: 'Quantity', type: 'number', required: true, min: 0.01 }, { key: 'reason', label: 'Reason', type: 'select', options: ['Physical count difference', 'Damaged', 'Wastage / cutting loss', 'Theft / loss', 'Other'], required: true }, { key: 'date', label: 'Date', type: 'date', default: today, required: true }, { key: 'loc', label: 'Location', type: 'select', options: locs(), default: 'Main Warehouse' }, { key: 'note', label: 'Remarks', span: 2 }],
  toForm: (r) => ({ ...r, adj: r.qty < 0 ? 'Decrease' : 'Increase', qty: Math.abs(r.qty) }),
  beforeSave: (r, prev) => { const sign = r.adj === 'Decrease' ? -1 : 1; if (sign < 0) { const have = stockOf(r.companyId, r.itemId, undefined, r.loc) - (prev ? prev.qty : 0); if (+r.qty > have) return `Cannot decrease by ${r.qty}; only ${have} in stock.` } const { adj, ...rest } = r; return { ...rest, type: 'Adjustment', qty: sign * Math.abs(+r.qty), rate: db.get('items', r.itemId)?.purchaseRate } },
  columns: [...moveCols('Change').slice(0, 3), { key: 'reason', label: 'Reason' }, ...moveCols('x').slice(3, 4)], defaultSort: { key: 'date', dir: 'desc' },
  stats: (rows) => [{ label: 'Adjustments', value: rows.length, icon: <SlidersHorizontal size={22} /> }, { label: 'Increases', value: rows.filter((r) => r.qty > 0).length, icon: <CheckCircle2 size={22} />, tone: 'green' }, { label: 'Decreases', value: rows.filter((r) => r.qty < 0).length, icon: <AlertTriangle size={22} />, tone: 'red' }, { label: 'Value impact', value: sum(rows, (r) => r.qty * (r.rate || 0)), format: moneyShort, icon: <FileText size={22} />, tone: 'gold' }],
}
const transfer: CrudConfig = {
  col: 'transfers', title: 'Stock Transfer', singular: 'Stock Transfer', subtitle: 'Move material between warehouses, sheds and site stores of the same company', icon: <Warehouse size={22} />, numbering: { prefix: 'STR' }, filter: (r) => r.kind === 'Internal', fixed: { kind: 'Internal' },
  fields: [{ key: 'no', label: 'Transfer no.', readOnly: () => true }, { key: 'date', label: 'Date', type: 'date', default: today, required: true }, itemRef, { key: 'qty', label: 'Quantity', type: 'number', required: true, min: 0.01 }, { key: 'fromLoc', label: 'From location', type: 'select', options: locs(), required: true, default: 'Main Warehouse' }, { key: 'toLoc', label: 'To location', type: 'select', options: locs(), required: true }, { key: 'note', label: 'Note', span: 2 }],
  beforeSave: (r, prev) => { if (r.fromLoc === r.toLoc) return 'From and To locations must be different.'; const have = stockOf(r.companyId, r.itemId, prev?.id, r.fromLoc); if (+r.qty > have) return `Only ${have} available at ${r.fromLoc}.`; return { ...r, kind: 'Internal', status: 'Completed' } },
  afterSave: (r) => { unpostMoves(r.id); db.insertMany('stockMoves', [{ companyId: r.companyId, itemId: r.itemId, qty: -r.qty, date: r.date, type: 'Transfer Out', loc: r.fromLoc, refId: r.id, refType: 'transfer', note: `To ${r.toLoc}` }, { companyId: r.companyId, itemId: r.itemId, qty: r.qty, date: r.date, type: 'Transfer In', loc: r.toLoc, refId: r.id, refType: 'transfer', note: `From ${r.fromLoc}` }]) }, afterDelete: (r) => unpostMoves(r.id),
  columns: [{ key: 'no', label: 'Transfer', className: 'font-semibold' }, { key: 'date', label: 'Date', type: 'date' }, itemCol, { key: 'qty', label: 'Qty', type: 'num', align: 'right' }, { key: 'route', label: 'Route', render: (r) => <span className="flex items-center gap-1.5 text-sm">{r.fromLoc}<ArrowRight size={13} className="text-brand-500" />{r.toLoc}</span> }, { key: 'status', label: 'Status', type: 'badge' }],
}
export const Items = () => <CrudPage cfg={items} />
export const Categories = () => <CrudPage cfg={categories} />
export const StockInward = () => <CrudPage cfg={inward} />
export const StockOutward = () => <CrudPage cfg={outward} />
export const StockAdjustment = () => <CrudPage cfg={adjustment} />
export const StockTransfer = () => <CrudPage cfg={transfer} />

/* --------------------------------------------------------- Stock overview */
export function useStock() {
  const app = useApp()
  const moves = useMemo(() => app.scoped('stockMoves'), [app.d, app.cid])
  return { app, moves, stock: useMemo(() => stockByItem(moves), [moves]) }
}
export function ItemLedgerModal({ item, moves, onClose }: { item: Rec | null; moves: Rec[]; onClose: () => void }) {
  const rows = item ? moves.filter((m) => m.itemId === item.id).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '')) : []
  return (
    <Modal open={!!item} onClose={onClose} title={item?.name || ''} subtitle="Stock movement ledger" width="max-w-3xl">
      <div className="table-wrap max-h-[420px] overflow-y-auto"><table className="tbl"><thead><tr><th>Date</th><th>Type</th><th>Location</th><th className="text-right">Qty</th><th>Note / source</th></tr></thead><tbody>{rows.map((m) => <tr key={m.id}><td>{fmtDate(m.date)}</td><td><Badge tone={m.qty > 0 ? 'green' : 'red'}>{m.type}</Badge></td><td>{m.loc}</td><td className={cn('text-right font-bold tabular-nums', m.qty > 0 ? 'text-emerald-600' : 'text-rose-600')}>{m.qty > 0 ? '+' : ''}{num(m.qty, 2)}</td><td className="text-slate-600">{m.note || db.get('projects', m.projectId)?.name || ''}</td></tr>)}</tbody></table></div>
    </Modal>
  )
}
export function StockOverview({ mode = 'all', title = 'Stock Overview', sub }: { mode?: 'all' | 'raw' | 'finished'; title?: string; sub?: string }) {
  const { app, moves, stock } = useStock(); const [view, setView] = useState<Rec | null>(null); const [loc, setLoc] = useState('all')
  const sb = useMemo(() => (loc === 'all' ? stock : stockByItem(moves, loc)), [loc, moves])
  const rows: any[] = useMemo(() => app.d.items.map((i) => ({ ...i, qty: sb[i.id] || 0, value: (sb[i.id] || 0) * i.purchaseRate, ic: sum(moves.filter((m) => m.itemId === i.id && m.type === 'Intercompany In'), (m) => m.qty), icFrom: [...new Set(moves.filter((m) => m.itemId === i.id && m.type === 'Intercompany In').map((m) => db.get('companies', m.counterpartyId)?.short))].join(', ') })).filter((r) => (r.qty !== 0 || moves.some((m) => m.itemId === r.id)) && (mode === 'all' || (mode === 'finished') === (db.get('categories', r.categoryId)?.name === 'Fabricated Products'))), [sb, moves, app.d.items, mode])
  const cols: ColDef[] = [
    { key: 'name', label: 'Item', render: (r) => <div><p className="font-semibold max-w-[300px] truncate">{r.name}</p><p className="text-xs text-muted">{r.code} · {db.get('categories', r.categoryId)?.name}</p></div> },
    { key: 'brand', label: 'Brand' }, { key: 'dia', label: 'Size', render: (r) => (r.isPipe ? `${r.dia}mm × ${r.thickness}mm` : '—'), value: (r) => (r.isPipe ? `${r.dia}x${r.thickness}` : '') },
    { key: 'qty', label: 'In stock', align: 'right', render: (r) => <span className="font-bold tabular-nums">{num(r.qty, 2)} <span className="text-xs text-muted font-medium">{r.unit}</span></span> },
    { key: 'ic', label: 'From group', render: (r) => (r.ic > 0 ? <Badge tone="teal">{num(r.ic)} from {r.icFrom}</Badge> : <span className="text-slate-300">—</span>), value: (r) => r.ic },
    { key: 'value', label: 'Value', type: 'money', align: 'right' },
    { key: 'st', label: 'Status', value: (r) => (r.qty <= 0 ? 'Out of stock' : r.reorder && r.qty <= r.reorder ? 'Low' : 'Healthy'), render: (r) => (r.qty <= 0 ? <Badge tone="red">Out of stock</Badge> : r.reorder && r.qty <= r.reorder ? <Badge tone="amber">Low stock</Badge> : <Badge tone="green">Healthy</Badge>) },
  ]
  const total = sum(rows, (r) => r.value)
  return (
    <div>
      <PageHeader title={title} icon={<Boxes size={22} />} subtitle={sub || `${app.isAll ? 'All companies' : app.company?.name} · live stock position`} actions={<select className="input !w-auto" value={loc} onChange={(e) => setLoc(e.target.value)}><option value="all">All locations</option>{locs().map((l) => <option key={l}>{l}</option>)}</select>} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard label="Stock value" value={total} format={moneyShort} icon={<Boxes size={22} />} /><StatCard label="Items in stock" value={rows.filter((r) => r.qty > 0).length} icon={<Package size={22} />} tone="teal" delay={0.05} />
        <StatCard label="Low stock" value={rows.filter((r) => r.qty > 0 && r.reorder && r.qty <= r.reorder).length} icon={<AlertTriangle size={22} />} tone="gold" delay={0.1} /><StatCard label="Received from group" value={sum(rows, (r) => r.ic * r.purchaseRate)} format={moneyShort} icon={<ArrowLeftRight size={22} />} tone="violet" delay={0.15} sub="Intercompany material on hand" />
      </div>
      <DataTable columns={cols} rows={rows} app={app} onRowClick={setView} title="Stock Overview" defaultSort={{ key: 'value', dir: 'desc' }} filters={[{ key: 'brand', label: 'Brand', options: ['Astral', 'Supreme', 'Prince', 'Finolex', 'Jindal', 'Tata', 'Electrosteel', 'In-house'] }]} />
      <ItemLedgerModal item={view} moves={moves} onClose={() => setView(null)} />
    </div>
  )
}

/* --------------------------------------------------------- Pipe inventory */
export function PipeInventory() {
  const { app, moves, stock } = useStock(); const [f, setF] = useState<Record<string, string>>({}); const [q, setQ] = useState(''); const [view, setView] = useState<Rec | null>(null)
  const pipes: any[] = useMemo(() => app.d.items.filter((i) => i.isPipe).map((i) => ({ ...i, qty: stock[i.id] || 0, meters: (stock[i.id] || 0) * i.length, kg: (stock[i.id] || 0) * (i.weight || 0), value: (stock[i.id] || 0) * i.purchaseRate })), [app.d.items, stock])
  const opt = (k: string) => [...new Set(pipes.map((p) => String(p[k])))].sort((a, b) => (isNaN(+a) ? a.localeCompare(b) : +a - +b))
  const filt = pipes.filter((p) => Object.entries(f).every(([k, v]) => !v || String(p[k]) === v) && (!q || (p.name + p.batch + p.grade).toLowerCase().includes(q.toLowerCase())))
  const active = Object.entries(f).filter(([, v]) => v)
  const FIELDS: [string, string][] = [['pipeType', 'Type'], ['dia', 'Size (mm)'], ['thickness', 'Thickness (mm)'], ['length', 'Length (m)'], ['brand', 'Brand'], ['grade', 'Grade']]
  const dias = [...new Set(filt.map((p) => p.dia))].sort((a, b) => a - b), thks = [...new Set(filt.map((p) => p.thickness))].sort((a, b) => a - b)
  const maxCell = Math.max(1, ...filt.map((p) => p.qty))
  const byBrand = Object.entries(filt.reduce((m: any, p) => ((m[p.brand] = (m[p.brand] || 0) + p.qty), m), {})).map(([name, value]: any, i) => ({ name, value, color: PALETTE[i % 8] }))
  const bySize = Object.entries(filt.reduce((m: any, p) => ((m[p.dia] = (m[p.dia] || 0) + p.qty), m), {})).map(([d, q]: any) => ({ name: d + ' mm', qty: q, d: +d })).sort((a, b) => a.d - b.d)
  const cols: ColDef[] = [{ key: 'pipeType', label: 'Type', type: 'badge' }, { key: 'dia', label: 'Size', render: (r) => <b>{r.dia} mm</b> }, { key: 'thickness', label: 'Thickness', render: (r) => `${r.thickness} mm` }, { key: 'length', label: 'Length', render: (r) => `${r.length} m` }, { key: 'brand', label: 'Brand', className: 'font-semibold' }, { key: 'grade', label: 'Grade' }, { key: 'batch', label: 'Batch', className: 'font-mono text-xs' }, { key: 'qty', label: 'Qty (pcs)', align: 'right', render: (r) => <b className={cn('tabular-nums', r.qty <= r.reorder && 'text-rose-600')}>{num(r.qty)}</b> }, { key: 'meters', label: 'Meters', type: 'num', align: 'right' }, { key: 'kg', label: 'Weight (kg)', type: 'num', align: 'right' }, { key: 'value', label: 'Value', type: 'money', align: 'right' }]
  return (
    <div>
      <PageHeader title="Pipe Inventory" icon={<Ruler size={22} />} subtitle="Filter stock by size, thickness, length, type, brand and grade" actions={<Button variant="outline" icon={<Download size={16} />} onClick={() => exportXlsx('pipe-inventory', 'Pipe Inventory', [{ key: 'pipeType', label: 'Type' }, { key: 'dia', label: 'Size mm' }, { key: 'thickness', label: 'Thickness mm' }, { key: 'length', label: 'Length m' }, { key: 'brand', label: 'Brand' }, { key: 'grade', label: 'Grade' }, { key: 'batch', label: 'Batch' }, { key: 'qty', label: 'Qty' }, { key: 'meters', label: 'Meters' }, { key: 'kg', label: 'Weight kg' }, { key: 'value', label: 'Value', fmt: 'money' }], filt)}>Export</Button>} />
      <Card className="p-5 mb-5">
        <div className="flex flex-wrap gap-3 items-end">
          {FIELDS.map(([k, l]) => <div key={k} className="min-w-[130px] flex-1"><label className="label">{l}</label><select className="input !py-2.5" value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">All</option>{opt(k).map((o) => <option key={o}>{o}</option>)}</select></div>)}
          <div className="min-w-[160px] flex-1"><label className="label">Search batch / name</label><input className="input !py-2.5" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" /></div>
          {(active.length > 0 || q) && <Button variant="ghost" onClick={() => { setF({}); setQ('') }}>Clear</Button>}
        </div>
        <div className="mt-5 rounded-2xl bg-gradient-to-r from-brand-50 to-white border border-brand-100 p-4 flex flex-wrap items-center gap-x-8 gap-y-2">
          <div><p className="text-xs text-muted font-semibold uppercase">Matching stock</p><p className="font-display font-extrabold text-3xl text-brand-700">{num(sum(filt, (p) => p.qty))} <span className="text-base font-bold text-muted">pcs</span></p></div>
          <div className="text-sm text-slate-600">{active.length ? <>For <b>{active.map(([k, v]) => `${FIELDS.find((x) => x[0] === k)![1].replace(' (mm)', '').replace(' (m)', '')}: ${v}`).join(' · ')}</b></> : 'All pipes — pick filters above, e.g. 110 mm size + 5 mm thickness + a brand.'}</div>
          <div className="ml-auto flex gap-6 text-sm"><span><b className="font-display text-lg">{num(sum(filt, (p) => p.meters))}</b> <span className="text-muted">meters</span></span><span><b className="font-display text-lg">{num(sum(filt, (p) => p.kg) / 1000, 2)}</b> <span className="text-muted">tonnes</span></span><span><b className="font-display text-lg">{moneyShort(sum(filt, (p) => p.value))}</b> <span className="text-muted">value</span></span></div>
        </div>
      </Card>
      <div className="grid xl:grid-cols-3 gap-5 mb-5">
        <Card className="xl:col-span-2"><CardHeader title="Size × thickness matrix" subtitle="Pieces in stock · darker = more stock" icon={<Layers size={18} />} />
          <div className="table-wrap px-4 pb-5"><table className="w-full text-sm border-separate border-spacing-1"><thead><tr><th className="text-left text-xs text-muted p-2">Size \ Thk.</th>{thks.map((t) => <th key={t} className="text-xs text-muted p-2">{t} mm</th>)}</tr></thead><tbody>{dias.map((d) => <tr key={d}><td className="font-bold p-2">{d} mm</td>{thks.map((t) => { const q2 = sum(filt.filter((p) => p.dia === d && p.thickness === t), (p) => p.qty); const has = filt.some((p) => p.dia === d && p.thickness === t); return <td key={t} className="text-center rounded-lg p-2 font-semibold cursor-default transition hover:scale-105" style={{ background: has ? `rgba(40,80,221,${0.07 + (q2 / maxCell) * 0.55})` : 'transparent', color: has && q2 / maxCell > 0.5 ? '#fff' : '#334155' }} title={`${d}mm × ${t}mm: ${q2} pcs`}>{has ? num(q2) : ''}</td> })}</tr>)}</tbody></table>{!dias.length && <Empty title="No matching pipes" />}</div></Card>
        <Card><CardHeader title="By brand" icon={<Tag size={18} />} /><Donut data={byBrand} height={190} center={{ label: 'pieces', value: num(sum(filt, (p) => p.qty)) }} /><div className="px-5 pb-5"><Legends data={byBrand} /></div></Card>
      </div>
      <Card className="mb-5"><CardHeader title="Stock by pipe size" icon={<Ruler size={18} />} /><div className="px-3 pb-4"><Bars data={bySize} money={false} series={[{ key: 'qty', label: 'Pieces' }]} height={220} unit=" pcs" /></div></Card>
      <DataTable columns={cols} rows={filt} app={app} onRowClick={setView} title="Pipe Inventory" defaultSort={{ key: 'dia', dir: 'asc' }} />
      <ItemLedgerModal item={view} moves={moves} onClose={() => setView(null)} />
    </div>
  )
}

/* ------------------------------------------------------ Low stock alerts */
export function LowStockAlerts() {
  const app = useApp(); const list: any[] = useMemo(() => lowStock(app.isAll ? 'all' : app.cid).map(({ item, qty }) => ({ ...item, qty, need: Math.max(item.reorder * 2 - qty, 1) })), [app.d, app.cid])
  const raise = (rows: Rec[]) => {
    const cid = app.isAll ? app.allowed[0].id : app.cid
    db.insert('purchaseRequests', { companyId: cid, no: nextNo('purchaseRequests', 'PR', cid), date: today(), requestedBy: app.user?.name, priority: 'High', status: 'Pending', notes: 'Auto-raised from low stock alerts', lines: rows.map((r) => ({ itemId: r.id, desc: r.name, qty: r.need, rate: r.purchaseRate, unit: r.unit })), gstPct: 18 })
    toast.success(`Purchase request raised for ${rows.length} item(s)`)
  }
  const cols: ColDef[] = [{ key: 'name', label: 'Item', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-xs text-muted">{r.code}</p></div> }, { key: 'qty', label: 'In stock', align: 'right', render: (r) => <b className="text-rose-600 tabular-nums">{num(r.qty)} {r.unit}</b> }, { key: 'reorder', label: 'Reorder level', type: 'num', align: 'right' }, { key: 'short', label: 'Stock level', render: (r) => <div className="w-32"><Progress value={(r.qty / (r.reorder || 1)) * 100} tone={r.qty === 0 ? 'red' : 'gold'} /></div>, value: (r) => r.qty / (r.reorder || 1) }, { key: 'need', label: 'Suggested order', type: 'num', align: 'right' }]
  return (
    <div>
      <PageHeader title="Low Stock Alerts" icon={<AlertTriangle size={22} />} subtitle="Items at or below their reorder level" actions={list.length > 0 && <Button icon={<ClipboardList size={16} />} onClick={() => raise(list)}>Raise request for all ({list.length})</Button>} />
      <DataTable columns={cols} rows={list} app={app} title="Low Stock" defaultSort={{ key: 'short', dir: 'asc' }} rowActions={(r) => <Button size="sm" variant="soft" onClick={() => raise([r])}>Raise PR</Button>} empty={<Empty title="Stock levels are healthy" hint="No items are below their reorder level." icon={<CheckCircle2 size={28} />} />} />
    </div>
  )
}

/* ------------------------------------------------------ Movement history */
export function MovementHistory() {
  const { app, moves } = useStock()
  const rows: any[] = useMemo(() => moves.map((m) => ({ ...m, inQty: m.qty > 0 ? m.qty : 0, outQty: m.qty < 0 ? -m.qty : 0 })), [moves])
  const cols: ColDef[] = [{ key: 'date', label: 'Date', type: 'date' }, itemCol, { key: 'type', label: 'Type', render: (r) => <Badge tone={r.qty > 0 ? 'green' : 'red'}>{r.type}</Badge> }, { key: 'inQty', label: 'In', align: 'right', render: (r) => (r.inQty ? <b className="text-emerald-600 tabular-nums">+{num(r.inQty, 2)}</b> : <span className="text-slate-300">—</span>) }, { key: 'outQty', label: 'Out', align: 'right', render: (r) => (r.outQty ? <b className="text-rose-600 tabular-nums">−{num(r.outQty, 2)}</b> : <span className="text-slate-300">—</span>) }, { key: 'loc', label: 'Location' }, refCol('projectId', 'Project', 'projects'), { key: 'note', label: 'Note', className: 'max-w-[220px] truncate' }]
  return (
    <div><PageHeader title="Stock Movement History" icon={<History size={22} />} subtitle="Complete audit trail of every stock entry" />
      <DataTable columns={cols} rows={rows} app={app} title="Stock Movements" pageSize={15} defaultSort={{ key: 'date', dir: 'desc' }} filters={[{ key: 'type', label: 'Type', options: ['Opening', 'GRN', 'Inward', 'Outward', 'Sale', 'Purchase Return', 'Transfer In', 'Transfer Out', 'Intercompany In', 'Intercompany Out', 'Production In', 'Production Out', 'Adjustment'] }]} /></div>
  )
}

/* -------------------------------------------------- Intercompany transfers */
export function IntercompanyTransfers() {
  const app = useApp(); const perm = usePerm('inventory'); const [tab, setTab] = useState<'all' | 'out' | 'in'>('all'); const [sp, setSp] = useSearchParams(); const open = sp.has('new'); const setOpen = (v: boolean) => (v ? setSp({ new: '1' }) : setSp({}, { replace: true })); const [detail, setDetail] = useState<Rec | null>(null)
  const ids = app.isAll ? app.allowed.map((c) => c.id) : [app.cid]
  const all = app.d.transfers.filter((t) => t.kind !== 'Internal' && (ids.includes(t.fromCompanyId) || ids.includes(t.toCompanyId)))
  const rows: any[] = all.filter((t) => (tab === 'all' ? true : tab === 'out' ? ids.includes(t.fromCompanyId) : ids.includes(t.toCompanyId))).map((t): any => ({ ...t, value: t.qty * t.rate })).sort((a: any, b: any) => b.date.localeCompare(a.date))
  const outV = sum(all.filter((t) => ids.includes(t.fromCompanyId) && !ids.includes(t.toCompanyId)), (t) => t.qty * t.rate), inV = sum(all.filter((t) => ids.includes(t.toCompanyId) && !ids.includes(t.fromCompanyId)), (t) => t.qty * t.rate)
  if (open) return <NewTransfer open onClose={() => setOpen(false)} />
  const co = (id: string) => app.d.companies.find((c) => c.id === id)
  const chip = (id: string) => <span className="inline-flex items-center gap-2"><span className="size-6 rounded-lg grid place-items-center text-white text-[10px] font-extrabold" style={{ background: coColor(app, id) }}>{co(id)?.short}</span><span className="font-semibold">{co(id)?.name}</span></span>
  const cols: ColDef[] = [{ key: 'no', label: 'Transfer', className: 'font-semibold' }, { key: 'date', label: 'Date', type: 'date' }, { key: 'route', label: 'From → To', render: (r) => <span className="flex items-center gap-2 flex-wrap">{chip(r.fromCompanyId)}<ArrowRight size={14} className="text-brand-500" />{chip(r.toCompanyId)}</span>, value: (r) => `${co(r.fromCompanyId)?.name} → ${co(r.toCompanyId)?.name}` }, itemCol, { key: 'qty', label: 'Qty', type: 'num', align: 'right' }, { key: 'value', label: 'Taxable value', type: 'money', align: 'right' }, { key: 'links', label: 'Linked documents', value: (r) => `${r.invoiceNo} / ${r.billNo}`, render: (r) => <div className="text-xs leading-relaxed"><p>Sale: <b className="text-brand-700">{r.invoiceNo}</b></p><p>Purchase: <b className="text-teal-700">{r.billNo}</b></p></div> }, { key: 'status', label: 'Status', type: 'badge' }]
  return (
    <div>
      <PageHeader title="Intercompany Transfers" icon={<ArrowLeftRight size={22} />} subtitle="Transfer or sell stock between group companies — sale, purchase and stock entries are linked automatically" actions={perm.a ? <Button icon={<Plus size={17} />} onClick={() => setOpen(true)}>New transfer</Button> : undefined} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard label="Transfers" value={all.length} icon={<ArrowLeftRight size={22} />} /><StatCard label="Sent to group" value={outV} format={moneyShort} icon={<ArrowUpFromLine size={22} />} tone="gold" delay={0.05} /><StatCard label="Received from group" value={inV} format={moneyShort} icon={<ArrowDownToLine size={22} />} tone="teal" delay={0.1} /><StatCard label="Linked documents" value={all.length * 2} icon={<FileText size={22} />} tone="violet" delay={0.15} sub="Invoices + bills" />
      </div>
      <DataTable columns={cols} rows={rows} app={app} title="Intercompany Transfers" onRowClick={setDetail} defaultSort={{ key: 'date', dir: 'desc' }} toolbar={<Tabs value={tab} onChange={setTab} tabs={[{ id: 'all', label: 'All' }, { id: 'out', label: 'Outgoing' }, { id: 'in', label: 'Incoming' }]} />}
        empty={<Empty title="No intercompany transfers" hint="Transfer stock from one group company to another. Both sides get linked documents." action={<Button icon={<Plus size={16} />} onClick={() => setOpen(true)}>New transfer</Button>} />} />
      <TransferDetail t={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
function NewTransfer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp(); const first = app.isAll ? app.allowed[0]?.id : app.cid
  const [f, setF] = useState<any>({}); const [err, setErr] = useState('')
  useMemo(() => { if (open) { setF({ fromCompanyId: first, toCompanyId: app.d.companies.find((c) => c.id !== first)?.id, date: today(), qty: '', gstPct: 18, fromLoc: 'Main Warehouse', toLoc: 'Main Warehouse', note: '' }); setErr('') } }, [open])
  const avail = (cid: string) => app.d.items.map((i) => ({ i, q: stockOf(cid, i.id) })).filter((x) => x.q > 0)
  const list = avail(f.fromCompanyId); const it = app.d.items.find((i) => i.id === f.itemId); const have = f.itemId ? stockOf(f.fromCompanyId, f.itemId) : 0
  const rate = f.rate ?? it?.purchaseRate ?? 0; const val = (+f.qty || 0) * rate
  const upd = (p: any) => setF((s: any) => ({ ...s, ...p }))
  const submit = () => {
    if (!f.itemId) return setErr('Select the item to transfer'); if (!(+f.qty > 0)) return setErr('Enter a quantity greater than zero'); if (f.fromCompanyId === f.toCompanyId) return setErr('Choose two different companies')
    if (+f.qty > have) return setErr(`Only ${have} ${it?.unit} available in ${db.get('companies', f.fromCompanyId)?.name}`)
    const t = db.insert('transfers', { kind: 'Intercompany', no: nextNo('transfers', 'ICT'), companyId: f.fromCompanyId, fromCompanyId: f.fromCompanyId, toCompanyId: f.toCompanyId, itemId: f.itemId, qty: +f.qty, rate: +rate, gstPct: +f.gstPct, date: f.date, fromLoc: f.fromLoc, toLoc: f.toLoc, note: f.note, status: 'Pending' })
    const e = postTransfer(t); if (e) { db.remove('transfers', t.id); return setErr(e) }
    toast.success(`${t.no} completed — ${money(val)} moved from ${db.get('companies', f.fromCompanyId)?.short} to ${db.get('companies', f.toCompanyId)?.short}`); onClose()
  }
  const fc = db.get('companies', f.fromCompanyId), tc = db.get('companies', f.toCompanyId)
  return (
    <FormPage title="New Intercompany Transfer" subtitle="Sells stock from one company to another and creates all linked entries" icon={<ArrowLeftRight size={24} />} backLabel="Intercompany Transfers" onBack={onClose} onSave={submit} saveLabel="Post transfer">
      {err && <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{err}</div>}
      <FormSection n={1} title="Companies" desc="Who is selling and who is buying">
        <div className="grid sm:grid-cols-2 gap-5">
          <FieldWrap label="From company (seller)" required><select className="input" value={f.fromCompanyId || ''} onChange={(e) => upd({ fromCompanyId: e.target.value, itemId: '', toCompanyId: f.toCompanyId === e.target.value ? app.d.companies.find((c) => c.id !== e.target.value)?.id : f.toCompanyId })}>{app.allowed.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></FieldWrap>
          <FieldWrap label="To company (buyer)" required><select className="input" value={f.toCompanyId || ''} onChange={(e) => upd({ toCompanyId: e.target.value })}>{app.d.companies.filter((c) => c.id !== f.fromCompanyId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></FieldWrap>
        </div>
      </FormSection>
      <FormSection n={2} title="Material & value" desc="What is being transferred and at what rate">
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
          <FieldWrap label="Item" required className="sm:col-span-2 xl:col-span-3"><select className="input" value={f.itemId || ''} onChange={(e) => upd({ itemId: e.target.value, rate: undefined })}><option value="">Select item available in {fc?.short}…</option>{list.map(({ i, q }) => <option key={i.id} value={i.id}>{i.name} — {q} {i.unit} available</option>)}</select></FieldWrap>
          <FieldWrap label="Quantity" required hint={f.itemId ? `Available: ${have} ${it?.unit}` : ''}><input className="input" type="number" min={0} value={f.qty} onChange={(e) => upd({ qty: e.target.value })} /></FieldWrap>
          <FieldWrap label="Transfer rate (₹ per unit)" hint="Defaults to purchase cost"><input className="input" type="number" value={rate} onChange={(e) => upd({ rate: e.target.value })} /></FieldWrap>
          <FieldWrap label="GST %"><input className="input" type="number" value={f.gstPct} onChange={(e) => upd({ gstPct: e.target.value })} /></FieldWrap>
          <FieldWrap label="Date"><input className="input" type="date" value={f.date || ''} onChange={(e) => upd({ date: e.target.value })} /></FieldWrap>
          <FieldWrap label="Note" className="sm:col-span-2"><input className="input" value={f.note || ''} onChange={(e) => upd({ note: e.target.value })} placeholder="Reason / reference" /></FieldWrap>
        </div>
      </FormSection>
      <FormSection n={3} title="What will happen" desc={`Taxable value ${money(val)}`}>
        <div className="grid sm:grid-cols-[1fr_auto_1fr] gap-4 items-stretch">
          <div className="rounded-2xl bg-slate-50 border border-line p-4 text-sm"><p className="font-bold">{fc?.name}</p><p className="text-rose-600 mt-2 font-semibold">Stock −{f.qty || 0} {it?.unit || ''}</p><p className="text-slate-600">Sales invoice {money(val)}</p></div>
          <div className="grid place-items-center text-brand-500"><ArrowRight /></div>
          <div className="rounded-2xl bg-slate-50 border border-line p-4 text-sm"><p className="font-bold">{tc?.name}</p><p className="text-emerald-600 mt-2 font-semibold">Stock +{f.qty || 0} {it?.unit || ''}</p><p className="text-slate-600">Purchase bill {money(val)}</p></div>
        </div>
      </FormSection>
    </FormPage>
  )
}
function TransferDetail({ t, onClose }: { t: Rec | null; onClose: () => void }) {
  const app = useApp(); const perm = usePerm('inventory')
  if (!t) return null
  const co = (id?: string) => db.get('companies', id)!; const it = db.get('items', t.itemId)!; const mv = db.all('stockMoves').filter((m) => m.refId === t.id)
  const inv = db.get('invoices', t.invoiceId), bill = db.get('bills', t.billId)
  const reverse = async () => { if (!(await confirmDialog({ title: 'Reverse this transfer?', message: `Stock will return to ${co(t.fromCompanyId).name}, and the linked sales invoice and purchase bill will be deleted. ${co(t.toCompanyId).name} must still have the stock available.`, confirmText: 'Reverse transfer', danger: true }))) return
    if (checkAvail(t.toCompanyId, [{ itemId: t.itemId, qty: t.qty }], t.id)) return toast.error(`${co(t.toCompanyId).name} has already used this stock and cannot return it.`)
    reverseTransfer(t); toast.success('Transfer reversed and linked documents removed'); onClose() }
  return (
    <Modal open onClose={onClose} title={`Transfer ${t.no}`} subtitle={`${fmtDate(t.date)} · ${t.qty} × ${it.name}`} width="max-w-2xl" footer={<>{perm.d && <Button variant="danger" size="sm" icon={<Trash2 size={15} />} onClick={reverse}>Reverse transfer</Button>}<Button variant="outline" onClick={onClose}>Close</Button></>}>
      <div className="grid sm:grid-cols-2 gap-4">
        {[[t.fromCompanyId, 'Seller', inv, 'Sales invoice', 'text-brand-700'], [t.toCompanyId, 'Buyer', bill, 'Purchase bill', 'text-teal-700']].map(([cid, role, doc, label, c]: any) => (
          <div key={role} className="rounded-2xl border border-line p-4"><p className="text-[11px] font-bold uppercase text-muted">{role}</p><p className="font-display font-bold mt-1">{co(cid).name}</p><div className="mt-3 pt-3 border-t border-dashed border-line text-sm space-y-1.5"><p className="flex justify-between"><span className="text-muted">{label}</span><b className={c}>{doc?.no}</b></p><p className="flex justify-between"><span className="text-muted">Amount (incl. GST)</span><b>{money(doc?.amount)}</b></p><p className="flex justify-between"><span className="text-muted">Stock</span><b className={role === 'Seller' ? 'text-rose-600' : 'text-emerald-600'}>{role === 'Seller' ? '−' : '+'}{t.qty} {it.unit}</b></p></div></div>
        ))}
      </div>
      <p className="text-xs font-bold uppercase tracking-wider text-muted mt-5 mb-2">Stock ledger entries</p>
      <div className="rounded-2xl border border-line divide-y divide-line">{mv.map((m) => <div key={m.id} className="px-4 py-3 flex items-center justify-between text-sm"><span><b>{co(m.companyId).short}</b> · {m.type} <span className="text-muted">— {m.note}</span></span><b className={m.qty > 0 ? 'text-emerald-600' : 'text-rose-600'}>{m.qty > 0 ? '+' : ''}{m.qty}</b></div>)}</div>
      {t.note && <p className="text-sm text-slate-600 mt-4">Note: {t.note}</p>}
    </Modal>
  )
}
