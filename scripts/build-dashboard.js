/*
 * แดชบอร์ดภาพรวมระบบ PDPA — ไฟล์ HTML เดี่ยว เปิดได้โดยไม่ต้องมีเซิร์ฟเวอร์
 *
 * ไม่เรียกทรัพยากรจากภายนอกเลย กราฟทั้งหมดวาดด้วย SVG และ CSS
 * เพราะไฟล์นี้มีข้อมูลกิจกรรมการประมวลผลของบริษัทอยู่ภายใน
 * การเรียกสคริปต์จากโดเมนอื่นจะเปิดเผยว่าใครเปิดดูเอกสารนี้เมื่อใด
 * และทำให้ไฟล์ใช้งานไม่ได้เมื่อไม่มีอินเทอร์เน็ต
 */
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const OUT = path.join('D:', 'RBF_PDPA', 'RBF-PDPA-Dashboard.html')
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data', f), 'utf8'))

const ropa = read('ropa-data.json')
const breach = read('breach-risk.json')
const risks = read('risk-register.json')
const soa = read('isms-controls.json')
const lia = read('lia-items.json')
const changes = read('lawbasis-changes.json')

// ── รวมข้อมูลรายกิจกรรม ────────────────────────────────────────────────
const breachById = Object.fromEntries(breach.items.map(i => [i.id, i]))
const liaIds = new Set(lia.map(i => i.id))
const changedIds = new Set(changes.map(c => c.id))

const rows = ropa.map(r => {
  const b = breachById[r.id] ?? {}
  return {
    id: r.id,
    dept: r.dept,
    activity: r.activity,
    subject: r.dataSubject || '',
    basis: r.lawSection || '',
    sensitive: !!r.sensitive,
    retention: (r.retention || '').trim() ? 'กำหนดแล้ว' : 'ไม่กำหนด',
    measures: (r.securityMeasures || '').trim() ? 'มี' : 'ไม่ระบุ',
    score: b.score ?? 0,
    level: b.level ?? '',
    missing: b.missingCount ?? 0,
    lia: liaIds.has(r.id),
    changed: changedIds.has(r.id),
  }
})

const by = (arr, key) => arr.reduce((m, x) => (m[x[key]] = (m[x[key]] || 0) + 1, m), {})

// ── ตัวเลขหลัก ────────────────────────────────────────────────────────
const kpi = {
  activities: rows.length,
  depts: new Set(rows.map(r => r.dept)).size,
  sensitive: rows.filter(r => r.sensitive).length,
  highRisk: rows.filter(r => r.level === 'H').length,
  noMeasure: rows.filter(r => r.measures === 'ไม่ระบุ').length,
  noRetention: rows.filter(r => r.retention === 'ไม่กำหนด').length,
  lia: lia.length,
  changed: changes.length,
}

// ── การกระจายฐานกฎหมาย ────────────────────────────────────────────────
const basisCount = by(rows.filter(r => r.basis), 'basis')
const basisRows = Object.entries(basisCount).sort((a, b) => b[1] - a[1])

// ── ความเสี่ยงรายแผนก ─────────────────────────────────────────────────
const deptRows = breach.deptRank.map(d => ({
  dept: d.dept, n: d.n, high: d.high, avg: d.avg, sensitive: d.sensitive,
}))

// ── ช่องว่างมาตรการ ───────────────────────────────────────────────────
const gaps = breach.gapSummary.map(g => ({ name: g.name, ref: g.ref, missing: g.missing, pct: g.pct }))

// ── ทะเบียนความเสี่ยง 4x4 ─────────────────────────────────────────────
const matrix = {}
for (let i = 4; i >= 1; i--) for (let l = 1; l <= 4; l++) matrix[`${l}x${i}`] = { inh: 0, res: 0 }
risks.forEach(r => {
  matrix[`${r.likelihood}x${r.impact}`].inh++
  matrix[`${r.residualLikelihood}x${r.residualImpact}`].res++
})
const riskLevels = {
  inh: by(risks, 'level'),
  res: risks.reduce((m, r) => (m[r.residualLevel] = (m[r.residualLevel] || 0) + 1, m), {}),
}

