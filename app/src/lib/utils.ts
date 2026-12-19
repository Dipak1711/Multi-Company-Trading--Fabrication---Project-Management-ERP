import clsx, { type ClassValue } from 'clsx'

export const cn = (...a: ClassValue[]) => clsx(a)
export const uid = (p = 'id') => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const money = (n: any) => '₹' + inr.format(Math.round(Number(n) || 0))
export const money2 = (n: any) => '₹' + inr2.format(Number(n) || 0)
export const num = (n: any, d = 0) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: d }).format(Number(n) || 0)
export function moneyShort(n: any) {
  const v = Number(n) || 0, a = Math.abs(v), s = v < 0 ? '-' : ''
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)} Cr`
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(2)} L`
  if (a >= 1e3) return `${s}₹${(a / 1e3).toFixed(1)} K`
  return `${s}₹${Math.round(a)}`
}
export const today = () => new Date().toISOString().slice(0, 10)
export const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) }
export const daysAhead = (n: number) => daysAgo(-n)
export const monthKey = (d: string) => (d || '').slice(0, 7)
export const fmtDate = (d?: string) => {
  if (!d) return '—'
  const x = new Date(d.length === 10 ? d + 'T00:00:00' : d)
  if (isNaN(+x)) return d
  return x.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}
export const fmtDateTime = (d?: string) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'
export const monthLabel = (k: string) => new Date(k + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
export const lastMonths = (n: number) => {
  const out: string[] = []; const d = new Date(); d.setDate(1)
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`) }
  return out
}
export const sum = (a: any[], f: (x: any) => number = (x) => x) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0)
export const groupBy = <T,>(a: T[], f: (x: T) => string) => a.reduce((m: Record<string, T[]>, x) => { (m[f(x)] ||= []).push(x); return m }, {})
export const initials = (s = '') => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
export const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 1000) / 10) : 0)
export function download(name: string, data: Blob | string, type = 'application/json') {
  const blob = data instanceof Blob ? data : new Blob([data], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export const b64ToBlob = (b64: string, type = 'application/octet-stream') => {
  const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
  return new Blob([u], { type })
}
export const bufToB64 = (buf: ArrayBuffer) => {
  let s = ''; const u = new Uint8Array(buf); const c = 0x8000
  for (let i = 0; i < u.length; i += c) s += String.fromCharCode(...u.subarray(i, i + c))
  return btoa(s)
}
export function rng(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 } }
