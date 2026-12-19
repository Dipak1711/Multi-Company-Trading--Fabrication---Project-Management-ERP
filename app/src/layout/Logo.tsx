export function Logo({ compact, light }: { compact?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative size-10 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 grid place-items-center shadow-[0_8px_20px_-6px_rgba(58,103,242,.8)]">
        <svg viewBox="0 0 64 64" className="size-6"><path d="M18 46V18h6l16 20V18h6v28h-6L24 26v20z" fill="#fff" /></svg>
        <span className={`absolute -top-1 -right-1 size-3 rounded-full bg-gold-500 ring-2 ${light ? "ring-white" : "ring-navy-900"}`} />
      </div>
      {!compact && <div className="leading-none"><p className={`font-display font-extrabold text-[19px] tracking-wide ${light ? 'text-navy-900' : 'text-white'}`}>NEXORA<span className="text-gold-500"> ERP</span></p><p className={`text-[8.5px] mt-1 tracking-[.06em] uppercase whitespace-nowrap ${light ? 'text-slate-400' : 'text-white/45'}`}>Complete Business Management</p></div>}
    </div>
  )
}

