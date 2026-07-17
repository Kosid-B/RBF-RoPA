const xlsx = require('xlsx')
const { writeFileSync, mkdirSync } = require('fs')
const { join } = require('path')

const FILE = "C:\\Users\\Kosid\\OneDrive - บริษัท บี.เทรนนิ่ง แอนด์คอนซัลเเทนท์ จำกัด\\B_Training\\B_training_Consult_Man_Eng_Agr Co.,Ltd\\RBF 2568\\RoPA_PDPA 2025-ไฟล์รวมแก้ไขตาม DPO 1.xlsx"

console.log('Reading Excel file...')
const wb = xlsx.readFile(FILE)
const ws = wb.Sheets['RoPA']
const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' })

console.log('Total rows (incl header):', rows.length)

const activities = []
for (let i = 1; i < rows.length; i++) {
  const r = rows[i]
  const dept = String(r[0] ?? '').trim()
  if (!dept) continue

  const isSensitive = String(r[17] ?? '').trim().length > 0

  // Detect lawful basis number
  const basisRaw = String(r[15] ?? '').trim()
  let lawfulBasis = basisRaw
  let lawSection = 'ม.24'
  if (basisRaw.includes('26')) lawSection = 'ม.26'
  else if (basisRaw.includes('(1)')) lawSection = 'ม.24(1)'
  else if (basisRaw.includes('(3)')) lawSection = 'ม.24(3)'
  else if (basisRaw.includes('(4)')) lawSection = 'ม.24(4)'
  else if (basisRaw.includes('(5)')) lawSection = 'ม.24(5)'
  else if (basisRaw.includes('(6)')) lawSection = 'ม.24(6)'

  activities.push({
    id: `RBF-${String(i).padStart(4, '0')}`,
    dept,
    activity: String(r[1] ?? '').trim(),
    docRef: String(r[2] ?? '').trim(),
    purpose: String(r[3] ?? '').trim(),
    dataSubject: String(r[5] ?? '').trim(),
    dataTypes: String(r[6] ?? '').trim(),
    recipients: String(r[9] ?? '').trim(),
    retention: String(r[13] ?? '').trim(),
    securityMeasures: String(r[14] ?? '').trim(),
    lawfulBasis,
    lawSection,
    lawDoc: String(r[16] ?? '').trim(),
    sensitive: isSensitive,
    sensitiveData: String(r[17] ?? '').trim(),
    dataSource: String(r[22] ?? '').trim(),
    storageLocation: String(r[23] ?? '').trim(),
  })
}

console.log(`Parsed ${activities.length} activities`)

// Group by dept
const byDept = {}
for (const a of activities) {
  if (!byDept[a.dept]) byDept[a.dept] = []
  byDept[a.dept].push(a)
}

const departments = Object.entries(byDept)
  .map(([dept, acts]) => ({ dept, count: acts.length, activities: acts }))
  .sort((a, b) => b.count - a.count)

console.log('\nDepartments:')
departments.forEach(d => console.log(`  ${d.dept}: ${d.count} activities`))

const out = {
  generatedAt: new Date().toISOString(),
  sourceFile: 'RoPA_PDPA 2025-ไฟล์รวมแก้ไขตาม DPO 1.xlsx',
  total: activities.length,
  departments,
}

try { mkdirSync(join(__dirname, '../src/data'), { recursive: true }) } catch {}
const outPath = join(__dirname, '../src/data/ropa-data.json')
writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf-8')
console.log(`\nWrote ${activities.length} activities to ${outPath}`)
