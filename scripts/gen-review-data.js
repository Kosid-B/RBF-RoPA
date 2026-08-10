/* แปลง lawbasis-changes.csv -> src/data/lawbasis-changes.json สำหรับหน้าทวนของ DPO */
const fs = require('fs')
const path = require('path')
const ROOT = path.resolve(__dirname, '..')

function csvParse(text) {
  const rows = []
  let cur = [], field = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') q = false
      else field += c
    } else if (c === '"') q = true
    else if (c === ',') { cur.push(field); field = '' }
    else if (c === '\n') { cur.push(field); rows.push(cur); cur = []; field = '' }
    else if (c !== '\r') field += c
  }
  if (field || cur.length) { cur.push(field); rows.push(cur) }
  const head = rows.shift().map(h => h.replace(/^﻿/, ''))
  return rows.filter(r => r.length === head.length)
    .map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])))
}

const changes = csvParse(fs.readFileSync(path.join(ROOT, 'scripts/lawbasis-changes.csv'), 'utf8'))
const ropa = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/ropa-data.json'), 'utf8'))
const byId = Object.fromEntries(ropa.map(r => [r.id, r]))

const out = changes.map(c => {
  const r = byId[c.id] || {}
  return {
    id: c.id,
    dept: c.dept,
    activity: r.activity ?? c.activity,
    purpose: r.purpose ?? c.purpose,
    dataSubject: r.dataSubject ?? '',
    dataTypes: r.dataTypes ?? '',
    from: c.from,
    fromLabel: c.from_label,
    to: c.to,
    toLabel: c.to_label,
    rule: c.rule,
    mustFix: c.must_fix === 'YES',
  }
})

fs.writeFileSync(path.join(ROOT, 'src/data/lawbasis-changes.json'),
  JSON.stringify(out, null, 2), 'utf8')
console.log('wrote', out.length, 'review items')
