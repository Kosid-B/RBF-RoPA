/**
 * Data Cleansing script for ropa-data.json
 * Fields: dataSubject, dataTypes, activity, purpose
 */
import { readFileSync, writeFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dir = dirname(fileURLToPath(import.meta.url))
const SRC  = resolve(__dir, '../src/data/ropa-data.json')
const DEST = resolve(__dir, '../src/data/ropa-data.json')  // overwrite in-place
const BAK  = resolve(__dir, '../src/data/ropa-data.bak.json')

// ─── helpers ────────────────────────────────────────────────────────────────
const ws = s => (s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim()

// ─── dataSubject maps ────────────────────────────────────────────────────────
const SUBJECT_EXACT = {
  'DPO':                              'เจ้าหน้าที่คุ้มครองข้อมูล (DPO)',
  'Auditor':                          'ผู้ตรวจสอบบัญชี',
  'ชื่อ-นามสกุล':                    'บุคคลทั่วไป',
  'บริษัท (RBF)':                    'พนักงาน',
  'พนักงาน (RBF)':                   'พนักงาน',
  'พนักงาน(RBF)':                    'พนักงาน',
  'พนักงาน (Outsource)':             'พนักงาน (Outsource)',
  'พนักงานคู่ค้า':                   'คู่ค้า',
  'พนักงานหน่วยงานอื่น':            'พนักงาน',
  'พนักงานห้องปฏิบัติการจุลชีววิทยา':'พนักงาน',
  'เจ้าหน้าที่สิ่งแวดล้อม':         'พนักงาน',
  'กรรมการบริษัท (RBF)':            'กรรมการบริษัท',
  'กรรมการบริษัท (Outsource)':       'กรรมการบริษัท (Outsource)',
  'กรรมการบริษัท/เลขานุการบริษัท (RBF)': 'กรรมการบริษัท / เลขานุการบริษัท',
  'ผู้บริหาร (RBF)':                 'ผู้บริหาร',
  'ผู้ถือหุ้นบริษัท (RBF)':         'ผู้ถือหุ้น',
  'ลูกค้าที่ใช้บริการ':             'ลูกค้า',
  'ผู้มาติดต่อหรือบุคคลภายนอก':     'บุคคลภายนอก',
  'หน่วยงานภายนอก/ ผู้ประสานงาน':   'หน่วยงานภายนอก',
  'ผู้ตรวจสอบภายใน (Outsource)':    'ผู้ตรวจสอบภายใน',
  'วิทยากรหรือบุคคลภายนอก':         'บุคคลภายนอก',
  'ผู้เข้าร่วมโครงการ/กิจกรรม':    'บุคคลภายนอก',
  'คณะทำงานตรวจสอบ (Outsource)':    'ผู้ตรวจสอบภายใน',
  'เจ้าของบริษัทผู้ตรวจสอบระบบควบคุมภายใน': 'ผู้ตรวจสอบภายใน',
  'หน่วยงานรับรอง':                  'หน่วยงานภายนอก',
  'แพทย์ผู้ตรวจ':                   'บุคคลภายนอก',
  'บุคคลค้ำประกันการทำงาน':         'บุคคลภายนอก',
  'บุคคลผู้มีสิทธิรับผลประโยชน์':  'พนักงาน',
}

// Normalise a raw dataSubject field → single canonical string
function cleanSubject(raw) {
  if (!raw) return raw
  // strip \r\n numbered-list prefix: "1. xxx\r\n2. yyy" → take first entry
  const normalized = ws(raw)

  // numbered list → extract all items, take first
  if (/^\d+\./.test(normalized)) {
    const first = normalized.replace(/\r?\n/g, ',').split(/\d+\.\s+/)[1]
    if (first) return cleanSubject(first.split(',')[0].trim())
  }

  // multi-value: split on comma/newline, keep first
  const parts = normalized.split(/,|\/\s*(?=\s*(?:เจ้าหน้าที่|ผู้ประสาน|ผู้บริหาร|ลูกค้า|พนักงาน))/)
  const first = parts[0].trim()

  return SUBJECT_EXACT[first] ?? first
}

// ─── dataTypes normalization map (aliases → canonical) ──────────────────────
const TYPE_ALIAS = {
  'E-mail':             'อีเมล',
  'email':              'อีเมล',
  'e-mail':             'อีเมล',
  'Email':              'อีเมล',
  'ลายเซ็นต์':          'ลายมือชื่อ',
  'ลายเซ็น':            'ลายมือชื่อ',
  'เบอร์โทร':           'เบอร์โทรศัพท์',
  'Tel':                'เบอร์โทรศัพท์',
  'tel':                'เบอร์โทรศัพท์',
  'สุขภาพ':             'ข้อมูลสุขภาพ',
  'ข้อมูลการเจ็บป่วย':  'ข้อมูลสุขภาพ',
  'ข้อมูลทางการแพทย์':  'ข้อมูลสุขภาพ',
  'จป.วิชาชีพ':         'ใบอนุญาต จป.วิชาชีพ',
  'ใบอนุญาตทำงาน':      'เลขใบอนุญาตทำงาน',
  'เลขที่ Work Permit': 'เลขใบอนุญาตทำงาน',
  'ID Line':            'ID LINE',
  'ส่วนสูง':                       'ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)',
  'ความสูง':                       'ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)',
  'น้ำหนัก':                       'ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)',
  'ข้อมูลร่างกาย (ส่วนสูง':          'ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)',
  'ข้อมูลร่างกาย (ส่วนสูง, น้ำหนัก)': 'ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)',
  'น้ำหนัก)':                        null,
  'ประสบการณ์ทำงาน':    'ประวัติการทำงาน',
  'วุฒิการศึกษา':       'ประวัติการศึกษา',
  'ข้อมูลการศึกษา':     'ประวัติการศึกษา',
  'รหัสประจำตัวพนักงาน':'รหัสพนักงาน',
  'ชื่อ-สกุล':          'ชื่อ-นามสกุล',
  'เลขที่ประกันสังคม':  'เลขประกันสังคม',
  'หมายเลขบัญชีธนาคาร': 'เลขบัญชีธนาคาร',
  'เลขประจำตัวผู้เสียภาษีอากร': 'เลขประจำตัวผู้เสียภาษี',
}

// 'วัน' + 'เดือน' + 'ปีเกิด' usually appear together — collapse after split
const BIRTH_PARTS = new Set(['วัน', 'เดือน', 'ปีเกิด', 'วันเดือนปีเกิด'])

// Expand composite "1. ชื่อ-นามสกุล 2. ที่อยู่ 3. E-mail" → individual tokens
function expandComposite(raw) {
  const s = ws(raw)
  if (/\d+\.\s/.test(s)) {
    return s.split(/\d+\.\s+/).map(t => t.trim()).filter(Boolean)
  }
  return [s]
}

// Split on comma or slash, but NOT inside parentheses
function splitTypes(s) {
  const out = []
  let cur = '', depth = 0
  for (const ch of s) {
    if (ch === '(') { depth++; cur += ch }
    else if (ch === ')') { depth--; cur += ch }
    else if ((ch === ',' || ch === '/') && depth === 0) {
      if (cur.trim()) out.push(cur.trim())
      cur = ''
    } else { cur += ch }
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

function cleanDataTypes(raw) {
  if (!raw) return raw
  const tokens = expandComposite(raw)
    .flatMap(t => splitTypes(t))
    .map(t => t.trim())
    .filter(Boolean)
    .map(t => { const v = TYPE_ALIAS[t]; return v === undefined ? t : v })
    .filter(t => t !== null)

  // collapse วัน/เดือน/ปีเกิด → วันเดือนปีเกิด
  const hasBirth = tokens.some(t => BIRTH_PARTS.has(t))
  const filtered = tokens.filter(t => !BIRTH_PARTS.has(t))
  if (hasBirth) filtered.unshift('วันเดือนปีเกิด')

  // deduplicate
  return [...new Set(filtered)].join(', ')
}

// ─── activity / purpose ──────────────────────────────────────────────────────
const cleanText = ws  // just whitespace-normalize

// ─── run ─────────────────────────────────────────────────────────────────────
const raw = JSON.parse(readFileSync(SRC, 'utf8'))

// backup
writeFileSync(BAK, JSON.stringify(raw, null, 2), 'utf8')
console.log('✓ backup →', BAK)

let changedSubject = 0, changedTypes = 0, changedText = 0

const cleaned = {
  ...raw,
  departments: raw.departments.map(dept => ({
    ...dept,
    activities: dept.activities.map(a => {
      const newSubject  = cleanSubject(a.dataSubject)
      const newTypes    = cleanDataTypes(a.dataTypes)
      const newActivity = cleanText(a.activity)
      const newPurpose  = cleanText(a.purpose)

      if (newSubject  !== a.dataSubject)  changedSubject++
      if (newTypes    !== a.dataTypes)    changedTypes++
      if (newActivity !== a.activity || newPurpose !== a.purpose) changedText++

      return {
        ...a,
        dataSubject: newSubject,
        dataTypes:   newTypes,
        activity:    newActivity,
        purpose:     newPurpose,
      }
    }),
  })),
}

writeFileSync(DEST, JSON.stringify(cleaned, null, 2), 'utf8')

// ─── summary report ──────────────────────────────────────────────────────────
console.log('\n═══ Data Cleansing Summary ════════════════════════')
console.log(`  dataSubject  cleaned: ${changedSubject} records`)
console.log(`  dataTypes    cleaned: ${changedTypes} records`)
console.log(`  activity/purpose ws:  ${changedText} records`)

// Post-clean unique subjects
const afterSubjects = {}
for (const d of cleaned.departments) {
  for (const a of d.activities) {
    const s = (a.dataSubject||'').trim()
    afterSubjects[s] = (afterSubjects[s]||0)+1
  }
}
console.log('\n  dataSubject unique values after cleansing:')
Object.entries(afterSubjects).sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>console.log(`    ${v.toString().padStart(4)}  ${k}`))
console.log('══════════════════════════════════════════════════')
