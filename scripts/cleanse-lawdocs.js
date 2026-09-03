/*
 * ทำความสะอาดช่อง "กฎหมายอ้างอิง" ในทะเบียนบันทึกรายการประมวลผล
 *
 * ช่องนี้ถูกกรอกรวมกันหลายประเภท ทั้งกฎหมายจริง สัญญา มาตรฐาน และแบบฟอร์มภายใน
 * ทำให้รายการ "กฎหมายที่บริษัทต้องปฏิบัติตาม" ที่แสดงต่อพนักงานไม่ถูกต้อง
 * สคริปต์นี้แยกประเภท แตกรายการที่กรอกรวมกัน ปรับคำสะกดให้เป็นแบบเดียวกัน แล้วรวมรายการซ้ำ
 *
 * ผลลัพธ์: src/data/law-docs.json
 */
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const ropa = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/ropa-data.json'), 'utf8'))

/**
 * คำขึ้นต้นที่บ่งบอกว่าเป็นรายการใหม่
 * ใช้ตัดสินว่าบรรทัดถัดไปหรือข้อความหลังจุลภาคเป็นรายการใหม่ หรือเป็นส่วนต่อของชื่อเดิม
 * จำเป็นเพราะชื่อกฎหมายไทยยาวและมักถูกพิมพ์ขึ้นบรรทัดใหม่กลางชื่อ
 */
const ENTRY_START = /^(\d+\s*\.|พระราชบัญญัติ|พ\.?ร\.?บ\.?|พรบ|พระราชกำหนด|พ\.?ร\.?ก\.?|พระราชกฤษฎีกา|ประมวลกฎหมาย|ประมวลกฏหมาย|กฎกระทรวง|กฏกระทรวง|ประกาศ|ระเบียบ|ข้อบังคับ|แนวปฏิบัติ|สัญญา|ข้อตกลง|ข้อกำหนด|เอกสาร|ใบ|แบบ|รายงาน|นโยบาย|คำสั่ง|หนังสือ|ประวัติ|คู่มือ|memo|iso|มอก|brc|law\s|decree|circular|undang|peraturan|company law|securities law|basic standards|guidelines|code of corporate|material|delivery|service proposal|fm-|qp-|wi-|sd-)/i

/**
 * แตกรายการที่กรอกรวมกันในช่องเดียว
 * ตัดเมื่อพบจุดเริ่มรายการใหม่เท่านั้น มิฉะนั้นให้ต่อกับรายการก่อนหน้า
 */
function splitEntries(raw) {
  const pieces = String(raw || '')
    .split(/\r?\n/)
    .flatMap(line => {
      // ตัดที่จุลภาคเฉพาะเมื่อข้อความถัดไปเริ่มรายการใหม่ มิฉะนั้นจะตัดชื่อเรื่องที่มีจุลภาคขาด
      const parts = line.split(',')
      const merged = []
      for (const p of parts) {
        if (merged.length && !ENTRY_START.test(p.trim())) merged[merged.length - 1] += ',' + p
        else merged.push(p)
      }
      return merged
    })
    .map(x => x.trim())
    .filter(Boolean)

  const out = []
  for (const p of pieces) {
    if (out.length && !ENTRY_START.test(p)) out[out.length - 1] += ' ' + p
    else out.push(p)
  }
  return out.map(x => x.replace(/^\s*\d+\s*\.\s*/, '').trim()).filter(Boolean)
}

/**
 * คีย์สำหรับรวมรายการซ้ำ
 * ตัดช่องว่างและเครื่องหมายออก เพราะรายการเดียวกันถูกพิมพ์ต่างกันเรื่องช่องว่างเป็นหลัก
 */
function dedupeKey(s) {
  return s.replace(/[\s.,()\/-]/g, '').toLowerCase()
}

