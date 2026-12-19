import { usePerm } from '../lib/perms'
import { Fragment, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { TrendingUp, ShoppingCart, Boxes, Package, Factory, HardHat, Wallet, FileSpreadsheet, Banknote, BarChart3, LayoutDashboard, Settings, Lock, AlertTriangle, Building2, Check, Database, Download, FileJson, HardDrive, History, ShieldCheck, Trash2, Upload, Users } from 'lucide-react'
import { db, COLLECTIONS, toast, confirmDialog, getSession, setSession } from '../lib/store'
import { useApp, ROLES, ROLE_BLURB } from '../lib/domain'
import { ACTIONS, PERM_MODULES, effective, isCustom, resetRole, setPerm } from '../lib/perms'
import { Link } from 'react-router-dom'
import { cn, download, fmtDateTime, num } from '../lib/utils'
import { Avatar, Badge, Button, Card, CardHeader, Empty, Modal, PageHeader, Progress, StatCard } from '../components/ui'
import { CrudPage, type CrudConfig } from '../components/Crud'

const GLOBAL_COLS = ['settings', 'locations', 'categories', 'items', 'departments']
const MODS: [string, string][] = [['dash', 'Dashboards'], ['crm', 'CRM & Sales'], ['purchase', 'Purchase'], ['inventory', 'Inventory'], ['fab', 'Fabrication'], ['project', 'Projects'], ['studio', 'Report Studio'], ['siteexp', 'Site Expenses'], ['accounts', 'Accounting'], ['hr', 'HR & Payroll'], ['reports', 'Reports'], ['settings', 'Settings'], ['mobile', 'Mobile app']]
const storageUsed = () => { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith('nexora')) n += (localStorage.getItem(k) || '').length * 2 } return n }
const fmtKB = (n: number) => (n > 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.round(n / 1024) + ' KB')