// ── SoA ───────────────────────────────────────────────────────────────
const soaByStatus = by(soa, 'defaultStatus')
const soaByCat = {}
soa.forEach(c => {
  const g = (soaByCat[c.category] ||= { category: c.category, total: 0, implemented: 0, partial: 0, gap: 0 })
  g.total++
  if (g[c.defaultStatus] !== undefined) g[c.defaultStatus]++
})

const DATA = { kpi, rows, basisRows, deptRows, gaps, matrix, riskLevels, soaByStatus, soaByCat: Object.values(soaByCat), breachLevels: breach.byLevel }

// ── HTML ──────────────────────────────────────────────────────────────
const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>แดชบอร์ดระบบ PDPA — R&amp;B Food Supply</title>
<style>
:root{
  --bg:#ffffff; --bg-sub:#fafafa; --bg-mute:#f0f0f0;
  --ink:#111111; --muted:#5a5a5a; --faint:#8f8f8f;
  --rule:#e2e2e2; --rule-mid:#c8c8c8;
  --accent:#cc1e1e; --blue:#1d4ed8; --green:#166534; --amber:#92400e;
  --gap:16px;
}
*{margin:0;padding:0;box-sizing:border-box}
body{
  font-family:Tahoma,-apple-system,'Segoe UI',sans-serif;
  background:var(--bg-sub); color:var(--ink); line-height:1.55;
  font-size:14px; -webkit-font-smoothing:antialiased;
}
.wrap{max-width:1180px;margin:0 auto;padding:28px 20px 60px}
header{border-bottom:2px solid var(--ink);padding-bottom:14px;margin-bottom:6px}
.eyebrow{font-size:10px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--faint)}
h1{font-size:26px;font-weight:700;letter-spacing:-.03em;margin-top:4px}
.sub{font-size:12.5px;color:var(--muted);margin-top:4px}
.meta{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;
  font-size:11px;color:var(--faint);margin:10px 0 22px}
h2{font-size:11px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;
  color:var(--muted);margin:34px 0 12px;padding-bottom:6px;border-bottom:1px solid var(--rule)}
