import { useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, Building2, Check, Database, Download, FileJson, HardDrive, History, ShieldCheck, Trash2, Upload, Users } from 'lucide-react'
import { db, COLLECTIONS, toast, confirmDialog, getSession, setSession } from '../lib/store'
import { useApp, ROLES, ROLE_MODULES, ROLE_BLURB } from '../lib/domain'
import { cn, download, fmtDateTime, num } from '../lib/utils'
import { Avatar, Badge, Button, Card, CardHeader, Empty, Modal, PageHeader, Progress, StatCard } from '../components/ui'
import { CrudPage, type CrudConfig } from '../components/Crud'

const GLOBAL_COLS = ['settings', 'locations', 'categories', 'items', 'departments']
const MODS: [string, string][] = [['dash', 'Dashboards'], ['crm', 'CRM & Sales'], ['purchase', 'Purchase'], ['inventory', 'Inventory'], ['fab', 'Fabrication'], ['project', 'Projects'], ['studio', 'Report Studio'], ['siteexp', 'Site Expenses'], ['accounts', 'Accounting'], ['hr', 'HR & Payroll'], ['reports', 'Reports'], ['settings', 'Settings'], ['mobile', 'Mobile app']]
const storageUsed = () => { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith('nexora')) n += (localStorage.getItem(k) || '').length * 2 } return n }
const fmtKB = (n: number) => (n > 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.round(n / 1024) + ' KB')

