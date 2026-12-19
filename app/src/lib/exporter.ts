import { download } from './utils'

export type XCol = { key: string; label: string; align?: 'left' | 'right' | 'center'; fmt?: 'money' | 'num' | 'text' }
export async function exportXlsx(filename: string, title: string, cols: XCol[], rows: any[], meta: string[] = []) {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook(); wb.creator = 'NEXORA ERP'
  const ws = wb.addWorksheet(title.slice(0, 28))
  ws.mergeCells(1, 1, 1, Math.max(cols.length, 2)); const t = ws.getCell(1, 1); t.value = title
  t.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }; t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1B3A' } }; t.alignment = { vertical: 'middle' }; ws.getRow(1).height = 28
  meta.forEach((m, i) => { ws.getCell(2 + i, 1).value = m; ws.getCell(2 + i, 1).font = { italic: true, color: { argb: 'FF64748B' } } })
  const hr = 3 + meta.length; const h = ws.getRow(hr)
  cols.forEach((c, i) => { const cell = h.getCell(i + 1); cell.value = c.label; cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2850DD' } }; cell.alignment = { horizontal: c.align || 'left', vertical: 'middle' }; ws.getColumn(i + 1).width = Math.max(12, c.label.length + 4) })
  rows.forEach((r, ri) => {
    const row = ws.getRow(hr + 1 + ri)
    cols.forEach((c, i) => { const cell = row.getCell(i + 1); const v = r[c.key]; cell.value = v === undefined || v === null ? '' : v; if (typeof v === 'number') { cell.numFmt = c.fmt === 'money' ? '#,##0.00' : '#,##0.##'; cell.alignment = { horizontal: 'right' } }; cell.border = { bottom: { style: 'hair', color: { argb: 'FFCBD5E1' } } }; if (ri % 2) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFD' } }; const l = String(v ?? '').length; if (l + 3 > (ws.getColumn(i + 1).width || 0)) ws.getColumn(i + 1).width = Math.min(48, l + 3) })
  })
  ws.views = [{ state: 'frozen', ySplit: hr }]
  const buf = await wb.xlsx.writeBuffer()
  download(filename.endsWith('.xlsx') ? filename : filename + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
}
export async function exportPdf(filename: string, title: string, cols: XCol[], rows: any[], meta: string[] = [], totals?: any) {
  const jsPDF = (await import('jspdf')).default; const autoTable = (await import('jspdf-autotable')).default
  const doc = new jsPDF({ orientation: cols.length > 7 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' })
  const w = doc.internal.pageSize.getWidth()
  doc.setFillColor(11, 27, 58); doc.rect(0, 0, w, 54, 'F'); doc.setTextColor(255); doc.setFontSize(15); doc.setFont('helvetica', 'bold'); doc.text('NEXORA ERP', 32, 33)
  doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.text(title, w - 32, 33, { align: 'right' })
  doc.setTextColor(90); doc.setFontSize(9); meta.forEach((m, i) => doc.text(m, 32, 74 + i * 12))
  const fmt = (c: XCol, v: any) => (typeof v === 'number' ? (c.fmt === 'money' ? 'Rs ' : '') + v.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : v ?? '')
  const body = rows.map((r) => cols.map((c) => fmt(c, r[c.key])))
  if (totals) body.push(cols.map((c) => fmt(c, totals[c.key])))
  autoTable(doc, { startY: 82 + meta.length * 12, head: [cols.map((c) => c.label)], body, styles: { fontSize: 8, cellPadding: 4 }, headStyles: { fillColor: [40, 80, 221] }, alternateRowStyles: { fillColor: [247, 249, 253] }, columnStyles: Object.fromEntries(cols.map((c, i) => [i, { halign: c.align || 'left' }])), didParseCell: (d: any) => { if (totals && d.row.index === body.length - 1) d.cell.styles.fontStyle = 'bold' } })
  doc.save(filename.endsWith('.pdf') ? filename : filename + '.pdf')
}
export const printPage = () => window.print()

/** Downscale camera photos so many receipts fit in LocalStorage. */
export function compressImage(file: File, max = 900, q = 0.62): Promise<string> {
  return new Promise((res, rej) => {
    const fr = new FileReader()
    fr.onerror = () => rej(fr.error)
    fr.onload = () => {
      if (!file.type.startsWith('image/')) return res(String(fr.result))
      const img = new Image()
      img.onerror = () => res(String(fr.result))
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q))
      }
      img.src = String(fr.result)
    }
    fr.readAsDataURL(file)
  })
}

export async function exportDocPdf(kind: string, doc: any, company: any, party: string) {
  const jsPDF = (await import('jspdf')).default; const autoTable = (await import('jspdf-autotable')).default
  const d = new jsPDF({ unit: 'pt', format: 'a4' }); const w = d.internal.pageSize.getWidth()
  d.setFillColor(11, 27, 58); d.rect(0, 0, w, 92, 'F'); d.setTextColor(255); d.setFont('helvetica', 'bold'); d.setFontSize(18); d.text(company?.name || '', 36, 42)
  d.setFont('helvetica', 'normal'); d.setFontSize(9); d.text([company?.address || '', `GSTIN: ${company?.gstin || '-'}  |  ${company?.phone || ''}`], 36, 58)
  d.setFontSize(20); d.setFont('helvetica', 'bold'); d.text(kind.toUpperCase(), w - 36, 46, { align: 'right' })
  d.setTextColor(40); d.setFontSize(10); d.setFont('helvetica', 'normal')
  d.text(`No: ${doc.no || ''}`, 36, 120); d.text(`Date: ${doc.date || ''}`, 36, 134); if (doc.dueDate || doc.validTill || doc.deliveryDate) d.text(`${doc.validTill ? 'Valid till' : doc.dueDate ? 'Due' : 'Delivery'}: ${doc.dueDate || doc.validTill || doc.deliveryDate}`, 36, 148)
  d.setFont('helvetica', 'bold'); d.text('Bill To / Party', w - 250, 120); d.setFont('helvetica', 'normal'); d.text(party || '-', w - 250, 134, { maxWidth: 214 })
  const rows = (doc.lines || []).map((l: any, i: number) => [i + 1, l.desc || '', l.qty, l.unit || '', Number(l.rate || 0).toLocaleString('en-IN'), (Number(l.qty || 0) * Number(l.rate || 0)).toLocaleString('en-IN')])
  autoTable(d, { startY: 172, head: [['#', 'Description', 'Qty', 'Unit', 'Rate (Rs)', 'Amount (Rs)']], body: rows, headStyles: { fillColor: [40, 80, 221] }, styles: { fontSize: 9 }, columnStyles: { 0: { cellWidth: 26 }, 2: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } } })
  const y = (d as any).lastAutoTable.finalY + 18; const x = w - 36
  d.setFontSize(10); d.text('Subtotal', x - 150, y); d.text(Number(doc.subtotal || 0).toLocaleString('en-IN'), x, y, { align: 'right' })
  d.text(`GST (${doc.gstPct || 0}%)`, x - 150, y + 16); d.text(Number(doc.gst || 0).toLocaleString('en-IN'), x, y + 16, { align: 'right' })
  d.setFont('helvetica', 'bold'); d.setFontSize(12); d.text('Total (Rs)', x - 150, y + 38); d.text(Number(doc.amount || 0).toLocaleString('en-IN'), x, y + 38, { align: 'right' })
  d.setFont('helvetica', 'normal'); d.setFontSize(8); d.setTextColor(120); d.text('Generated by NEXORA ERP', 36, d.internal.pageSize.getHeight() - 30)
  d.save(`${kind}-${doc.no || 'document'}.pdf`)
}
