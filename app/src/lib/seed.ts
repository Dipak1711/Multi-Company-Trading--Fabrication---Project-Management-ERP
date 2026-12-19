import { db, isSeeded, markSeeded } from './store'
import { postDocMoves, docTotals, payrollFor, postTransfer } from './domain'
import { daysAgo, rng, sum, today } from './utils'
import { SAMPLE_CLIENT_XLSX_B64 } from './sampleTemplate'

export const receiptSvg = (label: string, amt: number, hue = 215) => {
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='320'><rect width='240' height='320' fill='#fffdf7'/><rect width='240' height='46' fill='hsl(${hue},55%,30%)'/><text x='16' y='30' font-family='monospace' font-size='15' fill='#fff'>${label}</text><g stroke='#cfc8b4' stroke-width='2'><path d='M16 80h208M16 104h150M16 128h180M16 152h120M16 176h170'/></g><text x='16' y='230' font-family='monospace' font-size='13' fill='#555'>TOTAL</text><text x='16' y='262' font-family='monospace' font-size='24' font-weight='bold' fill='#111'>Rs ${amt}</text><circle cx='190' cy='262' r='22' fill='none' stroke='#2a7' stroke-width='3'/><text x='176' y='267' font-size='13' fill='#2a7' font-family='monospace'>PAID</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(s)}`
}
export const sitePhotoSvg = (t: string, hue = 200) => {
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='320' height='220'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='hsl(${hue},60%,75%)'/><stop offset='.55' stop-color='hsl(${hue},40%,88%)'/><stop offset='.55' stop-color='#b99b6b'/><stop offset='1' stop-color='#8a6f45'/></linearGradient></defs><rect width='320' height='220' fill='url(#g)'/><rect x='30' y='122' width='260' height='26' rx='13' fill='#1f2937'/><rect x='30' y='122' width='260' height='9' rx='4' fill='#374151'/><text x='14' y='24' font-family='sans-serif' font-size='13' fill='#0b1b3a'>${t}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(s)}`
}

export function seedIfNeeded() {
  db.init()
  if (!isSeeded()) { seed(); markSeeded() }
  migrate()
}
/** Additive migrations: adds sample data for modules introduced after first launch, never touches existing records. */
function migrate() {
  if (!db.all('pipeAttrs').length && db.all('items').length) {
    const seen = new Set<string>(); const rows: any[] = []
    db.all('items').filter((i) => i.isPipe).forEach((i) => { for (const [kind, v] of [['dia', i.dia], ['thickness', i.thickness], ['brand', i.brand]] as const) { const k = kind + '|' + v; if (v !== undefined && v !== '' && !seen.has(k)) { seen.add(k); rows.push({ kind, value: String(v) }) } } })
    if (rows.length) db.insertMany('pipeAttrs', rows)
  }
  if (!db.all('qcChecks').length && db.all('productionOrders').length) {
    const R = rng(77); const rows: any[] = []
    db.all('productionOrders').forEach((o, oi) => { for (let k = 0; k < 2; k++) { const checked = Math.round(8 + R() * 14); const failed = R() < 0.55 ? Math.round(R() * 3) : 0; const stage = ['Welding', 'Testing', 'Painting'][(oi + k) % 3]; rows.push({ id: `qc_${o.id}_${k}`, companyId: o.companyId, no: `QC-${db.get('companies', o.companyId)?.short}-2026-${String(rows.length + 1).padStart(4, '0')}`, orderId: o.id, date: daysAgo(3 + k * 5 + oi), stage, inspector: 'Imran Sheikh', checkedQty: checked, passedQty: checked - failed, failedQty: failed, defect: failed ? ['Weld porosity', 'Dimension mismatch', 'Leak at hydro-test'][(oi + k) % 3] : 'None', result: failed === 0 ? 'Passed' : failed > 2 ? 'Rejected' : 'Rework', photos: [], remarks: '' }) } })
    db.insertMany('qcChecks', rows)
  }
}

