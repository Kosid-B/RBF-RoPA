/*
 * เชื่อมโยงกฎหมายที่บริษัทต้องปฏิบัติตาม เข้ากับกิจกรรมการประมวลผลและฐานกฎหมาย
 *
 * ใช้ตรวจสองเรื่องที่ผู้ตรวจมักถามและมักตอบไม่ได้
 *   1. กิจกรรมที่อ้างฐาน ม.24(6) หน้าที่ตามกฎหมาย แต่ไม่ได้ระบุว่ากฎหมายฉบับใด
 *   2. กิจกรรมที่ระบุกฎหมายไว้ แต่กลับใช้ฐานอื่นที่ไม่ใช่ ม.24(6)
 * ทั้งสองกรณีทำให้พิสูจน์ความชอบด้วยกฎหมายของการประมวลผลไม่ได้
 */
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data', f), 'utf8'))
const ropa = read('ropa-data.json')
const lawDocs = read('law-docs.json')

const byAct = lawDocs.byActivity
const lawOf = id => byAct[id]?.thai ?? []

// ── กฎหมายแต่ละฉบับผูกกับกิจกรรมใดบ้าง ──────────────────────────────────
const laws = {}
for (const r of ropa) {
  for (const name of lawOf(r.id)) {
    const L = (laws[name] ||= {
      name, activities: 0, depts: new Set(), bases: {}, sensitive: 0, subjects: new Set(),
    })
    L.activities++
    L.depts.add(r.dept)
    const b = r.lawSection || 'ไม่ระบุ'
    L.bases[b] = (L.bases[b] ?? 0) + 1
    if (r.sensitive) L.sensitive++
    if (r.dataSubject) L.subjects.add(r.dataSubject.split(/[,/]/)[0].trim())
  }
}

const table = Object.values(laws)
  .map(L => ({
    name: L.name,
    activities: L.activities,
    depts: [...L.depts].sort((a, b) => a.localeCompare(b, 'th')),
    bases: Object.entries(L.bases).sort((a, b) => b[1] - a[1]),
    sensitive: L.sensitive,
    subjects: [...L.subjects].slice(0, 4),
  }))
  .sort((a, b) => b.activities - a.activities)

// ── ช่องว่างที่ต้องตอบผู้ตรวจ ───────────────────────────────────────────
const legalObligation = ropa.filter(r => (r.lawSection || '').startsWith('ม.24(6)'))
const obligationNoLaw = legalObligation.filter(r => lawOf(r.id).length === 0)

const hasLaw = ropa.filter(r => lawOf(r.id).length > 0)
const lawButOtherBasis = hasLaw.filter(r => !(r.lawSection || '').startsWith('ม.24(6)'))

const byBasis = {}
for (const r of ropa) {
  const b = r.lawSection || 'ไม่ระบุ'
  const g = (byBasis[b] ||= { basis: b, total: 0, withLaw: 0 })
  g.total++
  if (lawOf(r.id).length) g.withLaw++
}

const out = {
  title: 'การเชื่อมโยงกฎหมายกับกิจกรรมการประมวลผล',
  totalActivities: ropa.length,
  activitiesWithLaw: hasLaw.length,
  distinctLaws: table.length,
  laws: table,
  basisCoverage: Object.values(byBasis).sort((a, b) => b.total - a.total),
  gaps: {
    obligationNoLaw: obligationNoLaw.map(r => ({ id: r.id, dept: r.dept, activity: r.activity })),
    lawButOtherBasis: lawButOtherBasis.map(r => ({
      id: r.id, dept: r.dept, activity: r.activity,
      basis: r.lawSection, laws: lawOf(r.id),
    })),
  },
}
fs.writeFileSync(path.join(ROOT, 'src/data/law-linkage.json'), JSON.stringify(out, null, 2), 'utf8')

console.log(`กิจกรรมทั้งหมด ${out.totalActivities} · ระบุกฎหมายไว้ ${out.activitiesWithLaw} · กฎหมายไทย ${out.distinctLaws} ฉบับ\n`)

console.log('กฎหมายที่ผูกกับกิจกรรมมากที่สุด')
table.slice(0, 12).forEach(L => {
  const b = L.bases.map(([k, n]) => `${k} ${n}`).join(' · ')
  console.log(`  ${String(L.activities).padStart(3)} กิจกรรม | ${L.depts.length} หน่วยงาน | ${b}`)
  console.log(`      ${L.name.slice(0, 92)}`)
})

console.log('\nความครบถ้วนของการอ้างกฎหมาย แยกตามฐาน')
out.basisCoverage.forEach(g =>
  console.log(`  ${g.basis.padEnd(10)} ${String(g.withLaw).padStart(3)}/${String(g.total).padStart(3)} กิจกรรมที่ระบุกฎหมายไว้`))

console.log(`\nช่องว่างที่ 1 — อ้างฐาน ม.24(6) แต่ไม่ระบุกฎหมาย: ${obligationNoLaw.length} กิจกรรม`)
obligationNoLaw.slice(0, 12).forEach(r => console.log(`  ${r.id.padEnd(9)} ${r.dept} · ${r.activity.slice(0, 60)}`))
if (obligationNoLaw.length > 12) console.log(`  และอีก ${obligationNoLaw.length - 12} กิจกรรม`)

console.log(`\nช่องว่างที่ 2 — ระบุกฎหมายไว้ แต่ใช้ฐานอื่น: ${lawButOtherBasis.length} กิจกรรม`)
const g2 = {}
lawButOtherBasis.forEach(r => (g2[r.lawSection] = (g2[r.lawSection] ?? 0) + 1))
Object.entries(g2).sort((a, b) => b[1] - a[1]).forEach(([b, n]) => console.log(`  ${b.padEnd(10)} ${n} กิจกรรม`))
