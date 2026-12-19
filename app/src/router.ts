import type { createBrowserRouter } from 'react-router-dom'
let r: ReturnType<typeof createBrowserRouter> | null = null
export const setRouter = (x: any) => { r = x }
export const go = (path: string) => { if (r) r.navigate(path); else window.location.assign(path) }
