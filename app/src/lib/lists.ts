import { db } from './store'

export type ListDef = { key: string; label: string; group: string; used: string; defaults: string[]; locked?: string[]; addOnly?: boolean; note?: string }
const D = (s: string) => s.split('|')
export const LISTS: ListDef[] = [
  { key: 'leadSource', label: 'Lead sources', group: 'Sales & CRM', used: 'Leads → Source', defaults: D('Website|Referral|Tender|Exhibition|Cold call|Existing client') },
  { key: 'followType', label: 'Follow-up types', group: 'Sales & CRM', used: 'Follow-ups → Type', defaults: D('Call|Visit|Email|Meeting|WhatsApp') },
  { key: 'commChannel', label: 'Communication channels', group: 'Sales & CRM', used: 'Customer communication → Channel', defaults: D('Call|WhatsApp|Email|Meeting|Site visit') },
  { key: 'payTerms', label: 'Supplier payment terms', group: 'Purchase', used: 'Suppliers → Payment terms', defaults: D('Advance|15 days|30 days|45 days') },
  { key: 'returnReason', label: 'Purchase return reasons', group: 'Purchase', used: 'Purchase returns → Reason', defaults: D('Damaged in transit|Wrong specification|Excess quantity|Quality rejection|Other') },
  { key: 'unit', label: 'Units of measure', group: 'Inventory', used: 'Item master → Unit', defaults: D('Nos|Mtr|Kg|Ltr|Set|Box') },
  { key: 'adjReason', label: 'Stock adjustment reasons', group: 'Inventory', used: 'Stock adjustment → Reason', defaults: D('Physical count difference|Damaged|Wastage / cutting loss|Theft / loss|Other') },
  { key: 'pipeType', label: 'Pipe types / categories', group: 'Inventory', used: 'Item master, Work orders → Pipe type', defaults: D('HDPE|uPVC|MS|DI|GI|CPVC'), addOnly: true, note: 'Built-in types drive weight and costing logic, so they can only be extended, not renamed or deleted.' },
  { key: 'qcDefect', label: 'Quality defects', group: 'Fabrication', used: 'Quality control → Main defect', defaults: D('None|Weld porosity|Dimension mismatch|Surface damage|Leak at hydro-test|Coating defect|Other'), locked: ['None'] },
  { key: 'shift', label: 'Production shifts', group: 'Fabrication', used: 'Production entries → Shift', defaults: D('Day|Night') },
  { key: 'projDocType', label: 'Project document types', group: 'Projects', used: 'Project documents → Type', defaults: D('Agreement / Work order|Drawing|Permit / Approval|Survey|Test report|Measurement sheet|Other') },
  { key: 'expenseCat', label: 'Site expense categories', group: 'Site expenses', used: 'Expenses, mobile app → Category', defaults: D('Petrol / Fuel|Food & Refreshments|Transportation|Labour Payment|Site Material (Local)|Accommodation|Tools & Repairs|Other') },
  { key: 'siteMode', label: 'Expense payment modes', group: 'Site expenses', used: 'Expenses → Payment mode', defaults: D('Cash|UPI|Card|Own Pocket'), locked: ['Cash', 'Own Pocket'], note: '"Cash" and "Own Pocket" are used for balance and reimbursement calculations.' },
  { key: 'advMode', label: 'Advance given via', group: 'Site expenses', used: 'Advances → Given via', defaults: D('Cash|Bank Transfer|UPI'), locked: ['Cash'] },
  { key: 'reimbMode', label: 'Reimbursement paid via', group: 'Site expenses', used: 'Reimbursements → Paid via', defaults: D('Bank Transfer|UPI|Cash') },
  { key: 'bankMode', label: 'Receipt / payment modes', group: 'Accounts', used: 'Customer & supplier payments → Mode', defaults: D('NEFT|RTGS|UPI|Cheque|Cash') },
  { key: 'bizCat', label: 'Business expense categories', group: 'Accounts', used: 'Business expenses → Category', defaults: D('Rent|Electricity|Fuel & Transport|Office Supplies|Professional Fees|Insurance|Repairs & Maintenance|Telephone & Internet|Other') },
  { key: 'bizMode', label: 'Business expense paid via', group: 'Accounts', used: 'Business expenses → Paid via', defaults: D('Bank|Cash|UPI'), locked: ['Bank', 'Cash'] },
  { key: 'designation', label: 'Employee designations', group: 'HR', used: 'Employee master → Role / designation', defaults: D('Site Engineer|Project Manager|Fabrication Supervisor|Accounts Manager|Purchase Manager|Sales Manager|Store Manager|Store Keeper|Surveyor|Foreman|Welder|Fitter|Pipe Fitter|Machine Operator|Helper|HR & Admin Executive') },
  { key: 'leaveType', label: 'Leave types', group: 'HR', used: 'Leave management → Leave type', defaults: D('Casual Leave|Sick Leave|Earned Leave|Unpaid Leave'), locked: ['Unpaid Leave'], note: '"Unpaid Leave" is treated as absence in payroll.' },
  { key: 'empDocType', label: 'Employee document types', group: 'HR', used: 'Employee documents → Document type', defaults: D('Aadhaar Card|PAN Card|Appointment Letter|Experience Certificate|Bank Passbook|Medical Fitness|Safety Training Certificate|Driving Licence|Other') },
]
const sig = (a: string[]) => a.join('\u0001')
const BY_SIG = new Map(LISTS.map((l) => [sig(l.defaults), l]))
const overrides = (): Record<string, string[]> => db.get('dropdowns', 'dd')?.lists || {}
export const listDef = (key: string) => LISTS.find((l) => l.key === key)!
export const isEdited = (key: string) => !!overrides()[key]
export function getList(key: string): string[] { return overrides()[key] || listDef(key)?.defaults || [] }
export function setList(key: string, items: string[]) {
  const cur = db.get('dropdowns', 'dd'); const lists = { ...(cur?.lists || {}), [key]: items }
  cur ? db.update('dropdowns', 'dd', { lists }) : db.insert('dropdowns', { id: 'dd', lists })
}
export function resetList(key: string) { const cur = db.get('dropdowns', 'dd'); if (!cur) return; const lists = { ...cur.lists }; delete lists[key]; db.update('dropdowns', 'dd', { lists }) }
/** If a form field's static options are one of the customisable lists, returns the live (admin-edited) version. */
export function resolveOptions<T extends string | { value: string; label: string }>(opts: T[] | undefined): T[] {
  if (!opts || !opts.length || typeof opts[0] !== 'string') return opts || []
  const l = BY_SIG.get(sig(opts as string[])); return (l ? (getList(l.key) as any) : opts) as T[]
}
