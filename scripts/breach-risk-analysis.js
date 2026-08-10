/**
 * ประเมินความเสี่ยงการรั่วไหลของข้อมูลส่วนบุคคล (PII Breach Risk Assessment)
 *
 * เกณฑ์การให้คะแนน: ใช้ "เกณฑ์การประเมินความเสี่ยง (Risk Matrix)" ของบริษัท
 *   ระดับความเสี่ยง = โอกาส (Likelihood 1-4) × ผลกระทบ (Impact 1-4)
 *   H: High     7-16 คะแนน — ต้องมีแผนลดความเสี่ยงและประเมินซ้ำ หรือถ่ายโอนความเสี่ยง
 *   M: Moderate 3-6  คะแนน — ยอมรับได้ แต่ต้องมีแผนควบคุมและจัดการเพิ่มเติม
 *   L: Low      1-2  คะแนน — ยอมรับได้ภายใต้การควบคุมปกติ ไม่ต้องดำเนินการเพิ่ม
 *
 * เกณฑ์โอกาสตามเอกสารบริษัท อิงความถี่:
 *   (1) เกิดขึ้นได้มากในระยะเวลา 2 ปีขึ้นไป
 *   (2) เกิดขึ้นได้ภายในระยะเวลา 1 ปี
 *   (3) เกิดขึ้นได้ทุกเดือน
 *   (4) เกิดขึ้นได้ทุกวันหรือทุกสัปดาห์
 *
 * เอกสารบริษัทระบุชื่อระดับผลกระทบ (น้อย/ปานกลาง/สูง/สูงมาก) แต่ไม่ได้นิยาม
 * ความหมายของแต่ละระดับไว้ จึงนิยามสำหรับบริบทการรั่วไหลของ PII ไว้ด้านล่าง
 * ตามน้ำหนักทางกฎหมาย (ม.26 ข้อมูลอ่อนไหว / ม.37(4) เกณฑ์แจ้งเหตุ) — ส่วนนี้
 * ต้องให้ DPO อนุมัติก่อนใช้อ้างอิงต่อผู้ตรวจ
 */
const fs = require('fs')
const path = require('path')
const ROPA = require(path.join(__dirname, '..', 'src', 'data', 'ropa-data.json'))

const has = (t, kws) => kws.some((k) => t.includes(k))

// 10 มาตรการตาม ประกาศ คคส. 2565 ข้อ 4(6) + ข้อ 6 — key, ชื่อ, ข้ออ้างอิง, คำที่ถือว่า "มี"
const MEASURES = [
  ['access',    'Access control + ยืนยันตัวตน', '4(6)(ก) / 8.5',  ['access control','accesscontrol','aesses','สิทธิการเข้าถึง','รหัสผ่าน','password','login','เข้าสู่ระบบ','user','ยืนยันตัวตน','ล็อกอิน','กำหนดสิทธิ','authoriz','ผู้มีสิทธิ','เฉพาะผู้','สิทธิ์']],
  ['privilege', 'สิทธิขั้นต่ำ + ทบทวนสิทธิ',    '4(6)(ข) / 5.18', ['ทบทวนสิทธิ','least privilege','ถอนสิทธิ','review สิทธิ','ปรับสิทธิ','ยกเลิกสิทธิ']],
  ['audit',     'Audit trail / logging',        '4(6)(ง) / 8.15', ['log','audit','ตรวจสอบย้อนหลัง','บันทึกการเข้าถึง','ทะเบียนคุม','ประวัติการแก้ไข','สมุดบันทึก']],
  ['crypto',    'เข้ารหัสข้อมูล',                '8.24',           ['เข้ารหัส','encrypt','ssl','tls','https','ใส่รหัสไฟล์','password protect','ล็อกไฟล์']],
  ['backup',    'สำรองข้อมูล + กู้คืน',          '8.13 / 8.14',    ['สำรอง','backup','กู้คืน','recovery','คลาวด์สำรอง','ทำสำเนาสำรอง']],
  ['malware',   'ป้องกันมัลแวร์ / endpoint',     '8.7 / 8.1',      ['antivirus','anti-virus','มัลแวร์','malware','ไวรัส','firewall','ไฟร์วอลล์','endpoint']],
  ['physical',  'มาตรการกายภาพ',                 '7.x',            ['ตู้','ล็อค','ล็อก','กุญแจ','ห้อง','แฟ้ม','ตู้เอกสาร','เขตหวงห้าม','clear desk','คีย์การ์ด','keycard','ตู้นิรภัย','เซฟ']],
  ['deletion',  'ลบ/ทำลายเมื่อครบกำหนด',        '8.10 / 27040',   ['ทำลาย','ย่อย','shred','ลบข้อมูล','ลบทิ้ง','purge','destruct','เผา','กำจัด']],
  ['awareness', 'อบรมสร้างความตระหนัก',          '4(7) / 6.3',     ['อบรม','training','awareness','ตระหนัก','ชี้แจงพนักงาน']],
  ['dpa',       'DPA กับผู้ประมวลผล',            'ข้อ 6 / 5.19',   ['dpa','ข้อตกลง','nda','สัญญารักษาความลับ','ผู้ประมวลผล','data processing agreement']],
]

