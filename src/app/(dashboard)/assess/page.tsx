'use client'

import { useRef, useState } from 'react'
import { basisShort, basisColor, basisFull } from '@/lib/law-basis'

interface Assessed {
  activity: string
  purpose: string
  dataSubject: string
  dataTypes: string
  recipients: string
  retention: string
  storageLocation?: string
  securityMeasures?: string
  lawSection: string
  lawfulBasisReason: string
  lawDoc?: string
  sensitive: boolean
  sensitiveType?: string
  section26Basis: string
  section26Reason?: string
  crossBorder: boolean
  crossBorderDetail?: string
  requiresDPIA: boolean
  dpiaReason: string
  requiresLIA: boolean
  dataSubjectRights: string[]
  riskLevel: 'low' | 'medium' | 'high'
  riskReason: string
  gaps: string[]
  assumptions: string[]
}
interface Result {
  documentSummary: string
  overallNote: string
  activities: Assessed[]
  skipped: string[]
  filesRead: number
}

const RISK = {
  low:    { label: 'ต่ำ',   color: '#166534', bg: 'var(--success-bg)' },
  medium: { label: 'กลาง', color: '#92400e', bg: 'var(--warn-bg)' },
  high:   { label: 'สูง',  color: 'var(--accent)', bg: 'var(--accent-bg)' },
}

const DEPTS = [
  '', 'HR', 'บัญชี', 'จัดซื้อ', 'IT', 'QA', 'ความปลอดภัย', 'สิ่งแวดล้อม',
  'แรงงานสัมพันธ์', 'Organization development', 'เลขานุการบริษัท',
  'ขาย Retail Online', 'Regulatory', 'คลังสินค้า', 'ผลิต', 'R&D', 'ขนส่ง', 'อื่นๆ',
]

const ACCEPT = '.pdf,.docx,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp'

