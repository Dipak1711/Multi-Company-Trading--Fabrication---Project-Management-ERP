import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AlertTriangle, ArrowLeftRight, ArrowRight, Banknote, Boxes, Building2, ClipboardCheck, Factory, FileText, HardHat, IndianRupee, Layers, PackageCheck, Plus, Receipt, Ruler, ShoppingCart, TrendingUp, Truck, Users, Wallet, Wrench } from 'lucide-react'
import { useApp, projectStats, lowStock, stockByItem, runningReports, woStats, payState } from '../lib/domain'
import { ledger, monthly, ageing, outstandingBy, partyOf } from '../lib/finance'
import { db } from '../lib/store'
import { fmtDate, groupBy, lastMonths, money, moneyShort, monthLabel, num, sum, today, daysAgo } from '../lib/utils'
import { Badge, Button, Card, CardHeader, Empty, PageHeader, Progress, Reveal, StatCard } from '../components/ui'
import { AreaTrend, Bars, BarLine, Donut, Legends, PALETTE } from '../components/charts'
import { coColor } from '../layout/Shell'
import { go } from '../router'
import { setSession } from '../lib/store'

const Grid = ({ children, cols = 4 }: { children: ReactNode; cols?: number }) => <div className={`grid grid-cols-2 ${cols === 4 ? 'xl:grid-cols-4' : cols === 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-4'} gap-4`}>{children}</div>
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }
const ml = (rows: any[]) => rows.map((r) => ({ ...r, name: monthLabel(r.month) }))

