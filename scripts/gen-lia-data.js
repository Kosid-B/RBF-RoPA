/* สร้างรายการกิจกรรมที่ต้องทำ LIA (ม.24(5)) สำหรับหน้า Kanban */
const fs = require('fs')
const path = require('path')
const ROOT = path.resolve(__dirname, '..')

const ropa = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/ropa-data.json'), 'utf8'))
const items = ropa
  .filter(r => (r.lawSection || '').trim() === 'ม.24(5)')
  .sort((a, b) => a.dept.localeCompare(b.dept, 'th') || a.id.localeCompare(b.id))
  .map(r => ({
    id: r.id,
    dept: r.dept,
    activity: r.activity,
    purpose: r.purpose,
    dataSubject: r.dataSubject,
    dataTypes: r.dataTypes,
    recipients: r.recipients,
    retention: r.retention,
    securityMeasures: r.securityMeasures,
    sensitive: !!r.sensitive,
    sensitiveType: r.sensitiveType || '',
  }))

fs.writeFileSync(path.join(ROOT, 'src/data/lia-items.json'),
  JSON.stringify(items, null, 2), 'utf8')
console.log('wrote', items.length, 'LIA items |', new Set(items.map(i => i.dept)).size, 'depts')
