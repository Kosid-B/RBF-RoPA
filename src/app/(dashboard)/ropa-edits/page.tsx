'use client'

import { useEffect, useMemo, useState } from 'react'

const FIELD_LABEL: Record<string, string> = {
  purpose: 'วัตถุประสงค์',
  dataSubject: 'เจ้าของข้อมูล',
  dataTypes: 'ประเภทข้อมูลที่เก็บ',
  recipients: 'ผู้รับข้อมูล',
  retention: 'ระยะเวลาเก็บ',
  securityMeasures: 'มาตรการรักษาความมั่นคงปลอดภัย',
  storageLocation: 'สถานที่จัดเก็บ',
}

interface BasisProposal {
  currentBasis: string; recommendedBasis: string; reason: string
  liaRequired: boolean; sensitiveFlag: boolean
  warnings: string[]; summary: string; at: string; model: string
}
interface Edit {
  id: string; dept: string; activity: string
  values: Record<string, string>
  original: Record<string, string>
  byDept: string; at: string
  reviewed: boolean; reviewedBy: string; reviewedAt: string | null
  basis?: BasisProposal
  basisDecision: 'pending' | 'approved' | 'rejected'
  basisDecidedBy: string; basisDecidedAt: string | null
  approvedBasis: string
}

const BASIS_LABEL: Record<string, string> = {
  pending: 'รอ DPO พิจารณาฐานกฎหมาย',
  approved: 'อนุมัติฐานที่เสนอแล้ว',
  rejected: 'ไม่อนุมัติ คงฐานเดิมไว้',
}

