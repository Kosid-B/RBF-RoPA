/**
 * ประเมินความเสี่ยงการรั่วไหลของข้อมูลส่วนบุคคล (Data Breach Risk Assessment)
 * เกณฑ์: ประกาศ คคส. พ.ศ. 2565 ข้อ 4(6) + checklist มาตรการ 10 ด้าน
 * ผลลัพธ์: ช่องว่างมาตรการรายกิจกรรม + คะแนนความเสี่ยงต่อการรั่วไหล
 */
const fs = require('fs')
const path = require('path')
const ROPA = require(path.join(__dirname, '..', 'src', 'data', 'ropa-data.json'))

const has = (t, kws) => kws.some((k) => t.includes(k))

// 10 มาตรการตาม checklist — key, ชื่อ, ข้ออ้างอิง, คำที่ถือว่า "มี"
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

// ผู้รับที่บ่งชี้ว่าข้อมูลออกนอกองค์กร → เพิ่มพื้นที่การรั่วไหล
const EXTERNAL = ['กรม','กระทรวง','สำนักงาน','ธนาคาร','บริษัท','ลูกค้า','ผู้ขาย','supplier','vendor','auditor','ประกัน','โรงพยาบาล','คลินิก','ivl','outsource','ขนส่ง']
const CLOUD    = ['cloud','คลาวด์','google','drive','sharepoint','onedrive','dropbox','line','อีเมล','e-mail','email','server ภายนอก']

const rows = ROPA.map((r) => {
  const sec  = (r.securityMeasures || '').toLowerCase()
  const rcp  = (r.recipients || '').toLowerCase()
  const stor = (r.storageLocation || '').toLowerCase()
  const missing = MEASURES.filter(([, , , kws]) => !has(sec, kws)).map(([k]) => k)

  // ปัจจัยขยายผลกระทบเมื่อเกิดการรั่วไหล
  const factors = []
  if (r.sensitive) factors.push('ข้อมูลอ่อนไหว ม.26')
  if (has(rcp, EXTERNAL)) factors.push('เปิดเผยออกนอกองค์กร')
  if (has(stor, CLOUD) || has(sec, CLOUD)) factors.push('จัดเก็บบนบริการภายนอก')
  if (!(r.retention || '').trim()) factors.push('ไม่กำหนดระยะเวลาเก็บ')
  if (!sec.trim()) factors.push('ไม่ระบุมาตรการใด ๆ')

  // โอกาส = สัดส่วนมาตรการที่ขาด (1-5) | ผลกระทบ = ปัจจัยขยายผล (1-5)
  const likelihood = Math.max(1, Math.min(5, Math.ceil((missing.length / MEASURES.length) * 5)))
  const impact     = Math.max(1, Math.min(5, 1 + factors.length))
  return { ...r, missing, factors, likelihood, impact, score: likelihood * impact }
})

const level = (s) => (s >= 15 ? 'สูงมาก' : s >= 10 ? 'สูง' : s >= 5 ? 'ปานกลาง' : 'ต่ำ')

// สรุปช่องว่างรายมาตรการ
const gapSummary = MEASURES.map(([k, name, ref]) => {
  const n = rows.filter((r) => r.missing.includes(k)).length
  return { key: k, name, ref, missing: n, pct: +((n / rows.length) * 100).toFixed(1) }
}).sort((a, b) => b.missing - a.missing)

const byLevel = {}
rows.forEach((r) => { byLevel[level(r.score)] = (byLevel[level(r.score)] || 0) + 1 })

// รวมรายแผนก
const byDept = {}
rows.forEach((r) => {
  const d = (byDept[r.dept] ||= { dept: r.dept, n: 0, sum: 0, critical: 0, sensitive: 0 })
  d.n++; d.sum += r.score
  if (r.score >= 15) d.critical++
  if (r.sensitive) d.sensitive++
})
const deptRank = Object.values(byDept)
  .map((d) => ({ ...d, avg: +(d.sum / d.n).toFixed(1) }))
  .sort((a, b) => b.avg - a.avg)

const out = {
  generatedFor: 'RBF — ประเมินความเสี่ยงการรั่วไหลของข้อมูลส่วนบุคคล',
  basis: 'ประกาศ คคส. พ.ศ. 2565 ข้อ 4(6) + ISO/IEC 27001:2022 Annex A',
  total: rows.length,
  byLevel,
  gapSummary,
  deptRank,
  sensitiveCount: rows.filter((r) => r.sensitive).length,
  noMeasure: rows.filter((r) => !(r.securityMeasures || '').trim()).length,
  top: rows.sort((a, b) => b.score - a.score).slice(0, 25)
    .map((r) => ({ id: r.id, dept: r.dept, activity: r.activity, score: r.score, level: level(r.score), missing: r.missing, factors: r.factors })),
}
fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'breach-risk.json'), JSON.stringify(out, null, 2), 'utf8')

console.log('รวม', out.total, 'กิจกรรม | อ่อนไหว', out.sensitiveCount, '| ไม่ระบุมาตรการ', out.noMeasure)
console.log('ระดับ:', JSON.stringify(byLevel, null, 0))
console.log('\nช่องว่างมาตรการ:')
gapSummary.forEach((g) => console.log(`  ${g.name.padEnd(32)} ${g.ref.padEnd(18)} ขาด ${String(g.missing).padStart(3)}/${out.total} (${g.pct}%)`))
console.log('\nแผนกเสี่ยงสูงสุด 10:')
deptRank.slice(0, 10).forEach((d) => console.log(`  ${d.dept.padEnd(24)} เฉลี่ย ${d.avg}  กิจกรรม ${d.n}  สูงมาก ${d.critical}  อ่อนไหว ${d.sensitive}`))
console.log('\n10 กิจกรรมเสี่ยงสูงสุด:')
out.top.slice(0, 10).forEach((r) => console.log(`  ${r.id.padEnd(9)} ${r.score} ${r.level.padEnd(7)} ${r.activity.slice(0, 40)} | ${r.factors.join(', ')}`))