export function BackupRestore() {
  const app = useApp(); const perm = usePerm('settings'); const fileRef = useRef<HTMLInputElement>(null); const [pending, setPending] = useState<any>(null)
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
        <Card className="p-6"><div className="size-12 rounded-2xl bg-brand-50 text-brand-600 grid place-items-center mb-4"><Upload size={24} /></div><h3 className="font-display font-bold text-lg">Restore from backup</h3><p className="text-sm text-muted mt-1.5 mb-5">Import a backup JSON. You will see what it contains and must confirm before anything is replaced.</p>{perm.e ? <Button variant="outline" icon={<Upload size={16} />} onClick={() => fileRef.current?.click()}>Choose backup file</Button> : <p className="text-xs font-semibold text-amber-700">Restore needs Edit permission on Settings.</p>}<input ref={fileRef} type="file" hidden accept=".json,application/json" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} /></Card>
        <Card className="p-6"><div className="size-12 rounded-2xl bg-gold-100 text-gold-600 grid place-items-center mb-4"><Building2 size={24} /></div><h3 className="font-display font-bold text-lg">Company-wise data</h3><p className="text-sm text-muted mt-1.5 mb-4">Download the data of a single company.</p><div className="space-y-2">{app.allowed.map((c) => <button key={c.id} onClick={() => exportCompany(c.id)} className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-line hover:border-brand-300 hover:bg-brand-50/50 text-sm font-semibold transition"><span>{c.name}</span><Download size={15} className="text-slate-400" /></button>)}</div></Card>
      </div>
      <div className="grid xl:grid-cols-3 gap-5 mt-5">
        <Card className="xl:col-span-2"><CardHeader title="Backup history" subtitle="Exports, restores and erase actions" icon={<History size={18} />} /><div className="table-wrap"><table className="tbl"><thead><tr><th>When</th><th>Action</th><th>Details</th><th>By</th><th className="text-right">Size</th></tr></thead><tbody>{hist.map((h) => <tr key={h.id}><td>{fmtDateTime(h.createdAt)}</td><td><Badge tone={/Restore/.test(h.kind) ? 'violet' : /Erase/.test(h.kind) ? 'red' : 'green'}>{h.kind}</Badge></td><td className="text-slate-600 max-w-[260px] truncate">{h.name}{h.note ? ' · ' + h.note : ''}</td><td>{h.by}</td><td className="text-right tabular-nums">{h.size ? fmtKB(h.size) : '—'}</td></tr>)}</tbody></table>{!hist.length && <Empty title="No backups yet" hint="Download your first full backup today." />}</div></Card>
        <Card><CardHeader title="Storage" icon={<HardDrive size={18} />} /><div className="px-5 pb-5"><div className="flex justify-between text-sm mb-2"><span>{fmtKB(used)} used</span><span className="text-muted">~5 MB browser limit</span></div><Progress value={(used / 5242880) * 100} tone={used > 4e6 ? 'red' : used > 3e6 ? 'gold' : 'brand'} /><p className="text-xs text-muted mt-3 leading-relaxed">Photos are compressed automatically. Download a backup regularly and clear old attachments if storage fills up.</p>
          {perm.d && <div className="mt-5 pt-4 border-t border-dashed border-line"><p className="text-xs font-bold uppercase tracking-wider text-rose-600 mb-2">Danger zone</p><Button variant="danger" size="sm" icon={<Trash2 size={15} />} onClick={erase}>Erase all business data</Button></div>}</div></Card>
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
  const app = useApp()
  const lab = (p: any) => (!p.v ? <span className="text-slate-200">—</span> : p.a && p.e && p.d ? <Badge tone="green" dot={false}>Full</Badge> : p.a || p.e || p.d ? <Badge tone="amber" dot={false}>{[p.a && 'Add', p.e && 'Edit', p.d && 'Del'].filter(Boolean).join('·')}</Badge> : <Badge tone="slate" dot={false}>View</Badge>)
  return (
    <Card className="mb-5 overflow-hidden"><CardHeader title="What each role can do" subtitle="Full = view, add, edit and delete · change these in Roles & Permissions" icon={<ShieldCheck size={18} />} action={<Link to="/common/roles" className="text-sm font-semibold text-brand-600">Edit permissions</Link>} /><div className="table-wrap"><table className="tbl"><thead><tr><th>Role</th>{PERM_MODULES.map((m) => <th key={m.key} className="text-center !px-2 !text-[10px]">{m.label}</th>)}</tr></thead><tbody>{ROLES.filter((r) => r !== 'Site Engineer').map((r) => <tr key={r}><td><p className="font-semibold text-[13px]">{r}</p></td>{PERM_MODULES.map((m) => <td key={m.key} className="text-center !px-2">{lab(effective(r, m.key))}</td>)}</tr>)}<tr><td><p className="font-semibold text-[13px]">Site Engineer</p><p className="text-[11px] text-muted">Mobile app only</p></td><td colSpan={PERM_MODULES.length} className="text-center text-xs text-muted">Daily work entry, expenses, attendance and own entries</td></tr></tbody></table></div></Card>
  )
}
const MOD_ICON: Record<string, any> = { crm: TrendingUp, purchase: ShoppingCart, inventory: Boxes, catalog: Package, fab: Factory, project: HardHat, siteexp: Wallet, studio: FileSpreadsheet, accounts: Banknote, hr: Users, reports: BarChart3, dash: LayoutDashboard, settings: Settings }
const LEVELS = [
  { id: 'none', label: 'No access', sub: 'Hidden from menu', on: 'bg-slate-600 text-white', p: { v: false, a: false, e: false, d: false } },
  { id: 'view', label: 'View only', sub: 'Can look, not change', on: 'bg-sky-500 text-white', p: { v: true, a: false, e: false, d: false } },
  { id: 'edit', label: 'Add & edit', sub: 'Cannot delete', on: 'bg-brand-600 text-white', p: { v: true, a: true, e: true, d: false } },
  { id: 'full', label: 'Full control', sub: 'Including delete', on: 'bg-emerald-500 text-white', p: { v: true, a: true, e: true, d: true } },
] as const
const levelOf = (p: any) => (!p.v ? 'none' : p.a && p.e && p.d ? 'full' : p.a && p.e && !p.d ? 'edit' : !p.a && !p.e && !p.d ? 'view' : 'custom')
export function RolesPermissions() {
  const app = useApp(); const isSuper = app.role === 'Super Admin'; const [role, setRole] = useState<string>('Project Manager'); const [adv, setAdv] = useState(false)
  const roles = ROLES.filter((r) => r !== 'Site Engineer')
  const locked = role === 'Super Admin'; const editable = isSuper && !locked
  const setLevel = (m: string, id: string) => { if (!editable) return; setPerm(role, m, { ...LEVELS.find((l) => l.id === id)!.p }) }
  const toggle = (m: string, k: 'v' | 'a' | 'e' | 'd') => { if (!editable) return; const p = { ...effective(role, m) }; p[k] = !p[k]; if (k === 'v' && !p.v) { p.a = p.e = p.d = false } setPerm(role, m, p) }
  const custom = (r: string) => PERM_MODULES.filter((m) => isCustom(r, m.key)).length
  const counts = { full: 0, edit: 0, view: 0, none: 0 } as Record<string, number>
  PERM_MODULES.forEach((m) => { const l = levelOf(effective(role, m.key)); counts[l === 'custom' ? 'edit' : l]++ })
  const areas = ['Trading', 'Fabrication', 'Projects', 'Common'] as const
  const areaName: Record<string, string> = { Trading: 'Trading Management', Fabrication: 'Fabrication Management', Projects: 'Project Management', Common: 'Common Management' }
  return (
    <div className="max-w-5xl">
      <PageHeader title="Roles & Permissions" icon={<ShieldCheck size={22} />} subtitle="Choose a role, then choose what it can do in each area" actions={editable && custom(role) > 0 ? <Button variant="outline" onClick={() => { resetRole(role); toast.success(`${role} reset to default permissions`) }}>Reset to default</Button> : undefined} />
      {!isSuper && <div className="flex items-center gap-2.5 rounded-2xl px-4 py-3 mb-5 text-sm border bg-amber-50/70 border-amber-200 text-amber-800"><Lock size={16} />Only the Super Admin can change permissions. You can view them here.</div>}

      {/* step 1 */}
      <div className="flex items-center gap-3 mb-3"><span className="size-7 rounded-full bg-navy-900 text-white grid place-items-center text-sm font-bold">1</span><h2 className="font-display font-bold text-lg">Choose a role</h2></div>
      <div className="flex flex-wrap gap-2.5 mb-8">{roles.map((r) => (
        <button key={r} onClick={() => setRole(r)} className={cn('px-4 py-2.5 rounded-2xl border-2 text-left transition-all', r === role ? 'border-brand-500 bg-brand-50 shadow-soft' : 'border-line bg-white hover:border-brand-200')}>
          <p className={cn('text-[13.5px] font-bold', r === role ? 'text-brand-700' : 'text-ink')}>{r}</p><p className="text-[11px] text-muted">{app.d.users.filter((u) => u.role === r).length} user(s){custom(r) > 0 ? ' · customised' : ''}</p>
        </button>))}</div>

      {/* step 2 */}
      <div className="flex items-center gap-3 mb-3"><span className="size-7 rounded-full bg-navy-900 text-white grid place-items-center text-sm font-bold">2</span><h2 className="font-display font-bold text-lg">What can <span className="text-brand-600">{role}</span> do?</h2></div>
      <p className="text-sm text-muted mb-4 -mt-1">{ROLE_BLURB[role]}</p>
      <Card className="p-4 mb-5 flex flex-wrap items-center gap-x-6 gap-y-2.5">
        <span className="text-sm font-semibold text-slate-600">Summary:</span>
        {LEVELS.slice().reverse().map((l) => <span key={l.id} className="flex items-center gap-2 text-sm"><span className={cn('size-3 rounded-full', l.on.split(' ')[0])} /><b>{counts[l.id]}</b><span className="text-slate-500">{l.label.toLowerCase()}</span></span>)}
        <label className="ml-auto flex items-center gap-2 text-xs font-semibold text-slate-500 cursor-pointer"><input type="checkbox" className="accent-brand-600" checked={adv} onChange={(e) => setAdv(e.target.checked)} />Fine-tune (advanced)</label>
      </Card>
      {locked && <div className="flex items-center gap-2.5 rounded-2xl px-4 py-3 mb-5 text-sm border bg-gold-100 border-gold-400/40 text-gold-600"><Lock size={16} />Super Admin always has full control of everything and cannot be changed.</div>}

      <div className="space-y-6">{areas.map((area) => (
        <div key={area}>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-2.5 px-1">{areaName[area]}</p>
          <Card className="divide-y divide-line overflow-hidden">
            {PERM_MODULES.filter((m) => m.area === area).map((m) => { const p = effective(role, m.key); const lvl = levelOf(p); const Icon = MOD_ICON[m.key] || Settings; return (
              <div key={m.key} className="p-4 flex flex-wrap items-center gap-x-5 gap-y-3">
                <div className="flex items-center gap-3 min-w-[260px] flex-1"><span className="size-10 rounded-xl bg-slate-100 text-slate-600 grid place-items-center shrink-0"><Icon size={19} /></span><div className="min-w-0"><p className="font-semibold text-[14px] flex items-center gap-2">{m.label}{isCustom(role, m.key) && <Badge tone="violet" dot={false}>Changed</Badge>}</p><p className="text-xs text-muted">{m.desc}</p></div></div>
                <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-0.5">{LEVELS.map((l) => (
                  <button key={l.id} disabled={!editable} onClick={() => setLevel(m.key, l.id)} title={l.sub} className={cn('px-3 py-2 rounded-lg text-[12.5px] font-semibold transition-all whitespace-nowrap', lvl === l.id ? l.on + ' shadow-sm' : 'text-slate-500', editable && lvl !== l.id && 'hover:bg-white hover:text-ink', !editable && lvl !== l.id && 'opacity-60')}>{l.label}</button>))}</div>
                {adv && <div className="basis-full flex flex-wrap gap-4 pl-[52px] text-[12.5px]">{ACTIONS.map((a) => <label key={a.key} className={cn('flex items-center gap-2', editable ? 'cursor-pointer' : 'opacity-60')}><input type="checkbox" disabled={!editable} checked={p[a.key]} onChange={() => toggle(m.key, a.key)} className={a.key === 'd' ? 'accent-rose-500' : 'accent-brand-600'} /><span><b>{a.label}</b> <span className="text-muted">— {a.hint}</span></span></label>)}{lvl === 'custom' && <Badge tone="violet" dot={false}>Custom combination</Badge>}</div>}
              </div>) })}
          </Card>
        </div>))}</div>
      <p className="text-xs text-muted mt-5 leading-relaxed">Changes save automatically and apply immediately. “No access” hides the area from that role’s menu. “View only” hides every Add, Edit and Delete button for that area.</p>
    </div>
  )
}
export const Companies = () => <CrudPage cfg={companies} />
export const UsersPage = () => <CrudPage cfg={users} />
export { cn, motion }