.grid{display:grid;gap:1px;background:var(--rule);border:1px solid var(--rule)}
.k4{grid-template-columns:repeat(4,1fr)}
.k2{grid-template-columns:1fr 1fr}
.card{background:var(--bg);padding:15px 17px}
.kv{font-size:27px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.kl{font-size:10.5px;color:var(--muted);margin-top:2px;line-height:1.4}
.kn{font-size:10px;color:var(--faint);margin-top:5px;line-height:1.5}
.bars{display:flex;flex-direction:column;gap:9px;padding:16px 18px;background:var(--bg);border:1px solid var(--rule)}
.bar-row{display:grid;grid-template-columns:190px 1fr 84px;gap:12px;align-items:center;font-size:11.5px}
.bar-label{color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bar-track{height:14px;background:var(--bg-mute);position:relative}
.bar-fill{height:100%;background:var(--ink)}
.bar-val{text-align:right;font-variant-numeric:tabular-nums;color:var(--muted);font-size:11px}
table{width:100%;border-collapse:collapse;font-size:12px;background:var(--bg)}
th{text-align:left;font-size:9.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;
  color:var(--faint);padding:9px 10px;border-bottom:1px solid var(--rule-mid);
  white-space:nowrap;cursor:pointer;user-select:none;background:var(--bg)}
th:hover{color:var(--ink)}
td{padding:8px 10px;border-bottom:1px solid var(--rule);vertical-align:top}
tbody tr:hover{background:var(--bg-sub)}
.num{text-align:right;font-variant-numeric:tabular-nums}
.mono{font-family:'SFMono-Regular',Consolas,monospace;font-size:10.5px;color:var(--faint)}
.pill{display:inline-block;font-size:9.5px;font-weight:700;padding:1px 6px;border:1px solid currentColor}
.H{color:var(--accent)} .M{color:var(--amber)} .L{color:var(--green)}
.filters{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:0 0 12px}
select,input[type=search]{font-family:inherit;font-size:12px;padding:6px 9px;
  border:1px solid var(--rule-mid);background:var(--bg);color:var(--ink)}
.btn{font-family:inherit;font-size:11px;padding:6px 11px;border:1px solid var(--rule-mid);
  background:var(--bg);color:var(--muted);cursor:pointer}
.btn:hover{color:var(--ink);border-color:var(--ink)}
.mx{display:grid;grid-template-columns:118px repeat(4,1fr);gap:2px;font-size:11px}
.mx-h{font-size:9.5px;font-weight:700;color:var(--faint);text-align:center;padding-bottom:3px}
.mx-l{font-size:9.5px;font-weight:700;color:var(--faint);display:flex;align-items:center;
  justify-content:flex-end;padding-right:8px;text-align:right;line-height:1.25}
.mx-c{min-height:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;
  color:#fff;font-weight:700;font-variant-numeric:tabular-nums}
.mx-c small{font-size:8.5px;font-weight:400;opacity:.85}
.note{font-size:11px;color:var(--faint);margin-top:9px;line-height:1.65}
.scroll{max-height:520px;overflow-y:auto;border:1px solid var(--rule)}
.scroll thead th{position:sticky;top:0;z-index:1;box-shadow:0 1px 0 var(--rule-mid)}
footer{margin-top:44px;padding-top:14px;border-top:1px solid var(--rule);
  font-size:10.5px;color:var(--faint);line-height:1.8}
@media(max-width:860px){
  .k4{grid-template-columns:repeat(2,1fr)} .k2{grid-template-columns:1fr}
  .bar-row{grid-template-columns:130px 1fr 64px}
  .mx{grid-template-columns:74px repeat(4,1fr)}
}
@media print{body{background:#fff}.filters{display:none}.scroll{max-height:none;overflow:visible}}
</style>
</head>
<body>
<div class="wrap">

<header>
  <p class="eyebrow">R&amp;B FOOD SUPPLY PUBLIC COMPANY LIMITED</p>
  <h1>แดชบอร์ดระบบคุ้มครองข้อมูลส่วนบุคคล</h1>
  <p class="sub">พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 · ประกาศ คคส. พ.ศ. 2565 · ISO/IEC 27001:2022</p>
</header>
<div class="meta">
  <span>ข้อมูล ณ วันที่ 10 สิงหาคม 2569</span>
  <span>เกณฑ์ความเสี่ยง: Risk Matrix ของบริษัท — H 7–16 · M 3–6 · L 1–2</span>
</div>

<h2>ภาพรวมทะเบียนกิจกรรม</h2>
<div class="grid k4">
  <div class="card"><div class="kv" id="k-act"></div><div class="kl">กิจกรรมการประมวลผล</div><div class="kn">ตาม ม.39 บันทึกรายการประมวลผล</div></div>
  <div class="card"><div class="kv" id="k-dept"></div><div class="kl">แผนกที่มีการประมวลผล</div><div class="kn">ครอบคลุมทั้งองค์กร</div></div>
  <div class="card"><div class="kv" style="color:var(--accent)" id="k-sens"></div><div class="kl">กิจกรรมที่มีข้อมูลอ่อนไหว</div><div class="kn">ม.26 ต้องมีฐานเฉพาะ</div></div>
  <div class="card"><div class="kv" style="color:var(--amber)" id="k-lia"></div><div class="kl">กิจกรรมที่ใช้ฐาน ม.24(5)</div><div class="kn">ต้องมีเอกสาร LIA รองรับ</div></div>
</div>

<h2>ช่องว่างที่ต้องปิด</h2>
<div class="grid k4">
  <div class="card"><div class="kv" style="color:var(--accent)" id="k-high"></div><div class="kl">กิจกรรมความเสี่ยงระดับสูง</div><div class="kn">ต้องมีแผนลดความเสี่ยงและประเมินซ้ำ</div></div>
  <div class="card"><div class="kv" style="color:var(--accent)" id="k-nom"></div><div class="kl">ไม่ระบุมาตรการใด ๆ</div><div class="kn">ขัดข้อ 4(6) ที่ต้องมีมาตรการขั้นต่ำ</div></div>
  <div class="card"><div class="kv" style="color:var(--amber)" id="k-noret"></div><div class="kl">ไม่กำหนดระยะเวลาเก็บ</div><div class="kn">ม.37(3) ต้องลบเมื่อพ้นกำหนด</div></div>
  <div class="card"><div class="kv" style="color:var(--blue)" id="k-chg"></div><div class="kl">รอ DPO ทบทวนฐานกฎหมาย</div><div class="kn">ระบบเสนอแก้ไข ยังไม่ยืนยัน</div></div>
</div>

<h2>ความเสี่ยงการรั่วไหลรายแผนก — 10 อันดับแรก</h2>
<div class="bars" id="dept-bars"></div>
<p class="note">แถบแสดงจำนวนกิจกรรมระดับสูงเทียบกับกิจกรรมทั้งหมดของแผนก · ตัวเลขท้ายแถบคือคะแนนเฉลี่ยจากเพดาน 16</p>

<h2>ช่องว่างมาตรการตามข้อ 4(6) และข้อ 6</h2>
<div class="bars" id="gap-bars"></div>
<p class="note">
  ตัวเลขคือจำนวนกิจกรรมที่ไม่ปรากฏมาตรการนั้นในทะเบียน RoPA ซึ่งไม่เท่ากับไม่มีมาตรการ
  การอบรมสร้างความตระหนักและการบันทึกการเข้าถึงย้อนหลัง ยืนยันแล้วว่าดำเนินการจริง จึงเป็นช่องว่างด้านเอกสารเท่านั้น
</p>

<h2>ทะเบียนความเสี่ยง 18 รายการ — ตาราง 4 × 4</h2>
<div class="grid k2">
  <div class="card">
    <p class="kl" style="margin-bottom:10px;font-weight:700">ก่อนจัดการ (Inherent)</p>
    <div class="mx" id="mx-inh"></div>
  </div>
  <div class="card">
    <p class="kl" style="margin-bottom:10px;font-weight:700">หลังจัดการ (Residual)</p>
    <div class="mx" id="mx-res"></div>
  </div>
</div>
<p class="note">แกนตั้งคือโอกาสเกิดตามความถี่ แกนนอนคือผลกระทบ ตัวเลขในช่องคือจำนวนความเสี่ยง</p>

<h2>มาตรการ ISO/IEC 27001 Annex A — 93 ข้อ</h2>
<div class="grid k4" id="soa-cards"></div>
<div class="bars" id="soa-bars" style="margin-top:16px"></div>

<h2>การกระจายฐานการประมวลผล</h2>
<div class="bars" id="basis-bars"></div>
<p class="note">ฐาน ม.24(4) เป็นภารกิจของรัฐซึ่งผู้ควบคุมข้อมูลภาคเอกชนใช้ไม่ได้ หากยังปรากฏในทะเบียน ต้องแก้ไข</p>

<h2>ทะเบียนกิจกรรมทั้งหมด</h2>
<div class="filters">
  <select id="f-dept"><option value="">ทุกแผนก</option></select>
  <select id="f-level">
    <option value="">ทุกระดับความเสี่ยง</option>
    <option value="H">สูง (H)</option><option value="M">ปานกลาง (M)</option><option value="L">ต่ำ (L)</option>
  </select>
  <select id="f-flag">
    <option value="">ทุกกิจกรรม</option>
    <option value="sensitive">เฉพาะข้อมูลอ่อนไหว</option>
    <option value="nomeasure">เฉพาะที่ไม่ระบุมาตรการ</option>
    <option value="noret">เฉพาะที่ไม่กำหนดระยะเวลาเก็บ</option>
    <option value="lia">เฉพาะที่ต้องทำ LIA</option>
    <option value="changed">เฉพาะที่รอทบทวนฐาน</option>
  </select>
  <input type="search" id="f-text" placeholder="ค้นหากิจกรรม" style="min-width:180px">
  <button class="btn" id="f-clear">ล้างตัวกรอง</button>
  <span class="mono" id="f-count" style="margin-left:auto"></span>
</div>
<div class="scroll"><table id="tbl">
  <thead><tr>
    <th data-k="id">รหัส</th><th data-k="dept">แผนก</th><th data-k="activity">กิจกรรม</th>
    <th data-k="subject">เจ้าของข้อมูล</th><th data-k="basis">ฐาน</th>
    <th data-k="score" class="num">คะแนน</th><th data-k="missing" class="num">มาตรการที่ขาด</th>
  </tr></thead>
  <tbody></tbody>
</table></div>

<footer>
  จัดทำโดยระบบ PDPA Manager · ข้อมูลจากทะเบียนบันทึกรายการประมวลผล ทะเบียนความเสี่ยง และเอกสารแสดงการบังคับใช้<br>
  ค่าประเมินความเสี่ยงเป็นค่าที่ระบบสร้างขึ้น ยังไม่ผ่านการยืนยันของเจ้าของความเสี่ยง จึงยังใช้อ้างอิงต่อผู้ตรวจประเมินไม่ได้<br>
  เอกสารนี้มีข้อมูลกิจกรรมการประมวลผลของบริษัท โปรดควบคุมการเผยแพร่ตามชั้นความลับที่กำหนด
</footer>

</div>
<script>
const D = ${JSON.stringify(DATA)};

const $ = id => document.getElementById(id)
const fmt = n => n.toLocaleString('th-TH')
const LV = { H:'var(--accent)', M:'var(--amber)', L:'var(--green)' }

/* ── ตัวเลขหลัก ── */
;[['k-act','activities'],['k-dept','depts'],['k-sens','sensitive'],['k-lia','lia'],
  ['k-high','highRisk'],['k-nom','noMeasure'],['k-noret','noRetention'],['k-chg','changed']]
  .forEach(([id,k]) => $(id).textContent = fmt(D.kpi[k]))

/* ── แถบแนวนอน ── */
function bars(el, items, opt = {}) {
  const max = Math.max(...items.map(i => i.value), 1)
  el.innerHTML = items.map(i => \`
    <div class="bar-row">
      <span class="bar-label" title="\${i.label}">\${i.label}</span>
      <span class="bar-track"><span class="bar-fill" style="width:\${(i.value / max) * 100}%;background:\${i.color || 'var(--ink)'}"></span></span>
      <span class="bar-val">\${i.right}</span>
    </div>\`).join('')
}

bars($('dept-bars'), D.deptRows.slice(0, 10).map(d => ({
  label: d.dept, value: d.high,
  color: d.high === d.n ? 'var(--accent)' : 'var(--amber)',
  right: \`\${d.high}/\${d.n} · \${d.avg}\`,
})))

bars($('gap-bars'), D.gaps.map(g => ({
  label: g.name, value: g.missing,
  color: g.pct >= 99 ? 'var(--accent)' : g.pct >= 50 ? 'var(--amber)' : 'var(--muted)',
  right: \`\${fmt(g.missing)} · \${g.pct}%\`,
})))

bars($('basis-bars'), D.basisRows.map(([b, n]) => ({
  label: b, value: n,
  color: b.startsWith('ม.24(4)') ? 'var(--accent)' : b.startsWith('ม.24(5)') ? 'var(--amber)' : 'var(--ink)',
  right: \`\${fmt(n)} · \${((n / D.kpi.activities) * 100).toFixed(1)}%\`,
})))

/* ── ตารางความเสี่ยง 4x4 ── */
const IL = ['','น้อย','ปานกลาง','สูง','สูงมาก']
const LL = ['','ทุก 2 ปีขึ้นไป','ภายใน 1 ปี','ทุกเดือน','ทุกวัน/สัปดาห์']
const lvOf = s => s >= 7 ? 'H' : s >= 3 ? 'M' : 'L'
function matrix(el, key) {
  let h = '<div></div>' + [1,2,3,4].map(i => \`<div class="mx-h">\${i} \${IL[i]}</div>\`).join('')
  for (let L = 4; L >= 1; L--) {
    h += \`<div class="mx-l">\${L}<br>\${LL[L]}</div>\`
    for (let I = 1; I <= 4; I++) {
      const n = D.matrix[L + 'x' + I][key], s = L * I, lv = lvOf(s)
      h += \`<div class="mx-c" style="background:\${LV[lv]};opacity:\${n ? 1 : .28}">\${n || ''}<small>\${lv} \${s}</small></div>\`
    }
  }
  el.innerHTML = h
}
matrix($('mx-inh'), 'inh')
matrix($('mx-res'), 'res')

/* ── SoA ── */
const SL = { implemented:['ดำเนินการแล้ว','var(--green)'], partial:['ดำเนินการบางส่วน','var(--amber)'],
             gap:['ยังไม่ดำเนินการ','var(--accent)'], na:['ไม่นำมาใช้','var(--faint)'] }
$('soa-cards').innerHTML = Object.entries(SL).map(([k, [label, color]]) =>
  \`<div class="card"><div class="kv" style="color:\${color}">\${D.soaByStatus[k] || 0}</div><div class="kl">\${label}</div></div>\`).join('')
const CAT = { organizational:'มาตรการเชิงองค์กร', people:'มาตรการด้านบุคลากร',
              physical:'มาตรการเชิงกายภาพ', technological:'มาตรการเชิงเทคนิค' }
bars($('soa-bars'), D.soaByCat.map(c => ({
  label: CAT[c.category] || c.category, value: c.gap + c.partial,
  color: 'var(--amber)',
  right: \`ขาด \${c.gap} · บางส่วน \${c.partial} / \${c.total}\`,
})))

/* ── ตารางกิจกรรม ── */
const dept = $('f-dept')
;[...new Set(D.rows.map(r => r.dept))].sort((a,b) => a.localeCompare(b,'th'))
  .forEach(d => dept.insertAdjacentHTML('beforeend', \`<option>\${d}</option>\`))

let sortK = 'score', sortDir = -1
function view() {
  const d = dept.value, lv = $('f-level').value, fl = $('f-flag').value
  const q = $('f-text').value.trim().toLowerCase()
  return D.rows.filter(r => {
    if (d && r.dept !== d) return false
    if (lv && r.level !== lv) return false
    if (fl === 'sensitive' && !r.sensitive) return false
    if (fl === 'nomeasure' && r.measures !== 'ไม่ระบุ') return false
    if (fl === 'noret' && r.retention !== 'ไม่กำหนด') return false
    if (fl === 'lia' && !r.lia) return false
    if (fl === 'changed' && !r.changed) return false
    if (q && !(r.activity + r.id + r.dept).toLowerCase().includes(q)) return false
    return true
  }).sort((a, b) => {
    const x = a[sortK], y = b[sortK]
    return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'th')) * sortDir
  })
}
function render() {
  const rows = view()
  $('f-count').textContent = \`แสดง \${fmt(rows.length)} จาก \${fmt(D.rows.length)} กิจกรรม\`
  document.querySelector('#tbl tbody').innerHTML = rows.map(r => \`
    <tr>
      <td class="mono">\${r.id}</td>
      <td>\${r.dept}</td>
      <td>\${r.activity}\${r.sensitive ? ' <span class="pill H">อ่อนไหว</span>' : ''}\${r.measures === 'ไม่ระบุ' ? ' <span class="pill M">ไม่ระบุมาตรการ</span>' : ''}</td>
      <td>\${r.subject || '—'}</td>
      <td>\${r.basis || '—'}</td>
      <td class="num \${r.level}" style="font-weight:700">\${r.score || '—'}</td>
      <td class="num">\${r.missing}/10</td>
    </tr>\`).join('')
}
document.querySelectorAll('#tbl th').forEach(th => th.onclick = () => {
  const k = th.dataset.k
  sortDir = sortK === k ? -sortDir : (k === 'score' || k === 'missing' ? -1 : 1)
  sortK = k
  render()
})
;['f-dept','f-level','f-flag'].forEach(id => $(id).onchange = render)
$('f-text').oninput = render
$('f-clear').onclick = () => {
  dept.value = ''; $('f-level').value = ''; $('f-flag').value = ''; $('f-text').value = ''
  render()
}
render()
</script>
</body>
</html>`

fs.writeFileSync(OUT, html, 'utf8')
console.log('OK ->', OUT, (Buffer.byteLength(html) / 1024).toFixed(0) + ' KB')
console.log('กิจกรรม', kpi.activities, '| แผนก', kpi.depts, '| อ่อนไหว', kpi.sensitive,
  '| เสี่ยงสูง', kpi.highRisk, '| ไม่ระบุมาตรการ', kpi.noMeasure, '| ไม่กำหนดระยะเวลาเก็บ', kpi.noRetention)
