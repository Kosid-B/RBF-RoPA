'use client'

import { useRef, useState } from 'react'
import {
  VERDICT_LABEL, VERDICT_COLOR, VERDICT_SCORE, grade,
  type Verdict, type Requirement,
} from '@/lib/compliance-checklist'

interface Result {
  id: string
  verdict: Verdict
  reason: string
  evidence: string[]
  gaps: string[]
  actions: string[]
  severity: 'high' | 'medium' | 'low'
}
interface Response_ {
  documentSummary: string
  scopeNote: string
  results: Result[]
  topRisks: string[]
  checklist: Requirement[]
  skipped: string[]
  filesRead: number
  fileNames: string[]
  /** ข้อกำหนดที่ระบบตรวจไม่สำเร็จ ต้องแจ้งผู้ใช้ ไม่ปล่อยให้เข้าใจว่าตรวจครบ */
  incomplete: string[]
}

const ACCEPT = '.pdf,.docx,.txt,.md,.csv,.json,.xlsx,.png,.jpg,.jpeg,.webp'

const SEVERITY_LABEL = { high: 'สูง', medium: 'กลาง', low: 'ต่ำ' }
const SEVERITY_COLOR = { high: 'var(--accent)', medium: '#92400e', low: '#5a5a5a' }

/** เอกสารที่ควรเตรียมมาให้ครบ เพื่อให้ตรวจได้ครอบคลุม */
const SUGGESTED_DOCS = [
  'ประกาศความเป็นส่วนตัว (Privacy Notice / Policy)',
  'แบบฟอร์มขอความยินยอม',
  'บันทึกรายการกิจกรรมการประมวลผล (RoPA)',
  'นโยบายและมาตรการรักษาความมั่นคงปลอดภัย',
  'ขั้นตอนรับคำร้องใช้สิทธิเจ้าของข้อมูล',
  'ขั้นตอนแจ้งเหตุละเมิดข้อมูล',
  'ข้อตกลงประมวลผลข้อมูลกับผู้ให้บริการ (DPA)',
  'คำสั่งแต่งตั้ง DPO',
]

