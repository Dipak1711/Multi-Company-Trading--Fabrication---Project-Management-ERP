import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Boxes, Building2, Eye, EyeOff, HardHat, ShieldCheck, Smartphone } from 'lucide-react'
import { useApp, ROLE_BLURB, homeFor } from '../lib/domain'
import { setSession, toast } from '../lib/store'
import { Avatar, Button } from '../components/ui'
import { Logo } from '../layout/Shell'

export default function Login() {
  const app = useApp(); const nav = useNavigate()
  const [u, setU] = useState(''); const [p, setP] = useState(''); const [show, setShow] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const enter = (user: any) => {
    setBusy(true)
    setTimeout(() => {
      const first = user.companyIds.includes('*') ? 'all' : user.companyIds[0]
      setSession({ userId: user.id, companyId: first }); toast.success(`Welcome back, ${user.name.split(' ')[0]}`); nav(homeFor(user.role), { replace: true })
    }, 350)
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); const user = app.d.users.find((x) => (x.username === u.trim().toLowerCase()) && x.password === p)
    if (!user) { setErr('Incorrect username or password. Please try again.'); return }
    enter(user)
  }
  return (
    <div className="min-h-dvh grid lg:grid-cols-[1.08fr_1fr] bg-white">
      <div className="relative hidden lg:flex flex-col justify-between p-14 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white overflow-hidden">
        <div className="absolute -top-32 -left-24 size-[520px] rounded-full bg-brand-500/30 blur-[110px]" style={{ animation: 'drift 16s ease-in-out infinite' }} />
        <div className="absolute bottom-0 right-[-120px] size-[480px] rounded-full bg-gold-500/20 blur-[120px]" style={{ animation: 'drift 20s ease-in-out infinite reverse' }} />
        <div className="absolute inset-0 opacity-[.07]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '26px 26px' }} />
        <div className="relative"><Logo /></div>
        <div className="relative max-w-xl">
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="font-display font-extrabold text-[52px] leading-[1.05]">One system for <span className="gold-text">trading, fabrication</span> &amp; pipeline projects.</motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-5 text-white/65 text-lg leading-relaxed">Run all four companies, every site and every rupee from a single, simple workspace — on the laptop in the office or the phone at the site.</motion.p>
          <div className="mt-10 grid grid-cols-2 gap-3.5">
            {[[Building2, 'Multi-company', 'Switch companies in one tap'], [HardHat, 'Site-ready', 'Daily reports from mobile'], [Boxes, 'Live stock', 'Pipe size & brand-wise'], [ShieldCheck, 'You own the data', 'Full backup & restore']].map(([I, t, s]: any, i) => (
              <motion.div key={t} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.1 }} className="rounded-2xl bg-white/[.06] border border-white/10 backdrop-blur p-4 flex gap-3"><I size={20} className="text-gold-400 shrink-0 mt-0.5" /><div><p className="font-semibold text-sm">{t}</p><p className="text-xs text-white/55 mt-0.5">{s}</p></div></motion.div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-white/40">© {new Date().getFullYear()} NEXORA ERP · Complete Business Management System</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12 bg-gradient-to-b from-white to-surface">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="w-full max-w-[460px]">
          <div className="lg:hidden mb-8 p-4 -mx-2 rounded-2xl bg-navy-900"><Logo /></div>
          <h2 className="font-display font-extrabold text-3xl text-ink">Welcome back</h2>
          <p className="text-muted mt-1.5 mb-7">Sign in to continue to your workspace.</p>
          <form onSubmit={submit} className="space-y-4">
            <div><label className="label">Username</label><input className="input !py-3" autoComplete="username" value={u} onChange={(e) => { setU(e.target.value); setErr('') }} placeholder="e.g. rajesh" /></div>
            <div><label className="label">Password</label><div className="relative"><input className="input !py-3 !pr-11" type={show ? 'text' : 'password'} autoComplete="current-password" value={p} onChange={(e) => { setP(e.target.value); setErr('') }} placeholder="••••••••" /><button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
            {err && <p className="text-sm text-rose-600 font-medium">{err}</p>}
            <Button type="submit" size="lg" className="w-full" loading={busy} icon={<ArrowRight size={18} />}>Sign in</Button>
          </form>
          <div className="flex items-center gap-3 my-7"><span className="h-px flex-1 bg-line" /><span className="text-[11px] font-bold uppercase tracking-wider text-muted">Quick access by role</span><span className="h-px flex-1 bg-line" /></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto thin-scroll pr-1">
            {app.d.users.filter((x, i, a) => a.findIndex((y) => y.role === x.role) === i).map((x, i) => (
              <motion.button key={x.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.04 }} whileHover={{ y: -2 }} onClick={() => enter(x)} className="text-left p-3 rounded-2xl bg-white border border-line hover:border-brand-300 hover:shadow-soft transition flex items-center gap-3">
                <Avatar name={x.name} size={38} /><div className="min-w-0"><p className="text-[13px] font-bold truncate flex items-center gap-1.5">{x.role}{x.role === 'Site Engineer' && <Smartphone size={12} className="text-brand-500" />}</p><p className="text-[11px] text-muted truncate">{x.name}</p></div>
              </motion.button>
            ))}
          </div>
          <p className="text-[11px] text-muted mt-3 text-center">{ROLE_BLURB['Site Engineer']}</p>
        </motion.div>
      </div>
    </div>
  )
}
