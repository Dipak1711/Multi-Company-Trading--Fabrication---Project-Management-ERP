import { usePerm } from '../lib/perms'
import { Fragment, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, TrendingUp, ShoppingCart, Boxes, Package, Factory, HardHat, Wallet, FileSpreadsheet, Banknote, BarChart3, LayoutDashboard, Settings, Lock, AlertTriangle, Building2, Check, Database, Download, FileJson, HardDrive, History, ShieldCheck, Trash2, Upload, Users } from 'lucide-react'
import { db, COLLECTIONS, toast, confirmDialog, getSession, setSession } from '../lib/store'
import { useApp, ROLES, ROLE_BLURB } from '../lib/domain'
import { ACTIONS, PERM_MODULES, effective, isCustom, resetRole, setPerm } from '../lib/perms'
import { Link } from 'react-router-dom'
import { LISTS, getList, isEdited, listDef, resetList, setList } from '../lib/lists'
import { ListChecks, ArrowUp, ArrowDown, Pencil, Plus, X } from 'lucide-react'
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


const GROUP_STYLE: Record<string, { icon: any; c: string; tint: string }> = {
  'Sales & CRM': { icon: TrendingUp, c: '#059669', tint: 'bg-emerald-100 text-emerald-600' }, Purchase: { icon: ShoppingCart, c: '#D97706', tint: 'bg-amber-100 text-amber-700' }, Inventory: { icon: Boxes, c: '#7C3AED', tint: 'bg-violet-100 text-violet-600' }, Fabrication: { icon: Factory, c: '#EA580C', tint: 'bg-orange-100 text-orange-700' },
  Projects: { icon: HardHat, c: '#0D9488', tint: 'bg-teal-100 text-teal-600' }, 'Site expenses': { icon: Wallet, c: '#E11D48', tint: 'bg-rose-100 text-rose-600' }, Accounts: { icon: Banknote, c: '#2563EB', tint: 'bg-blue-100 text-blue-600' }, HR: { icon: Users, c: '#0284C7', tint: 'bg-sky-100 text-sky-600' },
}
export function DropdownLists() {
  const app = useApp(); const perm = usePerm('settings'); const [key, setKey] = useState(LISTS[0].key); const [openG, setOpenG] = useState<Record<string, boolean>>({ [LISTS[0].group]: true }); const [q, setQ] = useState(''); const [add, setAdd] = useState(''); const [editing, setEditing] = useState<number | null>(null); const [txt, setTxt] = useState('')
  void app.d.dropdowns
  const def = listDef(key); const items = getList(key); const edited = isEdited(key); const canEdit = perm.e
  const locked = (v: string) => def.addOnly ? def.defaults.includes(v) : !!def.locked?.includes(v)
  const groups = [...new Set(LISTS.map((l) => l.group))]
  const save = (arr: string[]) => setList(key, arr)
  const addItem = () => { const v = add.trim(); if (!v) return toast.error('Type the new option first'); if (items.some((i) => i.toLowerCase() === v.toLowerCase())) return toast.error(`"${v}" is already in this list`); save([...items, v]); setAdd(''); toast.success('Option added') }
  const rename = (i: number) => { const v = txt.trim(); if (!v) return toast.error('Name cannot be empty'); if (items.some((x, j) => j !== i && x.toLowerCase() === v.toLowerCase())) return toast.error(`"${v}" already exists`); const arr = [...items]; arr[i] = v; save(arr); setEditing(null); toast.success('Option renamed — existing records keep their old value') }
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= items.length) return; const arr = [...items];[arr[i], arr[j]] = [arr[j], arr[i]]; save(arr) }
  const remove = async (i: number) => { if (items.length <= 1) return toast.error('A dropdown needs at least one option'); if (!(await confirmDialog({ title: `Delete "${items[i]}"?`, message: 'It will no longer appear in the dropdown. Existing records that already use it are not changed.', confirmText: 'Delete', danger: true }))) return; save(items.filter((_, j) => j !== i)); toast.success('Option deleted') }
  const reset = async () => { if (!(await confirmDialog({ title: `Reset "${def.label}"?`, message: 'The list returns to its original options. Any options you added will be removed from the dropdown.', confirmText: 'Reset list' }))) return; resetList(key); toast.success('List reset to default') }
  return (
    <div className="max-w-6xl">
      <PageHeader title="Dropdown Lists" icon={<ListChecks size={22} />} subtitle="Add, rename, reorder or delete the options that appear in dropdowns across the app" />
      {!canEdit && <div className="flex items-center gap-2.5 rounded-2xl px-4 py-3 mb-5 text-sm border bg-amber-50/70 border-amber-200 text-amber-800"><Lock size={16} />You can view these lists but only users with Settings edit permission can change them.</div>}
      <div className="grid lg:grid-cols-[300px_1fr] gap-5 items-start">
        <Card className="overflow-hidden lg:sticky lg:top-0">
          <div className="p-3 border-b border-line"><input className="input !py-2.5 !text-[13px] bg-slate-50 border-transparent focus:bg-white" placeholder="Search dropdowns…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="max-h-[600px] overflow-y-auto thin-scroll p-3 space-y-2.5">{groups.map((g) => { const all = LISTS.filter((l) => l.group === g); const ls = all.filter((l) => !q || l.label.toLowerCase().includes(q.toLowerCase()) || l.used.toLowerCase().includes(q.toLowerCase())); if (!ls.length) return null; const isOpen = !!q || openG[g]; const hasSel = ls.some((l) => l.key === key); const st = GROUP_STYLE[g] || { icon: ListChecks, c: '#475569', tint: 'bg-slate-100 text-slate-600' }; const GI = st.icon; return (
            <div key={g} className={cn('rounded-2xl border border-line overflow-hidden transition-shadow', isOpen ? 'bg-white shadow-soft' : 'bg-white/70 hover:bg-white')} style={{ borderColor: isOpen || hasSel ? st.c + '55' : undefined }}>
              <button onClick={() => setOpenG((o) => ({ ...o, [g]: !o[g] }))} className="w-full flex items-center gap-3 px-3.5 py-3 text-left transition" style={isOpen ? { background: st.c + '0f' } : undefined}>
                <span className={cn('size-10 rounded-xl grid place-items-center shrink-0', st.tint)}><GI size={19} /></span>
                <span className="flex-1 min-w-0"><span className="block text-[14px] font-bold text-ink leading-tight">{g}</span><span className="block text-[11.5px] text-muted mt-0.5">{all.length} dropdown{all.length > 1 ? 's' : ''}</span></span>
                {hasSel && !isOpen && <span className="size-2 rounded-full" style={{ background: st.c }} />}
                <span className={cn('size-7 rounded-full grid place-items-center transition-colors', isOpen ? 'text-white' : 'bg-slate-100 text-slate-500')} style={isOpen ? { background: st.c } : undefined}><ChevronDown size={15} className={cn('transition-transform duration-300', isOpen && 'rotate-180')} /></span>
              </button>
              <AnimatePresence initial={false}>{isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                  <div className="p-2 pt-1.5 space-y-1 border-t border-line/70">{ls.map((l) => { const on = l.key === key; return (
                    <button key={l.key} onClick={() => { setKey(l.key); setEditing(null); setAdd('') }} className={cn('w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all', on ? 'text-white' : 'text-slate-700 hover:bg-slate-50')} style={on ? { background: `linear-gradient(100deg, ${st.c}, ${st.c}cc)`, boxShadow: `0 8px 18px -8px ${st.c}` } : undefined}>
                      <span className={cn('size-8 rounded-lg grid place-items-center shrink-0', on ? 'bg-white/25 text-white' : st.tint)}><ListChecks size={15} /></span>
                      <span className="flex-1 min-w-0"><span className={cn('block text-[13px] truncate', on ? 'font-bold' : 'font-semibold')}>{l.label}</span></span>
                      {isEdited(l.key) && <span className={cn('size-1.5 rounded-full shrink-0', on ? 'bg-white' : 'bg-violet-500')} title="Customised" />}
                      <span className={cn('min-w-6 h-6 px-1.5 rounded-full grid place-items-center text-[11px] font-bold shrink-0 border', on ? 'bg-white/25 border-white/30 text-white' : 'bg-white border-slate-200 text-slate-600')}>{getList(l.key).length}</span>
                    </button>) })}</div>
                </motion.div>)}</AnimatePresence>
            </div>) })}</div>
        </Card>
        <Card className="overflow-hidden">
          <div className="px-6 py-5 border-b border-line flex flex-wrap items-start gap-3"><div className="flex-1 min-w-0"><h2 className="font-display font-bold text-[19px]">{def.label}</h2><p className="text-xs text-muted mt-1">Used in: <b className="text-slate-600">{def.used}</b></p>{def.note && <p className="text-xs text-amber-700 mt-2 flex items-start gap-1.5"><Lock size={12} className="mt-0.5 shrink-0" />{def.note}</p>}</div>{edited && <Badge tone="violet" dot={false}>Customised</Badge>}{canEdit && edited && <Button variant="outline" size="sm" onClick={reset}>Reset to default</Button>}</div>
          <div className="p-5 space-y-2">
            {items.map((it, i) => (
              <div key={it + i} className="group flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 hover:border-brand-200 transition">
                <span className="size-6 rounded-md bg-slate-100 text-[11px] font-bold text-slate-500 grid place-items-center shrink-0">{i + 1}</span>
                {editing === i ? <input autoFocus className="input !py-1.5 flex-1" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') rename(i); if (e.key === 'Escape') setEditing(null) }} /> : <span className="flex-1 text-[14px] font-medium truncate">{it}</span>}
                {locked(it) && <span title="Built-in option used by calculations" className="text-slate-400"><Lock size={14} /></span>}
                {canEdit && (editing === i ? <><Button size="sm" onClick={() => rename(i)}>Save</Button><Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button></> : <div className="flex items-center gap-1">
                  <button disabled={i === 0} onClick={() => move(i, -1)} title="Move up" className="size-8 rounded-lg grid place-items-center text-slate-400 hover:bg-slate-100 disabled:opacity-25"><ArrowUp size={15} /></button>
                  <button disabled={i === items.length - 1} onClick={() => move(i, 1)} title="Move down" className="size-8 rounded-lg grid place-items-center text-slate-400 hover:bg-slate-100 disabled:opacity-25"><ArrowDown size={15} /></button>
                  {!locked(it) && <><button onClick={() => { setEditing(i); setTxt(it) }} title="Rename" className="size-8 rounded-lg grid place-items-center bg-brand-50 text-brand-600 hover:bg-brand-100"><Pencil size={14} /></button><button onClick={() => remove(i)} title="Delete" className="size-8 rounded-lg grid place-items-center bg-rose-50 text-rose-500 hover:bg-rose-100"><Trash2 size={14} /></button></>}
                </div>)}
              </div>))}
            {canEdit && <div className="flex gap-2 pt-3 mt-2 border-t border-dashed border-line"><input className="input flex-1" placeholder={`Add a new option to “${def.label}”…`} value={add} onChange={(e) => setAdd(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addItem()} /><Button icon={<Plus size={16} />} onClick={addItem}>Add option</Button></div>}
          </div>
          <div className="px-6 py-3.5 bg-slate-50/80 border-t border-line text-xs text-muted">Changes apply immediately to forms and filters. Renaming or deleting an option does not change records that already use it.</div>
        </Card>
      </div>
    </div>
  )
}

