import { effective } from '../lib/perms'
import { getList } from '../lib/lists'
import { useEffect, useState } from 'react'
import { Download, IndianRupee } from 'lucide-react'
import { db, toast, type Rec } from '../lib/store'
import { docTotals, payState, useApp, stockOf, postDocMoves, unpostMoves, checkAvail } from '../lib/domain'
import { exportDocPdf } from '../lib/exporter'
import { money, today } from '../lib/utils'
import { Button, Modal } from '../components/ui'
import { FieldWrap, type FieldDef } from '../components/forms'
import type { RowAction } from '../components/Crud'

export const GST: FieldDef = { key: 'gstPct', label: 'GST %', type: 'number', default: 18, min: 0 }
export const NOTES: FieldDef = { key: 'notes', label: 'Notes', type: 'textarea', span: 2 }
export const linesField = (rateKey: 'purchaseRate' | 'saleRate' | null, extra: any = {}): FieldDef => ({ key: 'lines', label: 'Items', type: 'lines', required: true, default: () => [{ qty: 1, rate: 0, desc: '' }], lines: { rateKey, ...extra } })
export const finalizeDoc = (rec: any) => { const lines = (rec.lines || []).filter((l: any) => (l.itemId || l.desc) && Number(l.qty) > 0).map((l: any) => ({ ...l, qty: Number(l.qty), rate: Number(l.rate) || 0 })); return { ...rec, lines, ...docTotals(lines, rec.gstPct) } }
export const partyName = (r: Rec) => r.partyName || r.supplierName || db.get('customers', r.customerId)?.name || db.get('suppliers', r.supplierId)?.name || '—'
export const pdfAction = (kind: string): ((r: Rec) => RowAction) => (r) => ({ label: 'Download PDF', icon: <Download size={15} />, onClick: () => exportDocPdf(kind, r, db.get('companies', r.companyId), partyName(r)) })
export const payAction = (type: 'Receipt' | 'Payment'): ((r: Rec) => RowAction | null) => (r) => (payState(r).bal > 0.5 ? { label: type === 'Receipt' ? 'Receive payment' : 'Make payment', icon: <IndianRupee size={15} />, onClick: () => window.dispatchEvent(new CustomEvent('nexora:pay', { detail: { doc: r, type } })) } : null)
export const badge = (key = 'status') => ({ key, label: 'Status', type: 'badge' as const })
export const refCol = (key: string, label: string, col: string) => ({ key, label, type: 'ref' as const, ref: { col } })
/** stock posting helpers for docs that carry item lines */
export const postLines = (kind: string, sign: 1 | -1, type: string) => (rec: Rec) => postDocMoves(rec.id, kind, rec.companyId!, rec.date, type, sign, rec.lines)
export const unpost = (r: Rec) => unpostMoves(r.id)
export const availCheck = (rec: any, prev: Rec | null) => (rec.noStock ? '' : checkAvail(rec.companyId, rec.lines, prev?.id))
export { stockOf }

export function PayHost() {
  const app = useApp(); const [o, setO] = useState<{ doc: Rec; type: 'Receipt' | 'Payment' } | null>(null)
  const [f, setF] = useState<any>({})
  useEffect(() => { const h = (e: any) => { const { doc, type } = e.detail; const st = payState(doc); setO({ doc, type }); setF({ amount: st.bal, date: today(), mode: 'NEFT', bankId: app.d.banks.find((b) => b.companyId === doc.companyId && b.type === 'Bank')?.id, refNo: '' }) }; window.addEventListener('nexora:pay', h); return () => window.removeEventListener('nexora:pay', h) }, [app.d.banks])
  if (!o) return null
  const st = payState(o.doc); const banks = app.d.banks.filter((b) => b.companyId === o.doc.companyId)
  const save = () => {
    if (!effective(app.role, 'accounts').e && !effective(app.role, 'crm').e && !effective(app.role, 'purchase').e) return toast.error('You do not have permission to record payments.')
    if (!(+f.amount > 0)) return toast.error('Enter a valid amount'); if (+f.amount > st.bal + 0.5) return toast.error(`Amount cannot exceed the outstanding balance of ${money(st.bal)}`)
    db.insert('payments', { companyId: o.doc.companyId, type: o.type, date: f.date, refType: o.type === 'Receipt' ? 'invoice' : 'bill', refId: o.doc.id, partyName: partyName(o.doc), amount: +f.amount, mode: f.mode, bankId: f.bankId, refNo: f.refNo })
    toast.success(`${o.type === 'Receipt' ? 'Payment received' : 'Payment made'}: ${money(+f.amount)}`); setO(null)
  }
  return (
    <Modal open onClose={() => setO(null)} title={o.type === 'Receipt' ? 'Receive payment' : 'Make payment'} subtitle={`${o.doc.no} · ${partyName(o.doc)}`} width="max-w-lg" footer={<><Button variant="outline" onClick={() => setO(null)}>Cancel</Button><Button onClick={save}>Record {money(+f.amount || 0)}</Button></>}>
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2 rounded-2xl bg-slate-50 p-4 flex justify-between text-sm"><span>Invoice total <b>{money(o.doc.amount)}</b></span><span>Paid <b className="text-emerald-600">{money(st.paid)}</b></span><span>Balance <b className="text-rose-600">{money(st.bal)}</b></span></div>
        <FieldWrap label="Amount" required><input className="input" type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></FieldWrap>
        <FieldWrap label="Date"><input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></FieldWrap>
        <FieldWrap label="Payment mode"><select className="input" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>{getList('bankMode').map((x) => <option key={x}>{x}</option>)}</select></FieldWrap>
        <FieldWrap label="Bank / Cash account"><select className="input" value={f.bankId} onChange={(e) => setF({ ...f, bankId: e.target.value })}>{banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></FieldWrap>
        <FieldWrap label="Reference / UTR" className="col-span-2"><input className="input" value={f.refNo} onChange={(e) => setF({ ...f, refNo: e.target.value })} placeholder="Cheque no. / UTR" /></FieldWrap>
      </div>
    </Modal>
  )
}
