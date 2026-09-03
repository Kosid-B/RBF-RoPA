/*
 * จัดทำดัชนีคลังกฎหมายของบริษัทจากโฟลเดอร์ D:\RBF_PDPA\กฎหมาย
 *
 * ชื่อไฟล์เป็นรหัส เช่น FB01.pdf จึงต้องอ่านชื่อกฎหมายจากหน้าแรกของเอกสาร
 * ผลลัพธ์ใช้เชื่อมกิจกรรมในทะเบียน RoPA เข้ากับกฎหมายที่บังคับจริง
 * แทนการเดาชื่อกฎหมายซึ่งไม่ควรทำในเอกสารที่เป็นหลักฐานตาม ม.39
 *
 * ผลลัพธ์: src/data/law-library.json
 */
import fs from 'fs'
import path from 'path'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

const SRC = 'D:/RBF_PDPA/กฎหมาย'
const OUT = path.resolve('src/data/law-library.json')

/** ชนิดกฎหมายที่ใช้ตัดหัวเรื่องออกจากข้อความหน้าแรก */
const KIND = /(พระราชบัญญัติ|พระราชกำหนด|พระราชกฤษฎีกา|กฎกระทรวง|ประกาศกระทรวง|ประกาศกรม|ประกาศคณะกรรมการ|ประกาศการนิคม|ระเบียบกรม|ระเบียบคณะกรรมการ|ข้อบังคับ|ประกาศ)/

/** เก็บข้อความหน้าแรกให้พอเดาชื่อเรื่องได้ โดยไม่ต้องอ่านทั้งฉบับ */
async function firstPageText(file) {
  const data = new Uint8Array(fs.readFileSync(file))
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true, verbosity: 0 }).promise
  const page = await doc.getPage(1)
  const items = (await page.getTextContent()).items.map(x => x.str)
  await doc.cleanup?.()
  return items.join(' ').replace(/\s{2,}/g, ' ').trim()
}

/**
 * ดึงชื่อกฎหมายจากข้อความหน้าแรก
 * เอกสารราชการขึ้นต้นด้วยชนิดกฎหมาย ตามด้วยชื่อเรื่องและปี พ.ศ.
 */
function extractTitle(text) {
  const t = text.replace(/หน้า \d+ เล่ม.*?ราชกิจจานุเบกษา.*?\d{4}/g, ' ').replace(/\s{2,}/g, ' ')
  const m = t.match(KIND)
  if (!m) return { title: t.slice(0, 140).trim(), confident: false }

  const from = t.slice(m.index)
  // ตัดที่ปี พ.ศ. ตัวแรก ซึ่งเป็นจุดจบชื่อกฎหมายตามรูปแบบราชกิจจานุเบกษา
  // ตัดให้จบที่ปี พ.ศ. พอดี เพราะข้อความหลังจากนั้นเป็นคำปรารภ ไม่ใช่ชื่อกฎหมาย
  const y = from.match(/พ\s*\.\s*ศ\s*\.\s*(๒[๐-๙]{3}|25\d{2})/)
  const title = y ? from.slice(0, (y.index ?? 0) + y[0].length) : from.slice(0, 160)
  return { title: tidy(title), confident: true }
}

/**
 * เก็บกวาดข้อความที่แตกจากการอ่าน PDF
 * ฟอนต์ราชกิจจานุเบกษาทำให้ได้ "พ . ศ . 2513" และช่องว่างซ้อนกัน
 */
function tidy(s) {
  return s
    .replace(/\s*\.\s*/g, '.')
    .replace(/พ\.ศ\./g, 'พ.ศ. ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** แปลงเลขไทยเป็นเลขอารบิก เพื่อให้ค้นหาและเทียบปีได้ */
const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙'
const toArabic = s => s.replace(/[๐-๙]/g, d => String(THAI_DIGITS.indexOf(d)))

const folders = fs.readdirSync(SRC).filter(d => fs.statSync(path.join(SRC, d)).isDirectory())
const out = []
let failed = 0

for (const folder of folders) {
  const dir = path.join(SRC, folder)
  const files = fs.readdirSync(dir).filter(f => /\.pdf$/i.test(f))
  for (const f of files) {
    const full = path.join(dir, f)
    try {
      const text = await firstPageText(full)
      const { title, confident } = extractTitle(text)
      out.push({
        category: folder.replace(/^\d+\.\s*/, ''),
        file: f,
        code: (f.match(/([A-Z]{2}\d+)/i) ?? [])[1] ?? '',
        title: toArabic(title),
        confident,
        path: path.relative('D:/RBF_PDPA', full).replace(/\\/g, '/'),
      })
    } catch (e) {
      failed++
      out.push({ category: folder, file: f, code: '', title: '', confident: false, error: e.message })
    }
  }
}

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify({
  source: SRC,
  note: 'ดัชนีคลังกฎหมายของบริษัท อ่านชื่อเรื่องจากหน้าแรกของเอกสารแต่ละฉบับ',
  total: out.length,
  categories: [...new Set(out.map(x => x.category))],
  laws: out,
}, null, 2), 'utf8')

console.log(`อ่านได้ ${out.length} ฉบับ · อ่านชื่อไม่สำเร็จ ${failed} ฉบับ`)
const byCat = {}
out.forEach(x => (byCat[x.category] = (byCat[x.category] ?? 0) + 1))
Object.entries(byCat).forEach(([c, n]) => console.log(`  ${c.padEnd(30)} ${n}`))
console.log('\nตัวอย่างชื่อกฎหมายที่อ่านได้')
out.filter(x => x.confident).slice(0, 10).forEach(x => console.log(`  [${x.code}] ${x.title.slice(0, 100)}`))