const companies: CrudConfig = {
  col: 'companies', sections: [{ title: 'Company', desc: 'Name and type', keys: ['name', 'short', 'type'] }, { title: 'Tax registration', desc: '', keys: ['gstin', 'pan'] }, { title: 'Contact & address', desc: '', keys: ['phone', 'email', 'city', 'state', 'address'] }], title: 'Companies', singular: 'Company', subtitle: 'Group companies run from this workspace', icon: <Building2 size={22} />, scoped: false,
  fields: [{ key: 'name', label: 'Company name', required: true }, { key: 'short', label: 'Short code (2–3 letters)', required: true }, { key: 'type', label: 'Business type', placeholder: 'e.g. Trading & Fabrication' }, { key: 'gstin', label: 'GSTIN' }, { key: 'pan', label: 'PAN' }, { key: 'phone', label: 'Phone', type: 'tel' }, { key: 'email', label: 'Email', type: 'email' }, { key: 'city', label: 'City' }, { key: 'state', label: 'State' }, { key: 'address', label: 'Address', type: 'textarea', span: 2 }],
  beforeSave: (r) => ({ ...r, short: String(r.short).toUpperCase().slice(0, 3) }),
  afterSave: (r, prev) => { if (!prev) { db.insertMany('banks', [{ id: 'bk_' + r.id, companyId: r.id, name: 'Primary Bank Account', type: 'Bank', opening: 0 }, { id: 'cash_' + r.id, companyId: r.id, name: 'Cash in Hand', type: 'Cash', opening: 0 }]) } },
  columns: [{ key: 'name', label: 'Company', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-xs text-muted">{r.type}</p></div> }, { key: 'short', label: 'Code', type: 'badge' }, { key: 'gstin', label: 'GSTIN', className: 'font-mono text-xs' }, { key: 'city', label: 'City' }, { key: 'phone', label: 'Phone' }],
  canDelete: (r) => (['invoices', 'bills', 'stockMoves', 'projects', 'employees'].some((c) => db.all(c).some((x) => x.companyId === r.id)) ? 'This company has transactions and cannot be deleted. You can rename it instead.' : true),
}
const users: CrudConfig = {
  col: 'users', sections: [{ title: 'User account', desc: 'Sign-in details', keys: ['name', 'username', 'password', 'title'] }, { title: 'Role & access', desc: 'What they can do and where', keys: ['role', 'access', 'employeeId'] }], title: 'Users & Roles', singular: 'User', subtitle: 'Who can sign in, with which role and for which companies', icon: <Users size={22} />, scoped: false,
  fields: [{ key: 'name', label: 'Full name', required: true }, { key: 'username', label: 'Username', required: true }, { key: 'password', label: 'Password', required: true, type: 'text' }, { key: 'role', label: 'Role', type: 'select', required: true, options: [...ROLES] }, { key: 'title', label: 'Job title' }, { key: 'access', label: 'Company access', type: 'select', required: true, options: [{ value: '*', label: 'All companies' }, ...db.all('companies').map((c) => ({ value: c.id, label: c.name }))] }, { key: 'employeeId', label: 'Linked employee (for site staff)', type: 'ref', ref: { col: 'employees', scoped: false } }],
  toForm: (r) => ({ ...r, access: r.companyIds?.includes('*') ? '*' : r.companyIds?.[0] }),
  beforeSave: (r, prev) => { if (db.all('users').some((u) => u.username === r.username && u.id !== prev?.id)) return 'That username is already taken.'; const { access, ...rest } = r; return { ...rest, companyIds: prev?.companyIds && !prev.companyIds.includes('*') && prev.companyIds.length > 1 && access === prev.companyIds[0] ? prev.companyIds : [access] } },
  columns: [{ key: 'name', label: 'User', render: (r) => <div className="flex items-center gap-3"><Avatar name={r.name} size={34} /><div><p className="font-semibold">{r.name}</p><p className="text-xs text-muted">@{r.username}</p></div></div>, value: (r) => r.name }, { key: 'role', label: 'Role', type: 'badge' }, { key: 'companies', label: 'Companies', value: (r) => (r.companyIds?.includes('*') ? 'All' : r.companyIds?.map((c: string) => db.get('companies', c)?.short).join(', ')), render: (r) => (r.companyIds?.includes('*') ? <Badge tone="gold">All companies</Badge> : <span className="text-sm">{r.companyIds?.map((c: string) => db.get('companies', c)?.short).join(', ')}</span>) }, { key: 'title', label: 'Title' }],
  filters: [{ key: 'role', label: 'Role', options: [...ROLES] }],
  canDelete: (r) => (r.id === getSession().userId ? 'You cannot delete the account you are signed in with.' : true),
  extra: <RoleHint />,
}
function RoleHint() {
  return <Link to="/common/roles" className="flex items-center gap-3 rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3 mb-5 text-sm hover:bg-brand-50 transition"><ShieldCheck size={18} className="text-brand-600 shrink-0" /><span className="flex-1 text-slate-600">Each user's <b>role</b> decides what they can see and do. To change what a role is allowed to do, open <b className="text-brand-700">Roles &amp; Permissions</b>.</span><span className="font-semibold text-brand-700 whitespace-nowrap">Open →</span></Link>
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
                <div className="grid grid-cols-4 sm:inline-flex w-full sm:w-auto rounded-xl bg-slate-100 p-1 gap-0.5">{LEVELS.map((l) => (
                  <button key={l.id} disabled={!editable} onClick={() => setLevel(m.key, l.id)} title={l.sub} className={cn('px-1 sm:px-3 py-2 rounded-lg text-[11.5px] sm:text-[12.5px] leading-tight font-semibold transition-all sm:whitespace-nowrap', lvl === l.id ? l.on + ' shadow-sm' : 'text-slate-500', editable && lvl !== l.id && 'hover:bg-white hover:text-ink', !editable && lvl !== l.id && 'opacity-60')}>{l.label}</button>))}</div>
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