/** ปรับคำสะกดและตัวย่อให้เป็นแบบเดียวกัน เพื่อให้รายการซ้ำรวมกันได้ */
function normalise(s) {
  return s
    .replace(/\s+/g, ' ')
    .replace(/^พ\.?ร\.?บ\.?\s*/i, 'พระราชบัญญัติ')
    .replace(/^พรบ\.?\s*/i, 'พระราชบัญญัติ')
    .replace(/^พ\.?ร\.?ก\.?\s*/i, 'พระราชกำหนด')
    .replace(/กฏกระทรวง/g, 'กฎกระทรวง')
    .replace(/ประมวลกฏหมาย/g, 'ประมวลกฎหมาย')
    .replace(/สาธารณะสุข/g, 'สาธารณสุข')
    .replace(/กําหนด/g, 'กำหนด')
    .replace(/ดําเนิน/g, 'ดำเนิน')
    .replace(/ทํา/g, 'ทำ')
    // เติมจุดท้ายให้ พ.ศ ที่พิมพ์ไม่ครบก่อน มิฉะนั้นกฎถัดไปจะเติมซ้ำกลายเป็น พ.ศ พ.ศ.
    .replace(/พ\.\s*ศ(?!\.)/g, 'พ.ศ.')
    .replace(/พ\.\s*ศ\.\s*/g, 'พ.ศ. ')
    // เว้นวรรคหน้า พ.ศ. ที่ติดกับคำก่อนหน้า เช่น ความปลอดภัยพ.ศ. 2565
    .replace(/([ก-๙])พ\.ศ\./g, '$1 พ.ศ.')
    // เติม พ.ศ. ให้ปีที่เขียนลอย ๆ เช่น "พระราชบัญญัติอาหาร 2522"
    .replace(/(?<!พ\.ศ\.\s)(?<=\s)(25\d{2})(?=\s|$)/g, 'พ.ศ. $1')
    .replace(/\s+/g, ' ')
    .trim()
    // ประมวลกฎหมายเป็นชื่อคงที่ ไม่ระบุปีต่อท้าย จึงตัดปีออกเพื่อให้รวมเป็นรายการเดียว
    .replace(/^(ประมวลกฎหมายแพ่งและพาณิชย์)\s*(พ\.ศ\.\s*\d{4})?$/, '$1')
}

/** จัดประเภทของสิ่งที่ถูกกรอกในช่องนี้ */
function classify(s) {
  const t = s.toLowerCase()

  if (/^no$/i.test(s.trim())) return 'none'

  // กฎหมายไทย
  if (/^(พระราชบัญญัติ|พระราชกำหนด|พระราชกฤษฎีกา|ประมวลกฎหมาย|กฎกระทรวง|ประกาศกระทรวง|ประกาศกรม|ประกาศคณะกรรมการ|ประกาศสำนักงาน|ระเบียบคณะกรรมการ|ข้อบังคับตลาดหลักทรัพย์|ประกาศการนิคม)/.test(s))
    return 'law'

  // มาตรฐานและข้อกำหนดของระบบรับรอง
  if (/^(iso|มอก\.|brc|haccp|gmp)/i.test(s) || /ข้อกำหนดระบบ/.test(s) || /^มาตรฐาน/.test(s))
    return 'standard'

  // สัญญาและข้อตกลง
  if (/^(สัญญา|ข้อตกลง|เอกสารสัญญา)/.test(s) || /สัญญารักษาความลับ/.test(s))
    return 'contract'

  // กฎหมายต่างประเทศ
  if (/^(law no|decree|circular|undang|peraturan|company law|securities law|basic standards|guidelines|code of corporate)/i.test(t))
    return 'foreign_law'

  // เอกสารและแบบฟอร์มภายใน
  if (/^(ใบ|แบบฟอร์ม|แบบบันทึก|แบบประเมิน|เอกสาร|memo|รายงาน|นโยบาย|คำสั่ง|หนังสือเชิญ|ประวัติ|คู่มือ|ข้อเสนอ|service proposal|material|delivery note|esg|fm-|qp-|wi-|sd-|it ?0)/i.test(s))
    return 'internal_doc'

  return 'other'
}

