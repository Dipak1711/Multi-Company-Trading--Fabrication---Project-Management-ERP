import { db, COLLECTIONS } from './store'
import { download } from './utils'

/** Downloads a full JSON backup and records it in the backup history. */
export function runFullBackup(by?: string) {
  const data: Record<string, any[]> = {}
  for (const c of COLLECTIONS) if (c !== 'backups') data[c] = db.all(c)
  const json = JSON.stringify({ app: 'NEXORA ERP', format: 1, scope: 'full', company: 'All companies', exportedAt: new Date().toISOString(), exportedBy: by, data })
  download(`NEXORA-backup-${new Date().toISOString().slice(0, 10)}.json`, json)
  db.insert('backups', { kind: 'Full export', name: 'Full backup (all companies)', size: json.length, by })
  return json.length
}
export function lastBackup(): { at: string | null; days: number | null } {
  const last = db.all('backups').filter((b) => /export/i.test(b.kind)).map((b) => b.createdAt).sort().pop() || null
  return { at: last, days: last ? Math.floor((Date.now() - +new Date(last)) / 864e5) : null }
}
