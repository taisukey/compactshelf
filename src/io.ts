// Import / export for the sample shelf: JSON, CSV, XLSX.
// No dependency: XLSX is a zip of XML, written and read here in
// the smallest form that Excel and LibreOffice accept.

import type { Part } from './types.ts'

export const COLUMNS: (keyof Part)[] = ['code', 'name', 'nameEn', 'nameIt', 'status', 'location', 'level', 'bin', 'height', 'qty', 'note']

export function toCsv(parts: Part[]) {
  const esc = (v: unknown) => {
  let s = String(v ?? '')
  if (/^\s*[=+\-@]/.test(s)) s = "'" + s // spreadsheet formula injection guard
  return '"' + s.replace(/"/g, '""') + '"'
}
  return [COLUMNS.join(','), ...parts.map((p) => COLUMNS.map((c) => esc(p[c])).join(','))].join('\n')
}

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some((c) => c !== '')) rows.push(row)
      row = []
    } else cell += ch
  }
  row.push(cell)
  if (row.some((c) => c !== '')) rows.push(row)
  const [head, ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])))
}

// --- minimal XLSX writer (stored zip entries, inline strings) ---
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(bytes: Uint8Array) {
  let c = 0xffffffff
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function zipStore(files: [string, string][]) {
  const enc = new TextEncoder()
  const chunks: Uint8Array<ArrayBuffer>[] = [], central: Uint8Array<ArrayBuffer>[] = []
  let offset = 0
  for (const [name, text] of files) {
    const data = enc.encode(text), nameBytes = enc.encode(name), crc = crc32(data)
    const head = new DataView(new ArrayBuffer(30))
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true)
    head.setUint32(14, crc, true); head.setUint32(18, data.length, true)
    head.setUint32(22, data.length, true); head.setUint16(26, nameBytes.length, true)
    chunks.push(new Uint8Array(head.buffer), nameBytes, data)
    const cen = new DataView(new ArrayBuffer(46))
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true)
    cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true)
    cen.setUint32(24, data.length, true); cen.setUint16(28, nameBytes.length, true)
    cen.setUint32(42, offset, true)
    central.push(new Uint8Array(cen.buffer), nameBytes)
    offset += 30 + nameBytes.length + data.length
  }
  const cenSize = central.reduce((n, c) => n + c.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true); end.setUint32(12, cenSize, true)
  end.setUint32(16, offset, true)
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
const xmlEsc = (v: unknown) => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
export function toXlsx(parts: Part[]) {
  const col = (i: number) => String.fromCharCode(65 + i)
  const rowXml = (values: (string | number | undefined)[], r: number) => `<row r="${r}">` + values.map((v, i) =>
    typeof v === 'number'
      ? `<c r="${col(i)}${r}"><v>${v}</v></c>`
      : `<c r="${col(i)}${r}" t="inlineStr"><is><t>${xmlEsc(v)}</t></is></c>`).join('') + '</row>'
  const sheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>`
    + rowXml(COLUMNS, 1)
    + parts.map((p, i) => rowXml(COLUMNS.map((c) => p[c]), i + 2)).join('')
    + '</sheetData></worksheet>'
  return zipStore([
    ['[Content_Types].xml', `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
    ['_rels/.rels', `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="parts" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml', sheet],
  ])
}

// --- minimal XLSX reader (first sheet, inline/shared strings) ---
async function unzipEntry(buf: ArrayBuffer, wanted: string): Promise<string | null> {
  const view = new DataView(buf)
  for (let i = 0; i < buf.byteLength - 30; i++) {
    if (view.getUint32(i, true) !== 0x04034b50) continue
    const method = view.getUint16(i + 8, true)
    const size = view.getUint32(i + 18, true)
    const nameLen = view.getUint16(i + 26, true)
    const extraLen = view.getUint16(i + 28, true)
    const name = new TextDecoder().decode(new Uint8Array(buf, i + 30, nameLen))
    const start = i + 30 + nameLen + extraLen
    if (name === wanted) {
      const raw = new Uint8Array(buf, start, size)
      if (method === 0) return new TextDecoder().decode(raw)
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
      return new Response(stream).text()
    }
    i = start + size - 1
  }
  return null
}
const xmlUnesc = (s: string) => s.replaceAll('&lt;', '<').replaceAll('&gt;', '>')
  .replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&')
export async function parseXlsx(file: File): Promise<Record<string, string>[]> {
  const buf = await file.arrayBuffer()
  const sharedXml = await unzipEntry(buf, 'xl/sharedStrings.xml')
  const shared = sharedXml
    ? [...sharedXml.matchAll(/<si>(.*?)<\/si>/gs)].map((m) =>
        xmlUnesc([...m[1].matchAll(/<t[^>]*>(.*?)<\/t>/gs)].map((t) => t[1]).join('')))
    : []
  const sheet = await unzipEntry(buf, 'xl/worksheets/sheet1.xml')
  if (!sheet) throw new Error('sheet not found')
  // Cells are placed by their r attribute: Excel writes empty cells as
  // self-closing <c r="B2"/>, and skipping those would shift every
  // value after them one column left.
  const colIndex = (ref: string | undefined) => {
    const m = /^([A-Z]+)/.exec(ref || '')
    if (!m) return -1
    let n = 0
    for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64)
    return n - 1
  }
  const rows = [...sheet.matchAll(/<row[^>]*>(.*?)<\/row>/gs)].map((m) => {
    const cells: string[] = []
    for (const c of m[1].matchAll(/<c\s[^>]*?(?:\/>|>(.*?)<\/c>)/gs)) {
      const tag = c[0], body = c[1] || ''
      const type = /t="(\w+)"/.exec(tag)?.[1]
      const inline = body.match(/<t[^>]*>(.*?)<\/t>/s)
      const v = body.match(/<v>(.*?)<\/v>/s)
      let value = ''
      if (inline) value = xmlUnesc(inline[1])
      else if (type === 's' && v) value = shared[Number(v[1])] ?? ''
      else if (v) value = v[1]
      const idx = colIndex(/r="([A-Z]+\d+)"/.exec(tag)?.[1])
      cells[idx >= 0 ? idx : cells.length] = value
    }
    return Array.from({ length: cells.length }, (_, i) => cells[i] ?? '')
  })
  const [head, ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])))
}

export function download(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