function Hero({ title, value, caption, actions, chips }: { title: string; value: string; caption: string; actions?: ReactNode; chips?: { label: string; value: string }[] }) {
  const app = useApp()
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="relative overflow-hidden rounded-[28px] p-7 sm:p-9 mb-6 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 text-white shadow-[0_24px_60px_-24px_rgba(11,27,58,.8)]">
      <div className="absolute -right-20 -top-24 size-80 rounded-full bg-brand-500/30 blur-3xl" style={{ animation: 'drift 14s ease-in-out infinite' }} /><div className="absolute right-40 -bottom-24 size-72 rounded-full bg-gold-500/20 blur-3xl" />
      <div className="absolute inset-0 opacity-[.06]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '22px 22px' }} />
      <div className="relative flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-gold-400 text-sm font-semibold">{greeting()}, {app.user?.name.split(' ')[0]}</p>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl mt-1">{title}</h1>
          <p className="text-white/55 text-sm mt-1.5">{caption}</p>
          <p className="font-display font-extrabold text-4xl sm:text-5xl mt-5 tracking-tight">{value}</p>
          {chips && <div className="flex flex-wrap gap-2.5 mt-5">{chips.map((c) => <span key={c.label} className="rounded-xl bg-white/10 border border-white/10 backdrop-blur px-3.5 py-2 text-xs"><span className="text-white/55">{c.label}</span> <b className="ml-1.5 text-sm">{c.value}</b></span>)}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
      </div>
    </motion.div>
  )
}
const QA = ({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) => <Link to={to} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-semibold backdrop-blur transition">{icon}{children}</Link>

/* ============================ GROUP ============================ */
export function GroupDashboard() {
  const app = useApp(); const ids = app.allowed.map((c) => c.id)
  const L = useMemo(() => ledger(ids, {}, true), [app.d]); const M = useMemo(() => ml(monthly(ids, 6, true)), [app.d])
  const per = useMemo(() => app.allowed.map((c) => ({ c, l: ledger([c.id], {}, true), proj: db.all('projects').filter((p) => p.companyId === c.id && p.status === 'Active').length })), [app.d])
  const active = db.all('projects').filter((p) => ids.includes(p.companyId!) && p.status === 'Active')
  const produced = sum(db.all('productionEntries').filter((e) => ids.includes(e.companyId!)), (e) => e.producedQty)
  const transfers = db.all('transfers').filter((t) => t.status === 'Completed').sort((a, b) => b.date.localeCompare(a.date))
  const maxRev = Math.max(...per.map((p) => p.l.revenue), 1)
  return (
    <div>
      <Hero title="Group Dashboard" caption={`Consolidated across ${ids.length} companies · intercompany eliminated`} value={moneyShort(L.revenue)} chips={[{ label: 'Net profit', value: moneyShort(L.net) }, { label: 'Cash & bank', value: moneyShort(L.cash) }, { label: 'Active projects', value: String(active.length) }]}
        actions={<><QA to="/trading/inventory/intercompany" icon={<ArrowLeftRight size={16} />}>Intercompany transfer</QA><QA to="/trading/crm/invoices" icon={<Plus size={16} />}>New invoice</QA></>} />
      <Grid>
        <StatCard label="Total Business Revenue" value={L.revenue} format={moneyShort} icon={<IndianRupee size={22} />} sub="Sales + project billing" />
        <StatCard label="Total Purchase" value={L.purchases} format={moneyShort} icon={<ShoppingCart size={22} />} tone="gold" delay={0.05} sub="External suppliers" />
        <StatCard label="Total Sales" value={L.sales} format={moneyShort} icon={<TrendingUp size={22} />} tone="green" delay={0.1} sub="Trading & fabrication" />
        <StatCard label="Total Stock Value" value={L.stock} format={moneyShort} icon={<Boxes size={22} />} tone="teal" delay={0.15} sub="All warehouses" />
        <StatCard label="Active Projects" value={active.length} icon={<HardHat size={22} />} tone="violet" delay={0.2} sub={`${db.all('workOrders').filter((w) => ids.includes(w.companyId!)).length} work orders`} />
        <StatCard label="Fabrication Production" value={produced} format={(n) => num(n) + ' units'} icon={<Factory size={22} />} tone="navy" delay={0.25} sub="Finished units to date" />
        <StatCard label="Outstanding Payments" value={L.receivable} format={moneyShort} icon={<Wallet size={22} />} tone="red" delay={0.3} sub={`Payable ${moneyShort(L.payable)}`} />
        <StatCard label="Total Expenses" value={L.opex} format={moneyShort} icon={<Receipt size={22} />} tone="gold" delay={0.35} sub="Operating + site + payroll" />
      </Grid>
      <div className="grid xl:grid-cols-3 gap-5 mt-6">
        <Reveal className="xl:col-span-2"><Card><CardHeader title="Sales vs Purchases" subtitle="Last 6 months · group total" icon={<TrendingUp size={18} />} /><div className="px-3 pb-4"><AreaTrend data={M} series={[{ key: 'sales', label: 'Sales', color: PALETTE[0] }, { key: 'purchases', label: 'Purchases', color: PALETTE[1] }]} /></div></Card></Reveal>
        <Reveal delay={0.08}><Card className="h-full"><CardHeader title="Revenue by company" subtitle="Share of group revenue" icon={<Building2 size={18} />} />
          <Donut data={per.map((p, i) => ({ name: p.c.name, value: Math.max(1, p.l.revenue), color: coColor(app, p.c.id) }))} center={{ label: 'Group revenue', value: moneyShort(L.revenue) }} /><div className="px-5 pb-5"><Legends data={per.map((p) => ({ name: p.c.short, value: 0, color: coColor(app, p.c.id) }))} /></div></Card></Reveal>
      </div>
      <Reveal className="mt-5"><Card><CardHeader title="Company-wise performance" subtitle="Click a company to open its dashboard" icon={<Layers size={18} />} />
        <div className="table-wrap"><table className="tbl"><thead><tr><th>Company</th><th className="text-right">Revenue</th><th className="text-right">Purchases</th><th className="text-right">Stock value</th><th className="text-right">Outstanding</th><th className="text-right">Net profit</th><th>Active projects</th><th className="w-48">Revenue share</th></tr></thead>
          <tbody>{per.map(({ c, l, proj }) => (
            <tr key={c.id} className="cursor-pointer" onClick={() => setSession({ companyId: c.id })}>
              <td><div className="flex items-center gap-3"><span className="size-9 rounded-xl grid place-items-center text-white text-[11px] font-extrabold" style={{ background: coColor(app, c.id) }}>{c.short}</span><div><p className="font-semibold">{c.name}</p><p className="text-xs text-muted">{c.type}</p></div></div></td>
              <td className="text-right font-semibold tabular-nums">{money(l.revenue)}</td><td className="text-right tabular-nums">{money(l.purchases)}</td><td className="text-right tabular-nums">{money(l.stock)}</td><td className="text-right tabular-nums">{money(l.receivable)}</td>
              <td className={`text-right font-bold tabular-nums ${l.net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{money(l.net)}</td><td><Badge tone={proj ? 'blue' : 'slate'}>{proj}</Badge></td>
              <td><Progress value={(l.revenue / maxRev) * 100} tone="brand" /></td>
            </tr>))}</tbody></table></div>
      </Card></Reveal>
      <div className="grid xl:grid-cols-3 gap-5 mt-5">
        <Reveal className="xl:col-span-2"><Card><CardHeader title="Active project progress" subtitle="Pipeline laid vs contracted" icon={<HardHat size={18} />} action={<Link to="/projects/master" className="text-sm font-semibold text-brand-600 flex items-center gap-1">All projects <ArrowRight size={14} /></Link>} />
          <div className="px-5 pb-5 space-y-4">{active.slice(0, 6).map((p) => { const s = projectStats(p); return (
            <Link key={p.id} to={`/projects/master/${p.id}`} className="block group"><div className="flex items-center justify-between mb-1.5"><p className="text-sm font-semibold group-hover:text-brand-700 transition">{p.name}</p><span className="text-xs text-muted">{num(s.done)} / {num(s.qty)} m · <b className="text-ink">{s.pct}%</b></span></div><Progress value={s.pct} /></Link>) })}</div></Card></Reveal>
        <Reveal delay={0.08}><Card className="h-full"><CardHeader title="Intercompany activity" subtitle="Linked stock transfers" icon={<ArrowLeftRight size={18} />} action={<Link to="/trading/inventory/intercompany" className="text-sm font-semibold text-brand-600">View</Link>} />
          <div className="px-5 pb-5 space-y-3">{transfers.slice(0, 4).map((t) => (<div key={t.id} className="p-3.5 rounded-2xl bg-slate-50/80 border border-line"><div className="flex items-center gap-2 text-[13px] font-semibold"><span>{db.get('companies', t.fromCompanyId)?.short}</span><ArrowRight size={14} className="text-brand-500" /><span>{db.get('companies', t.toCompanyId)?.short}</span><span className="ml-auto font-display">{money(t.qty * t.rate)}</span></div><p className="text-xs text-muted mt-1 truncate">{t.qty} × {db.get('items', t.itemId)?.name}</p></div>))}{!transfers.length && <Empty title="No transfers yet" />}</div></Card></Reveal>
      </div>
    </div>
  )
}

/* ============================ TRADING ============================ */
export function TradingDashboard() {
  const app = useApp(); const ids = app.isAll ? app.allowed.map((c) => c.id) : [app.cid]
  const L = useMemo(() => ledger(ids), [app.d, app.cid]); const M = useMemo(() => ml(monthly(ids, 6)), [app.d, app.cid])
  const invs = db.all('invoices').filter((i) => ids.includes(i.companyId!)); const bills = db.all('bills').filter((i) => ids.includes(i.companyId!))
  const top = outstandingBy(invs).slice(0, 6); const ag = ageing(invs)
  const sb = stockByItem(db.all('stockMoves').filter((m) => ids.includes(m.companyId!)))
  const catVal = Object.entries(groupBy(db.all('items'), (i) => i.categoryId)).map(([k, its]) => ({ name: db.get('categories', k)?.name || '—', value: Math.round(sum(its, (i) => (sb[i.id] || 0) * i.purchaseRate)) })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value)
  const received = db.all('transfers').filter((t) => ids.includes(t.toCompanyId) && t.status === 'Completed')
  const margin = L.revenue ? Math.round((L.gross / L.revenue) * 1000) / 10 : 0
  const nav = useNavigate()
  return (
    <div>
      <PageHeader title="Trading Dashboard" subtitle={`${app.isAll ? 'All companies' : app.company?.name} · sales, purchases and stock`} actions={<><Button variant="outline" icon={<ShoppingCart size={16} />} onClick={() => nav('/trading/purchase/orders')}>New PO</Button><Button icon={<Plus size={16} />} onClick={() => nav('/trading/crm/invoices')}>New invoice</Button></>} />
      <Grid>
        <StatCard label="Sales" value={L.revenue} format={moneyShort} icon={<TrendingUp size={22} />} sub={`${invs.length} invoices`} />
        <StatCard label="Purchases" value={L.purchases} format={moneyShort} icon={<ShoppingCart size={22} />} tone="gold" delay={0.05} sub={`${bills.length} bills`} />
        <StatCard label="Inventory Value" value={L.stock} format={moneyShort} icon={<Boxes size={22} />} tone="teal" delay={0.1} sub={`${lowStock(app.isAll ? 'all' : app.cid).length} low-stock alerts`} />
        <StatCard label="Gross Profitability" value={margin} format={(n) => n.toFixed(1) + '%'} icon={<Banknote size={22} />} tone="green" delay={0.15} sub={`Gross profit ${moneyShort(L.gross)}`} />
        <StatCard label="Customer Outstanding" value={L.receivable} format={moneyShort} icon={<Wallet size={22} />} tone="red" delay={0.2} sub="Receivable" />
        <StatCard label="Supplier Outstanding" value={L.payable} format={moneyShort} icon={<Truck size={22} />} tone="violet" delay={0.25} sub="Payable" />
        <StatCard label="Stock Items" value={db.all('items').filter((i) => (sb[i.id] || 0) > 0).length} icon={<PackageCheck size={22} />} tone="blue" delay={0.3} sub="SKUs in stock" />
        <StatCard label="Intercompany Received" value={sum(received, (t) => t.qty * t.rate)} format={moneyShort} icon={<ArrowLeftRight size={22} />} tone="navy" delay={0.35} sub={`${received.length} transfers in`} />
      </Grid>
      <div className="grid xl:grid-cols-3 gap-5 mt-6">
        <Reveal className="xl:col-span-2"><Card><CardHeader title="Sales, purchases & expenses" subtitle="Monthly trend" icon={<TrendingUp size={18} />} /><div className="px-3 pb-4"><Bars data={M} series={[{ key: 'sales', label: 'Sales' }, { key: 'purchases', label: 'Purchases', color: PALETTE[1] }, { key: 'expenses', label: 'Expenses', color: PALETTE[2] }]} /></div></Card></Reveal>
        <Reveal delay={0.08}><Card className="h-full"><CardHeader title="Stock value by category" icon={<Boxes size={18} />} /><Donut data={catVal.map((c, i) => ({ ...c, color: PALETTE[i % 8] }))} money center={{ label: 'Total stock', value: moneyShort(L.stock) }} /><div className="px-5 pb-5"><Legends data={catVal.slice(0, 6).map((c, i) => ({ ...c, color: PALETTE[i % 8] }))} /></div></Card></Reveal>
      </div>
      <div className="grid xl:grid-cols-3 gap-5 mt-5">
        <Reveal><Card className="h-full"><CardHeader title="Top customer outstanding" icon={<Wallet size={18} />} /><div className="px-3 pb-4"><Bars horizontal data={top.map((t) => ({ name: t.name.slice(0, 14), bal: t.bal }))} series={[{ key: 'bal', label: 'Outstanding', color: PALETTE[0] }]} height={250} /></div></Card></Reveal>
        <Reveal delay={0.06}><Card className="h-full"><CardHeader title="Receivable ageing" icon={<FileText size={18} />} /><div className="px-5 pb-5 space-y-4">{[['Not due', ag.current, 'green'], ['1–30 days', ag.d30, 'gold'], ['31–60 days', ag.d60, 'brand'], ['60+ days', ag.d90, 'red']].map(([l, v, t]: any) => { const tot = ag.current + ag.d30 + ag.d60 + ag.d90 || 1; return <div key={l}><div className="flex justify-between text-sm mb-1.5"><span className="text-slate-600">{l}</span><b>{money(v)}</b></div><Progress value={(v / tot) * 100} tone={t} /></div> })}</div></Card></Reveal>
        <Reveal delay={0.12}><Card className="h-full"><CardHeader title="Intercompany – received stock" subtitle="Material received from group companies" icon={<ArrowLeftRight size={18} />} /><div className="px-5 pb-5 space-y-3">{received.slice(0, 4).map((t) => <div key={t.id} className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-100"><div className="flex items-center justify-between text-sm"><b>{money(t.qty * t.rate)}</b><span className="text-xs text-muted">{fmtDate(t.date)}</span></div><p className="text-xs text-slate-600 mt-1">From <b>{db.get('companies', t.fromCompanyId)?.name}</b></p><p className="text-xs text-muted truncate">{t.qty} × {db.get('items', t.itemId)?.name}</p></div>)}{!received.length && <Empty title="Nothing received" hint="Intercompany transfers received will appear here." />}</div></Card></Reveal>
      </div>
      <Reveal className="mt-5"><Card><CardHeader title="Recent sales invoices" action={<Link to="/trading/crm/invoices" className="text-sm font-semibold text-brand-600">View all</Link>} icon={<Receipt size={18} />} /><div className="table-wrap"><table className="tbl"><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th className="text-right">Amount</th><th>Status</th></tr></thead><tbody>{[...invs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((i) => <tr key={i.id}><td className="font-semibold">{i.no}</td><td>{fmtDate(i.date)}</td><td>{partyOf(i)}</td><td className="text-right font-semibold tabular-nums">{money(i.amount)}</td><td><Badge>{payState(i).label}</Badge></td></tr>)}</tbody></table></div></Card></Reveal>
    </div>
  )
}

/* ============================ FABRICATION ============================ */
export function FabricationDashboard() {
  const app = useApp(); const ids = app.isAll ? app.allowed.map((c) => c.id) : [app.cid]
  const orders = db.all('productionOrders').filter((o) => ids.includes(o.companyId!)); const entries = db.all('productionEntries').filter((e) => ids.includes(e.companyId!))
  const moves = db.all('stockMoves').filter((m) => ids.includes(m.companyId!)); const sb = stockByItem(moves)
  const done = (o: any) => sum(entries.filter((e) => e.orderId === o.id), (e) => e.producedQty)
  const open = orders.filter((o) => o.status !== 'Completed')
  const planned = sum(orders, (o) => o.qty), produced = sum(entries, (e) => e.producedQty)
  const avail = open.map((o) => ({ o, need: Math.max(0, o.qty - done(o)) * o.rawPerUnit, have: sb[o.rawItemId] || 0 }))
  const okOrders = avail.filter((a) => a.have >= a.need).length
  const cost = sum(orders, (o) => { const rawC = sum(entries.filter((e) => e.orderId === o.id), (e) => e.rawConsumed * (db.get('items', o.rawItemId)?.purchaseRate || 0)); return rawC + (o.labourCost || 0) * (done(o) / (o.qty || 1)) + (o.overheadCost || 0) * (done(o) / (o.qty || 1)) })
  const days = Array.from({ length: 14 }, (_, i) => daysAgo(13 - i)).map((d) => ({ name: d.slice(8) + '/' + d.slice(5, 7), produced: sum(entries.filter((e) => e.date === d), (e) => e.producedQty), rejected: sum(entries.filter((e) => e.date === d), (e) => e.rejectQty) }))
  const pipes = db.all('items').filter((i) => i.isPipe); const bySize = Object.entries(groupBy(pipes, (i) => String(i.dia))).map(([dia, its]) => ({ name: dia + ' mm', qty: sum(its, (i) => sb[i.id] || 0), d: +dia })).sort((a, b) => a.d - b.d)
  const statusD = ['Planned', 'In Progress', 'Completed', 'On Hold'].map((s) => ({ name: s, value: orders.filter((o) => o.status === s).length })).filter((x) => x.value)
  return (
    <div>
      <PageHeader title="Fabrication Dashboard" subtitle={`${app.isAll ? 'All companies' : app.company?.name} · production, material & cost`} actions={<><Button variant="outline" onClick={() => go('/fabrication/entries')} icon={<ClipboardCheck size={16} />}>Production entry</Button><Button icon={<Plus size={16} />} onClick={() => go('/fabrication/orders')}>New production order</Button></>} />
      <Grid>
        <StatCard label="Production Orders" value={orders.length} icon={<Factory size={22} />} sub={`${open.length} open`} />
        <StatCard label="Material Availability" value={open.length ? (okOrders / open.length) * 100 : 100} format={(n) => Math.round(n) + '%'} icon={<PackageCheck size={22} />} tone="green" delay={0.05} sub={`${okOrders} of ${open.length} orders fully covered`} />
        <StatCard label="Production Completed" value={produced} format={(n) => num(n) + ' units'} icon={<ClipboardCheck size={22} />} tone="teal" delay={0.1} sub={`of ${num(planned)} planned`} />
        <StatCard label="Pending Production" value={Math.max(0, planned - produced)} format={(n) => num(n) + ' units'} icon={<Wrench size={22} />} tone="gold" delay={0.15} sub="Across open orders" />
        <StatCard label="Raw Material Stock" value={sum(db.all('items').filter((i) => db.get('categories', i.categoryId)?.name !== 'Fabricated Products'), (i) => (sb[i.id] || 0) * i.purchaseRate)} format={moneyShort} icon={<Boxes size={22} />} tone="teal" delay={0.2} sub="Pipes, fittings, consumables" />
        <StatCard label="Pipe Stock" value={sum(pipes, (i) => sb[i.id] || 0)} format={(n) => num(n) + ' pcs'} icon={<Ruler size={22} />} tone="violet" delay={0.25} sub={`${new Set(pipes.map((p) => p.dia)).size} sizes`} />
        <StatCard label="Material Consumed" value={sum(entries, (e) => e.rawConsumed)} format={(n) => num(n) + ' units'} icon={<Layers size={22} />} tone="red" delay={0.3} sub="Raw material used in production" />
        <StatCard label="Finished Goods" value={sum(db.all('items').filter((i) => db.get('categories', i.categoryId)?.name === 'Fabricated Products'), (i) => sb[i.id] || 0)} format={(n) => num(n) + ' units'} icon={<PackageCheck size={22} />} tone="green" delay={0.35} sub="Ready in stock" />
      </Grid>
      <div className="grid xl:grid-cols-3 gap-5 mt-6">
        <Reveal className="xl:col-span-2"><Card><CardHeader title="Daily production" subtitle="Last 14 days · finished vs rejected" icon={<Factory size={18} />} /><div className="px-3 pb-4"><BarLine data={days} bar={{ key: 'produced', label: 'Produced' }} line={{ key: 'rejected', label: 'Rejected', color: '#E5484D' }} /></div></Card></Reveal>
        <Reveal delay={0.08}><Card className="h-full"><CardHeader title="Order status" icon={<Layers size={18} />} /><Donut data={statusD.map((s, i) => ({ ...s, color: ['#94a3b8', '#2850DD', '#14B8A6', '#F59E0B'][['Planned', 'In Progress', 'Completed', 'On Hold'].indexOf(s.name)] }))} center={{ label: 'Orders', value: String(orders.length) }} /><div className="px-5 pb-5"><Legends data={statusD.map((s) => ({ ...s, color: ['#94a3b8', '#2850DD', '#14B8A6', '#F59E0B'][['Planned', 'In Progress', 'Completed', 'On Hold'].indexOf(s.name)] }))} /></div></Card></Reveal>
      </div>
      <div className="grid xl:grid-cols-3 gap-5 mt-5">
        <Reveal><Card className="h-full"><CardHeader title="Pipe size-wise stock" subtitle="Pieces in stock by diameter" icon={<Ruler size={18} />} action={<Link to="/fabrication/pipes" className="text-sm font-semibold text-brand-600">Details</Link>} /><div className="px-3 pb-4"><Bars horizontal money={false} data={bySize} series={[{ key: 'qty', label: 'Pieces', color: PALETTE[0] }]} height={300} unit=" pcs" /></div></Card></Reveal>
        <Reveal delay={0.06} className="xl:col-span-2"><Card className="h-full"><CardHeader title="Open production orders" subtitle={`Production cost to date ${money(cost)}`} icon={<Factory size={18} />} /><div className="table-wrap"><table className="tbl"><thead><tr><th>Order</th><th>Product</th><th>Stage</th><th className="w-44">Progress</th><th>Material</th></tr></thead><tbody>{open.map((o) => { const d = done(o); const a = avail.find((x) => x.o.id === o.id)!; return <tr key={o.id}><td className="font-semibold">{o.no}</td><td className="max-w-[220px] truncate">{db.get('items', o.finishedItemId)?.name}</td><td><Badge tone="blue">{o.stage}</Badge></td><td><div className="flex items-center gap-2"><Progress value={(d / o.qty) * 100} /><span className="text-xs font-semibold w-16 text-right">{d}/{o.qty}</span></div></td><td>{a.have >= a.need ? <Badge tone="green">Available</Badge> : <Badge tone="red">Short {num(a.need - a.have)}</Badge>}</td></tr> })}</tbody></table>{!open.length && <Empty title="No open orders" />}</div></Card></Reveal>
      </div>
    </div>
  )
}

/* ============================ PROJECT ============================ */
export function ProjectDashboard() {
  const app = useApp(); const ids = app.isAll ? app.allowed.map((c) => c.id) : [app.cid]
  const projects = db.all('projects').filter((p) => ids.includes(p.companyId!)); const active = projects.filter((p) => p.status === 'Active')
  const wos = db.all('workOrders').filter((w) => ids.includes(w.companyId!)); const reports = db.all('siteReports').filter((r) => ids.includes(r.companyId!))
  const stats = projects.map((p) => ({ p, s: projectStats(p) }))
  const total = sum(wos, (w) => w.contractedQty), done = sum(wos, (w) => woStats(w, reports).done)
  const days = Array.from({ length: 21 }, (_, i) => daysAgo(20 - i)).map((d) => ({ name: d.slice(8) + '/' + d.slice(5, 7), meters: sum(reports.filter((r) => r.date === d), (r) => r.metersToday), manpower: sum(reports.filter((r) => r.date === d), (r) => r.manpower) }))
  const woSt = ['Active', 'Completed', 'On Hold'].map((s) => ({ name: s, value: wos.filter((w) => w.status === s).length })).filter((x) => x.value)
  const todayM = sum(reports.filter((r) => r.date === today() || r.date === daysAgo(1)), (r) => r.metersToday)
  const matBy = Object.entries(groupBy(db.all('stockMoves').filter((m) => ids.includes(m.companyId!) && m.type === 'Outward' && m.projectId), (m) => m.projectId)).map(([pid, ms]) => ({ name: (db.get('projects', pid)?.code || '').slice(-8), value: Math.round(sum(ms, (m) => Math.abs(m.qty) * (db.get('items', m.itemId)?.purchaseRate || 0))) })).sort((a, b) => b.value - a.value).slice(0, 7)
  return (
    <div>
      <PageHeader title="Project Dashboard" subtitle={`${app.isAll ? 'All companies' : app.company?.name} · pipeline & infrastructure projects`} actions={<><Button variant="outline" icon={<FileText size={16} />} onClick={() => go('/common/studio')}>Client reports</Button><Button icon={<Plus size={16} />} onClick={() => go('/projects/daily')}>Daily site report</Button></>} />
      <Grid>
        <StatCard label="Active Projects" value={active.length} icon={<HardHat size={22} />} sub={`${projects.length} total`} />
        <StatCard label="Total Work Orders" value={wos.length} icon={<ClipboardCheck size={22} />} tone="violet" delay={0.05} sub={`${wos.filter((w) => w.status === 'Active').length} active`} />
        <StatCard label="Total Pipeline" value={total} format={(n) => num(n) + ' m'} icon={<Ruler size={22} />} tone="gold" delay={0.1} sub="Contracted meters" />
        <StatCard label="Completed Meters" value={done} format={(n) => num(n) + ' m'} icon={<PackageCheck size={22} />} tone="green" delay={0.15} sub={`${total ? Math.round((done / total) * 100) : 0}% overall`} />
        <StatCard label="Pending Meters" value={Math.max(0, total - done)} format={(n) => num(n) + ' m'} icon={<AlertTriangle size={22} />} tone="red" delay={0.2} sub="Remaining to lay" />
        <StatCard label="Last 2 Days Progress" value={todayM} format={(n) => num(n) + ' m'} icon={<TrendingUp size={22} />} tone="teal" delay={0.25} sub="All sites" />
        <StatCard label="Site Expenses" value={sum(stats, (x) => x.s.exp)} format={moneyShort} icon={<Wallet size={22} />} tone="gold" delay={0.3} sub="Approved + pending claims" />
        <StatCard label="Profitability" value={sum(stats, (x) => x.s.profit)} format={moneyShort} icon={<Banknote size={22} />} tone="navy" delay={0.35} sub="Earned value − cost" />
      </Grid>
      <div className="grid xl:grid-cols-3 gap-5 mt-6">
        <Reveal className="xl:col-span-2"><Card><CardHeader title="Daily work progress" subtitle="Meters laid per day · last 21 days" icon={<TrendingUp size={18} />} /><div className="px-3 pb-4"><AreaTrend data={days} money={false} series={[{ key: 'meters', label: 'Meters laid', color: PALETTE[0] }]} /></div></Card></Reveal>
        <Reveal delay={0.08}><Card className="h-full"><CardHeader title="Work order status" icon={<ClipboardCheck size={18} />} /><Donut data={woSt.map((s) => ({ ...s, color: { Active: '#2850DD', Completed: '#14B8A6', 'On Hold': '#F59E0B' }[s.name as string] }))} center={{ label: 'Work orders', value: String(wos.length) }} /><div className="px-5 pb-5"><Legends data={woSt.map((s) => ({ ...s, color: { Active: '#2850DD', Completed: '#14B8A6', 'On Hold': '#F59E0B' }[s.name as string] }))} /></div></Card></Reveal>
      </div>
      <Reveal className="mt-5"><Card><CardHeader title="Project-wise performance" subtitle="Progress, cost and profitability" icon={<HardHat size={18} />} /><div className="table-wrap"><table className="tbl"><thead><tr><th>Project</th><th>Status</th><th className="w-52">Progress</th><th className="text-right">Done / Total (m)</th><th className="text-right">Expenses</th><th className="text-right">Material</th><th className="text-right">Profit</th></tr></thead><tbody>
        {stats.map(({ p, s }) => <tr key={p.id} className="cursor-pointer" onClick={() => go(`/projects/master/${p.id}`)}><td><p className="font-semibold">{p.name}</p><p className="text-xs text-muted">{p.code} · {p.location}</p></td><td><Badge>{p.status}</Badge></td><td><div className="flex items-center gap-2"><Progress value={s.pct} tone={s.pct >= 100 ? 'green' : 'brand'} /><span className="text-xs font-bold w-12 text-right">{s.pct}%</span></div></td><td className="text-right tabular-nums">{num(s.done)} / {num(s.qty)}</td><td className="text-right tabular-nums">{money(s.exp)}</td><td className="text-right tabular-nums">{money(s.mat)}</td><td className={`text-right font-bold tabular-nums ${s.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{money(s.profit)}</td></tr>)}</tbody></table></div></Card></Reveal>
      <div className="grid xl:grid-cols-2 gap-5 mt-5">
        <Reveal><Card><CardHeader title="Manpower deployed" subtitle="Daily headcount across sites" icon={<Users size={18} />} /><div className="px-3 pb-4"><Bars money={false} data={days} series={[{ key: 'manpower', label: 'Manpower', color: PALETTE[2] }]} height={230} /></div></Card></Reveal>
        <Reveal delay={0.06}><Card><CardHeader title="Material consumption by project" subtitle="Value of material issued to site" icon={<Boxes size={18} />} /><div className="px-3 pb-4"><Bars horizontal data={matBy} series={[{ key: 'value', label: 'Material issued', color: PALETTE[1] }]} height={230} /></div></Card></Reveal>
      </div>
    </div>
  )
}

/* ============================ FINANCE ============================ */
export function FinanceDashboard() {
  const app = useApp(); const ids = app.isAll ? app.allowed.map((c) => c.id) : [app.cid]
  const L = useMemo(() => ledger(ids), [app.d, app.cid]); const M = useMemo(() => ml(monthly(ids, 6)), [app.d, app.cid])
  const invs = db.all('invoices').filter((i) => ids.includes(i.companyId!)); const bills = db.all('bills').filter((i) => ids.includes(i.companyId!))
  const overdue = invs.filter((i) => payState(i).label === 'Overdue').sort((a, b) => payState(b).bal - payState(a).bal).slice(0, 5)
  const pend = db.all('expenses').filter((e) => ids.includes(e.companyId!) && e.status === 'Pending')
  const ag = ageing(invs), ap = ageing(bills)
  return (
    <div>
      <PageHeader title="Finance Dashboard" subtitle={`${app.isAll ? 'All companies' : app.company?.name} · cash, receivables and profitability`} actions={<><Button variant="outline" onClick={() => go('/common/accounts/pnl')}>Profit & Loss</Button><Button onClick={() => go('/common/accounts/receipts')} icon={<Plus size={16} />}>Record payment</Button></>} />
      <Grid>
        <StatCard label="Cash & Bank" value={L.cash} format={moneyShort} icon={<Banknote size={22} />} tone="teal" sub={`${L.banks.length} accounts`} />
        <StatCard label="Receivable" value={L.receivable} format={moneyShort} icon={<Wallet size={22} />} tone="green" delay={0.05} sub={`${invs.filter((i) => payState(i).bal > 1).length} open invoices`} />
        <StatCard label="Payable" value={L.payable} format={moneyShort} icon={<Truck size={22} />} tone="red" delay={0.1} sub={`${bills.filter((i) => payState(i).bal > 1).length} open bills`} />
        <StatCard label="Net Profit" value={L.net} format={moneyShort} icon={<IndianRupee size={22} />} tone={L.net >= 0 ? 'blue' : 'red'} delay={0.15} sub={`Gross ${moneyShort(L.gross)} · Opex ${moneyShort(L.opex)}`} />
      </Grid>
      <div className="grid xl:grid-cols-3 gap-5 mt-6">
        <Reveal className="xl:col-span-2"><Card><CardHeader title="Cash flow" subtitle="Receipts vs payments · last 6 months" icon={<Banknote size={18} />} /><div className="px-3 pb-4"><AreaTrend data={M} series={[{ key: 'receipts', label: 'Receipts', color: PALETTE[2] }, { key: 'payments', label: 'Payments', color: PALETTE[1] }]} /></div></Card></Reveal>
        <Reveal delay={0.08}><Card className="h-full"><CardHeader title="Payables ageing" icon={<FileText size={18} />} /><div className="px-5 pb-5 space-y-4">{[['Not due', ap.current, 'green'], ['1–30 days', ap.d30, 'gold'], ['31–60 days', ap.d60, 'brand'], ['60+ days', ap.d90, 'red']].map(([l, v, t]: any) => { const tot = ap.current + ap.d30 + ap.d60 + ap.d90 || 1; return <div key={l}><div className="flex justify-between text-sm mb-1.5"><span className="text-slate-600">{l}</span><b>{money(v)}</b></div><Progress value={(v / tot) * 100} tone={t} /></div> })}</div></Card></Reveal>
      </div>
      <div className="grid xl:grid-cols-2 gap-5 mt-5">
        <Reveal><Card><CardHeader title="Overdue invoices" subtitle="Needs follow-up" icon={<AlertTriangle size={18} />} /><div className="table-wrap"><table className="tbl"><tbody>{overdue.map((i) => <tr key={i.id}><td><p className="font-semibold">{partyOf(i)}</p><p className="text-xs text-muted">{i.no} · due {fmtDate(i.dueDate)}</p></td><td className="text-right font-bold text-rose-600 tabular-nums">{money(payState(i).bal)}</td></tr>)}</tbody></table>{!overdue.length && <Empty title="No overdue invoices" />}</div></Card></Reveal>
        <Reveal delay={0.06}><Card><CardHeader title="Expenses awaiting approval" subtitle={`${pend.length} claims · ${money(sum(pend, (e) => e.amount))}`} icon={<Receipt size={18} />} action={<Link to="/projects/approvals" className="text-sm font-semibold text-brand-600">Review</Link>} /><div className="table-wrap"><table className="tbl"><tbody>{pend.slice(0, 5).map((e) => <tr key={e.id}><td><p className="font-semibold">{db.get('employees', e.employeeId)?.name}</p><p className="text-xs text-muted">{e.category} · {fmtDate(e.date)}</p></td><td className="text-right font-semibold tabular-nums">{money(e.amount)}</td></tr>)}</tbody></table>{!pend.length && <Empty title="All caught up" />}</div></Card></Reveal>
      </div>
    </div>
  )
}