const EXTERNAL = ['กรม','กระทรวง','สำนักงาน','ธนาคาร','บริษัท','ลูกค้า','ผู้ขาย','supplier','vendor','auditor','ประกัน','โรงพยาบาล','คลินิก','ivl','outsource','ขนส่ง']
const CLOUD    = ['cloud','คลาวด์','google','drive','sharepoint','onedrive','dropbox','line','อีเมล','e-mail','email','server ภายนอก']
const IDENTITY = ['ประจำตัวประชาชน','บัตรประชาชน','passport','หนังสือเดินทาง','บัญชีธนาคาร','เลขที่บัญชี','เงินเดือน','ค่าจ้าง','ทะเบียนบ้าน','ใบขับขี่','ประกันสังคม']

/** เกณฑ์โอกาสของบริษัท (1-4) — แปลงจากจำนวนมาตรการที่ขาดเป็นความถี่ที่คาดว่าจะเกิด */
const LIKELIHOOD_SCALE = [
  [0, 2,  1, 'เกิดขึ้นได้มากในระยะเวลา 2 ปีขึ้นไป — มีมาตรการครอบคลุมเกือบครบ'],
  [3, 5,  2, 'เกิดขึ้นได้ภายในระยะเวลา 1 ปี — มีมาตรการบางส่วน'],
  [6, 8,  3, 'เกิดขึ้นได้ทุกเดือน — ขาดมาตรการเป็นส่วนใหญ่'],
  [9, 10, 4, 'เกิดขึ้นได้ทุกวันหรือทุกสัปดาห์ — แทบไม่มีมาตรการรองรับ'],
]
function likelihoodOf(missingCount) {
  const row = LIKELIHOOD_SCALE.find(([lo, hi]) => missingCount >= lo && missingCount <= hi)
  return { level: row[2], desc: row[3] }
}

/** เกณฑ์ผลกระทบ (1-4) — นิยามเพิ่มสำหรับบริบท PII เพราะเอกสารบริษัทระบุแต่ชื่อระดับ */
const IMPACT_LABEL = { 4: 'สูงมาก', 3: 'สูง', 2: 'ปานกลาง', 1: 'น้อย' }
function impactOf(r) {
  const rcp  = (r.recipients || '').toLowerCase()
  const stor = (r.storageLocation || '').toLowerCase()
  const sec  = (r.securityMeasures || '').toLowerCase()
  const dt   = (r.dataTypes || '').toLowerCase()
  const external = has(rcp, EXTERNAL)
  const outside  = has(stor, CLOUD) || has(sec, CLOUD)
  const idData   = has(dt, IDENTITY)

  // 4 สูงมาก — ข้อมูลอ่อนไหว ม.26 รั่วไหล เข้าเกณฑ์ "เสี่ยงสูงต่อสิทธิและเสรีภาพ" ม.37(4)
  if (r.sensitive) return { level: 4, reason: 'ข้อมูลอ่อนไหวตาม ม.26 — เข้าเกณฑ์ต้องแจ้งเจ้าของข้อมูลตาม ม.37(4)' }
  // 3 สูง — ข้อมูลระบุตัวตนสำคัญ (บัตรประชาชน/บัญชีธนาคาร/เงินเดือน) ที่ถูกส่งออกนอกองค์กร
  if (idData && (external || outside)) return { level: 3, reason: 'ข้อมูลระบุตัวตน/การเงิน และมีการส่งออกนอกองค์กร' }
  // 3 สูง — ข้อมูลระบุตัวตนสำคัญที่เก็บภายใน
  if (idData) return { level: 3, reason: 'ข้อมูลระบุตัวตน/การเงิน เสี่ยงต่อการสวมตัวตนและความเสียหายทางการเงิน' }
  // 2 ปานกลาง — PII ทั่วไปที่ออกนอกองค์กรหรืออยู่บนบริการภายนอก
  if (external || outside) return { level: 2, reason: 'ข้อมูลส่วนบุคคลทั่วไปที่อยู่นอกการควบคุมโดยตรงขององค์กร' }
  // 1 น้อย — PII ทั่วไป ใช้ภายในองค์กรเท่านั้น
  return { level: 1, reason: 'ข้อมูลส่วนบุคคลทั่วไป ใช้ภายในองค์กร' }
}

/** เกณฑ์ตัดระดับตามเอกสารบริษัท */
function riskLevel(score) {
  if (score >= 7) return { code: 'H', label: 'สูง', action: 'ต้องมีแผนลดความเสี่ยงและประเมินซ้ำ หรือถ่ายโอนความเสี่ยง' }
  if (score >= 3) return { code: 'M', label: 'ปานกลาง', action: 'ยอมรับได้ แต่ต้องมีแผนควบคุมและจัดการเพิ่มเติม' }
  return { code: 'L', label: 'ต่ำ', action: 'ยอมรับได้ภายใต้การควบคุมปกติ ไม่ต้องดำเนินการเพิ่ม' }
}

