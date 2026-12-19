import { useMemo } from 'react'
import { useApp, lowStock, payState } from './domain'
import { today } from './utils'

export type Alert = { id: string; text: string; sub?: string; to: string; tone: string; division: 'Trading' | 'Fabrication' | 'Projects' | 'Common'; count: number }
export function useAlerts(): Alert[] {
  const app = useApp()
  return useMemo(() => {
    const cs = app.isAll ? 'all' : app.cid; const out: Alert[] = []
    const low = lowStock(cs); if (low.length) out.push({ id: 'low', text: `${low.length} items are at or below reorder level`, sub: low.slice(0, 3).map((l) => l.item.name.split('–')[0]).join(' · '), to: '/trading/inventory/alerts', tone: 'bg-rose-500', division: 'Trading', count: low.length })
    const fu = app.scoped('followups').filter((f) => f.status === 'Pending' && f.dueDate <= today()); if (fu.length) out.push({ id: 'fu', text: `${fu.length} customer follow-ups are due`, sub: fu.slice(0, 2).map((f) => f.title).join(' · '), to: '/trading/crm/followups', tone: 'bg-brand-500', division: 'Trading', count: fu.length })
    const od = app.scoped('invoices').filter((i) => payState(i).label === 'Overdue'); if (od.length) out.push({ id: 'od', text: `${od.length} sales invoices are overdue`, to: '/common/accounts/receivable', tone: 'bg-rose-500', division: 'Common', count: od.length })
    const po = app.scoped('productionOrders').filter((o) => o.status !== 'Completed' && o.dueDate < today()); if (po.length) out.push({ id: 'po', text: `${po.length} production orders are past due date`, to: '/fabrication/orders', tone: 'bg-amber-500', division: 'Fabrication', count: po.length })
    const pend = app.scoped('expenses').filter((e) => e.status === 'Pending'); if (pend.length) out.push({ id: 'ex', text: `${pend.length} site expenses awaiting approval`, to: '/projects/approvals', tone: 'bg-amber-500', division: 'Projects', count: pend.length })
    const lv = app.scoped('leaves').filter((l) => l.status === 'Pending'); if (lv.length) out.push({ id: 'lv', text: `${lv.length} leave requests pending`, to: '/common/hr/leaves', tone: 'bg-violet-500', division: 'Common', count: lv.length })
    return out
  }, [app.d, app.cid])
}
