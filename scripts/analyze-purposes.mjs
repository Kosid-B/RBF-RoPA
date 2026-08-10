/**
 * วิเคราะห์วัตถุประสงค์การประมวลผลจาก ropa-data.json
 * สรุปตาม: purpose cluster, dept, dataSubject, lawfulBasis
 */
import { readFileSync, writeFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dir = dirname(fileURLToPath(import.meta.url))
const data = JSON.parse(readFileSync(resolve(__dir, '../src/data/ropa-data.json'), 'utf8'))

// ─── collect all activities ───────────────────────────────────────────────────
const activities = data.departments.flatMap(d => d.activities)
console.log(`\nกิจกรรมทั้งหมด: ${activities.length} รายการ จาก ${data.departments.length} แผนก\n`)

// ─── 1. unique purposes (normalized) ────────────────────────────────────────
const ws = s => (s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim()

const purposeMap = {}
for (const a of activities) {
  const p = ws(a.purpose)
  if (!p) continue
  if (!purposeMap[p]) purposeMap[p] = { count: 0, depts: new Set(), activities: new Set(), subjects: new Set(), bases: new Set() }
  purposeMap[p].count++
  purposeMap[p].depts.add(a.dept)
  purposeMap[p].activities.add(ws(a.activity))
  purposeMap[p].subjects.add(ws(a.dataSubject))
  purposeMap[p].bases.add(ws(a.lawfulBasis))
}

const sortedPurposes = Object.entries(purposeMap)
  .sort((a, b) => b[1].count - a[1].count)

console.log(`วัตถุประสงค์ที่ไม่ซ้ำกัน: ${sortedPurposes.length} รายการ\n`)

// ─── 2. Cluster by keyword ────────────────────────────────────────────────────
const CLUSTERS = [
  { key: 'HR_RECRUIT',   label: 'สรรหาและว่าจ้างพนักงาน',      kw: ['รับสมัคร', 'คัดเลือก', 'ว่าจ้าง', 'สมัครงาน', 'ผู้สมัคร', 'MOU', 'แรงงานต่างด้าว', 'แรงงานต่างชาติ', 'นำเข้าแรงงาน'] },
  { key: 'HR_MANAGE',    label: 'บริหารพนักงานและทรัพยากรบุคคล', kw: ['พนักงาน', 'บุคลากร', 'สวัสดิการ', 'เงินเดือน', 'ค่าจ้าง', 'ประเมินผล', 'ฝึกอบรม', 'อบรม', 'ลา', 'ทะเบียนประวัติ', 'ฝ่ายบุคคล', 'HR'] },
  { key: 'HR_SAFETY',    label: 'ความปลอดภัยและอาชีวอนามัย',    kw: ['ความปลอดภัย', 'อาชีวอนามัย', 'สุขภาพ', 'ตรวจสุขภาพ', 'อุบัติเหตุ', 'จป.', 'ประกันอุบัติเหตุ', 'ประกันสังคม', 'ประกันชีวิต'] },
  { key: 'LEGAL_COMPLY', label: 'ปฏิบัติตามกฎหมายและข้อกำหนด',  kw: ['กฎหมาย', 'ราชการ', 'หน่วยงาน', 'กรม', 'กระทรวง', 'ศาล', 'ฟ้อง', 'ร้องเรียน', 'ตรวจสอบ', 'ยื่น', 'สรรพากร', 'ภาษี', 'DBD', 'กรมพัฒนา', 'BOI', 'ใบอนุญาต'] },
  { key: 'FINANCE',      label: 'การเงินและบัญชี',                kw: ['บัญชี', 'การเงิน', 'ชำระเงิน', 'โอนเงิน', 'ใบแจ้งหนี้', 'ใบเสร็จ', 'เบิกจ่าย', 'งบประมาณ', 'รายได้', 'รายจ่าย', 'ตรวจบัญชี', 'ออดิท'] },
  { key: 'SALES_CUST',   label: 'การขายและบริการลูกค้า',          kw: ['ลูกค้า', 'ขาย', 'สั่งซื้อ', 'จัดส่ง', 'ติดต่อลูกค้า', 'ร้องเรียน', 'บริการ', 'CRM', 'Retail', 'พาณิชย์'] },
  { key: 'PROCUREMENT',  label: 'การจัดซื้อและคู่ค้า',            kw: ['จัดซื้อ', 'ซัพพลายเออร์', 'คู่ค้า', 'ผู้จัดหา', 'vendor', 'Supplier', 'สัญญาจ้าง', 'จ้างเหมา', 'ผู้รับเหมา'] },
  { key: 'PRODUCTION',   label: 'การผลิตและควบคุมคุณภาพ',         kw: ['ผลิต', 'โรงงาน', 'คุณภาพ', 'QC', 'ISO', 'GMP', 'HACCP', 'วัตถุดิบ', 'สินค้า', 'ตรวจรับ', 'สิ่งแวดล้อม', 'น้ำเสีย', 'ขยะ'] },
  { key: 'SECURITY',     label: 'ความมั่นคงและการรักษาความปลอดภัย', kw: ['รักษาความปลอดภัย', 'กล้อง', 'CCTV', 'เข้า-ออก', 'บัตรผ่าน', 'ยาม', 'ควบคุมการเข้าออก'] },
  { key: 'CORP_GOV',     label: 'ธรรมาภิบาลและกรรมการบริษัท',     kw: ['กรรมการ', 'ผู้บริหาร', 'ถือหุ้น', 'ประชุม', 'มติ', 'บอร์ด', 'งบการเงิน', 'รายงานประจำปี', 'SEC', 'ตลาดหลักทรัพย์'] },
  { key: 'IT_DATA',      label: 'เทคโนโลยีสารสนเทศและข้อมูล',      kw: ['IT', 'ระบบ', 'Software', 'ข้อมูล', 'Database', 'รหัสผ่าน', 'อีเมล', 'Network', 'ไอที'] },
  { key: 'OTHER',        label: 'อื่น ๆ',                          kw: [] },
]

function classifyPurpose(purpose) {
  for (const c of CLUSTERS) {
    if (c.key === 'OTHER') continue
    if (c.kw.some(k => purpose.includes(k))) return c.key
  }
  return 'OTHER'
}

const clusterMap = {}
for (const c of CLUSTERS) clusterMap[c.key] = { ...c, items: [], totalCount: 0 }

for (const [purpose, info] of sortedPurposes) {
  const ckey = classifyPurpose(purpose)
  clusterMap[ckey].items.push({ purpose, ...info })
  clusterMap[ckey].totalCount += info.count
}

// ─── 3. Print Summary ─────────────────────────────────────────────────────────
console.log('═══════════════════════════════════════════════════════════════')
console.log(' สรุปวัตถุประสงค์การประมวลผลข้อมูลส่วนบุคคล (RBF)')
console.log(' จัดกลุ่มตามประเภทกิจกรรม')
console.log('═══════════════════════════════════════════════════════════════\n')

let totalAccounted = 0
for (const c of CLUSTERS) {
  const cl = clusterMap[c.key]
  if (cl.totalCount === 0) continue
  totalAccounted += cl.totalCount
  const pct = ((cl.totalCount / activities.length) * 100).toFixed(1)
  console.log(`▶ ${cl.label}`)
  console.log(`  รายการ: ${cl.totalCount} (${pct}%) | วัตถุประสงค์ไม่ซ้ำ: ${cl.items.length}`)

  // top 5 purposes in cluster
  const top5 = cl.items.slice(0, 5)
  for (const item of top5) {
    const deptList = [...item.depts].join(', ')
    console.log(`  • [${item.count}] ${item.purpose.slice(0, 80)}`)
    console.log(`    แผนก: ${deptList.slice(0, 60)}`)
  }
  if (cl.items.length > 5) console.log(`  ... และอีก ${cl.items.length - 5} วัตถุประสงค์`)
  console.log()
}

// ─── 4. Lawful Basis breakdown ────────────────────────────────────────────────
console.log('═══ ฐานกฎหมายที่ใช้ทั้งหมด ═══')
const basisMap = {}
for (const a of activities) {
  const b = ws(a.lawfulBasis) || 'ไม่ระบุ'
  basisMap[b] = (basisMap[b] || 0) + 1
}
Object.entries(basisMap).sort((a,b) => b[1]-a[1]).forEach(([k,v]) => {
  const pct = ((v / activities.length) * 100).toFixed(1)
  console.log(`  ${v.toString().padStart(5)} (${pct.padStart(5)}%)  ${k}`)
})

// ─── 5. DataSubject breakdown ─────────────────────────────────────────────────
console.log('\n═══ เจ้าของข้อมูลทั้งหมด ═══')
const subjectMap = {}
for (const a of activities) {
  const s = ws(a.dataSubject) || 'ไม่ระบุ'
  subjectMap[s] = (subjectMap[s] || 0) + 1
}
Object.entries(subjectMap).sort((a,b) => b[1]-a[1]).forEach(([k,v]) => {
  const pct = ((v / activities.length) * 100).toFixed(1)
  console.log(`  ${v.toString().padStart(5)} (${pct.padStart(5)}%)  ${k}`)
})

// ─── 6. Sensitive data summary ────────────────────────────────────────────────
const sensitiveActs = activities.filter(a => a.sensitive)
console.log(`\n═══ ข้อมูลอ่อนไหว (ม.26) ═══`)
console.log(`  รายการที่มีข้อมูลอ่อนไหว: ${sensitiveActs.length}/${activities.length}`)
const sensitiveTypes = {}
for (const a of sensitiveActs) {
  const t = ws(a.sensitiveData) || ws(a.dataTypes)
  if (t) { sensitiveTypes[t] = (sensitiveTypes[t] || 0) + 1 }
}
Object.entries(sensitiveTypes).sort((a,b) => b[1]-a[1]).slice(0, 10).forEach(([k,v]) => {
  console.log(`  ${v.toString().padStart(4)}  ${k.slice(0,80)}`)
})

// ─── 7. Export JSON for UI ────────────────────────────────────────────────────
const output = {
  generatedAt: new Date().toISOString(),
  totalActivities: activities.length,
  totalDepts: data.departments.length,
  uniquePurposes: sortedPurposes.length,
  clusters: CLUSTERS.map(c => {
    const cl = clusterMap[c.key]
    return {
      key: c.key,
      label: c.label,
      totalCount: cl.totalCount,
      pct: parseFloat(((cl.totalCount / activities.length) * 100).toFixed(1)),
      uniquePurposes: cl.items.length,
      topPurposes: cl.items.slice(0, 10).map(item => ({
        purpose: item.purpose,
        count: item.count,
        depts: [...item.depts],
        subjects: [...item.subjects],
        bases: [...item.bases],
        sampleActivities: [...item.activities].slice(0, 3),
      })),
    }
  }).filter(c => c.totalCount > 0),
  lawfulBasis: Object.entries(basisMap)
    .sort((a,b) => b[1]-a[1])
    .map(([basis, count]) => ({ basis, count, pct: parseFloat(((count / activities.length) * 100).toFixed(1)) })),
  dataSubjects: Object.entries(subjectMap)
    .sort((a,b) => b[1]-a[1])
    .map(([subject, count]) => ({ subject, count, pct: parseFloat(((count / activities.length) * 100).toFixed(1)) })),
  sensitiveData: {
    total: sensitiveActs.length,
    pct: parseFloat(((sensitiveActs.length / activities.length) * 100).toFixed(1)),
    types: Object.entries(sensitiveTypes).sort((a,b) => b[1]-a[1]).map(([t,c]) => ({ type: t, count: c })),
  },
}

writeFileSync(resolve(__dir, '../src/data/purpose-analysis.json'), JSON.stringify(output, null, 2), 'utf8')
console.log('\n✓ Export → src/data/purpose-analysis.json')
console.log('══════════════════════════════════════════════════════════════\n')
