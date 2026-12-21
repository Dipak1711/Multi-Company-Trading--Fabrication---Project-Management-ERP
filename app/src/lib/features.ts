/**
 * LEAN MODE — controls what the client sees on first impression.
 * Nothing here is deleted: pages and fields listed below are only hidden.
 * To bring something back, delete its line from the list below.
 */
export const HIDDEN_PATHS: string[] = [
  // Trading
  '/trading/crm/communication', '/trading/purchase/returns', '/trading/reports',
  // Fabrication
  '/fabrication/quality', '/fabrication/stages', '/fabrication/completion', '/fabrication/consumption', '/fabrication/finished', '/fabrication/costing', '/fabrication/daily', '/fabrication/reports',
  // Projects
  '/projects/planning', '/projects/sites', '/projects/progress', '/projects/meters', '/projects/clients', '/projects/documents', '/projects/reports', '/projects/reimbursements',
  // Duplicates of another page (same data shown twice)
  '/trading/inventory/inward', '/trading/inventory/transfers', '/fabrication/planning', '/fabrication/thickness', '/fabrication/brands', '/projects/materials', '/common/notifications',
  // Common
  '/common/accounts/chart', '/common/accounts/journal', '/common/hr/departments', '/common/hr/leaves', '/common/hr/documents', '/common/documents', '/common/settings',
]

/** Form fields (and table columns) hidden per data collection. */
export const HIDDEN_FIELDS: Record<string, string[]> = {
  suppliers: ['category'],
  leads: ['assignedTo'],
  items: ['hsn'],
  productionOrders: ['labourCost', 'overheadCost'],
  followups: ['notes'],
  projects: ['woNumber'],
}
export const isHiddenPath = (p: string) => HIDDEN_PATHS.includes(p)
export const hiddenFields = (col: string) => HIDDEN_FIELDS[col] || []