const CATEGORY_LABEL = {
  law:          'กฎหมายไทยที่บริษัทต้องปฏิบัติตาม',
  foreign_law:  'กฎหมายต่างประเทศที่เกี่ยวข้อง',
  standard:     'มาตรฐานและข้อกำหนดของระบบรับรอง',
  contract:     'สัญญาและข้อตกลง',
  internal_doc: 'เอกสารและแบบฟอร์มภายใน',
  other:        'อื่น ๆ ที่ยังจัดประเภทไม่ได้',
  none:         'ไม่ได้ระบุ',
}

// ── ประมวลผล ───────────────────────────────────────────────────────────
const byCategory = {}
const perActivity = {}
let rawCount = 0

for (const r of ropa) {
  const entries = splitEntries(r.lawDoc)
  if (!entries.length) continue
  rawCount += entries.length

  const laws = []
  for (const e of entries) {
    const n = normalise(e)
    const cat = classify(n)
    const bucket = (byCategory[cat] ||= {})
    const key = dedupeKey(n)
    const prev = bucket[key]
    /**
     * เลือกชื่อที่ถูกพิมพ์บ่อยที่สุดเป็นชื่อที่ใช้แสดง
     * เพราะรูปแบบที่คนส่วนใหญ่พิมพ์มักเป็นรูปแบบที่ถูกต้อง
     * ส่วนรูปแบบที่พบครั้งเดียวมักเป็นการพิมพ์คลาดเคลื่อนเรื่องช่องว่าง
     */
    const variants = { ...(prev?.variants ?? {}) }
    variants[n] = (variants[n] ?? 0) + 1
    const name = Object.entries(variants)
      .sort((x, y) => y[1] - x[1] || y[0].length - x[0].length)[0][0]
    bucket[key] = { name, count: (prev?.count ?? 0) + 1, variants }
    if (cat === 'law' || cat === 'foreign_law') laws.push({ name, foreign: cat === 'foreign_law' })
  }
  if (laws.length) {
    perActivity[r.id] = {
      thai: [...new Set(laws.filter(x => !x.foreign).map(x => x.name))],
      foreign: [...new Set(laws.filter(x => x.foreign).map(x => x.name))],
    }
  }
}

const toSorted = cat => Object.values(byCategory[cat] ?? {})
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'th'))
  .map(({ name, count }) => ({ name, count }))

const out = {
  generatedFrom: 'src/data/ropa-data.json',
  note: 'ช่อง lawDoc ในทะเบียนถูกกรอกรวมหลายประเภท ไฟล์นี้แยกประเภทและรวมรายการซ้ำแล้ว',
  categoryLabel: CATEGORY_LABEL,
  rawEntries: rawCount,
  categories: Object.fromEntries(
    Object.keys(CATEGORY_LABEL)
      .filter(c => byCategory[c])
      .map(c => [c, toSorted(c)])),
  /** กฎหมายที่แต่ละกิจกรรมอ้างอิง หลังทำความสะอาดแล้ว */
  byActivity: perActivity,
}

fs.writeFileSync(path.join(ROOT, 'src/data/law-docs.json'), JSON.stringify(out, null, 2), 'utf8')

console.log('รายการดิบทั้งหมด', rawCount, 'รายการ')
for (const [c, label] of Object.entries(CATEGORY_LABEL)) {
  const list = out.categories[c]
  if (list) console.log(`  ${label.padEnd(38)} ${String(list.length).padStart(3)} รายการต่างกัน`)
}
console.log('\nกฎหมายไทยหลังทำความสะอาด:')
;(out.categories.law ?? []).forEach(x => console.log(`  ${String(x.count).padStart(3)} ${x.name.slice(0, 96)}`))
if (out.categories.other) {
  console.log('\nยังจัดประเภทไม่ได้:')
  out.categories.other.forEach(x => console.log(`  ${String(x.count).padStart(3)} ${x.name.slice(0, 80)}`))
}