function seed() {
  const R = rng(20260101)
  const pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)]
  const rnd = (a: number, b: number) => a + Math.floor(R() * (b - a + 1))
  const isSun = (d: string) => new Date(d + 'T00:00:00').getDay() === 0
  const C = ['c1', 'c2', 'c3', 'c4']

  db.insertMany('companies', [
    { id: 'c1', name: 'Siddhi Plastic', short: 'SP', type: 'Trading & Fabrication', gstin: '24AAGCS4821K1ZP', pan: 'AAGCS4821K', city: 'Ahmedabad', state: 'Gujarat', address: 'Plot 214, GIDC Vatva, Ahmedabad 382445', phone: '+91 79 4000 2145', email: 'accounts@siddhiplastic.in' },
    { id: 'c2', name: 'LK Engineering Contractors', short: 'LK', type: 'Pipeline Projects', gstin: '27AAFFL7712M1Z3', pan: 'AAFFL7712M', city: 'Mumbai', state: 'Maharashtra', address: '3rd Floor, Andheri Industrial Estate, Mumbai 400093', phone: '+91 22 4801 7712', email: 'office@lkengineering.in' },
    { id: 'c3', name: 'Siddhi Fabrication Works', short: 'SF', type: 'Fabrication & Production', gstin: '24AAJCS9034R1Z8', pan: 'AAJCS9034R', city: 'Vadodara', state: 'Gujarat', address: 'Survey 88, Makarpura GIDC, Vadodara 390010', phone: '+91 265 255 9034', email: 'works@siddhifab.in' },
    { id: 'c4', name: 'Siddhi Infra Projects', short: 'SI', type: 'Infrastructure Projects', gstin: '21AAKCS5566D1ZQ', pan: 'AAKCS5566D', city: 'Bhubaneswar', state: 'Odisha', address: 'Nayapalli, Bhubaneswar 751012', phone: '+91 674 255 5566', email: 'projects@siddhiinfra.in' },
  ])

  db.insertMany('users', [
    { id: 'u1', name: 'Rajesh Patel', username: 'rajesh', password: 'nexora@123', role: 'Super Admin', companyIds: ['*'], title: 'Managing Director' },
    { id: 'u2', name: 'Meera Shah', username: 'meera', password: 'nexora@123', role: 'Company Admin', companyIds: ['c1', 'c3'], title: 'Operations Head' },
    { id: 'u3', name: 'Nilesh Joshi', username: 'nilesh', password: 'nexora@123', role: 'Accounts Manager', companyIds: ['*'], title: 'Group Accounts Manager' },
    { id: 'u4', name: 'Hardik Desai', username: 'hardik', password: 'nexora@123', role: 'Purchase Manager', companyIds: ['c1', 'c2'], title: 'Purchase Manager' },
    { id: 'u5', name: 'Pooja Trivedi', username: 'pooja', password: 'nexora@123', role: 'Sales Manager', companyIds: ['c1', 'c3'], title: 'Sales Manager' },
    { id: 'u6', name: 'Amit Kulkarni', username: 'amit', password: 'nexora@123', role: 'Project Manager', companyIds: ['c2', 'c4'], title: 'Senior Project Manager', employeeId: 'e6' },
    { id: 'u7', name: 'Sagar Pawar', username: 'sagar', password: 'nexora@123', role: 'Site Engineer', companyIds: ['c2'], title: 'Site Engineer', employeeId: 'e1' },
    { id: 'u8', name: 'Imran Sheikh', username: 'imran', password: 'nexora@123', role: 'Fabrication Supervisor', companyIds: ['c3', 'c1'], title: 'Fabrication Supervisor', employeeId: 'e7' },
    { id: 'u9', name: 'Vikram Rathod', username: 'vikram', password: 'nexora@123', role: 'Store Manager', companyIds: ['c1', 'c2'], title: 'Store Manager', employeeId: 'e11' },
    { id: 'u10', name: 'Rohit Naik', username: 'rohit', password: 'nexora@123', role: 'Site Engineer', companyIds: ['c4'], title: 'Site Engineer', employeeId: 'e2' },
    { id: 'u11', name: 'Debashish Mohanty', username: 'debashish', password: 'nexora@123', role: 'Site Engineer', companyIds: ['c2'], title: 'Site Engineer', employeeId: 'e3' },
  ])

  db.insert('settings', { id: 'cfg', labourRate: 700, machineryRate: 9000, gstDefault: 18, pf: { employeeRate: 12, employerRate: 12, wageCeiling: 15000 }, esic: { employeeRate: 0.75, employerRate: 3.25, ceiling: 21000 } })
  db.insertMany('locations', ['Main Warehouse', 'Fabrication Shed', 'Site Store – Pune', 'Site Store – Bhubaneswar'].map((name, i) => ({ id: 'l' + i, name })))

  /* ---------------- categories & items ---------------- */
  const cats = [['HDPE Pipes', 1], ['uPVC Pipes', 1], ['MS Pipes', 1], ['DI Pipes', 1], ['GI Pipes', 1], ['CPVC Pipes', 1], ['Fittings', 0], ['Valves & Flanges', 0], ['Consumables', 0], ['Fabricated Products', 0]] as const
  db.insertMany('categories', cats.map(([name, p], i) => ({ id: 'k' + i, name, isPipe: !!p, description: p ? 'Pipe material – classified by size, thickness & brand' : '' })))
  const catId: Record<string, string> = Object.fromEntries(cats.map(([n], i) => [n, 'k' + i]))
  const dens: any = { HDPE: 0.95, uPVC: 1.4, MS: 7.85, DI: 7.1, GI: 7.85, CPVC: 1.55 }
  const typeF: any = { HDPE: 1, uPVC: 0.7, MS: 2.6, DI: 4.5, GI: 2.1, CPVC: 1.4 }
  const gradeOf: any = { HDPE: 'PE100 PN10', uPVC: 'Class 3 / IS 4985', MS: 'IS 1239 Heavy', DI: 'K9 / IS 8329', GI: 'IS 1239 Medium', CPVC: 'SDR 11' }
  const pipeSpecs: [string, number, number, number, string][] = [
    ['HDPE', 63, 3.8, 6, 'Astral'], ['HDPE', 63, 3.8, 6, 'Supreme'], ['HDPE', 90, 5.4, 6, 'Supreme'], ['HDPE', 110, 5, 6, 'Astral'], ['HDPE', 110, 5, 6, 'Supreme'], ['HDPE', 110, 5, 6, 'Prince'],
    ['HDPE', 110, 6.6, 6, 'Astral'], ['HDPE', 160, 7.7, 6, 'Supreme'], ['HDPE', 160, 9.5, 6, 'Astral'], ['HDPE', 200, 11.9, 6, 'Prince'], ['HDPE', 250, 14.8, 12, 'Supreme'], ['HDPE', 315, 18.7, 12, 'Astral'],
    ['uPVC', 63, 3, 6, 'Finolex'], ['uPVC', 110, 5, 6, 'Finolex'], ['uPVC', 110, 5, 6, 'Supreme'], ['uPVC', 160, 5.7, 6, 'Prince'], ['uPVC', 200, 6.4, 6, 'Astral'],
    ['MS', 150, 5, 6, 'Jindal'], ['MS', 200, 6, 6, 'Jindal'], ['MS', 250, 6.35, 6, 'Tata'], ['MS', 300, 8, 12, 'Tata'],
    ['DI', 100, 6, 5.5, 'Electrosteel'], ['DI', 150, 6.5, 5.5, 'Electrosteel'], ['DI', 200, 7, 5.5, 'Jindal'],
    ['GI', 50, 3.65, 6, 'Tata'], ['GI', 80, 4, 6, 'Jindal'], ['GI', 100, 4.5, 6, 'Tata'],
    ['CPVC', 25, 3, 3, 'Astral'], ['CPVC', 40, 3.7, 3, 'Astral'],
  ]
  const items: any[] = pipeSpecs.map(([type, dia, thk, len, brand], i) => {
    const perM = Math.pow(dia / 110, 1.5) * Math.pow(thk / 5, 0.8) * 310 * typeF[type] * (brand === 'Astral' ? 1.06 : brand === 'Prince' ? 0.97 : 1)
    const kgm = (Math.PI * (dia - thk) * thk * dens[type]) / 1000
    const pr = Math.round((perM * len) / 5) * 5
    return { id: 'i' + (i + 1), code: `PIP-${String(i + 1).padStart(3, '0')}`, name: `${type} Pipe ${dia}mm × ${thk}mm × ${len}m – ${brand}`, categoryId: catId[type === 'HDPE' ? 'HDPE Pipes' : type === 'uPVC' ? 'uPVC Pipes' : type === 'MS' ? 'MS Pipes' : type === 'DI' ? 'DI Pipes' : type === 'GI' ? 'GI Pipes' : 'CPVC Pipes'], isPipe: true, pipeType: type, dia, thickness: thk, length: len, brand, grade: gradeOf[type], unit: 'Nos', weight: Math.round(kgm * len * 10) / 10, batch: `${brand.slice(0, 2).toUpperCase()}${25 + (i % 3)}-${String(100 + i * 7)}`, hsn: type === 'MS' || type === 'GI' || type === 'DI' ? '7306' : '3917', purchaseRate: pr, saleRate: Math.round((pr * 1.14) / 5) * 5, reorder: len >= 12 ? 25 : 60 }
  })
  const others: [string, string, string, number, number, number][] = [
    ['HDPE Elbow 90° 110mm', 'Fittings', 'Nos', 520, 610, 40], ['HDPE Equal Tee 110mm', 'Fittings', 'Nos', 760, 880, 30], ['HDPE Flange Adaptor 160mm', 'Fittings', 'Nos', 1450, 1690, 20], ['Electrofusion Coupler 110mm', 'Fittings', 'Nos', 980, 1150, 30],
    ['MS Flange 200mm PN10', 'Valves & Flanges', 'Nos', 1850, 2150, 15], ['Gate Valve 150mm CI', 'Valves & Flanges', 'Nos', 9800, 11400, 6], ['Butterfly Valve 200mm', 'Valves & Flanges', 'Nos', 15600, 18200, 4], ['Rubber Gasket 150mm', 'Valves & Flanges', 'Nos', 120, 160, 100],
    ['Welding Electrode 3.15mm (E6013)', 'Consumables', 'Kg', 128, 155, 150], ['Cutting Disc 4 inch', 'Consumables', 'Nos', 38, 52, 200], ['Zinc Primer Paint 20L', 'Consumables', 'Ltr', 210, 260, 100], ['Bolt Nut Set M16 (Galv.)', 'Consumables', 'Set', 46, 62, 300],
    ['Fabricated Pipe Spool – 200mm MS', 'Fabricated Products', 'Nos', 8900, 11800, 0], ['Fabricated Manifold Assembly 250mm', 'Fabricated Products', 'Nos', 36500, 46800, 0], ['Fabricated HDPE Bend 110mm (Mitred)', 'Fabricated Products', 'Nos', 1450, 1950, 0],
  ]
  others.forEach(([name, cat, unit, pr, sr, ro], j) => items.push({ id: 'i' + (items.length + 1), code: `${cat === 'Fabricated Products' ? 'FAB' : 'MAT'}-${String(j + 1).padStart(3, '0')}`, name, categoryId: catId[cat], isPipe: false, unit, purchaseRate: pr, saleRate: sr, reorder: ro, hsn: '7307', brand: cat === 'Fabricated Products' ? 'In-house' : pick(['Astral', 'Kirloskar', 'Jindal', 'Ador']), batch: '' }))
  const hdpe160 = items.find((i) => i.dia === 160 && i.thickness === 9.5)!; hdpe160.purchaseRate = 5000; hdpe160.saleRate = 5750
  db.insertMany('items', items)
  const it = (f: (i: any) => boolean) => items.find(f)!
  const FIN = { spool: it((i) => i.name.startsWith('Fabricated Pipe Spool')), manifold: it((i) => i.name.startsWith('Fabricated Manifold')), bend: it((i) => i.name.startsWith('Fabricated HDPE Bend')) }
  const MS200 = it((i) => i.pipeType === 'MS' && i.dia === 200), MS250 = it((i) => i.pipeType === 'MS' && i.dia === 250), H110 = it((i) => i.dia === 110 && i.brand === 'Astral' && i.thickness === 5)
  const rodI = it((i) => i.name.startsWith('Welding Electrode')), discI = it((i) => i.name.startsWith('Cutting Disc')), paintI = it((i) => i.name.startsWith('Zinc Primer'))

  /* ---------------- parties ---------------- */
  const suppliers = [
    ['s1', 'c1', 'Shree Polymers Pvt Ltd', 'Vadodara', 'Kirit Shah', 'Polymer / HDPE'], ['s2', 'c1', 'Gujarat Pipe Industries', 'Ahmedabad', 'Alpesh Modi', 'Pipes'], ['s3', 'c1', 'Omkar Fittings & Valves', 'Rajkot', 'Dhaval Gajera', 'Fittings'],
    ['s4', 'c2', 'Bharat Steel Tubes Ltd', 'Mumbai', 'Sanjay Kamat', 'MS / GI Pipes'], ['s5', 'c2', 'Western Polymers & Pipes', 'Pune', 'Rahul Joshi', 'HDPE Pipes'], ['s6', 'c2', 'National Flange Works', 'Thane', 'Imtiyaz Khan', 'Flanges'],
    ['s7', 'c3', 'Metro Welding Supplies', 'Vadodara', 'Hitesh Parmar', 'Consumables'], ['s8', 'c3', 'Bharat Steel Tubes Ltd', 'Mumbai', 'Sanjay Kamat', 'MS Pipes'], ['s9', 'c4', 'Kalinga Pipe Traders', 'Bhubaneswar', 'Subrat Das', 'HDPE / uPVC'], ['s10', 'c4', 'Eastern Fittings Co.', 'Cuttack', 'Biswajit Rout', 'Fittings'],
  ].map(([id, companyId, name, city, contact, category]) => ({ id, companyId, name, city, contact, category, phone: '+91 9' + rnd(100000000, 999999999), email: name.toLowerCase().replace(/[^a-z]+/g, '').slice(0, 12) + '@mail.in', gstin: '24' + 'AABCS' + rnd(1000, 9999) + 'M1Z' + rnd(1, 9), terms: pick(['30 days', '45 days', 'Advance', '15 days']), status: 'Active' }))
  db.insertMany('suppliers', suppliers)
  const customers: any[] = [
    ['cu1', 'c1', 'Sunrise Infra Developers', 'Ahmedabad'], ['cu2', 'c1', 'Bharat Agro Irrigation Ltd', 'Surat'], ['cu3', 'c1', 'Patel Construction Co.', 'Rajkot'], ['cu4', 'c1', 'Metro Water Works Authority', 'Gandhinagar'], ['cu5', 'c1', 'Rudra Industrial Park', 'Bharuch'],
    ['cu6', 'c2', 'Metro Water Works Authority', 'Vadodara'], ['cu7', 'c2', 'Pune Urban Services Board', 'Pune'], ['cu8', 'c2', 'Kalinga Urban Development Authority', 'Bhubaneswar'], ['cu9', 'c3', 'Gujarat Gas Distribution Co.', 'Vadodara'], ['cu10', 'c3', 'Apex Process Industries', 'Dahej'], ['cu11', 'c3', 'Sunrise Infra Developers', 'Ahmedabad'],
    ['cu12', 'c4', 'Western Industrial Gas Ltd', 'Mumbai'], ['cu13', 'c4', 'Ahmedabad Civic Works Dept.', 'Ahmedabad'], ['cu14', 'c4', 'Surat Textile Park Society', 'Surat'],
  ]  .map(([id, companyId, name, city]: any) => ({ id, companyId, name, city, contact: pick(['Mr. Desai', 'Ms. Iyer', 'Mr. Kapoor', 'Mr. Reddy', 'Ms. Fernandes']), phone: '+91 9' + rnd(100000000, 999999999), email: 'purchase@' + name.toLowerCase().replace(/[^a-z]+/g, '').slice(0, 10) + '.in', gstin: '24' + 'AAACC' + rnd(1000, 9999) + 'D1Z' + rnd(1, 9), creditDays: pick([15, 30, 45]), type: ['cu1','cu2','cu3','cu4','cu5'].includes(id) ? 'Trading' : 'Project / Govt', status: 'Active' }))
  db.insertMany('customers', customers)

  /* ---------------- opening stock ---------------- */
  const opening: any[] = []; const od = daysAgo(175)
  const openMap: Record<string, (i: any) => number> = {
    c1: (i) => (i.isPipe ? (i.length >= 12 ? rnd(12, 36) : rnd(50, 190)) : i.categoryId === catId['Fabricated Products'] ? 0 : rnd(80, 420)),
    c2: (i) => (i.isPipe && (i.dia >= 110 || i.pipeType === 'DI') ? (i.length >= 12 ? rnd(10, 25) : rnd(40, 120)) : !i.isPipe && i.categoryId !== catId['Fabricated Products'] ? rnd(40, 200) : 0),
    c3: (i) => (i.pipeType === 'MS' || i.pipeType === 'GI' ? rnd(40, 110) : i.categoryId === catId['Consumables'] || i.categoryId === catId['Valves & Flanges'] ? rnd(200, 700) : i.pipeType === 'HDPE' && i.dia === 110 ? rnd(40, 90) : 0),
    c4: (i) => (i.pipeType === 'HDPE' && i.dia >= 160 ? rnd(30, 80) : i.pipeType === 'MS' && i.dia >= 250 ? rnd(25, 60) : i.categoryId === catId['Fittings'] || i.categoryId === catId['Consumables'] ? rnd(60, 260) : 0),
  }
  for (const c of C) for (const i of items) { if (c === 'c2' && i.id === hdpe160.id) continue; const q = openMap[c](i); if (q > 0) opening.push({ companyId: c, itemId: i.id, qty: q, rate: i.purchaseRate, date: od, type: 'Opening', loc: c === 'c3' && !i.isPipe ? 'Fabrication Shed' : 'Main Warehouse', note: 'Opening balance' }) }
  db.insertMany('stockMoves', opening)

  const P: any[][] = [
    ['p1', 'c2', 'Narmada Rising Main – Phase II', 'LK-NRM-02', 'cu6', 'Metro Water Works Authority', 'Vadodara, Gujarat', 'e6', 'Active', 84000000, 160],
    ['p2', 'c2', 'Pune Smart City Water Distribution', 'LK-PSC-01', 'cu7', 'Pune Urban Services Board', 'Hinjewadi, Pune', 'e6', 'Active', 62500000, 120],
    ['p3', 'c2', 'Bhubaneswar Sewerage Network – Package 4', 'LK-BBSR-04', 'cu8', 'Kalinga Urban Development Authority', 'Bhubaneswar, Odisha', 'e6', 'Active', 41800000, 95],
    ['p4', 'c4', 'Mumbai Industrial Gas Pipeline', 'SI-MIG-01', 'cu12', 'Western Industrial Gas Ltd', 'Taloja MIDC, Navi Mumbai', 'e6', 'Active', 53200000, 80],
    ['p5', 'c4', 'Ahmedabad Storm Water Line – Zone 3', 'SI-ASW-03', 'cu13', 'Ahmedabad Civic Works Dept.', 'Naroda, Ahmedabad', 'e6', 'Active', 36400000, 70],
    ['p6', 'c4', 'Surat Textile Park Water Line', 'SI-STP-02', 'cu14', 'Surat Textile Park Society', 'Sachin GIDC, Surat', 'e6', 'Completed', 18900000, 210],
    ['p7', 'c1', 'Plant Water Network – Vatva Unit II', 'SP-PWN-01', 'cu5', 'Rudra Industrial Park', 'Vatva GIDC, Ahmedabad', 'e6', 'Planning', 7200000, 15],
  ]

  /* ---------------- purchase cycle ---------------- */
  const issues: any[] = []
  const pr = [] as any[], po = [] as any[], grn = [] as any[], bills = [] as any[], pays = [] as any[]
  const banks = C.map((c) => ({ id: 'bk_' + c, companyId: c, name: c === 'c1' ? 'HDFC Bank – Current A/c' : c === 'c2' ? 'ICICI Bank – Current A/c' : c === 'c3' ? 'Bank of Baroda – CC A/c' : 'SBI – Current A/c', type: 'Bank', opening: [38000000, 52000000, 24000000, 30000000][C.indexOf(c)] })).concat(C.map((c) => ({ id: 'cash_' + c, companyId: c, name: 'Cash in Hand', type: 'Cash', opening: 150000 }))) as any[]
  db.insertMany('banks', banks)
  const cnt: Record<string, number> = {}; const no = (p: string, c: string) => { const k = p + c; cnt[k] = (cnt[k] || 0) + 1; const sh = db.get('companies', c)!.short; return `${p}-${sh}-2026-${String(cnt[k]).padStart(4, '0')}` }
  const stockLineSets: Record<string, any[]> = {
    c1: items.filter((i) => i.isPipe && i.length === 6 && i.pipeType !== 'MS'), c2: items.filter((i) => i.isPipe && i.dia >= 110 && i.length === 6), c3: items.filter((i) => i.pipeType === 'MS' || i.categoryId === catId['Consumables']), c4: items.filter((i) => i.pipeType === 'HDPE' && i.dia >= 160 || i.categoryId === catId['Fittings']),
  }
  for (const c of C) {
    const sups = suppliers.filter((s) => s.companyId === c); const pool = stockLineSets[c]
    for (let n = 0; n < 9; n++) {
      const date = daysAgo(165 - n * 17 - rnd(0, 6)); const sup = pick(sups); const big = c === 'c2' || c === 'c4'; const ls = Array.from({ length: rnd(2, 3) }, () => { const i = pick(pool); return { itemId: i.id, desc: i.name, qty: big ? rnd(18, i.isPipe ? 46 : 120) : rnd(20, i.isPipe ? 90 : 160), rate: i.purchaseRate, unit: i.unit } })
      const t = docTotals(ls, 18); const poId = `po_${c}_${n}`, gId = `grn_${c}_${n}`, bId = `bill_${c}_${n}`
      if (big && n >= 1) { const gd = daysAgo(165 - n * 17 - 1); const prj = P.filter((x: any) => x[1] === c && x[8] === 'Active').map((x: any) => x[0]); ls.forEach((l: any, k: number) => issues.push({ companyId: c, projectId: prj[(n + k) % prj.length], itemId: l.itemId, qty: -Math.floor(l.qty * 0.82), rate: l.rate, date: gd, type: 'Outward', loc: 'Main Warehouse', note: 'Issued to site', issuedTo: 'Site Engineer' })) }
      po.push({ id: poId, companyId: c, no: no('PO', c), date, supplierId: sup.id, lines: ls, gstPct: 18, ...t, deliveryDate: daysAgo(165 - n * 17 - 8), status: 'Received', notes: '' })
      grn.push({ id: gId, companyId: c, no: no('GRN', c), date: daysAgo(165 - n * 17 - 4), supplierId: sup.id, poId, challanNo: 'CH-' + rnd(1000, 9999), vehicleNo: `GJ-${rnd(1, 38)}-AB-${rnd(1000, 9999)}`, lines: ls, receivedBy: 'Store' })
      const due = daysAgo(165 - n * 17 - 4 - 30 * -1 * -1 + 0)
      bills.push({ id: bId, companyId: c, no: no('PB', c), billNo: 'SB/' + rnd(1000, 9999), date: daysAgo(165 - n * 17 - 3), supplierId: sup.id, grnId: gId, lines: ls, gstPct: 18, ...t, dueDate: daysAgo(165 - n * 17 - 3 - 30) })
      const paidFrac = R() < 0.72 ? 1 : R() < 0.5 ? 0.5 : 0
      if (paidFrac) pays.push({ companyId: c, type: 'Payment', date: daysAgo(165 - n * 17 - 1), refType: 'bill', refId: bId, partyName: sup.name, amount: Math.round(t.amount * paidFrac), mode: pick(['NEFT', 'RTGS', 'Cheque']), bankId: 'bk_' + c, refNo: 'UTR' + rnd(100000, 999999) })
    }
  }
  /* the headline intercompany story: LK buys ₹5,00,000 of HDPE pipes */
  const lkLines = [{ itemId: hdpe160.id, desc: hdpe160.name, qty: 100, rate: 5000, unit: 'Nos' }]
  po.push({ id: 'po_lk5', companyId: 'c2', no: no('PO', 'c2'), date: daysAgo(9), supplierId: 's5', lines: lkLines, gstPct: 0, ...docTotals(lkLines, 0), status: 'Received', deliveryDate: daysAgo(6) })
  grn.push({ id: 'grn_lk5', companyId: 'c2', no: no('GRN', 'c2'), date: daysAgo(6), supplierId: 's5', poId: 'po_lk5', challanNo: 'CH-7781', vehicleNo: 'MH-12-KT-4410', lines: lkLines, receivedBy: 'Store' })
  bills.push({ id: 'bill_lk5', companyId: 'c2', no: no('PB', 'c2'), billNo: 'WP/2214', date: daysAgo(6), supplierId: 's5', grnId: 'grn_lk5', lines: lkLines, gstPct: 0, ...docTotals(lkLines, 0), dueDate: daysAgo(-24) })
  pr.push(...[['c1', 'Replenish HDPE 110mm stock', 'Approved'], ['c2', 'DI pipes for Narmada Phase II', 'Pending'], ['c3', 'Welding electrodes & cutting discs', 'Pending'], ['c4', 'HDPE 250mm for storm water line', 'Approved']].map(([c, n, st], i) => ({ id: 'pr' + i, companyId: c, no: no('PR', c), date: daysAgo(3 + i), requestedBy: 'Store', priority: pick(['High', 'Medium']), status: st, notes: n, lines: [{ itemId: pick(stockLineSets[c]).id, qty: rnd(20, 60), rate: 0, desc: n, unit: 'Nos' }] })))
  po.push(...['c1', 'c3'].map((c, i) => { const sup = suppliers.find((s) => s.companyId === c)!; const ls = [{ itemId: stockLineSets[c][i].id, desc: stockLineSets[c][i].name, qty: 40, rate: stockLineSets[c][i].purchaseRate, unit: 'Nos' }]; return { id: 'po_open' + i, companyId: c, no: no('PO', c), date: daysAgo(2), supplierId: sup.id, lines: ls, gstPct: 18, ...docTotals(ls, 18), deliveryDate: daysAgo(-5), status: 'Sent' } }))
  db.insertMany('purchaseRequests', pr); db.insertMany('purchaseOrders', po); db.insertMany('grns', grn); db.insertMany('bills', bills)
  for (const g of grn) postDocMoves(g.id, 'grn', g.companyId, g.date, 'GRN', 1, g.lines)
  db.insertMany('stockMoves', issues.filter((x) => x.itemId !== hdpe160.id))
  const retLines = [{ itemId: stockLineSets.c1[2].id, desc: stockLineSets.c1[2].name, qty: 6, rate: stockLineSets.c1[2].purchaseRate, unit: 'Nos', reason: 'Damaged in transit' }]
  db.insert('purchaseReturns', { id: 'ret1', companyId: 'c1', no: no('PRT', 'c1'), date: daysAgo(20), supplierId: 's2', lines: retLines, gstPct: 18, ...docTotals(retLines, 18), reason: 'Damaged in transit' }); postDocMoves('ret1', 'return', 'c1', daysAgo(20), 'Purchase Return', -1, retLines)

  /* ---------------- sales cycle ---------------- */
  const qts = [] as any[], sos = [] as any[], invs = [] as any[]
  for (const c of C) {
    const cus = customers.filter((x) => x.companyId === c); const pool = stockLineSets[c]
    for (let n = 0; n < 12; n++) {
      const date = daysAgo(160 - n * 13 - rnd(0, 5)); const cu = pick(cus)
      const ls = Array.from({ length: rnd(1, 3) }, () => { const i = pick(pool); return { itemId: i.id, desc: i.name, qty: c === 'c2' || c === 'c4' ? rnd(6, 20) : c === 'c1' ? rnd(35, 95) : rnd(18, 60), rate: i.saleRate, unit: i.unit } })
      const t = docTotals(ls, 18); const id = `inv_${c}_${n}`
      invs.push({ id, companyId: c, no: no('INV', c), date, customerId: cu.id, lines: ls, gstPct: 18, ...t, dueDate: daysAgo(160 - n * 13 - 5 - cu.creditDays) })
      if (n % 3 === 0) { qts.push({ id: `qt_${c}_${n}`, companyId: c, no: no('QT', c), date: daysAgo(160 - n * 13 + 9), customerId: cu.id, validTill: daysAgo(160 - n * 13 - 6), lines: ls, gstPct: 18, ...t, status: 'Accepted' }); sos.push({ id, companyId: c, soId: 'so', no: no('SO', c), date: daysAgo(160 - n * 13 + 3), customerId: cu.id, lines: ls, gstPct: 18, ...t, deliveryDate: date, status: 'Delivered' }) }
      const pf = R() < 0.75 ? 1 : R() < 0.5 ? 0.6 : 0
      if (pf) pays.push({ companyId: c, type: 'Receipt', date: daysAgo(160 - n * 13 - rnd(3, 25)), refType: 'invoice', refId: id, partyName: cu.name, amount: Math.round(t.amount * pf), mode: pick(['NEFT', 'RTGS', 'Cheque', 'UPI']), bankId: 'bk_' + c, refNo: 'RC' + rnd(100000, 999999) })
    }
    for (let n = 0; n < 2; n++) { const cu = pick(cus); const i = pick(pool); const ls = [{ itemId: i.id, desc: i.name, qty: rnd(20, 60), rate: i.saleRate, unit: i.unit }]; qts.push({ id: `qtn_${c}_${n}`, companyId: c, no: no('QT', c), date: daysAgo(4 + n * 3), customerId: cu.id, validTill: daysAgo(-12), lines: ls, gstPct: 18, ...docTotals(ls, 18), status: pick(['Sent', 'Draft']) }) }
  }
  sos.forEach((s) => { s.id = 'so_' + s.id })
  db.insertMany('quotations', qts); db.insertMany('salesOrders', sos); db.insertMany('invoices', invs)
  for (const v of invs) postDocMoves(v.id, 'invoice', v.companyId, v.date, 'Sale', -1, v.lines)
  db.insertMany('payments', pays)

  /* ---------------- leads, followups, comms ---------------- */
  const leads: any[][] = [['c1', 'Greenfield Agro Pvt Ltd', 'Mr. Shah', 'Website', 'HDPE 110mm × 4,000 m irrigation', 1850000, 'Qualified'], ['c1', 'Navkar Developers', 'Ms. Bhatt', 'Referral', 'uPVC & fittings for township', 920000, 'Proposal'], ['c1', 'Shakti Chemicals', 'Mr. Doshi', 'Exhibition', 'MS pipes 200mm', 2650000, 'New'], ['c3', 'Apex Process Industries', 'Mr. Menon', 'Existing client', 'Piping spools – Phase 2', 4200000, 'Proposal'], ['c3', 'Kiran Pharma', 'Ms. Dave', 'Cold call', 'Fabricated manifold', 1350000, 'Contacted'], ['c2', 'Konkan Water Supply Scheme', 'Mr. Sawant', 'Tender', 'HDPE 315mm rising main', 38500000, 'Qualified'], ['c4', 'Odisha Smart Industrial Estate', 'Mr. Panda', 'Tender', 'MS 250mm gas pipeline', 21000000, 'Proposal'], ['c2', 'Nashik Municipal Council', 'Mr. Jadhav', 'Referral', 'DI 200mm distribution', 15400000, 'Lost']] as any[][]
  db.insertMany('leads', leads.map(([c, name, contact, source, interest, value, status], i) => ({ id: 'ld' + i, companyId: c, name, contact, phone: '+91 9' + rnd(100000000, 999999999), source, interest, value, status, date: daysAgo(30 - i * 3), assignedTo: 'Sales Team' })))
  db.insertMany('followups', [0, 1, 3, 5, 6, 2].map((li, i) => ({ id: 'fu' + i, companyId: leads[li][0], leadId: 'ld' + li, title: ['Share revised price list', 'Site visit & measurement', 'Send quotation revision', 'Technical presentation', 'Discuss tender documents', 'Call for requirement clarity'][i], type: pick(['Call', 'Visit', 'Email', 'Meeting']), dueDate: daysAgo(2 - i * 2), status: i < 2 ? 'Pending' : i === 2 ? 'Done' : 'Pending', notes: '' })))
  db.insertMany('comms', customers.slice(0, 9).map((cu, i) => ({ id: 'cm' + i, companyId: cu.companyId, customerId: cu.id, date: daysAgo(i * 4 + 1), channel: pick(['Call', 'WhatsApp', 'Email', 'Meeting']), subject: pick(['Rate negotiation', 'Delivery schedule', 'Payment reminder', 'Technical clarification', 'Site inspection']), summary: pick(['Discussed revised rate for next lot; client agreed to confirm by Friday.', 'Shared dispatch plan, vehicle details and ETA.', 'Reminder sent for pending invoice; promised release this week.', 'Clarified pressure class and thickness requirement.']), by: 'Sales Team' })))

  /* ---------------- employees ---------------- */
  db.insertMany('departments', ['Sales & Marketing', 'Purchase & Stores', 'Fabrication', 'Projects & Site', 'Accounts & Finance', 'Admin & HR'].map((name, i) => ({ id: 'd' + i, name, head: '' })))
  const emps: any[] = [
    ['e1', 'Sagar Pawar', 'Site Engineer', 'd3', 'c2', 'Permanent', 32000, 'u7'], ['e2', 'Rohit Naik', 'Site Engineer', 'd3', 'c4', 'Permanent', 30000, 'u10'], ['e3', 'Debashish Mohanty', 'Site Engineer', 'd3', 'c2', 'Permanent', 29000, 'u11'], ['e4', 'Kunal Mehta', 'Site Engineer', 'd3', 'c2', 'Permanent', 28000],
    ['e5', 'Prakash Jena', 'Site Engineer', 'd3', 'c4', 'Permanent', 27000], ['e6', 'Amit Kulkarni', 'Project Manager', 'd3', 'c2', 'Permanent', 78000, 'u6'], ['e7', 'Imran Sheikh', 'Fabrication Supervisor', 'd2', 'c3', 'Permanent', 42000, 'u8'], ['e8', 'Nilesh Joshi', 'Accounts Manager', 'd4', 'c1', 'Permanent', 65000, 'u3'],
    ['e9', 'Hardik Desai', 'Purchase Manager', 'd1', 'c1', 'Permanent', 55000, 'u4'], ['e10', 'Pooja Trivedi', 'Sales Manager', 'd0', 'c1', 'Permanent', 52000, 'u5'], ['e11', 'Vikram Rathod', 'Store Manager', 'd1', 'c1', 'Permanent', 36000, 'u9'], ['e12', 'Ganesh Pawar', 'Welder', 'd2', 'c3', 'Contract', 0],
    ['e13', 'Santosh Yadav', 'Welder', 'd2', 'c3', 'Contract', 0], ['e14', 'Ramesh Bhoi', 'Fitter', 'd2', 'c3', 'Contract', 0], ['e15', 'Suresh Rathva', 'Machine Operator', 'd3', 'c2', 'Contract', 0], ['e16', 'Dilip Solanki', 'Foreman', 'd3', 'c2', 'Contract', 0],
    ['e17', 'Mahesh Sahu', 'Pipe Fitter', 'd3', 'c2', 'Contract', 0], ['e18', 'Bikash Nayak', 'Helper', 'd3', 'c2', 'Contract', 0], ['e19', 'Anil Chauhan', 'Surveyor', 'd3', 'c4', 'Permanent', 24000], ['e20', 'Sunil Gaikwad', 'Machine Operator', 'd3', 'c4', 'Contract', 0],
    ['e21', 'Manoj Tiwari', 'Store Keeper', 'd1', 'c3', 'Permanent', 22000], ['e22', 'Kavita Rao', 'HR & Admin Executive', 'd5', 'c1', 'Permanent', 34000],
  ].map(([id, name, designation, departmentId, companyId, type, gross, userId], i) => ({ id, name, code: 'EMP' + String(i + 101), designation, departmentId, companyId, type, userId, phone: '+91 9' + rnd(100000000, 999999999), joinDate: daysAgo(rnd(200, 1600)), status: 'Active', gross, uan: '1012' + rnd(10000000, 99999999), esicNo: type === 'Contract' || Number(gross) <= 21000 ? '31' + rnd(1000000000, 9999999999) : '' }))
  db.insertMany('employees', emps)
  db.insertMany('salary', emps.map((e: any) => e.type === 'Contract' ? { id: 'sl_' + e.id, employeeId: e.id, companyId: e.companyId, payType: 'Daily', dailyRate: ({ Welder: 850, Fitter: 700, 'Machine Operator': 900, Foreman: 950, 'Pipe Fitter': 680, Helper: 520 } as any)[e.designation] || 600, pfApplicable: true, esicApplicable: true } : { id: 'sl_' + e.id, employeeId: e.id, companyId: e.companyId, payType: 'Monthly', basic: Math.round(e.gross * 0.5), hra: Math.round(e.gross * 0.2), allowances: Math.round(e.gross * 0.3), pfApplicable: true, esicApplicable: e.gross <= 21000 }))

  /* ---------------- projects, WOs, daily site reports ---------------- */
  db.insertMany('projects', P.map(([id, companyId, name, code, customerId, clientName, location, managerId, status, contractValue, startAgo]: any) => ({ id, companyId, name, code, customerId, clientName, location, managerId, status, contractValue, startDate: daysAgo(startAgo), endDate: daysAgo(-(status === 'Completed' ? -20 : 180 + (id.charCodeAt(1) * 7) % 120)), woNumber: '' })))
  // [id, projectId, company, woNo, category, size, thick, pipeLen, rate, target%, base m/day, engineer, startAgo, site]
  const W: any[] = [
    ['w1', 'p1', 'c2', 'WO/NRM/2026/014', 'HDPE', 315, 18.7, 12, 3920, 0.46, 78, 'e1', 58, 'Ch. 4+200 – 6+850'], ['w2', 'p1', 'c2', 'WO/NRM/2026/015', 'DI', 200, 7, 5.5, 4650, 0.31, 54, 'e3', 44, 'Ch. 0+000 – 2+100'],
    ['w3', 'p2', 'c2', 'WO/PSC/2026/007', 'HDPE', 160, 9.5, 6, 1480, 0.62, 205, 'e4', 56, 'Sector 7 – Phase 2 lane'], ['w4', 'p2', 'c2', 'WO/PSC/2026/009', 'HDPE', 110, 5, 6, 905, 0.38, 262, 'e4', 40, 'Hinjewadi Ph-3 internal'],
    ['w5', 'p3', 'c2', 'WO/BBSR/2026/004', 'uPVC', 200, 6.4, 6, 1320, 0.41, 112, 'e3', 50, 'Zone B – Nayapalli trunk'],
    ['w6', 'p4', 'c4', 'WO/MIG/2026/002', 'MS', 250, 6.35, 12, 5200, 0.52, 46, 'e2', 52, 'Block C – Pipe rack 2'], ['w7', 'p5', 'c4', 'WO/ASW/2026/011', 'HDPE', 250, 14.8, 12, 3150, 0.27, 88, 'e5', 38, 'Naroda Road – Ch. 0+000'], ['w8', 'p6', 'c4', 'WO/STP/2025/021', 'HDPE', 200, 11.9, 6, 2480, 1, 120, 'e5', 60, 'Complete line'],
    ['w9', 'p7', 'c1', 'WO/PWN/2026/001', 'uPVC', 110, 5, 6, 760, 0.12, 180, 'e19', 14, 'Unit II yard'],
  ]
  W.forEach((w) => { const itm = items.find((i) => i.pipeType === w[4] && i.dia === w[5] && i.isPipe); if (itm) w[8] = Math.round((((itm.purchaseRate / itm.length) * 1.34) + 560) / 10) * 10 })
  const reports: any[] = []; const stat = ['In Progress', 'In Progress', 'In Progress', 'Completed Today', 'Delayed']
  for (const w of W) {
    const tot: any[] = []; const startAgo = w[12]
    for (let d = startAgo; d >= (w[0] === 'w8' ? 30 : 0); d--) { const dt = daysAgo(d); if (isSun(dt)) continue; const rain = R() < 0.07; const m = rain ? 0 : Math.round(w[10] * (0.7 + R() * 0.6) * (d % 11 === 0 ? 0.4 : 1)); tot.push({ dt, m, rain }) }
    const total = sum(tot, (x) => x.m); w.push(Math.ceil(total / w[9] / 50) * 50)
    tot.forEach(({ dt, m, rain }, k) => {
      const delayed = rain || m < w[10] * 0.55
      reports.push({ id: `sr_${w[0]}_${k}`, companyId: w[2], projectId: w[1], woId: w[0], date: dt, location: w[13], pipeSize: `${w[5]} mm`, metersToday: m, pipesInstalled: Math.round(m / w[7]), manpower: rnd(9, 22), machinery: pick(['JCB 3DX, Excavator PC200', 'Excavator PC130, Side-boom', 'JCB, Butt-fusion machine', 'Excavator PC200, Hydra crane', 'Trench compactor, JCB']), workDescription: rain ? 'Work stopped due to rain – site secured' : pick(['Trenching, bedding and pipe laying', 'Pipe laying with butt-fusion jointing', 'Joint welding, hydro test of completed stretch', 'Excavation, laying and backfilling', 'Alignment, laying and flange jointing']), status: rain ? 'Weather Hold' : delayed ? 'Delayed' : pick(stat), remarks: delayed && !rain ? pick(['Rock strata encountered', 'Utility crossing – waiting for clearance', 'Material shortage for 2 hrs']) : '', photos: R() < 0.08 ? [sitePhotoSvg(`${w[13]} – ${dt}`, rnd(180, 220))] : [], docs: [], engineerId: w[11], submittedAt: dt + 'T18:' + String(rnd(10, 55)).padStart(2, '0') + ':00' })
    })
  }
  db.insertMany('workOrders', W.map((w) => ({ id: w[0], projectId: w[1], companyId: w[2], woNumber: w[3], date: daysAgo(w[12] + 5), customerId: P.find((p) => p[0] === w[1])![4], description: `${w[4]} pipeline laying – ${w[5]}mm`, pipeCategory: w[4], pipeSize: w[5], thickness: w[6], contractedQty: w[14], unit: 'Mtr', rate: w[8], value: w[14] * w[8], startDate: daysAgo(w[12]), dueDate: daysAgo(-120), status: w[0] === 'w8' ? 'Completed' : 'Active', site: w[13] })))
  db.insertMany('siteReports', reports)
  db.update('projects', 'p1', { woNumber: 'WO/NRM/2026/014' })
  const ra: any[] = []; const raPay: any[] = []
  P.forEach(([pid, c, , , cu]: any) => {
    const ws = W.filter((w) => w[1] === pid); const earned = sum(ws, (w) => sum(reports.filter((r) => r.woId === w[0]), (r) => r.metersToday) * w[8]); const contract = sum(ws, (w) => w[14] * w[8])
    db.update('projects', pid, { contractValue: Math.round((contract * 1.04) / 1000) * 1000 })
    if (!earned) return
    ;[[75, 0.3], [45, 0.3], [14, 0.24]].forEach(([ago, f], k) => {
      if (pid === 'p7' && k < 2) return
      const sub = Math.round((earned * f) / 100) * 100; const ln = [{ desc: `Running Account Bill No. ${k + 1} – pipeline work executed`, qty: 1, rate: sub, unit: 'Lot' }]; const t = docTotals(ln, 18); const id = `ra_${pid}_${k}`
      ra.push({ id, companyId: c, no: no('INV', c), date: daysAgo(ago as number), customerId: cu, projectId: pid, lines: ln, gstPct: 18, ...t, dueDate: daysAgo((ago as number) - 30), noStock: true, notes: 'RA Bill' })
      if (k < 2) raPay.push({ companyId: c, type: 'Receipt', date: daysAgo((ago as number) - 22), refType: 'invoice', refId: id, partyName: db.get('customers', cu)?.name, amount: t.amount, mode: 'RTGS', bankId: 'bk_' + c, refNo: 'RTGS' + rnd(100000, 999999) })
    })
  })
  db.insertMany('invoices', ra); db.insertMany('payments', raPay)
  db.setAll('projects', db.all('projects').map((p) => ({ ...p, woNumber: W.find((w) => w[1] === p.id)?.[3] || '' })))
  db.insertMany('allocations', emps.filter((e) => e.designation !== 'Accounts Manager' && ['c2', 'c4'].includes(e.companyId)).map((e, i) => ({ id: 'al' + i, companyId: e.companyId, employeeId: e.id, projectId: e.companyId === 'c2' ? ['p1', 'p2', 'p3'][i % 3] : ['p4', 'p5'][i % 2], from: daysAgo(40), to: '', role: e.designation })))

  // project material outward (consumption)
  const outs: any[] = []
  const outPlan: [string, string, any, number][] = [['c2', 'p1', it((i) => i.pipeType === 'HDPE' && i.dia === 315), 0], ['c2', 'p2', it((i) => i.dia === 160 && i.thickness === 7.7), 0], ['c2', 'p2', H110, 0], ['c2', 'p3', it((i) => i.pipeType === 'uPVC' && i.dia === 200), 0], ['c4', 'p4', MS250, 0], ['c4', 'p5', it((i) => i.pipeType === 'HDPE' && i.dia === 250), 0]]
  outPlan.forEach(([c, p, itm], k) => { for (let n = 0; n < 4; n++) outs.push({ companyId: c, projectId: p, itemId: itm.id, qty: -rnd(6, 18), rate: itm.purchaseRate, date: daysAgo(36 - n * 8 - k), type: 'Outward', loc: 'Main Warehouse', note: 'Issued to site', issuedTo: 'Site Engineer' }) })
  db.insertMany('stockMoves', outs)

  /* ---------------- site expenses & advances ---------------- */
  const engs = [['e1', 'c2', 'p1'], ['e3', 'c2', 'p2'], ['e4', 'c2', 'p3'], ['e2', 'c4', 'p4'], ['e5', 'c4', 'p5']]
  const advs: any[] = [], exps: any[] = [], reimb: any[] = []
  engs.forEach(([e, c, p], k) => {
    ;[44, 26, 9].forEach((ago, j) => advs.push({ id: `adv_${e}_${j}`, companyId: c, employeeId: e, projectId: p, date: daysAgo(ago), amount: [10000, 15000, 10000][j], mode: pick(['Cash', 'Bank Transfer', 'UPI']), purpose: 'Site expenses advance', givenBy: 'Accounts' }))
    const cats: [string, number, number][] = [['Petrol / Fuel', 300, 900], ['Food & Refreshments', 150, 450], ['Transportation', 200, 800], ['Labour Payment', 800, 2500], ['Site Material (Local)', 400, 1800], ['Accommodation', 600, 1500], ['Tools & Repairs', 250, 1200], ['Other', 100, 500]]
    for (let n = 0; n < 24; n++) {
      const [cat, lo, hi] = pick(cats); const ago = 42 - Math.floor(n * 1.7); const amt = Math.round(rnd(lo, hi) / 10) * 10; const own = R() < 0.1
      const status = ago > 14 ? (R() < 0.94 ? 'Approved' : 'Rejected') : ago > 4 ? pick(['Approved', 'Pending']) : 'Pending'
      exps.push({ id: `ex_${e}_${n}`, companyId: c, employeeId: e, projectId: p, date: daysAgo(ago), category: cat, description: { 'Petrol / Fuel': 'Petrol for site vehicle', 'Food & Refreshments': 'Team lunch at site', Transportation: 'Auto / pickup hire', 'Labour Payment': 'Daily wages – extra labour', 'Site Material (Local)': 'Local purchase – clamps, tape, binding wire', Accommodation: 'Lodge – night stay', 'Tools & Repairs': 'Hammer drill bit & repair', Other: 'Miscellaneous site expense' }[cat], amount: amt, payMode: own ? 'Own Pocket' : pick(['Cash', 'Cash', 'UPI']), receipts: R() < 0.55 ? [receiptSvg(cat.split(' ')[0].toUpperCase(), amt, rnd(190, 240))] : [], status, approvedBy: status === 'Approved' ? 'Amit Kulkarni' : '' })
    }
    if (k === 0) reimb.push({ id: 'rb0', companyId: c, employeeId: e, date: daysAgo(12), amount: 1200, mode: 'Bank Transfer', note: 'Reimbursed – own pocket expenses' })
  })
  db.insertMany('advances', advs); db.insertMany('expenses', exps); db.insertMany('reimbursements', reimb)

  /* ---------------- fabrication ---------------- */
  const po1: any[] = [
    ['fo1', 'c3', FIN.spool, 120, MS200, 1, 'In Progress', 'Welding', 'cu9', 12, -6, 'Spools for gas distribution skid'], ['fo2', 'c3', FIN.manifold, 14, MS250, 3, 'In Progress', 'Fitting', 'cu10', 22, -14, 'Manifold assemblies – Phase 2'], ['fo3', 'c3', FIN.bend, 260, H110, 1, 'Completed', 'Ready', 'cu11', 40, -25, 'Mitred bends for township'],
    ['fo4', 'c3', FIN.spool, 80, MS200, 1, 'Planned', 'Cutting', 'cu9', 3, -20, 'Planned – awaiting raw material'], ['fo5', 'c1', FIN.bend, 150, H110, 1, 'In Progress', 'Testing', 'cu3', 9, -8, 'Bends for irrigation project'],
  ]
  const fo = po1.map(([id, c, f, q, raw, per, status, stage, cu, ago, due, note], i) => ({ id, companyId: c, no: no('PRD', c), date: daysAgo(ago), finishedItemId: f.id, qty: q, rawItemId: raw.id, rawPerUnit: per, dueDate: daysAgo(due), supervisorId: 'e7', customerId: cu, status, stage, labourCost: Math.round(q * f.purchaseRate * 0.06), overheadCost: Math.round(q * f.purchaseRate * 0.04), notes: note }))
  db.insertMany('productionOrders', fo)
  const pe: any[] = [], pm: any[] = []
  const planE: [string, number, number, number][] = [['fo1', 7, 12, 1], ['fo2', 6, 1, 0], ['fo3', 10, 26, 5], ['fo5', 5, 18, 2]]
  planE.forEach(([oid, nDays, perDay, rej]) => {
    const o = fo.find((x) => x.id === oid)!; let made = 0; const target = oid === 'fo3' ? o.qty : null
    for (let n = 0; n < nDays; n++) {
      let q = Math.round(perDay * (0.8 + R() * 0.4)); if (target !== null && n === nDays - 1) q = o.qty - made; if (oid === 'fo2') q = rnd(1, 3)
      made += q; const rj = n % 3 === 0 ? rej : 0; const id = `pe_${oid}_${n}`; const d = daysAgo(nDays - n + (oid === 'fo3' ? 14 : 0))
      pe.push({ id, companyId: o.companyId, orderId: oid, date: d, shift: pick(['Day', 'Day', 'Night']), producedQty: q, rejectQty: rj, rawConsumed: (q + rj) * o.rawPerUnit, remarks: rj ? 'Weld porosity – rework' : '', enteredBy: 'Imran Sheikh' })
      pm.push({ companyId: o.companyId, itemId: o.rawItemId, qty: -(q + rj) * o.rawPerUnit, rate: db.get('items', o.rawItemId)?.purchaseRate, date: d, type: 'Production Out', refId: id, refType: 'production', loc: 'Fabrication Shed', note: o.no }, { companyId: o.companyId, itemId: o.finishedItemId, qty: q, rate: db.get('items', o.finishedItemId)?.purchaseRate, date: d, type: 'Production In', refId: id, refType: 'production', loc: 'Fabrication Shed', note: o.no })
    }
  })
  db.insertMany('productionEntries', pe); db.insertMany('stockMoves', pm)
  // top up raw stock for fabrication so it never goes negative
  const sm: any = {}; db.all('stockMoves').forEach((m) => { const k = m.companyId + m.itemId; sm[k] = (sm[k] || 0) + m.qty })
  const topUp = Object.entries(sm).filter(([, v]: any) => v < 5).map(([k, v]: any) => ({ companyId: k.slice(0, 2), itemId: k.slice(2), qty: Math.abs(v) + rnd(40, 120), rate: db.get('items', k.slice(2))?.purchaseRate, date: od, type: 'Opening', loc: 'Main Warehouse', note: 'Opening balance' }))
  if (topUp.length) db.insertMany('stockMoves', topUp)
  // make sure the LK headline item has the purchased 100
  void [rodI, discI, paintI]

  /* ---------------- intercompany (history) ---------------- */
  const tr = { id: 'tr_seed1', no: 'ICT-2026-0001', date: daysAgo(18), fromCompanyId: 'c2', toCompanyId: 'c1', itemId: MS200.id, qty: 40, rate: 4200, gstPct: 18, status: 'Pending', note: 'Surplus MS pipes from Narmada site store', fromLoc: 'Main Warehouse', toLoc: 'Main Warehouse' }
  db.insert('transfers', tr)
  db.insertMany('stockMoves', [{ companyId: 'c2', itemId: MS200.id, qty: 60, rate: 4200, date: daysAgo(30), type: 'Opening', loc: 'Main Warehouse', note: 'Surplus stock' }])
  postTransfer(db.get('transfers', 'tr_seed1')!)
  {
    const bal: Record<string, number> = {}; db.all('stockMoves').forEach((m) => { const k = m.companyId + '|' + m.itemId + '|' + m.loc; bal[k] = (bal[k] || 0) + m.qty })
    const fix = Object.entries(bal).filter(([, v]) => v < 0).map(([k, v]) => { const [c, i, l] = k.split('|'); return { companyId: c, itemId: i, qty: Math.ceil(-v) + rnd(10, 40), rate: db.get('items', i)?.purchaseRate, date: od, type: 'Opening', loc: l, note: 'Opening balance' } })
    if (fix.length) db.insertMany('stockMoves', fix)
  }

  /* ---------------- accounting ---------------- */
  const coa: [string, string, string][] = [['1001', 'Cash in Hand', 'Asset'], ['1002', 'Bank Accounts', 'Asset'], ['1100', 'Accounts Receivable', 'Asset'], ['1200', 'Inventory – Stock in Hand', 'Asset'], ['1300', 'Advances to Employees', 'Asset'], ['1400', 'GST Input Credit', 'Asset'], ['2001', 'Accounts Payable', 'Liability'], ['2100', 'GST Payable', 'Liability'], ['2200', 'Salary & Statutory Payable', 'Liability'], ['3001', 'Owner\'s Capital', 'Equity'], ['3100', 'Retained Earnings', 'Equity'], ['4001', 'Sales – Trading', 'Income'], ['4002', 'Contract / Project Revenue', 'Income'], ['4003', 'Fabrication Income', 'Income'], ['5001', 'Purchases – Material', 'Expense'], ['5002', 'Site & Project Expenses', 'Expense'], ['5003', 'Salaries & Wages', 'Expense'], ['5004', 'Rent & Utilities', 'Expense'], ['5005', 'Fuel & Transport', 'Expense'], ['5006', 'Professional Fees', 'Expense']]
  db.insertMany('accounts', C.flatMap((c) => coa.map(([code, name, type]) => ({ id: `ac_${c}_${code}`, companyId: c, code, name, type, balanceType: type === 'Asset' || type === 'Expense' ? 'Debit' : 'Credit' }))))
  const bx: any[] = []; const bcat: [string, number, number][] = [['Rent', 28000, 65000], ['Electricity', 9000, 34000], ['Fuel & Transport', 6000, 28000], ['Office Supplies', 2000, 9000], ['Professional Fees', 5000, 25000], ['Insurance', 8000, 22000], ['Repairs & Maintenance', 3000, 18000], ['Telephone & Internet', 1500, 6000]]
  for (const c of C) for (let m = 0; m < 6; m++) for (const [cat, lo, hi] of bcat.slice(0, 4 + (m % 4))) bx.push({ companyId: c, date: daysAgo(m * 30 + rnd(2, 22)), category: cat, description: `${cat} – ${new Date(Date.now() - m * 30 * 864e5).toLocaleString('en-IN', { month: 'short' })}`, amount: Math.round(rnd(lo, hi) / 50) * 50, payMode: pick(['Bank', 'Cash', 'UPI']), bankId: 'bk_' + c })
  db.insertMany('bizExpenses', bx)
  db.insertMany('journals', C.slice(0, 3).map((c, i) => ({ id: 'jr' + i, companyId: c, no: no('JV', c), date: daysAgo(10 + i * 7), debitId: `ac_${c}_5006`, creditId: `ac_${c}_1002`, amount: [18000, 24000, 12500][i], narration: ['Audit fee paid', 'Legal & compliance charges', 'Consultancy – ISO surveillance'][i] })))

  /* ---------------- attendance, leaves, payroll ---------------- */
  const att: any[] = []
  for (const e of emps) for (let d = 62; d >= 0; d--) { const dt = daysAgo(d); if (isSun(dt)) continue; const r = R(); const st = r < 0.88 ? 'Present' : r < 0.93 ? 'Half Day' : r < 0.97 ? 'Absent' : 'Paid Leave'; att.push({ companyId: e.companyId, employeeId: e.id, date: dt, status: st, checkIn: st === 'Absent' || st === 'Paid Leave' ? '' : `0${rnd(8, 9)}:${String(rnd(0, 59)).padStart(2, '0')}`, checkOut: st === 'Present' ? `1${rnd(7, 8)}:${String(rnd(0, 59)).padStart(2, '0')}` : st === 'Half Day' ? '13:30' : '', projectId: ['c2', 'c4'].includes(e.companyId) ? allocProject(e) : '' }) }
  function allocProject(e: any) { const a = db.all('allocations').find((x) => x.employeeId === e.id); return a?.projectId || '' }
  db.insertMany('attendance', att)
  db.insertMany('leaves', [['e1', 'Casual Leave', 6, 8, 'Approved'], ['e9', 'Sick Leave', 14, 15, 'Approved'], ['e12', 'Casual Leave', -2, -3, 'Pending'], ['e4', 'Earned Leave', -6, -9, 'Pending'], ['e22', 'Casual Leave', 25, 25, 'Rejected']].map(([e, type, f, t, status]: any, i) => ({ id: 'lv' + i, companyId: emps.find((x) => x.id === e)!.companyId, employeeId: e, type, from: daysAgo(f), to: daysAgo(t), days: Math.abs(f - t) + 1, reason: 'Personal work', status })))
  const pm0 = new Date(); pm0.setDate(1); pm0.setMonth(pm0.getMonth() - 1); const prevMonth = `${pm0.getFullYear()}-${String(pm0.getMonth() + 1).padStart(2, '0')}`
  db.insertMany('payroll', emps.map((e) => ({ ...payrollFor(e, prevMonth), id: 'pay_' + e.id + prevMonth, status: 'Paid', paidOn: daysAgo(8) })))
  db.insertMany('empDocs', emps.slice(0, 8).map((e, i) => ({ id: 'edoc' + i, companyId: e.companyId, employeeId: e.id, type: ['Aadhaar Card', 'PAN Card', 'Appointment Letter', 'Experience Certificate'][i % 4], number: 'XXXX-' + rnd(1000, 9999), files: [], expiry: '' })))

  /* ---------------- Custom Report Studio templates ---------------- */
  db.insertMany('reportTemplates', [
    { id: 'rt1', companyId: 'c2', name: 'Municipal Board – Daily Progress (Client Excel)', clientName: 'Metro Water Works Authority', mode: 'upload', source: 'siteReports', projectId: 'p1', sheetName: 'Daily Progress', headerRow: 6, dataStartRow: 7, fileName: 'Client_Daily_Progress_Format.xlsx', fileB64: SAMPLE_CLIENT_XLSX_B64,
      mapping: [{ col: 1, header: 'Sr. No.', field: '#serial' }, { col: 2, header: 'Date', field: 'date' }, { col: 3, header: 'Chainage / Location', field: 'location' }, { col: 4, header: 'Pipe Dia (mm)', field: 'pipeSizeNum' }, { col: 5, header: 'Pipe Category', field: 'pipeCategory' }, { col: 6, header: 'Length Laid Today (m)', field: 'metersToday' }, { col: 7, header: 'Cumulative Length (m)', field: 'totalQty' }, { col: 8, header: 'Balance Length (m)', field: 'remainingQty' }, { col: 9, header: 'Manpower', field: 'manpower' }, { col: 10, header: 'Machinery Used', field: 'machinery' }, { col: 11, header: 'Remarks', field: 'remarks' }],
      headerCells: [{ cell: 'C2', field: 'projectName' }, { cell: 'C3', field: 'woNumber' }, { cell: 'C4', field: 'period' }], columns: [] },
    { id: 'rt2', companyId: 'c2', name: 'Urban Board – Weekly Site Summary', clientName: 'Pune Urban Services Board', mode: 'builder', source: 'siteReports', projectId: 'p2', showTotals: true, columns: [{ id: 'c1', header: 'Sr. No.', field: '#serial', width: 8 }, { id: 'c2', header: 'Date', field: 'date', width: 14 }, { id: 'c3', header: 'Work Order', field: 'woNumber', width: 22 }, { id: 'c4', header: 'Pipe Size', field: 'pipeSize', width: 12 }, { id: 'c5', header: 'Laid Today (m)', field: 'metersToday', width: 15 }, { id: 'c6', header: 'Pipes Installed', field: 'pipesInstalled', width: 15 }, { id: 'c7', header: 'Progress %', field: 'progressPct', width: 12 }, { id: 'c8', header: 'Status', field: 'status', width: 16 }] },
  ])
  void today
}
