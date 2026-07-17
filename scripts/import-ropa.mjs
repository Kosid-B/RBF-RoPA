import { writeFileSync, createRequire } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const require = createRequire(import.meta.url)
const xlsx = require('xlsx')

const FILE = "C:\\Users\\Kosid\\OneDrive - บริษัท บี.เทรนนิ่ง แอนด์คอนซัลเเทนท์ จำกัด\\B_Training\\B_training_Consult_Man_Eng_Agr Co.,Ltd\\RBF 2568\\RoPA_PDPA 2025-ไฟล์รวมแก้ไขตาม DPO 1.xlsx"

const __dirname = dirname(fileURLToPath(import.meta.url))

console.log('Reading Excel file...')
const wb = xlsx.readFile(FILE)
const ws = wb.Sheets['RoPA']
const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' })

// Row 0 = headers
const headers = rows[0]
console.log('Headers:', headers.slice(0, 24))
console.log('Total rows:', rows.length - 1)

// Map to clean objects
const activities = []
for (let i = 1; i < rows.length; i++) {
  const r = rows[i]
  const dept = String(r[0] ?? '').trim()
  if (!dept) continue // skip empty rows

  activities.push({
    id: `RBF-${String(i).padStart(4, '0')}`,
    dept,
    activity: String(r[1] ?? '').trim(),
    docRef: String(r[2] ?? '').trim(),
    purpose: String(r[3] ?? '').trim(),
    jointController: String(r[4] ?? '').trim(),
    dataSubject: String(r[5] ?? '').trim(),
    dataTypes: String(r[6] ?? '').trim(),
    accessRights: String(r[7] ?? '').trim(),
    accessConditions: String(r[8] ?? '').trim(),
    recipients: String(r[9] ?? '').trim(),
    processingContract: String(r[10] ?? '').trim(),
    internationalTransfer: String(r[11] ?? '').trim(),
    transferSafeguards: String(r[12] ?? '').trim(),
    retention: String(r[13] ?? '').trim(),
    securityMeasures: String(r[14] ?? '').trim(),
    lawfulBasis: String(r[15] ?? '').trim(),
    lawDoc: String(r[16] ?? '').trim(),
    sensitiveData: String(r[17] ?? '').trim(),
    legitimateInterest: String(r[18] ?? '').trim(),
    disclosureWithoutConsent: String(r[19] ?? '').trim(),
    dataSubjectRights: String(r[20] ?? '').trim(),
    refusalBasis: String(r[21] ?? '').trim(),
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

const depts = Object.entries(byDept).map(([dept, acts]) => ({
  dept,
  count: acts.length,
  activities: acts,
})).sort((a, b) => b.count - a.count)

console.log('Departments:')
depts.forEach(d => console.log(`  ${d.dept}: ${d.count}`))

// Write JSON output
const out = { generatedAt: new Date().toISOString(), total: activities.length, departments: depts }
const outPath = join(__dirname, '../src/data/ropa-data.json')
writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf-8')
console.log(`\nWrote ${outPath}`)
