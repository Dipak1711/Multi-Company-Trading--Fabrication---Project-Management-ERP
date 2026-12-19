import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bell, Download, FolderOpen, Plus, Settings, Trash2 } from 'lucide-react'
import { DataTable, type ColDef } from '../components/Crud'
import { db, toast } from '../lib/store'
import { useApp, cfg } from '../lib/domain'
import { useAlerts } from '../lib/alerts'
import { b64ToBlob, download, fmtDate } from '../lib/utils'
import { Badge, Button, Card, CardHeader, Empty, PageHeader, StatCard } from '../components/ui'
import { FieldWrap, Thumbs } from '../components/forms'

export function Documents() {
  const app = useApp()
  const rows = [
    ...app.scoped('generatedReports').map((r) => ({ id: r.id, name: r.fileName, cat: 'Client Excel report', link: db.get('projects', r.projectId)?.name, date: r.createdAt, b64: r.fileB64, files: null as any, div: 'Projects' })),
    ...app.scoped('projectDocs').map((r) => ({ id: r.id, name: r.title, cat: r.docType, link: db.get('projects', r.projectId)?.name, date: r.date || r.createdAt, b64: null, files: r.files, div: 'Projects' })),
    ...app.scoped('empDocs').map((r) => ({ id: r.id, name: r.type + (r.number ? ' · ' + r.number : ''), cat: 'Employee document', link: db.get('employees', r.employeeId)?.name, date: r.createdAt, b64: null, files: r.files, div: 'HR' })),
    ...app.scoped('expenses').filter((e) => e.receipts?.length).map((r) => ({ id: r.id, name: `${r.category} bill · ₹${r.amount}`, cat: 'Expense receipt', link: db.get('employees', r.employeeId)?.name, date: r.date, b64: null, files: r.receipts, div: 'Projects' })),
  ]
  const cols: ColDef[] = [{ key: 'name', label: 'Document', className: 'font-semibold' }, { key: 'cat', label: 'Category', type: 'badge' }, { key: 'div', label: 'Division' }, { key: 'link', label: 'Linked to' }, { key: 'date', label: 'Date', value: (r) => r.date, render: (r) => fmtDate(r.date) }, { key: 'files', label: 'Files', render: (r) => (r.b64 ? <Badge tone="green" dot={false}>.xlsx</Badge> : <Thumbs files={r.files} />), value: () => '' }]
  return <div><PageHeader title="Document Management" icon={<FolderOpen size={22} />} subtitle="Client reports, project documents, employee papers and expense bills in one place" />
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5"><StatCard label="All documents" value={rows.length} icon={<FolderOpen size={22} />} /><StatCard label="Client reports" value={rows.filter((r) => r.b64).length} icon={<Download size={22} />} tone="green" delay={0.05} /><StatCard label="Expense bills" value={rows.filter((r) => r.cat === 'Expense receipt').length} icon={<FolderOpen size={22} />} tone="gold" delay={0.1} /><StatCard label="Employee docs" value={rows.filter((r) => r.div === 'HR').length} icon={<FolderOpen size={22} />} tone="violet" delay={0.15} /></div>
    <DataTable columns={cols} rows={rows} app={app} title="Documents" defaultSort={{ key: 'date', dir: 'desc' }} filters={[{ key: 'cat', label: 'Category', options: ['Client Excel report', 'Agreement / Work order', 'Drawing', 'Permit / Approval', 'Survey', 'Test report', 'Measurement sheet', 'Employee document', 'Expense receipt', 'Other'] }, { key: 'div', label: 'Division', options: ['Projects', 'HR'] }]} rowActions={(r) => (r.b64 ? <Button size="sm" variant="soft" icon={<Download size={14} />} onClick={() => download(r.name, b64ToBlob(r.b64))}>Download</Button> : null)} /></div>
}
export function Notifications() {
  const items = useAlerts()
  const divs = ['Trading', 'Fabrication', 'Projects', 'Common'] as const
  return <div><PageHeader title="Notifications" icon={<Bell size={22} />} subtitle="Everything that needs attention across all divisions" />
    {!items.length ? <Card><Empty title="You're all caught up" hint="No alerts right now." icon={<Bell size={28} />} /></Card> : <div className="grid md:grid-cols-2 gap-5">{divs.map((d) => { const xs = items.filter((i) => i.division === d); if (!xs.length) return null; return <Card key={d}><CardHeader title={d === 'Common' ? 'Common / Finance & HR' : d} subtitle={`${xs.length} alert(s)`} icon={<Bell size={18} />} /><div className="px-5 pb-5 space-y-2.5">{xs.map((a) => <Link key={a.id} to={a.to} className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50/80 hover:bg-brand-50/60 transition"><span className={`size-2.5 rounded-full ${a.tone}`} /><span className="flex-1 text-sm font-medium">{a.text}{a.sub && <span className="block text-xs text-muted font-normal truncate">{a.sub}</span>}</span><ArrowRight size={15} className="text-slate-300" /></Link>)}</div></Card> })}</div>}</div>
}
export function GeneralSettings() {
  const app = useApp(); const c = cfg(); const [f, setF] = useState({ labourRate: c.labourRate || 700, machineryRate: c.machineryRate || 9000, gstDefault: c.gstDefault || 18 }); const [loc, setLoc] = useState('')
  return <div><PageHeader title="General Settings" icon={<Settings size={22} />} subtitle="Business-wide defaults used in costing and documents" />
    <div className="grid xl:grid-cols-2 gap-5"><Card className="p-6"><p className="font-display font-bold mb-4">Costing & tax defaults</p><div className="grid sm:grid-cols-3 gap-4">{[['labourRate', 'Labour cost / man-day (₹)'], ['machineryRate', 'Machinery cost / working day (₹)'], ['gstDefault', 'Default GST %']].map(([k, l]) => <FieldWrap key={k} label={l}><input type="number" className="input" value={(f as any)[k]} onChange={(e) => setF({ ...f, [k]: +e.target.value })} /></FieldWrap>)}</div><p className="text-xs text-muted mt-3">Labour and machinery rates drive project cost and profitability.</p><div className="mt-4 flex justify-end"><Button onClick={() => { db.update('settings', 'cfg', f); toast.success('Settings saved') }}>Save settings</Button></div></Card>
      <Card className="p-6"><p className="font-display font-bold mb-4">Warehouses & site stores</p><div className="space-y-2 mb-4">{app.d.locations.map((l) => <div key={l.id} className="flex items-center justify-between rounded-xl border border-line px-4 py-2.5 text-sm font-medium">{l.name}<button onClick={() => { if (db.all('stockMoves').some((m) => m.loc === l.name)) return toast.error('Stock exists in this location and it cannot be removed.'); db.remove('locations', l.id); toast.success('Location removed') }} className="text-slate-400 hover:text-rose-600"><Trash2 size={15} /></button></div>)}</div>
        <div className="flex gap-2"><input className="input" placeholder="New location name" value={loc} onChange={(e) => setLoc(e.target.value)} /><Button icon={<Plus size={16} />} onClick={() => { if (!loc.trim()) return toast.error('Enter a name'); db.insert('locations', { name: loc.trim() }); setLoc(''); toast.success('Location added') }}>Add</Button></div></Card></div></div>
}