export default function ComplianceCheckPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [scope, setScope] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [res, setRes] = useState<Response_ | null>(null)
  const [drag, setDrag] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)

  function addFiles(list: FileList | null) {
    if (!list) return
    setFiles(p => [...p, ...Array.from(list)].slice(0, 8))
    setError('')
  }

  async function submit() {
    if (!files.length && !notes.trim()) {
      setError('กรุณาแนบเอกสาร หรือกรอกข้อมูลที่ต้องการให้ตรวจ')
      return
    }
    setLoading(true); setError(''); setRes(null)
    const fd = new FormData()
    files.forEach(f => fd.append('files', f))
    fd.append('scope', scope)
    fd.append('notes', notes)
    try {
      const r = await fetch('/api/agent/compliance-check', { method: 'POST', body: fd })
      const d = await r.json()
      if (!d.success) throw new Error(d.error ?? 'ตรวจไม่สำเร็จ')
      setRes(d)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  // ── คะแนน ──
  const scored = res?.results.filter(r => VERDICT_SCORE[r.verdict] !== null) ?? []
  const total = scored.reduce((s, r) => s + (VERDICT_SCORE[r.verdict] ?? 0), 0)
  const pct = scored.length ? Math.round((total / scored.length) * 100) : 0
  const counts = (res?.results ?? []).reduce((m, r) => {
    m[r.verdict] = (m[r.verdict] ?? 0) + 1; return m
  }, {} as Record<string, number>)

  const reqOf = (id: string) => res?.checklist.find(c => c.id === id)

  function exportCsv() {
    if (!res) return
    const head = ['มาตรา', 'ข้อกำหนด', 'ผล', 'ความรุนแรง', 'เหตุผล', 'สิ่งที่ขาด', 'สิ่งที่ต้องทำ']
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const rows = res.results.map(r => {
      const q = reqOf(r.id)
      return [
        q?.law ?? '', q?.title ?? r.id, VERDICT_LABEL[r.verdict],
        SEVERITY_LABEL[r.severity], r.reason,
        r.gaps.join(' | '), r.actions.join(' | '),
      ].map(esc).join(',')
    })
    const url = URL.createObjectURL(new Blob(['﻿' + [head.join(','), ...rows].join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'pdpa-compliance-check.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="p-6 max-w-4xl">

      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        PDPA 2562 · Compliance Check
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        ตรวจการปฏิบัติตามกฎหมาย
      </h1>
      <p className="text-sm mt-1 mb-6" style={{ color: 'var(--text-muted)' }}>
        อัปโหลดเอกสารขององค์กร ระบบจะตรวจทีละข้อกำหนดตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562
        พร้อมยกข้อความจากเอกสารมาอ้างเป็นหลักฐาน
      </p>

      {/* เอกสารที่ควรเตรียม */}
      <div className="mb-5 px-4 py-3" style={{ border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
          เอกสารที่ควรเตรียมให้ครบเพื่อให้ตรวจได้ครอบคลุม
        </p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1">
          {SUGGESTED_DOCS.map(d => (
            <p key={d} className="text-[11px]" style={{ color: 'var(--text-muted)' }}>— {d}</p>
          ))}
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={e => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files) }}
        onClick={() => inputRef.current?.click()}
        style={{
          border: `1px ${drag ? 'solid' : 'dashed'} ${drag ? 'var(--text)' : 'var(--border-mid)'}`,
          background: drag ? 'var(--bg-subtle)' : 'var(--bg)',
          padding: '32px 24px', textAlign: 'center', cursor: 'pointer', marginBottom: '16px',
        }}
      >
        <p className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>
          ลากเอกสารมาวาง หรือคลิกเพื่อเลือก
        </p>
        <p className="text-[11px] mt-1.5" style={{ color: 'var(--text-faint)' }}>
          PDF · Word · Excel · ข้อความ · รูปภาพ — สูงสุด 8 ไฟล์ ไฟล์ละไม่เกิน 12 MB
        </p>
        <input ref={inputRef} type="file" multiple accept={ACCEPT}
          onChange={e => addFiles(e.target.files)} style={{ display: 'none' }} />
      </div>

      {files.length > 0 && (
        <div className="mb-4" style={{ border: '1px solid var(--border)' }}>
          {files.map((f, i) => (
            <div key={`${f.name}-${i}`} className="flex items-center justify-between px-3 py-2"
              style={{ borderTop: i > 0 ? '1px solid var(--border)' : undefined }}>
              <span className="text-[12px]" style={{ color: 'var(--text)' }}>{f.name}</span>
              <span className="flex items-center gap-3">
                <span className="text-[11px]" style={{ color: 'var(--text-faint)', fontVariantNumeric: 'tabular-nums' }}>
                  {(f.size / 1024).toFixed(0)} KB
                </span>
                <button onClick={e => { e.stopPropagation(); setFiles(p => p.filter((_, j) => j !== i)) }}
                  className="text-[11px]" style={{ color: 'var(--accent)' }}>ลบ</button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="mb-3">
        <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
          ขอบเขตที่ต้องการให้เน้น
        </label>
        <input value={scope} onChange={e => setScope(e.target.value)} className="sw-input"
          style={{ fontSize: '12px' }}
          placeholder="เช่น ตรวจเฉพาะกระบวนการ HR หรือ ตรวจความพร้อมก่อนถูกตรวจสอบจาก สคส." />
      </div>

      <div className="mb-4">
        <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
          ข้อมูลเพิ่มเติมที่ไม่มีในเอกสาร
        </label>
        <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={4} className="sw-input"
          style={{ fontSize: '12px', resize: 'vertical' }}
          placeholder="เช่น บริษัทแต่งตั้ง DPO แล้วแต่ยังไม่มีคำสั่งเป็นลายลักษณ์อักษร หรือ ใช้ Google Workspace เก็บเอกสาร HR" />
      </div>

      <button onClick={submit} disabled={loading || (!files.length && !notes.trim())}
        className="px-5 py-2.5 text-[13px] font-bold disabled:opacity-30"
        style={{ background: 'var(--text)', color: 'var(--bg)' }}>
        {loading ? 'กำลังตรวจเอกสาร…' : 'ตรวจการปฏิบัติตามกฎหมาย'}
      </button>
      {loading && (
        <p className="text-[11px] mt-3" style={{ color: 'var(--text-faint)' }}>
          ตรวจ 14 ข้อกำหนด ใช้เวลาประมาณ 40–90 วินาที ขึ้นกับจำนวนและความยาวของเอกสาร
        </p>
      )}
      {error && <div className="sw-alert sw-alert-danger mt-4 text-[12px]">{error}</div>}

      {/* ── ผลลัพธ์ ── */}
      {res && (
        <div className="mt-8">

          {/* คะแนน */}
          <div className="flex items-stretch mb-6" style={{ border: '1px solid var(--border)' }}>
            <div className="px-6 py-5 flex flex-col justify-center" style={{ borderRight: '1px solid var(--border)', minWidth: '140px' }}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>ระดับ</p>
              <p className="text-[44px] font-bold leading-none"
                style={{ color: pct >= 80 ? '#166534' : pct >= 60 ? '#92400e' : 'var(--accent)', letterSpacing: '-0.05em' }}>
                {grade(pct)}
              </p>
              <p className="text-[13px] font-bold mt-1" style={{ color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>
                {pct}%
              </p>
            </div>
            <div className="flex-1 px-5 py-4">
              <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
                สรุปผลรายข้อกำหนด
              </p>
              <div className="flex flex-wrap gap-4">
                {(['pass', 'partial', 'fail', 'not_found', 'na'] as Verdict[]).map(v => (
                  <div key={v}>
                    <span className="text-[20px] font-bold" style={{ color: VERDICT_COLOR[v], fontVariantNumeric: 'tabular-nums' }}>
                      {counts[v] ?? 0}
                    </span>
                    <span className="text-[10px] ml-1.5" style={{ color: 'var(--text-muted)' }}>{VERDICT_LABEL[v]}</span>
                  </div>
                ))}
              </div>
              <p className="text-[10px] mt-3" style={{ color: 'var(--text-faint)', lineHeight: 1.5 }}>
                คะแนนคิดจากข้อที่เกี่ยวข้อง {scored.length} ข้อ — ผ่านนับเต็ม ผ่านบางส่วนนับครึ่ง
                ไม่ผ่านและไม่พบในเอกสารนับศูนย์ เพราะพิสูจน์การปฏิบัติไม่ได้
              </p>
            </div>
          </div>

          {/* สรุปเอกสาร */}
          <div className="mb-5 pb-4" style={{ borderBottom: '2px solid var(--text)' }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
              เอกสารที่ตรวจ · อ่านได้ {res.filesRead} รายการ
            </p>
            <p className="text-[13px]" style={{ color: 'var(--text)', lineHeight: 1.65 }}>{res.documentSummary}</p>
            {res.scopeNote && (
              <p className="text-[12px] mt-2" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>{res.scopeNote}</p>
            )}
            {res.skipped?.length > 0 && (
              <p className="text-[11px] mt-2" style={{ color: 'var(--accent)' }}>ข้ามไฟล์: {res.skipped.join(' · ')}</p>
            )}
          </div>

          {res.incomplete?.length > 0 && (
            <div className="sw-alert sw-alert-warn text-[11.5px] mb-5">
              ระบบตรวจไม่สำเร็จ {res.incomplete.length} ข้อกำหนด ได้แก่ {res.incomplete.join(' · ')} —
              คะแนนด้านบนจึงยังไม่ครอบคลุมข้อเหล่านี้ กรุณาตรวจซ้ำอีกครั้ง
            </div>
          )}

          {/* ความเสี่ยงสูงสุด */}
          {res.topRisks?.length > 0 && (
            <div className="mb-6 px-4 py-3.5" style={{ borderLeft: '3px solid var(--accent)', background: 'var(--accent-bg)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--accent)' }}>
                ต้องแก้ก่อน
              </p>
              {res.topRisks.map((r, i) => (
                <p key={i} className="text-[12px] mb-1.5" style={{ color: 'var(--text)', lineHeight: 1.55 }}>
                  <span className="font-mono text-[10px] mr-2" style={{ color: 'var(--accent)' }}>{String(i + 1).padStart(2, '0')}</span>
                  {r}
                </p>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between mb-3">
            <p className="text-[13px] font-bold" style={{ color: 'var(--text)' }}>ผลรายข้อกำหนด</p>
            <button onClick={exportCsv} className="px-3 py-1.5 text-[11px] font-semibold"
              style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
              ส่งออก CSV
            </button>
          </div>

          <div style={{ borderTop: '1px solid var(--border)' }}>
            {res.results.map(r => {
              const q = reqOf(r.id)
              const isOpen = openId === r.id
              return (
                <div key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <button
                    onClick={() => setOpenId(isOpen ? null : r.id)}
                    className="w-full text-left"
                    style={{
                      display: 'grid', gridTemplateColumns: '96px 1fr 120px 70px',
                      gap: '12px', padding: '11px 14px', alignItems: 'center',
                      borderLeft: `3px solid ${VERDICT_COLOR[r.verdict]}`,
                      background: isOpen ? 'var(--bg-subtle)' : 'var(--bg)',
                    }}
                  >
                    <span className="text-[11px] font-mono font-bold" style={{ color: 'var(--text-muted)' }}>{q?.law}</span>
                    <span className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>{q?.title ?? r.id}</span>
                    <span className="text-[11px] font-bold" style={{ color: VERDICT_COLOR[r.verdict] }}>
                      {VERDICT_LABEL[r.verdict]}
                    </span>
                    <span className="text-[10px] font-bold text-right" style={{ color: SEVERITY_COLOR[r.severity] }}>
                      {r.verdict === 'pass' || r.verdict === 'na' ? '—' : SEVERITY_LABEL[r.severity]}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-1" style={{ background: 'var(--bg-subtle)' }}>
                      <p className="text-[10px] mb-3" style={{ color: 'var(--text-faint)', lineHeight: 1.55 }}>
                        <span className="font-bold uppercase tracking-wider">เกณฑ์</span> · {q?.criteria}
                      </p>
                      <p className="text-[12.5px] mb-4" style={{ color: 'var(--text)', lineHeight: 1.65 }}>{r.reason}</p>

                      {r.evidence?.length > 0 && (
                        <div className="mb-4">
                          <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                            หลักฐานจากเอกสาร
                          </p>
                          {r.evidence.map((e, i) => (
                            <p key={i} className="text-[11.5px] mb-1.5 pl-3"
                              style={{ color: 'var(--text-muted)', borderLeft: '2px solid var(--border-mid)', lineHeight: 1.55 }}>
                              {e}
                            </p>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-6">
                        {r.gaps?.length > 0 && (
                          <div>
                            <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--accent)' }}>
                              สิ่งที่ยังขาด
                            </p>
                            {r.gaps.map((g, i) => (
                              <p key={i} className="text-[11.5px] mb-1" style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>– {g}</p>
                            ))}
                          </div>
                        )}
                        {r.actions?.length > 0 && (
                          <div>
                            <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                              สิ่งที่ต้องทำ
                            </p>
                            {r.actions.map((a, i) => (
                              <p key={i} className="text-[11.5px] mb-1" style={{ color: 'var(--text)', lineHeight: 1.5 }}>– {a}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="sw-alert sw-alert-info text-[11px] mt-5">
            ผลการตรวจนี้เป็นการประเมินจากเอกสารที่ให้มาเท่านั้น ไม่ใช่ความเห็นทางกฎหมาย
            และไม่ครอบคลุมการปฏิบัติจริงที่ไม่ปรากฏในเอกสาร DPO ควรตรวจสอบซ้ำก่อนใช้อ้างอิงต่อหน่วยงานกำกับ
          </div>
        </div>
      )}
    </div>
  )
}
