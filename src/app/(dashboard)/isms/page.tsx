'use client'

import { useEffect, useMemo, useState } from 'react'

const STATUSES = ['implemented', 'partial', 'gap', 'na', 'unset'] as const
type Status = typeof STATUSES[number]

const STATUS_LABEL: Record<Status, string> = {
  implemented: 'นำมาใช้แล้ว',
  partial:     'นำมาใช้บางส่วน',
  gap:         'ยังไม่ได้ดำเนินการ',
  na:          'ไม่นำมาใช้',
  unset:       'ยังไม่ประเมิน',
}
const STATUS_COLOR: Record<Status, string> = {
  implemented: '#166534',
  partial:     '#92400e',
  gap:         'var(--accent)',
  na:          '#5a5a5a',
  unset:       'var(--text-faint)',
}
const SCORE: Record<Status, number | null> = {
  implemented: 1, partial: 0.5, gap: 0, unset: 0, na: null,
}

const CATEGORY_LABEL: Record<string, string> = {
  organizational: 'หมวด 5 — องค์กร',
  people:         'หมวด 6 — บุคลากร',
  physical:       'หมวด 7 — กายภาพ',
  technological:  'หมวด 8 — เทคโนโลยี',
}

interface Control {
  code: string
  title: string
  category: string
  t0028: string
  defaultStatus: Status
  defaultNote: string
}
interface Record_ {
  code: string
  status: Status
  justification: string
  evidence: string
  owner: string
  dueDate: string
  by: string
  at: string
}