export function BackupRestore() {
  const app = useApp(); const fileRef = useRef<HTMLInputElement>(null); const [pending, setPending] = useState<any>(null)
  const used = useMemo(storageUsed, [app.d]); const counts = COLLECTIONS.filter((c) => !['backups'].includes(c)).map((c) => [c, db.all(c).length] as const).filter((x) => x[1])
  const log = (kind: string, name: string, size: number, note = '') => db.insert('backups', { kind, name, size, by: app.user?.name, note })
  const payload = (companyId?: string) => {
    const data: any = {}
    for (const c of COLLECTIONS) { if (c === 'backups') continue; data[c] = db.all(c).filter((r) => !companyId || GLOBAL_COLS.includes(c) || (c === 'companies' ? r.id === companyId : c === 'users' ? r.companyIds?.includes(companyId) || r.companyIds?.includes('*') : r.companyId === companyId || (c === 'transfers' && (r.fromCompanyId === companyId || r.toCompanyId === companyId)))) }
    return { app: 'NEXORA ERP', format: 1, scope: companyId ? 'company' : 'full', company: companyId ? db.get('companies', companyId)?.name : 'All companies', exportedAt: new Date().toISOString(), exportedBy: app.user?.name, data }
  }
  const exportFull = () => { const p = JSON.stringify(payload()); download(`NEXORA-backup-${new Date().toISOString().slice(0, 10)}.json`, p); log('Full export', 'Full backup (all companies)', p.length); toast.success('Full backup downloaded') }
  const exportCompany = (id: string) => { const c = db.get('companies', id)!; const p = JSON.stringify(payload(id)); download(`NEXORA-${c.short}-${new Date().toISOString().slice(0, 10)}.json`, p); log('Company export', c.name, p.length); toast.success(`${c.name} data downloaded`) }
  const onFile = async (f?: File | null) => {
    if (!f) return
    try { const j = JSON.parse(await f.text()); if (j.app !== 'NEXORA ERP' || !j.data || typeof j.data !== 'object') throw new Error('shape'); if (j.scope === 'company') { toast.error('This is a single-company export. Restore expects a full backup file.'); return } setPending({ file: f.name, size: f.size, json: j }) } catch { toast.error('This file is not a valid NEXORA backup. Please choose a .json file exported from NEXORA ERP.') }
  }
  const restore = () => { const j = pending.json; const keepSession = getSession(); db.replaceAll(j.data); log('Restore', pending.file, pending.size, `Backup dated ${fmtDateTime(j.exportedAt)}`); if (!db.get('users', keepSession.userId || undefined)) setSession({ userId: db.all('users')[0]?.id || null }); setPending(null); toast.success('Backup restored successfully') }
  const erase = async () => { if (!(await confirmDialog({ title: 'Erase all business data?', message: 'All transactions, stock, projects, employees and documents will be permanently deleted. Companies, users, categories, accounts and settings stay. Download a backup first if you may need this data.', confirmText: 'Erase all data', danger: true }))) return; db.wipe(); log('Erase', 'All transactional data', 0); toast.success('All business data erased') }
  const hist = [...app.d.backups].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <div>
      <PageHeader title="Backup & Restore" icon={<ShieldCheck size={22} />} subtitle="Your data belongs to you — export it any time, restore it anywhere" />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6"><StatCard label="Records stored" value={counts.reduce((s, c) => s + c[1], 0)} icon={<Database size={22} />} /><StatCard label="Storage used" value={used} format={fmtKB} icon={<HardDrive size={22} />} tone="gold" delay={0.05} sub="Browser local storage" /><StatCard label="Backups taken" value={app.d.backups.filter((b) => /export/i.test(b.kind)).length} icon={<Download size={22} />} tone="green" delay={0.1} /><StatCard label="Auto-save" value={1} format={() => 'Active'} icon={<Check size={22} />} tone="teal" delay={0.15} sub="Every change is saved instantly" /></div>
      <div className="grid xl:grid-cols-3 gap-5">
        <Card className="p-6 bg-gradient-to-br from-navy-900 to-navy-700 text-white border-0 relative overflow-hidden"><div className="absolute -right-10 -top-10 size-40 rounded-full bg-brand-500/30 blur-3xl" /><div className="relative"><div className="size-12 rounded-2xl bg-white/10 grid place-items-center mb-4"><FileJson size={24} className="text-gold-400" /></div><h3 className="font-display font-bold text-lg">Export full data</h3><p className="text-sm text-white/60 mt-1.5 mb-5">One JSON file with every company, transaction, photo and document. Keep it safe — it is a complete copy of your ERP.</p><Button variant="gold" icon={<Download size={16} />} onClick={exportFull}>Download full backup</Button></div></Card>
        <Card className="p-6"><div className="size-12 rounded-2xl bg-brand-50 text-brand-600 grid place-items-center mb-4"><Upload size={24} /></div><h3 className="font-display font-bold text-lg">Restore from backup</h3><p className="text-sm text-muted mt-1.5 mb-5">Import a backup JSON. You will see what it contains and must confirm before anything is replaced.</p><Button variant="outline" icon={<Upload size={16} />} onClick={() => fileRef.current?.click()}>Choose backup file</Button><input ref={fileRef} type="file" hidden accept=".json,application/json" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} /></Card>
        <Card className="p-6"><div className="size-12 rounded-2xl bg-gold-100 text-gold-600 grid place-items-center mb-4"><Building2 size={24} /></div><h3 className="font-display font-bold text-lg">Company-wise data</h3><p className="text-sm text-muted mt-1.5 mb-4">Download the data of a single company.</p><div className="space-y-2">{app.allowed.map((c) => <button key={c.id} onClick={() => exportCompany(c.id)} className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-line hover:border-brand-300 hover:bg-brand-50/50 text-sm font-semibold transition"><span>{c.name}</span><Download size={15} className="text-slate-400" /></button>)}</div></Card>
      </div>
      <div className="grid xl:grid-cols-3 gap-5 mt-5">
        <Card className="xl:col-span-2"><CardHeader title="Backup history" subtitle="Exports, restores and erase actions" icon={<History size={18} />} /><div className="table-wrap"><table className="tbl"><thead><tr><th>When</th><th>Action</th><th>Details</th><th>By</th><th className="text-right">Size</th></tr></thead><tbody>{hist.map((h) => <tr key={h.id}><td>{fmtDateTime(h.createdAt)}</td><td><Badge tone={/Restore/.test(h.kind) ? 'violet' : /Erase/.test(h.kind) ? 'red' : 'green'}>{h.kind}</Badge></td><td className="text-slate-600 max-w-[260px] truncate">{h.name}{h.note ? ' · ' + h.note : ''}</td><td>{h.by}</td><td className="text-right tabular-nums">{h.size ? fmtKB(h.size) : '—'}</td></tr>)}</tbody></table>{!hist.length && <Empty title="No backups yet" hint="Download your first full backup today." />}</div></Card>
        <Card><CardHeader title="Storage" icon={<HardDrive size={18} />} /><div className="px-5 pb-5"><div className="flex justify-between text-sm mb-2"><span>{fmtKB(used)} used</span><span className="text-muted">~5 MB browser limit</span></div><Progress value={(used / 5242880) * 100} tone={used > 4e6 ? 'red' : used > 3e6 ? 'gold' : 'brand'} /><p className="text-xs text-muted mt-3 leading-relaxed">Photos are compressed automatically. Download a backup regularly and clear old attachments if storage fills up.</p>
          <div className="mt-5 pt-4 border-t border-dashed border-line"><p className="text-xs font-bold uppercase tracking-wider text-rose-600 mb-2">Danger zone</p><Button variant="danger" size="sm" icon={<Trash2 size={15} />} onClick={erase}>Erase all business data</Button></div></div></Card>
      </div>
      <Modal open={!!pending} onClose={() => setPending(null)} title="Restore this backup?" subtitle={pending?.file} footer={<><Button variant="outline" onClick={() => setPending(null)}>Cancel</Button><Button variant="danger" onClick={restore} icon={<Upload size={16} />}>Replace data & restore</Button></>}>
        {pending && <div><div className="flex gap-3 rounded-2xl bg-amber-50 border border-amber-200 p-4 mb-5"><AlertTriangle className="text-amber-600 shrink-0" size={20} /><p className="text-sm text-amber-900 leading-relaxed"><b>All current data will be replaced</b> with the contents of this file. Consider downloading a backup of your current data first.</p></div>
          <div className="grid grid-cols-2 gap-3 text-sm mb-4"><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-muted">Backup taken</p><p className="font-semibold">{fmtDateTime(pending.json.exportedAt)}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-muted">Exported by</p><p className="font-semibold">{pending.json.exportedBy || '—'}</p></div></div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted mb-2">Contains</p><div className="flex flex-wrap gap-2">{Object.entries(pending.json.data).filter(([, v]: any) => v?.length).map(([k, v]: any) => <span key={k} className="text-xs font-semibold bg-brand-50 text-brand-700 rounded-lg px-2.5 py-1">{k} · {num(v.length)}</span>)}</div></div>}
      </Modal>
    </div>
  )
}

const companies: CrudConfig = {
  col: 'companies', title: 'Companies', singular: 'Company', subtitle: 'Group companies run from this workspace', icon: <Building2 size={22} />, scoped: false,
  fields: [{ key: 'name', label: 'Company name', required: true }, { key: 'short', label: 'Short code (2–3 letters)', required: true }, { key: 'type', label: 'Business type', placeholder: 'e.g. Trading & Fabrication' }, { key: 'gstin', label: 'GSTIN' }, { key: 'pan', label: 'PAN' }, { key: 'phone', label: 'Phone', type: 'tel' }, { key: 'email', label: 'Email', type: 'email' }, { key: 'city', label: 'City' }, { key: 'state', label: 'State' }, { key: 'address', label: 'Address', type: 'textarea', span: 2 }],
  beforeSave: (r) => ({ ...r, short: String(r.short).toUpperCase().slice(0, 3) }),
  afterSave: (r, prev) => { if (!prev) { db.insertMany('banks', [{ id: 'bk_' + r.id, companyId: r.id, name: 'Primary Bank Account', type: 'Bank', opening: 0 }, { id: 'cash_' + r.id, companyId: r.id, name: 'Cash in Hand', type: 'Cash', opening: 0 }]) } },
  columns: [{ key: 'name', label: 'Company', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-xs text-muted">{r.type}</p></div> }, { key: 'short', label: 'Code', type: 'badge' }, { key: 'gstin', label: 'GSTIN', className: 'font-mono text-xs' }, { key: 'city', label: 'City' }, { key: 'phone', label: 'Phone' }],
  canDelete: (r) => (['invoices', 'bills', 'stockMoves', 'projects', 'employees'].some((c) => db.all(c).some((x) => x.companyId === r.id)) ? 'This company has transactions and cannot be deleted. You can rename it instead.' : true),
}
const users: CrudConfig = {
  col: 'users', title: 'Users & Roles', singular: 'User', subtitle: 'Who can sign in, with which role and for which companies', icon: <Users size={22} />, scoped: false,
  fields: [{ key: 'name', label: 'Full name', required: true }, { key: 'username', label: 'Username', required: true }, { key: 'password', label: 'Password', required: true, type: 'text' }, { key: 'role', label: 'Role', type: 'select', required: true, options: [...ROLES] }, { key: 'title', label: 'Job title' }, { key: 'access', label: 'Company access', type: 'select', required: true, options: [{ value: '*', label: 'All companies' }, ...db.all('companies').map((c) => ({ value: c.id, label: c.name }))] }, { key: 'employeeId', label: 'Linked employee (for site staff)', type: 'ref', ref: { col: 'employees', scoped: false } }],
  toForm: (r) => ({ ...r, access: r.companyIds?.includes('*') ? '*' : r.companyIds?.[0] }),
  beforeSave: (r, prev) => { if (db.all('users').some((u) => u.username === r.username && u.id !== prev?.id)) return 'That username is already taken.'; const { access, ...rest } = r; return { ...rest, companyIds: prev?.companyIds && !prev.companyIds.includes('*') && prev.companyIds.length > 1 && access === prev.companyIds[0] ? prev.companyIds : [access] } },
  columns: [{ key: 'name', label: 'User', render: (r) => <div className="flex items-center gap-3"><Avatar name={r.name} size={34} /><div><p className="font-semibold">{r.name}</p><p className="text-xs text-muted">@{r.username}</p></div></div>, value: (r) => r.name }, { key: 'role', label: 'Role', type: 'badge' }, { key: 'companies', label: 'Companies', value: (r) => (r.companyIds?.includes('*') ? 'All' : r.companyIds?.map((c: string) => db.get('companies', c)?.short).join(', ')), render: (r) => (r.companyIds?.includes('*') ? <Badge tone="gold">All companies</Badge> : <span className="text-sm">{r.companyIds?.map((c: string) => db.get('companies', c)?.short).join(', ')}</span>) }, { key: 'title', label: 'Title' }],
  filters: [{ key: 'role', label: 'Role', options: [...ROLES] }],
  canDelete: (r) => (r.id === getSession().userId ? 'You cannot delete the account you are signed in with.' : true),
  extra: <RoleMatrix />,
}
function RoleMatrix() {
  return (
    <Card className="mb-5 overflow-hidden"><CardHeader title="Role permissions" subtitle="What each role can open" icon={<ShieldCheck size={18} />} /><div className="table-wrap"><table className="tbl"><thead><tr><th>Role</th>{MODS.map(([, l]) => <th key={l} className="text-center !px-2 !text-[10px]">{l}</th>)}</tr></thead><tbody>{ROLES.map((r) => <tr key={r}><td><p className="font-semibold text-[13px]">{r}</p><p className="text-[11px] text-muted max-w-[200px]">{ROLE_BLURB[r]}</p></td>{MODS.map(([m]) => <td key={m} className="text-center !px-2">{ROLE_MODULES[r].includes(m) ? <span className="inline-grid place-items-center size-6 rounded-lg bg-emerald-50 text-emerald-600"><Check size={14} /></span> : <span className="text-slate-200">—</span>}</td>)}</tr>)}</tbody></table></div></Card>
  )
}
export const Companies = () => <CrudPage cfg={companies} />
export const UsersPage = () => <CrudPage cfg={users} />
export { cn, motion }