export default function AssessPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [dept, setDept] = useState('')
  const [notes, setNotes] = useState('')
  const [description, setDescription] = useState('')
  const [systems, setSystems] = useState('')
  const [mode, setMode] = useState<'upload' | 'manual'>('upload')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [drag, setDrag] = useState(false)

  function addFiles(list: FileList | null) {
    if (!list) return
    setFiles(prev => [...prev, ...Array.from(list)].slice(0, 5))
    setError('')
  }

  async function submit() {
    if (!files.length && !description.trim()) {
      setError('กรุณาแนบไฟล์ หรือกรอกรายละเอียดกระบวนการ')
      return
    }
    setLoading(true); setError(''); setResult(null)

    const fd = new FormData()
    files.forEach(f => fd.append('files', f))
    fd.append('dept', dept)
    fd.append('notes', notes)
    fd.append('description', description)
    fd.append('systems', systems)

    try {
      const res = await fetch('/api/agent/assess-document', { method: 'POST', body: fd })
      const d = await res.json()
      if (!d.success) throw new Error(d.error ?? 'ประเมินไม่สำเร็จ')
      setResult(d)
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e))
    } finally {
      setLoading(false)
    }
  }

  function exportCsv() {
    if (!result) return
    const head = ['activity', 'purpose', 'dataSubject', 'dataTypes', 'recipients', 'retention',
      'storageLocation', 'securityMeasures', 'lawSection', 'lawDoc', 'sensitive', 'sensitiveType',
      'section26Basis', 'crossBorder', 'crossBorderDetail', 'requiresDPIA', 'requiresLIA']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const csv = [head.join(','), ...result.activities.map(a =>
      head.map(h => esc(a[h as keyof Assessed])).join(','))].join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }))
    const el = document.createElement('a')
    el.href = url
    el.download = 'ropa-assessment.csv'
    el.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="p-6 max-w-4xl">

      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        มาตรา 39 · Document Assessment
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        ประเมินกิจกรรมจากเอกสาร
      </h1>
      <p className="text-sm mt-1 mb-6" style={{ color: 'var(--text-muted)' }}>
        อัปโหลดเอกสารกระบวนการ ระเบียบปฏิบัติ แบบฟอร์ม หรือผังงาน ระบบจะอ่านและประเมินว่ามีการประมวลผล
        ข้อมูลส่วนบุคคลอะไรบ้าง พร้อมแนะนำฐานกฎหมายตามมาตรา 24
      </p>

      {/* Mode switch */}
      <div className="flex mb-5" style={{ borderBottom: '1px solid var(--border)' }}>
        {([['upload', 'อัปโหลดเอกสาร'], ['manual', 'กรอกรายละเอียดเอง']] as const).map(([m, label]) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className="px-4 py-2.5 text-[12px] font-semibold"
            style={{
              color: mode === m ? 'var(--text)' : 'var(--text-faint)',
              borderBottom: mode === m ? '2px solid var(--text)' : '2px solid transparent',
              marginBottom: '-1px',
            }}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto self-center text-[10px]" style={{ color: 'var(--text-faint)' }}>
          ใช้ร่วมกันได้ทั้งสองโหมด
        </span>
      </div>

      {/* Manual description */}
      {mode === 'manual' && (
        <div className="mb-4">
          <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
            รายละเอียดกระบวนการ / กิจกรรม
          </label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={9}
            placeholder={
              'อธิบายกระบวนการให้ครบถ้วนที่สุด เช่น\n\n' +
              '• ใครเป็นผู้ดำเนินการ และทำเมื่อไร\n' +
              '• เก็บข้อมูลอะไรบ้าง จากใคร ด้วยแบบฟอร์มหรือระบบใด\n' +
              '• เก็บไปเพื่ออะไร ส่งต่อให้ใคร ทั้งภายในและภายนอกบริษัท\n' +
              '• เก็บไว้ที่ไหน นานเท่าใด ใครเข้าถึงได้บ้าง\n' +
              '• มีการส่งข้อมูลออกนอกประเทศหรือใช้ระบบคลาวด์ต่างประเทศหรือไม่'
            }
            className="sw-input"
            style={{ fontSize: '12.5px', lineHeight: 1.7, resize: 'vertical' }}
          />
          <p className="text-[10px] mt-1.5" style={{ color: 'var(--text-faint)' }}>
            ยิ่งให้รายละเอียดมาก ผลประเมินยิ่งแม่นยำและมีข้อสันนิษฐานน้อยลง
          </p>
        </div>
      )}

      {/* Dropzone */}
      <div
        onDragOver={e => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files) }}
        onClick={() => inputRef.current?.click()}
        style={{
          display: mode === 'upload' ? undefined : 'none',
          border: `1px ${drag ? 'solid' : 'dashed'} ${drag ? 'var(--text)' : 'var(--border-mid)'}`,
          background: drag ? 'var(--bg-subtle)' : 'var(--bg)',
          padding: '36px 24px',
          textAlign: 'center',
          cursor: 'pointer',
          marginBottom: '16px',
        }}
      >
        <p className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>
          ลากไฟล์มาวาง หรือคลิกเพื่อเลือก
        </p>
        <p className="text-[11px] mt-1.5" style={{ color: 'var(--text-faint)' }}>
          PDF · Word · ข้อความ · รูปภาพ — สูงสุด 5 ไฟล์ ไฟล์ละไม่เกิน 12 MB
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          onChange={e => addFiles(e.target.files)}
          style={{ display: 'none' }}
        />
      </div>

      {/* File list */}
      {files.length > 0 && (
        <div className="mb-4" style={{ border: '1px solid var(--border)' }}>
          {files.map((f, i) => (
            <div key={`${f.name}-${i}`}
              className="flex items-center justify-between px-3 py-2"
              style={{ borderTop: i > 0 ? '1px solid var(--border)' : undefined }}>
              <span className="text-[12px]" style={{ color: 'var(--text)' }}>{f.name}</span>
              <span className="flex items-center gap-3">
                <span className="text-[11px]" style={{ color: 'var(--text-faint)', fontVariantNumeric: 'tabular-nums' }}>
                  {(f.size / 1024).toFixed(0)} KB
                </span>
                <button
                  onClick={() => setFiles(p => p.filter((_, j) => j !== i))}
                  className="text-[11px]"
                  style={{ color: 'var(--accent)' }}
                >
                  ลบ
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Context */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
            แผนก / ฝ่าย
          </label>
          <select value={dept} onChange={e => setDept(e.target.value)} className="sw-input" style={{ fontSize: '12px' }}>
            {DEPTS.map(d => <option key={d} value={d}>{d || 'ไม่ระบุ'}</option>)}
          </select>
        </div>
        <div className="col-span-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
            ระบบ / ผู้ให้บริการที่ใช้
          </label>
          <input
            value={systems}
            onChange={e => setSystems(e.target.value)}
            placeholder="เช่น SAP, Microsoft 365, LINE OA, Google Drive — ใช้ตรวจ ม.28 โอนข้อมูลไปต่างประเทศ"
            className="sw-input"
            style={{ fontSize: '12px' }}
          />
        </div>
      </div>

      <div className="mb-4">
        <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
          หมายเหตุเพิ่มเติม
        </label>
        <input
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="เช่น กระบวนการนี้ใช้กับพนักงานรายวันเท่านั้น"
          className="sw-input"
          style={{ fontSize: '12px' }}
        />
      </div>

      <button
        onClick={submit}
        disabled={loading || (!files.length && !description.trim())}
        className="px-5 py-2.5 text-[13px] font-bold disabled:opacity-30"
        style={{ background: 'var(--text)', color: 'var(--bg)' }}
      >
        {loading ? 'กำลังอ่านและประเมิน…' : 'ประเมินเอกสาร'}
      </button>

      {loading && (
        <p className="text-[11px] mt-3" style={{ color: 'var(--text-faint)' }}>
          ขั้นตอนนี้ใช้เวลาประมาณ 20–60 วินาที ขึ้นกับความยาวของเอกสาร
        </p>
      )}
      {error && <div className="sw-alert sw-alert-danger mt-4 text-[12px]">{error}</div>}

      {/* Result */}
      {result && (
        <div className="mt-8">
          <div className="mb-5 pb-4" style={{ borderBottom: '2px solid var(--text)' }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
              สรุปเอกสาร · อ่านได้ {result.filesRead} ไฟล์
            </p>
            <p className="text-[13px]" style={{ color: 'var(--text)', lineHeight: 1.65 }}>{result.documentSummary}</p>
            {result.overallNote && (
              <p className="text-[12px] mt-2" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>{result.overallNote}</p>
            )}
          </div>

          {result.skipped?.length > 0 && (
            <div className="sw-alert sw-alert-warn text-[11px] mb-5">
              ข้ามไฟล์: {result.skipped.join(' · ')}
            </div>
          )}

          <div className="flex items-center justify-between mb-4">
            <p className="text-[13px] font-bold" style={{ color: 'var(--text)' }}>
              พบ {result.activities.length} กิจกรรมการประมวลผล
            </p>
            {result.activities.length > 0 && (
              <button onClick={exportCsv} className="px-3 py-1.5 text-[11px] font-semibold"
                style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                ส่งออก CSV สำหรับนำเข้า RoPA
              </button>
            )}
          </div>

          {result.activities.map((a, i) => {
            const risk = RISK[a.riskLevel] ?? RISK.medium
            return (
              <div key={i} className="mb-5" style={{ border: '1px solid var(--border)' }}>

                <div className="px-4 py-3" style={{
                  borderBottom: '1px solid var(--border)',
                  borderLeft: a.sensitive ? '3px solid var(--accent)' : undefined,
                  background: 'var(--bg-subtle)',
                }}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-mono mb-1" style={{ color: 'var(--text-faint)' }}>
                        กิจกรรมที่ {i + 1}
                      </p>
                      <p className="text-[14px] font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.02em' }}>
                        {a.activity}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {a.sensitive && (
                        <span className="px-2 py-1 text-[10px] font-bold"
                          style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>อ่อนไหว ม.26</span>
                      )}
                      {a.requiresLIA && (
                        <span className="px-2 py-1 text-[10px] font-bold"
                          style={{ background: 'var(--warn-bg)', color: 'var(--warn-text)' }}>ต้องทำ LIA</span>
                      )}
                      {a.requiresDPIA && (
                        <span className="px-2 py-1 text-[10px] font-bold"
                          style={{ background: 'var(--warn-bg)', color: 'var(--warn-text)' }}>ต้องทำ DPIA</span>
                      )}
                      {a.crossBorder && (
                        <span className="px-2 py-1 text-[10px] font-bold"
                          style={{ background: 'var(--info-bg)', color: 'var(--info-text)' }}>ม.28 ข้ามประเทศ</span>
                      )}
                      <span className="px-2 py-1 text-[10px] font-bold"
                        style={{ background: risk.bg, color: risk.color }}>ความเสี่ยง{risk.label}</span>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-4 grid grid-cols-2 gap-x-8 gap-y-3 text-[12px]">
                  {([
                    ['วัตถุประสงค์', a.purpose],
                    ['เจ้าของข้อมูล', a.dataSubject],
                    ['ประเภทข้อมูล', a.dataTypes],
                    ['ผู้รับข้อมูล', a.recipients],
                    ['ระยะเวลาเก็บรักษา', a.retention],
                    ['สถานที่จัดเก็บ', a.storageLocation || '—'],
                    ['มาตรการความปลอดภัย', a.securityMeasures || '—'],
                    ...(a.sensitive ? [['ข้อมูลอ่อนไหว', a.sensitiveType || 'ระบุเพิ่มเติม']] : []),
                  ] as [string, string][]).map(([k, v]) => (
                    <div key={k}>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>{k}</p>
                      <p style={{ color: 'var(--text)', lineHeight: 1.55 }}>{v}</p>
                    </div>
                  ))}
                </div>

                <div className="px-4 py-3" style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="flex items-baseline gap-2 mb-1.5">
                    <span className="text-[13px] font-bold font-mono" style={{ color: basisColor(a.lawSection) }}>
                      {a.lawSection}
                    </span>
                    <span className="text-[12px] font-semibold" style={{ color: 'var(--text)' }}>
                      {basisShort(a.lawSection)}
                    </span>
                  </div>
                  <p className="text-[11px] mb-2" style={{ color: 'var(--text-faint)', lineHeight: 1.5 }}>
                    {basisFull(a.lawSection)}
                  </p>
                  <p className="text-[12px]" style={{ color: 'var(--text)', lineHeight: 1.6 }}>{a.lawfulBasisReason}</p>
                  {a.lawDoc && (
                    <p className="text-[11px] mt-1.5 font-mono" style={{ color: 'var(--text-muted)' }}>
                      อ้างอิง: {a.lawDoc}
                    </p>
                  )}
                  <p className="text-[11px] mt-2" style={{ color: 'var(--text-muted)', lineHeight: 1.55 }}>
                    <span className="font-semibold">ความเสี่ยง:</span> {a.riskReason}
                  </p>
                </div>

                {/* ม.26 / ม.28 / DPIA */}
                <div style={{ borderTop: '1px solid var(--border)' }}>
                  {[
                    a.sensitive && a.section26Basis !== 'ไม่เกี่ยวข้อง' && {
                      law: 'ม.26',
                      title: 'ข้อมูลอ่อนไหว',
                      verdict: a.section26Basis,
                      detail: a.section26Reason,
                      color: 'var(--accent)',
                    },
                    {
                      law: 'ม.28',
                      title: 'โอนข้อมูลไปต่างประเทศ',
                      verdict: a.crossBorder ? 'มีการโอนออกนอกราชอาณาจักร' : 'ไม่พบการโอนออกนอกราชอาณาจักร',
                      detail: a.crossBorderDetail,
                      color: a.crossBorder ? 'var(--info-text)' : 'var(--text-muted)',
                    },
                    {
                      law: 'ม.37(1)',
                      title: 'การประเมินผลกระทบ (DPIA)',
                      verdict: a.requiresDPIA ? 'ควรจัดทำ DPIA' : 'ยังไม่จำเป็นต้องทำ DPIA',
                      detail: a.dpiaReason,
                      color: a.requiresDPIA ? 'var(--warn-text)' : 'var(--text-muted)',
                    },
                  ].filter(Boolean).map((row, j) => {
                    const r = row as { law: string; title: string; verdict: string; detail?: string; color: string }
                    return (
                      <div key={r.law} className="px-4 py-2.5"
                        style={{ borderTop: j > 0 ? '1px solid var(--border)' : undefined }}>
                        <div className="flex items-baseline gap-2">
                          <span className="text-[11px] font-mono font-bold shrink-0" style={{ color: r.color, minWidth: '52px' }}>
                            {r.law}
                          </span>
                          <span className="text-[11px] font-semibold" style={{ color: 'var(--text-faint)', minWidth: '150px' }}>
                            {r.title}
                          </span>
                          <span className="text-[12px] font-semibold" style={{ color: r.color }}>{r.verdict}</span>
                        </div>
                        {r.detail && (
                          <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)', lineHeight: 1.55, paddingLeft: '60px' }}>
                            {r.detail}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>

                {a.dataSubjectRights?.length > 0 && (
                  <div className="px-4 py-3" style={{ borderTop: '1px solid var(--border)' }}>
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
                      สิทธิที่เจ้าของข้อมูลใช้ได้กับกิจกรรมนี้
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {a.dataSubjectRights.map((r, j) => (
                        <span key={j} className="px-2 py-1 text-[10px] font-medium"
                          style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>{r}</span>
                      ))}
                    </div>
                  </div>
                )}

                {(a.gaps?.length > 0 || a.assumptions?.length > 0) && (
                  <div className="px-4 py-3 grid grid-cols-2 gap-6" style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
                    {[['ข้อมูลที่เอกสารยังขาด', a.gaps, 'var(--accent)'], ['ข้อสันนิษฐานที่ใช้', a.assumptions, 'var(--text-muted)']]
                      .filter(([, list]) => (list as string[])?.length)
                      .map(([title, list, color]) => (
                        <div key={title as string}>
                          <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: color as string }}>
                            {title as string}
                          </p>
                          {(list as string[]).map((g, j) => (
                            <p key={j} className="text-[11px] mb-1" style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>– {g}</p>
                          ))}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )
          })}

          <div className="sw-alert sw-alert-info text-[11px]">
            ผลการประเมินนี้เป็นข้อเสนอจากการอ่านเอกสารเท่านั้น DPO ต้องตรวจสอบและแก้ไขก่อนบันทึกลงทะเบียน RoPA จริง
            โดยเฉพาะช่องที่ระบบระบุว่าเป็นข้อสันนิษฐาน
          </div>
        </div>
      )}
    </div>
  )
}