export default function RopaEditsPage() {
  const [rows, setRows] = useState<Edit[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [onlyNew, setOnlyNew] = useState(true)

  useEffect(() => {
    fetch('/api/ropa/edits')
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d })
      .then(d => { setRows(d.edits ?? []); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const shown = useMemo(() => rows.filter(r => !onlyNew || !r.reviewed), [rows, onlyNew])
  const pending = rows.filter(r => !r.reviewed).length
  const basisPending = rows.filter(r => r.basis && r.basisDecision === 'pending').length

  async function act(id: string, action: 'review' | 'revert' | 'approve_basis' | 'reject_basis') {
    setBusy(true); setError('')
    const r = await fetch('/api/ropa/edits', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action }),
    })
    const d = await r.json()
    setBusy(false)
    if (!r.ok) { setError(d.error ?? 'ดำเนินการไม่สำเร็จ'); return }
    setRows(p => action === 'revert' ? p.filter(x => x.id !== id) : p.map(x => (x.id === id ? d.record : x)))
    // การตัดสินฐานกฎหมายไม่ควรปิดรายการ เพราะ DPO ยังต้องสอบทานการแก้ไขข้อเท็จจริงต่อ
    if (action !== 'approve_basis' && action !== 'reject_basis') setOpen(null)
  }

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>
  if (error && !rows.length) return <div className="p-6"><div className="sw-alert sw-alert-danger">{error}</div></div>

  return (
    <div className="p-6 max-w-4xl">
      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        มาตรา 39 · มาตรา 41
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        การแก้ไขทะเบียนโดยเจ้าของกิจกรรม
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
        พนักงานแก้ไขบันทึกรายการประมวลผลของแผนกตนเองได้ การแก้ไขมีผลทันที
        หน้านี้ให้ DPO สอบทานย้อนหลังตามหน้าที่ตรวจสอบใน ม.41 และย้อนกลับเป็นค่าเดิมได้หากไม่ถูกต้อง
      </p>

      <div className="flex items-center gap-3 mb-4">
        <span className="text-[13px]" style={{ color: 'var(--text)' }}>
          รอสอบทาน <b style={{ color: pending ? 'var(--accent)' : 'var(--text)' }}>{pending}</b> รายการ
          {' '}· รอพิจารณาฐานกฎหมาย <b style={{ color: basisPending ? '#6b21a8' : 'var(--text)' }}>{basisPending}</b> รายการ
          {' '}จากทั้งหมด {rows.length} รายการ
        </span>
        <label className="flex items-center gap-1.5 text-[11.5px] ml-auto" style={{ color: 'var(--text-muted)', cursor: 'pointer' }}>
          <input type="checkbox" checked={onlyNew} onChange={e => setOnlyNew(e.target.checked)} />
          แสดงเฉพาะที่ยังไม่สอบทาน
        </label>
      </div>

      {error && <div className="sw-alert sw-alert-danger mb-4 text-[12px]">{error}</div>}

      {!shown.length && (
        <p className="py-12 text-center text-[12px]" style={{ color: 'var(--text-faint)', lineHeight: 1.8 }}>
          ไม่มีรายการในหมวดนี้<br />
          การไม่มีรายการมิได้แปลว่าทะเบียนถูกต้อง หากยังไม่ได้แจ้งให้แผนกทราบว่าแก้ไขเองได้
        </p>
      )}

      <div style={{ borderTop: shown.length ? '1px solid var(--border)' : 'none' }}>
        {shown.map(e => {
          const isOpen = open === e.id
          const fields = Object.keys(e.values)
          return (
            <div key={e.id} style={{ borderBottom: '1px solid var(--border)' }}>
              <button onClick={() => setOpen(isOpen ? null : e.id)}
                className="w-full text-left px-4 py-3"
                style={{
                  borderLeft: `3px solid ${e.reviewed ? '#166534' : 'var(--accent)'}`,
                  background: isOpen ? 'var(--bg-subtle)' : 'var(--bg)',
                }}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>{e.activity}</span>
                  <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text-faint)' }}>{e.id}</span>
                </div>
                <p className="text-[10.5px] mt-1" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                  หน่วยงาน {e.dept} · แก้ {fields.length} ช่อง · {new Date(e.at).toLocaleString('th-TH')}
                  {e.reviewed && <span style={{ color: '#166534', fontWeight: 700 }}> · สอบทานแล้ว</span>}
                  {e.basis && e.basisDecision === 'pending' && (
                    <span style={{ color: '#6b21a8', fontWeight: 700 }}> · รอพิจารณาฐานกฎหมาย</span>
                  )}
                </p>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-1" style={{ background: 'var(--bg-subtle)' }}>
                  {fields.map(f => (
                    <div key={f} className="mb-3">
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                        {FIELD_LABEL[f] ?? f}
                      </p>
                      <div className="grid grid-cols-2 gap-3 text-[11.5px]">
                        <div style={{ padding: '7px 9px', border: '1px solid var(--border)' }}>
                          <p className="text-[9px] mb-1" style={{ color: 'var(--text-faint)' }}>ค่าเดิม</p>
                          <p style={{ color: 'var(--text-muted)', lineHeight: 1.65 }}>{e.original[f] || '— ว่าง —'}</p>
                        </div>
                        <div style={{ padding: '7px 9px', border: '1px solid #0f766e' }}>
                          <p className="text-[9px] mb-1" style={{ color: '#0f766e' }}>ค่าใหม่</p>
                          <p style={{ color: 'var(--text)', lineHeight: 1.65 }}>{e.values[f] || '— ว่าง —'}</p>
                        </div>
                      </div>
                    </div>
                  ))}

                  {e.basis && (
                    <div className="mb-4" style={{ border: '1px solid #6b21a8' }}>
                      <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider"
                        style={{ color: '#6b21a8', background: 'var(--bg)', borderBottom: '1px solid var(--border)' }}>
                        ข้อเสนอฐานการประมวลผลจากระบบ · รอการอนุมัติตาม ม.41
                      </p>
                      <div className="px-3 py-3">
                        <p className="text-[14px] font-bold mb-1" style={{ color: 'var(--text)' }}>
                          {e.basis.currentBasis || 'ไม่ได้ระบุ'} → {e.basis.recommendedBasis}
                          {e.basis.currentBasis === e.basis.recommendedBasis && (
                            <span className="text-[11px] font-normal ml-2" style={{ color: 'var(--text-muted)' }}>
                              (ฐานเดิมยังเหมาะสม)
                            </span>
                          )}
                        </p>
                        <p className="text-[11.5px] mb-2" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
                          {e.basis.reason}
                        </p>
                        <p className="text-[11.5px] mb-2" style={{ color: 'var(--text)', lineHeight: 1.7 }}>
                          {e.basis.summary}
                        </p>
                        <div className="flex flex-wrap gap-2 mb-2">
                          {e.basis.liaRequired && (
                            <span className="text-[10px] font-bold px-2 py-0.5"
                              style={{ border: '1px solid #92400e', color: '#92400e' }}>ต้องจัดทำ LIA</span>
                          )}
                          {e.basis.sensitiveFlag && (
                            <span className="text-[10px] font-bold px-2 py-0.5"
                              style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}>ข้อมูลอ่อนไหว ม.26</span>
                          )}
                        </div>
                        {e.basis.warnings.length > 0 && (
                          <ul className="text-[11px] mb-2" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
                            {e.basis.warnings.map((w, i) => <li key={i}>· {w}</li>)}
                          </ul>
                        )}

                        {e.basisDecision === 'pending' ? (
                          <div className="flex flex-wrap gap-2 mt-2">
                            <button onClick={() => act(e.id, 'approve_basis')} disabled={busy}
                              className="px-3.5 py-2 text-[11.5px] font-bold disabled:opacity-40"
                              style={{ background: '#6b21a8', color: '#fff' }}>
                              อนุมัติฐาน {e.basis.recommendedBasis}
                            </button>
                            <button onClick={() => act(e.id, 'reject_basis')} disabled={busy}
                              className="px-3.5 py-2 text-[11.5px] font-bold disabled:opacity-40"
                              style={{ border: '1px solid var(--border-mid)', color: 'var(--text-muted)' }}>
                              ไม่อนุมัติ คงฐานเดิม
                            </button>
                          </div>
                        ) : (
                          <p className="text-[11px] mt-1" style={{
                            color: e.basisDecision === 'approved' ? '#166534' : 'var(--text-muted)', lineHeight: 1.7,
                          }}>
                            <b>{BASIS_LABEL[e.basisDecision]}</b>
                            {e.basisDecidedAt && ` โดย ${e.basisDecidedBy} · ${new Date(e.basisDecidedAt).toLocaleString('th-TH')}`}
                          </p>
                        )}

                        <p className="text-[10px] mt-2.5" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                          วิเคราะห์โดย {e.basis.model} เมื่อ {new Date(e.basis.at).toLocaleString('th-TH')} ·
                          ฐานที่เสนอยังไม่มีผลกับทะเบียนจนกว่าจะอนุมัติ
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    {!e.reviewed && (
                      <button onClick={() => act(e.id, 'review')} disabled={busy}
                        className="px-3.5 py-2 text-[11.5px] font-bold disabled:opacity-40"
                        style={{ background: '#166534', color: '#fff' }}>
                        สอบทานแล้ว ถูกต้อง
                      </button>
                    )}
                    <button onClick={() => act(e.id, 'revert')} disabled={busy}
                      className="px-3.5 py-2 text-[11.5px] font-bold disabled:opacity-40"
                      style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}>
                      ย้อนกลับเป็นค่าเดิม
                    </button>
                    {e.reviewedAt && (
                      <span className="text-[10px] ml-auto" style={{ color: 'var(--text-faint)' }}>
                        สอบทานโดย {e.reviewedBy} · {new Date(e.reviewedAt).toLocaleString('th-TH')}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="sw-alert sw-alert-info text-[11px] mt-5">
        พนักงานยืนยันตัวตนด้วยรหัสพนักงานเพียงอย่างเดียว จึงจำกัดให้แก้ได้เฉพาะกิจกรรมของหน่วยงานตนเอง
        และแก้ฐานกฎหมายเองไม่ได้ ·
        เมื่อมีการแก้ไข ระบบจะวิเคราะห์ฐานการประมวลผลจากข้อเท็จจริงใหม่แล้วเสนอให้ DPO พิจารณา
        ฐานที่เสนอมีผลกับทะเบียนเฉพาะเมื่ออนุมัติแล้วเท่านั้น ·
        ระบบเก็บค่าเดิมไว้เสมอจึงย้อนกลับได้ทุกรายการ ·
        การแก้ไขทุกครั้งบันทึกใน Audit Trail พร้อมแผนกของผู้แก้
      </div>
    </div>
  )
}
