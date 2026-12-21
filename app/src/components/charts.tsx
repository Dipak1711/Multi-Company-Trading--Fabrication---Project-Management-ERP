import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, ComposedChart } from 'recharts'
import { moneyShort, num } from '../lib/utils'

export const PALETTE = ['#2850DD', '#C9A24B', '#14B8A6', '#8B5CF6', '#F59E0B', '#38BDF8', '#0B1B3A', '#EC4899']
const axis = { fontSize: 11, fill: '#8693ab' }
export function ChartTip({ active, payload, label, money = true, unit = '' }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-navy-900/95 backdrop-blur text-white rounded-xl px-3.5 py-2.5 shadow-2xl text-xs border border-white/10 min-w-[120px]">
      {label !== undefined && <p className="text-white/60 mb-1.5 font-medium">{label}</p>}
      {payload.map((p: any) => <p key={p.dataKey || p.name} className="flex items-center justify-between gap-4 py-0.5"><span className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />{p.name}</span><b>{money ? moneyShort(p.value) : num(p.value, 1) + unit}</b></p>)}
    </div>
  )
}
export type Series = { key: string; label: string; color?: string }
export function AreaTrend({ data, series, height = 260, money = true, xKey = 'name' }: { data: any[]; series: Series[]; height?: number; money?: boolean; xKey?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 14, right: 12, left: -2, bottom: 0 }}>
        <defs>{series.map((s, i) => <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={s.color || PALETTE[i]} stopOpacity={0.28} /><stop offset="100%" stopColor={s.color || PALETTE[i]} stopOpacity={0} /></linearGradient>)}</defs>
        <CartesianGrid strokeDasharray="3 6" stroke="#e8ecf4" vertical={false} />
        <XAxis dataKey={xKey} tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => (money ? moneyShort(v).replace('₹', '').replace(' ', '') : num(v))} width={58} />
        <Tooltip content={<ChartTip money={money} />} cursor={{ stroke: '#c5cde0', strokeDasharray: 4 }} />
        {series.map((s, i) => <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color || PALETTE[i]} strokeWidth={2.5} fill={`url(#g-${s.key})`} animationDuration={1200} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />)}
        {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />}
      </AreaChart>
    </ResponsiveContainer>
  )
}
export function Bars({ data, series, height = 260, money = true, stacked, horizontal, xKey = 'name', colors, unit = '' }: { data: any[]; series: Series[]; height?: number; money?: boolean; stacked?: boolean; horizontal?: boolean; xKey?: string; colors?: string[]; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 14, right: 12, left: horizontal ? 8 : 4, bottom: 0 }} barCategoryGap={horizontal ? '28%' : '24%'}>
        <CartesianGrid strokeDasharray="3 6" stroke="#e8ecf4" vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? <><XAxis type="number" tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => (money ? moneyShort(v).replace('₹', '').replace(' ', '') : num(v))} /><YAxis type="category" dataKey={xKey} tick={axis} axisLine={false} tickLine={false} width={88} /></> : <><XAxis dataKey={xKey} tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => (money ? moneyShort(v).replace('₹', '').replace(' ', '') : num(v))} width={58} /></>}
        <Tooltip content={<ChartTip money={money} unit={unit} />} cursor={{ fill: 'rgba(40,80,221,.05)' }} />
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} stackId={stacked ? 'a' : undefined} fill={s.color || PALETTE[i]} radius={stacked ? 0 : horizontal ? [0, 8, 8, 0] : [8, 8, 0, 0]} animationDuration={1000}>{colors && series.length === 1 && data.map((_, j) => <Cell key={j} fill={colors[j % colors.length]} />)}</Bar>)}
        {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />}
      </BarChart>
    </ResponsiveContainer>
  )
}
export function BarLine({ data, bar, line, height = 260, xKey = 'name' }: { data: any[]; bar: Series; line: Series; height?: number; xKey?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 6" stroke="#e8ecf4" vertical={false} />
        <XAxis dataKey={xKey} tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} width={46} />
        <Tooltip content={<ChartTip money={false} />} cursor={{ fill: 'rgba(40,80,221,.05)' }} />
        <Bar dataKey={bar.key} name={bar.label} fill={bar.color || PALETTE[0]} radius={[6, 6, 0, 0]} animationDuration={1000} />
        <Line dataKey={line.key} name={line.label} stroke={line.color || PALETTE[1]} strokeWidth={2.5} dot={false} animationDuration={1200} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
export function Donut({ data, height = 230, money = false, center }: { data: { name: string; value: number; color?: string }[]; height?: number; money?: boolean; center?: { label: string; value: string } }) {
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="88%" paddingAngle={3} cornerRadius={6} stroke="none" animationDuration={1100}>{data.map((d, i) => <Cell key={i} fill={d.color || PALETTE[i % PALETTE.length]} />)}</Pie>
          <Tooltip content={<ChartTip money={money} />} />
        </PieChart>
      </ResponsiveContainer>
      {center && <div className="absolute inset-0 grid place-items-center pointer-events-none"><div className="text-center"><p className="font-display font-extrabold text-xl text-ink">{center.value}</p><p className="text-[11px] text-muted">{center.label}</p></div></div>}
    </div>
  )
}
export const Legends = ({ data }: { data: { name: string; value: number; color?: string }[] }) => (
  <div className="flex flex-wrap gap-x-4 gap-y-1.5 justify-center">{data.map((d, i) => <span key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600"><i className="size-2.5 rounded-full" style={{ background: d.color || PALETTE[i % PALETTE.length] }} />{d.name}</span>)}</div>
)