const rows = ROPA.map((r) => {
  const sec = (r.securityMeasures || '').toLowerCase()
  const missing = MEASURES.filter(([, , , kws]) => !has(sec, kws)).map(([k]) => k)
  const L = likelihoodOf(missing.length)
  const I = impactOf(r)
  const score = L.level * I.level
  const lv = riskLevel(score)

  const notes = []
  if (!sec.trim()) notes.push('ไม่ระบุมาตรการใด ๆ')
  if (!(r.retention || '').trim()) notes.push('ไม่กำหนดระยะเวลาเก็บ')

  return {
    id: r.id, dept: r.dept, activity: r.activity, sensitive: !!r.sensitive,
    missing, missingCount: missing.length,
    likelihood: L.level, likelihoodDesc: L.desc,
    impact: I.level, impactLabel: IMPACT_LABEL[I.level], impactReason: I.reason,
    score, level: lv.code, levelLabel: lv.label, action: lv.action, notes,
  }
})

const gapSummary = MEASURES.map(([k, name, ref]) => {
  const n = rows.filter((r) => r.missing.includes(k)).length
  return { key: k, name, ref, missing: n, pct: +((n / rows.length) * 100).toFixed(1) }
}).sort((a, b) => b.missing - a.missing)

const byLevel = { H: 0, M: 0, L: 0 }
rows.forEach((r) => byLevel[r.level]++)

// ตารางความเสี่ยง 4x4 นับจำนวนกิจกรรมในแต่ละช่อง
const matrix = {}
for (let i = 4; i >= 1; i--) for (let l = 1; l <= 4; l++) matrix[`${l}x${i}`] = 0
rows.forEach((r) => matrix[`${r.likelihood}x${r.impact}`]++)

const byDept = {}
rows.forEach((r) => {
  const d = (byDept[r.dept] ||= { dept: r.dept, n: 0, sum: 0, high: 0, sensitive: 0 })
  d.n++; d.sum += r.score
  if (r.level === 'H') d.high++
  if (r.sensitive) d.sensitive++
})
const deptRank = Object.values(byDept)
  .map((d) => ({ ...d, avg: +(d.sum / d.n).toFixed(1) }))
  .sort((a, b) => b.high - a.high || b.avg - a.avg)

const out = {
  title: 'RBF — ประเมินความเสี่ยงการรั่วไหลของข้อมูลส่วนบุคคล',
  criteria: 'เกณฑ์การประเมินความเสี่ยง (Risk Matrix) ของบริษัท — โอกาส 1-4 × ผลกระทบ 1-4 | H 7-16, M 3-6, L 1-2',
  controlBasis: 'ประกาศ คคส. พ.ศ. 2565 ข้อ 4(6), ข้อ 6 + ISO/IEC 27001:2022 Annex A',
  total: rows.length,
  byLevel, matrix, gapSummary, deptRank,
  sensitiveCount: rows.filter((r) => r.sensitive).length,
  noMeasure: rows.filter((r) => r.notes.includes('ไม่ระบุมาตรการใด ๆ')).length,
  items: rows.sort((a, b) => b.score - a.score),
}
fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'breach-risk.json'), JSON.stringify(out, null, 2), 'utf8')

console.log('เกณฑ์:', out.criteria)
console.log('รวม', out.total, 'กิจกรรม | อ่อนไหว', out.sensitiveCount, '| ไม่ระบุมาตรการ', out.noMeasure)
console.log('ระดับความเสี่ยง: H(7-16) =', byLevel.H, '| M(3-6) =', byLevel.M, '| L(1-2) =', byLevel.L)

console.log('\nตารางความเสี่ยง 4x4 (จำนวนกิจกรรม)')
console.log('ผลกระทบ\\โอกาส        1        2        3        4')
for (let i = 4; i >= 1; i--) {
  const cells = [1, 2, 3, 4].map((l) => {
    const s = l * i
    return `${riskLevel(s).code}${String(s).padStart(2)}:${String(matrix[`${l}x${i}`]).padStart(3)}`
  })
  console.log(`${IMPACT_LABEL[i]} (${i})`.padEnd(16) + cells.join('  '))
}

console.log('\nช่องว่างมาตรการ:')
gapSummary.forEach((g) => console.log(`  ${g.name.padEnd(30)} ${g.ref.padEnd(17)} ขาด ${String(g.missing).padStart(3)}/${out.total} (${g.pct}%)`))

console.log('\nแผนกที่มีกิจกรรมระดับ H มากที่สุด:')
deptRank.slice(0, 10).forEach((d) => console.log(`  ${d.dept.padEnd(22)} H ${String(d.high).padStart(3)}/${String(d.n).padStart(3)}  เฉลี่ย ${d.avg}  อ่อนไหว ${d.sensitive}`))

console.log('\nกิจกรรมคะแนนสูงสุด 12:')
rows.slice(0, 12).forEach((r) => console.log(`  ${r.id.padEnd(9)} ${String(r.score).padStart(2)} ${r.level}  L${r.likelihood}xI${r.impact}  ${r.activity.slice(0, 34).padEnd(34)} ${r.impactReason.slice(0, 40)}`))