export default function IsmsPage() {
  const [controls, setControls] = useState<Control[]>([])
  const [records, setRecords] = useState<Record<string, Record_>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cat, setCat] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [t0028Filter, setT0028Filter] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // ฟอร์มของมาตรการที่เปิดอยู่
  const [status, setStatus] = useState<Status>('unset')
  const [justification, setJustification] = useState('')
  const [evidence, setEvidence] = useState('')
  const [owner, setOwner] = useState('')
  const [dueDate, setDueDate] = useState('')

  useEffect(() => {
    fetch('/api/isms')
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d })
      .then(d => { setControls(d.controls ?? []); setRecords(d.records ?? {}); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  /** สถานะที่ใช้จริง — ค่าที่ DPO บันทึกไว้ ถ้ายังไม่บันทึกให้ใช้ค่าประเมินเริ่มต้นจากระบบ */
  const statusOf = (c: Control): Status => records[c.code]?.status ?? c.defaultStatus
  const noteOf = (c: Control) => records[c.code]?.justification || c.defaultNote

  const shown = useMemo(() => controls.filter(c => {
    if (cat && c.category !== cat) return false
    if (statusFilter && statusOf(c) !== statusFilter) return false
    if (t0028Filter && !c.t0028.includes(t0028Filter)) return false
    return true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [controls, records, cat, statusFilter, t0028Filter])

  const stats = useMemo(() => {
    const c = { implemented: 0, partial: 0, gap: 0, na: 0, unset: 0 }
    shown.forEach(x => c[statusOf(x)]++)
    const scored = shown.filter(x => SCORE[statusOf(x)] !== null)
    const total = scored.reduce((s, x) => s + (SCORE[statusOf(x)] ?? 0), 0)
    return { ...c, scored: scored.length, pct: scored.length ? Math.round((total / scored.length) * 100) : 0 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, records])

  function openControl(c: Control) {
    const r = records[c.code]
    setOpen(c.code)
    setStatus(r?.status ?? c.defaultStatus)
    setJustification(r?.justification ?? c.defaultNote)
    setEvidence(r?.evidence ?? '')
    setOwner(r?.owner ?? '')
    setDueDate(r?.dueDate ?? '')
    setError('')
  }

  async function save(code: string) {
    setSaving(true); setError('')
    const res = await fetch('/api/isms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, status, justification, evidence, owner, dueDate }),
    })
    const d = await res.json()
    setSaving(false)
    if (!res.ok) { setError(d.error ?? 'บันทึกไม่สำเร็จ'); return }
    setRecords(p => ({ ...p, [code]: d.record }))
    setOpen(null)
  }

  function exportSoa() {
    const head = ['รหัส Annex A', 'มาตรการ', 'หมวด', 'ข้อ T_0028', 'สถานะ', 'เหตุผลการเลือก/ไม่เลือก', 'หลักฐาน', 'ผู้รับผิดชอบ', 'กำหนดแล้วเสร็จ', 'ปรับปรุงล่าสุดโดย']
    const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = controls.map(c => {
      const r = records[c.code]
      return [
        c.code, c.title, CATEGORY_LABEL[c.category], c.t0028 || '—',
        STATUS_LABEL[statusOf(c)], noteOf(c),
        r?.evidence ?? '', r?.owner ?? '', r?.dueDate ?? '',
        r ? `${r.by} · ${new Date(r.at).toLocaleDateString('th-TH')}` : 'ค่าประเมินเริ่มต้นจากระบบ',
      ].map(esc).join(',')
    })
    const url = URL.createObjectURL(new Blob(['﻿' + [head.join(','), ...rows].join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'statement-of-applicability.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>
  if (error && !controls.length) return <div className="p-6"><div className="sw-alert sw-alert-danger">{error}</div></div>

  const openCtl = controls.find(c => c.code === open)

  return (
    <div className="p-6 max-w-5xl">

      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        ISO/IEC 27001:2022 ข้อ 6.1.3 · ม.37(1) PDPA
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        เอกสารแสดงการบังคับใช้มาตรการ (SoA)
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
        มาตรการควบคุม 93 ข้อตาม Annex A แม็ปกับประกาศคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล
        เรื่องมาตรการรักษาความมั่นคงปลอดภัยฯ พ.ศ. 2565 ซึ่งเป็นมาตรฐานขั้นต่ำตามกฎหมาย
      </p>

      {/* คะแนนและสถิติ */}
      <div className="flex items-stretch mb-5" style={{ border: '1px solid var(--border)' }}>
        <div className="px-6 py-5 flex flex-col justify-center"
          style={{ borderRight: '1px solid var(--border)', minWidth: '130px' }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
            ความครบถ้วน
          </p>
          <p className="text-[38px] font-bold leading-none"
            style={{ color: stats.pct >= 80 ? '#166534' : stats.pct >= 50 ? '#92400e' : 'var(--accent)', letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums' }}>
            {stats.pct}%
          </p>
          <p className="text-[10px] mt-1.5" style={{ color: 'var(--text-faint)' }}>
            จาก {stats.scored} มาตรการ
          </p>
        </div>
        <div className="flex-1 px-5 py-4">
          <div className="flex flex-wrap gap-5">
            {STATUSES.map(s => (
              <div key={s}>
                <span className="text-[20px] font-bold"
                  style={{ color: STATUS_COLOR[s], fontVariantNumeric: 'tabular-nums' }}>{stats[s]}</span>
                <span className="text-[10px] ml-1.5" style={{ color: 'var(--text-muted)' }}>{STATUS_LABEL[s]}</span>
              </div>
            ))}
          </div>
          {/* แถบสัดส่วน */}
          <div className="flex h-2 mt-3 overflow-hidden" style={{ background: 'var(--bg-muted)' }}>
            {STATUSES.filter(s => stats[s] > 0).map(s => (
              <div key={s} title={`${STATUS_LABEL[s]} ${stats[s]}`}
                style={{ width: `${(stats[s] / shown.length) * 100}%`, background: STATUS_COLOR[s] }} />
            ))}
          </div>
          <p className="text-[10px] mt-2.5" style={{ color: 'var(--text-faint)', lineHeight: 1.55 }}>
            คะแนนนับ นำมาใช้แล้ว = เต็ม · บางส่วน = ครึ่ง · ยังไม่ดำเนินการและยังไม่ประเมิน = ศูนย์ ·
            ไม่นำมาใช้ไม่ถูกนับในตัวหาร เพราะมีเหตุผลรองรับตามข้อ 6.1.3
          </p>
        </div>
      </div>

      {/* ตัวกรอง */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <select value={cat} onChange={e => setCat(e.target.value)} className="sw-input"
          style={{ width: 'auto', padding: '6px 10px', fontSize: '11px' }}>
          <option value="">ทุกหมวด ({controls.length})</option>
          {Object.entries(CATEGORY_LABEL).map(([k, l]) => (
            <option key={k} value={k}>{l} ({controls.filter(c => c.category === k).length})</option>
          ))}
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="sw-input"
          style={{ width: 'auto', padding: '6px 10px', fontSize: '11px' }}>
          <option value="">ทุกสถานะ</option>
          {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select value={t0028Filter} onChange={e => setT0028Filter(e.target.value)} className="sw-input"
          style={{ width: 'auto', padding: '6px 10px', fontSize: '11px' }}>
          <option value="">ทุกข้อของประกาศ 2565</option>
          {['4(1)', '4(2)', '4(3)', '4(4)', '4(5)', '4(6)(ก)', '4(6)(ข)', '4(6)(ค)', '4(6)(ง)', '4(7)', 'ข้อ 5', 'ข้อ 6', 'ข้อ 7']
            .map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        {(cat || statusFilter || t0028Filter) && (
          <button onClick={() => { setCat(''); setStatusFilter(''); setT0028Filter('') }}
            className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>ล้างตัวกรอง</button>
        )}
        <button onClick={exportSoa} className="ml-auto px-3 py-1.5 text-[11px] font-semibold"
          style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
          ส่งออก SoA เป็น CSV
        </button>
      </div>

      {error && <div className="sw-alert sw-alert-danger mb-4 text-[12px]">{error}</div>}

      <p className="text-[11px] mb-3" style={{ color: 'var(--text-faint)' }}>
        แสดง {shown.length} มาตรการ · คลิกเพื่อบันทึกสถานะ เหตุผล และหลักฐาน
      </p>

      {/* ตารางมาตรการ */}
      <div style={{ borderTop: '1px solid var(--border)' }}>
        {shown.map(c => {
          const st = statusOf(c)
          const isOpen = open === c.code
          const saved = !!records[c.code]
          return (
            <div key={c.code} style={{ borderBottom: '1px solid var(--border)' }}>
              <button onClick={() => isOpen ? setOpen(null) : openControl(c)}
                className="w-full text-left"
                style={{
                  display: 'grid', gridTemplateColumns: '62px 1fr 132px 128px',
                  gap: '12px', padding: '11px 14px', alignItems: 'center',
                  borderLeft: `3px solid ${STATUS_COLOR[st]}`,
                  background: isOpen ? 'var(--bg-subtle)' : 'var(--bg)',
                }}>
                <span className="text-[11px] font-mono font-bold" style={{ color: 'var(--text)' }}>{c.code}</span>
                <span>
                  <span className="block text-[13px] font-semibold" style={{ color: 'var(--text)' }}>{c.title}</span>
                  {!saved && (
                    <span className="block text-[9.5px] mt-0.5" style={{ color: 'var(--text-faint)' }}>
                      ค่าประเมินเริ่มต้นจากระบบ — ยังไม่ผ่านการยืนยันของ DPO
                    </span>
                  )}
                </span>
                <span className="text-[10.5px] font-mono" style={{ color: 'var(--text-muted)' }}>
                  {c.t0028 || '—'}
                </span>
                <span className="text-[11px] font-bold text-right" style={{ color: STATUS_COLOR[st] }}>
                  {STATUS_LABEL[st]}
                </span>
              </button>

              {isOpen && openCtl && (
                <div className="px-5 pb-5 pt-2" style={{ background: 'var(--bg-subtle)' }}>
                  <p className="text-[10px] mb-3" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                    <span className="font-bold uppercase tracking-wider">หมวด</span> {CATEGORY_LABEL[c.category]}
                    {c.t0028 && (
                      <>
                        {' · '}<span className="font-bold uppercase tracking-wider">รองรับข้อ</span> {c.t0028}
                        {' '}ของประกาศ คคส. พ.ศ. 2565
                      </>
                    )}
                  </p>

                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                    สถานะ
                  </label>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {STATUSES.filter(s => s !== 'unset').map(s => (
                      <button key={s} onClick={() => setStatus(s)}
                        className="px-3 py-1.5 text-[11px] font-semibold"
                        style={{
                          border: `1px solid ${STATUS_COLOR[s]}`,
                          background: status === s ? STATUS_COLOR[s] : 'var(--bg)',
                          color: status === s ? '#fff' : STATUS_COLOR[s],
                        }}>
                        {STATUS_LABEL[s]}
                      </button>
                    ))}
                  </div>

                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                    เหตุผลการเลือกหรือไม่เลือกใช้ (ข้อ 6.1.3 บังคับ)
                  </label>
                  <textarea value={justification} onChange={e => setJustification(e.target.value)} rows={3}
                    className="sw-input mb-3" style={{ fontSize: '12px', resize: 'vertical' }} />

                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                    หลักฐานที่ตรวจประเมินได้
                  </label>
                  <input value={evidence} onChange={e => setEvidence(e.target.value)} className="sw-input mb-3"
                    style={{ fontSize: '12px' }}
                    placeholder="เช่น หน้า Audit Trail ในระบบ · เอกสารเลขที่ · ผลทดสอบวันที่" />

                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                        ผู้รับผิดชอบ
                      </label>
                      <input value={owner} onChange={e => setOwner(e.target.value)} className="sw-input"
                        style={{ fontSize: '12px' }} placeholder="เช่น ฝ่าย IT · DPO · HR" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                        กำหนดแล้วเสร็จ
                      </label>
                      <input value={dueDate} onChange={e => setDueDate(e.target.value)} className="sw-input"
                        style={{ fontSize: '12px' }} placeholder="เช่น ไตรมาส 4/2569" />
                    </div>
                  </div>

                  {status === 'na' && (
                    <div className="sw-alert sw-alert-warn text-[11px] mb-3">
                      มาตรการที่ไม่นำมาใช้ต้องระบุเหตุผลให้ชัดเจน เพราะผู้ตรวจประเมินจะตรวจสอบเหตุผลนี้เป็นอันดับแรก
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button onClick={() => save(c.code)} disabled={saving}
                      className="px-4 py-2 text-[12px] font-bold disabled:opacity-40"
                      style={{ background: 'var(--text)', color: 'var(--bg)' }}>
                      {saving ? 'กำลังบันทึก…' : 'บันทึก'}
                    </button>
                    <button onClick={() => setOpen(null)} className="ml-auto text-[11px]" style={{ color: 'var(--text-faint)' }}>
                      ปิด
                    </button>
                  </div>

                  {records[c.code] && (
                    <p className="text-[10px] mt-3" style={{ color: 'var(--text-faint)' }}>
                      บันทึกล่าสุดโดย {records[c.code].by} · {new Date(records[c.code].at).toLocaleString('th-TH')}
                    </p>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {!shown.length && (
          <p className="py-10 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>
            ไม่มีมาตรการตามเงื่อนไขที่เลือก
          </p>
        )}
      </div>

      <div className="sw-alert sw-alert-info text-[11px] mt-5">
        สถานะเริ่มต้นเป็นผลประเมินจากสิ่งที่ระบบ PDPA Manager ทำได้จริง มิใช่ผลตรวจประเมินอย่างเป็นทางการ
        DPO ต้องยืนยันทีละมาตรการพร้อมระบุหลักฐาน · การรับรอง ISO/IEC 27001 ต้องผ่านหน่วยรับรอง
        ที่ได้รับการรับรองระบบงาน (accredited certification body) เท่านั้น
      </div>
    </div>
  )
}
