'use client'

import { useEffect, useMemo, useState } from 'react'

const TREATMENTS = ['modify', 'retain', 'avoid', 'share'] as const
type Treatment = typeof TREATMENTS[number]
const TREATMENT_LABEL: Record<Treatment, string> = {
  modify: 'ลดความเสี่ยง', retain: 'ยอมรับ', avoid: 'หลีกเลี่ยง', share: 'ถ่ายโอน',
}

const STATUSES = ['open', 'in_progress', 'treated', 'accepted'] as const
type RiskStatus = typeof STATUSES[number]
const STATUS_LABEL: Record<RiskStatus, string> = {
  open: 'ยังไม่เริ่ม', in_progress: 'กำลังดำเนินการ',
  treated: 'จัดการแล้ว', accepted: 'ยอมรับความเสี่ยงคงเหลือ',
}
const STATUS_COLOR: Record<RiskStatus, string> = {
  open: 'var(--accent)', in_progress: '#92400e', treated: '#166534', accepted: '#1d4ed8',
}

/**
 * ระดับความเสี่ยงตามเกณฑ์ Risk Matrix ของบริษัท
 *   H 7-16 · M 3-6 · L 1-2 — โอกาสและผลกระทบใช้สเกล 1 ถึง 4
 */
type Level = 'L' | 'M' | 'H'
const LEVEL_LABEL: Record<Level, string> = { L: 'ต่ำ (L)', M: 'ปานกลาง (M)', H: 'สูง (H)' }
const LEVEL_COLOR: Record<Level, string> = { L: '#166534', M: '#92400e', H: '#cc1e1e' }
const LEVEL_ACTION: Record<Level, string> = {
  H: 'ต้องมีแผนลดความเสี่ยงและประเมินซ้ำ หรืออาจต้องถ่ายโอนความเสี่ยง',
  M: 'ยอมรับได้ แต่ต้องมีแผนควบคุมความเสี่ยงและการจัดการเพิ่มเติม',
  L: 'ยอมรับได้ภายใต้การควบคุมปกติ ไม่ต้องดำเนินการเพิ่มเติม',
}
const levelOf = (s: number): Level => (s >= 7 ? 'H' : s >= 3 ? 'M' : 'L')

/** เกณฑ์โอกาสของบริษัท อิงความถี่ที่คาดว่าจะเกิด */
const L_LABEL = ['', 'ทุก 2 ปีขึ้นไป', 'ภายใน 1 ปี', 'ทุกเดือน', 'ทุกวัน/สัปดาห์']
const I_LABEL = ['', 'น้อย', 'ปานกลาง', 'สูง', 'สูงมาก']
const LEVELS: Level[] = ['H', 'M', 'L']

interface Risk {
  id: string; asset: string; threat: string; vulnerability: string
  likelihood: number; impact: number; score: number; level: Level
  treatment: Treatment; controls: string[]; plan: string
  pdpa: string; t0028: string
  residualLikelihood: number; residualImpact: number
  residualScore: number; residualLevel: Level
  owner: string; dueDate: string
}
interface Rec {
  id: string; likelihood: number; impact: number
  treatment: Treatment; plan: string
  residualLikelihood: number; residualImpact: number
  owner: string; dueDate: string; status: RiskStatus
  acceptedBy: string; acceptedAt: string | null
  by: string; at: string
}

export default function RisksPage() {
  const [risks, setRisks] = useState<Risk[]>([])
  const [records, setRecords] = useState<Record<string, Rec>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [levelFilter, setLevelFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [showResidual, setShowResidual] = useState(false)

  const [f, setF] = useState({
    likelihood: 2, impact: 2, treatment: 'modify' as Treatment, plan: '',
    residualLikelihood: 2, residualImpact: 2, owner: '', dueDate: '',
    status: 'open' as RiskStatus,
  })

  useEffect(() => {
    fetch('/api/risks')
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d })
      .then(d => { setRisks(d.risks ?? []); setRecords(d.records ?? {}); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  /**
   * ค่าที่ใช้จริง — ถ้า DPO ยังไม่บันทึก ให้ใช้ค่าประเมินตั้งต้น
   * บันทึกเก่าที่ทำไว้บนสเกล 1-5 อาจมีค่า 5 ซึ่งเกินเกณฑ์บริษัท จึงตัดลงเหลือ 4
   * มิฉะนั้นความเสี่ยงนั้นจะหายไปจากตาราง 4x4 เพราะไม่มีช่องรองรับ
   */
  const fit = (n: number) => Math.min(4, Math.max(1, n))
  const cur = (r: Risk) => {
    const rec = records[r.id]
    return {
      likelihood: fit(rec?.likelihood ?? r.likelihood),
      impact: fit(rec?.impact ?? r.impact),
      treatment: rec?.treatment ?? r.treatment,
      plan: rec?.plan ?? r.plan,
      residualLikelihood: fit(rec?.residualLikelihood ?? r.residualLikelihood),
      residualImpact: fit(rec?.residualImpact ?? r.residualImpact),
      owner: rec?.owner ?? r.owner,
      dueDate: rec?.dueDate ?? r.dueDate,
      status: rec?.status ?? ('open' as RiskStatus),
      saved: !!rec,
      acceptedBy: rec?.acceptedBy ?? '',
    }
  }
  const score = (r: Risk) => cur(r).likelihood * cur(r).impact
  const rScore = (r: Risk) => cur(r).residualLikelihood * cur(r).residualImpact

  const shown = useMemo(() => risks.filter(r => {
    if (levelFilter && levelOf(score(r)) !== levelFilter) return false
    if (statusFilter && cur(r).status !== statusFilter) return false
    return true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [risks, records, levelFilter, statusFilter])

  const stats = useMemo(() => {
    const inh: Record<Level, number> = { L: 0, M: 0, H: 0 }
    const res: Record<Level, number> = { L: 0, M: 0, H: 0 }
    const st = { open: 0, in_progress: 0, treated: 0, accepted: 0 }
    risks.forEach(r => {
      inh[levelOf(score(r))]++
      res[levelOf(rScore(r))]++
      st[cur(r).status]++
    })
    return { inh, res, st }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [risks, records])

  /** ตารางความเสี่ยง 4×4 ตามเกณฑ์บริษัท — นับจำนวนความเสี่ยงในแต่ละช่อง */
  const matrix = useMemo(() => {
    const m: Record<string, Risk[]> = {}
    risks.forEach(r => {
      const c = cur(r)
      const L = showResidual ? c.residualLikelihood : c.likelihood
      const I = showResidual ? c.residualImpact : c.impact
      const k = `${L}-${I}`
      ;(m[k] = m[k] ?? []).push(r)
    })
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [risks, records, showResidual])

  function openRisk(r: Risk) {
    const c = cur(r)
    setOpen(r.id)
    setF({
      likelihood: c.likelihood, impact: c.impact, treatment: c.treatment, plan: c.plan,
      residualLikelihood: c.residualLikelihood, residualImpact: c.residualImpact,
      owner: c.owner, dueDate: c.dueDate, status: c.status,
    })
    setError('')
  }

  async function save(id: string) {
    setSaving(true); setError('')
    const res = await fetch('/api/risks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...f }),
    })
    const d = await res.json()
    setSaving(false)
    if (!res.ok) { setError(d.error ?? 'บันทึกไม่สำเร็จ'); return }
    setRecords(p => ({ ...p, [id]: d.record }))
    setOpen(null)
  }

  function exportCsv() {
    const head = ['รหัส', 'ทรัพย์สิน', 'ภัยคุกคาม', 'ช่องโหว่', 'โอกาส', 'ผลกระทบ', 'คะแนน', 'ระดับ',
      'วิธีจัดการ', 'มาตรการ Annex A', 'แผนจัดการ', 'โอกาสคงเหลือ', 'ผลกระทบคงเหลือ', 'คะแนนคงเหลือ',
      'ระดับคงเหลือ', 'เจ้าของความเสี่ยง', 'กำหนดเสร็จ', 'สถานะ', 'ผู้อนุมัติความเสี่ยงคงเหลือ']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = risks.map(r => {
      const c = cur(r)
      return [
        r.id, r.asset, r.threat, r.vulnerability,
        c.likelihood, c.impact, c.likelihood * c.impact, LEVEL_LABEL[levelOf(c.likelihood * c.impact)],
        TREATMENT_LABEL[c.treatment], r.controls.join(' '), c.plan,
        c.residualLikelihood, c.residualImpact, c.residualLikelihood * c.residualImpact,
        LEVEL_LABEL[levelOf(c.residualLikelihood * c.residualImpact)],
        c.owner, c.dueDate, STATUS_LABEL[c.status], c.acceptedBy,
      ].map(esc).join(',')
    })
    const url = URL.createObjectURL(new Blob(['﻿' + [head.join(','), ...rows].join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'risk-register.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>
  if (error && !risks.length) return <div className="p-6"><div className="sw-alert sw-alert-danger">{error}</div></div>

  const openRiskObj = risks.find(r => r.id === open)

  return (
    <div className="p-6 max-w-5xl">

      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        เกณฑ์ Risk Matrix ของบริษัท · ISO/IEC 27005 · PDPA ม.37
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        ทะเบียนความเสี่ยง
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
        ประเมินด้วยเกณฑ์ Risk Matrix ของบริษัท โอกาส (1–4) × ผลกระทบ (1–4) เกณฑ์ระดับ H 7–16 · M 3–6 · L 1–2
        ทุกความเสี่ยงผูกกับหน้าที่ตามกฎหมาย PDPA และมาตรการ Annex A ที่เลือกใช้
        เพื่อให้ตอบได้ว่าจัดการความเสี่ยงนี้เพราะกฎหมายข้อใดกำหนด
      </p>

      {/* สรุประดับความเสี่ยง */}
      <div className="grid grid-cols-2 mb-5" style={{ gap: '1px', background: 'var(--border)', border: '1px solid var(--border)' }}>
        {([['ก่อนจัดการ (Inherent)', stats.inh], ['หลังจัดการ (Residual)', stats.res]] as const).map(([label, s]) => (
          <div key={label} style={{ background: 'var(--bg)', padding: '16px 20px' }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>{label}</p>
            <div className="flex gap-4 mb-2.5">
              {LEVELS.map(lv => (
                <div key={lv}>
                  <span className="text-[22px] font-bold" style={{ color: LEVEL_COLOR[lv], fontVariantNumeric: 'tabular-nums' }}>
                    {s[lv]}
                  </span>
                  <span className="text-[10px] ml-1.5" style={{ color: 'var(--text-muted)' }}>{LEVEL_LABEL[lv]}</span>
                </div>
              ))}
            </div>
            <div className="flex h-2 overflow-hidden" style={{ background: 'var(--bg-muted)' }}>
              {LEVELS.filter(lv => s[lv] > 0).map(lv => (
                <div key={lv} style={{ width: `${(s[lv] / risks.length) * 100}%`, background: LEVEL_COLOR[lv] }} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* ตารางความเสี่ยง 5×5 */}
      <div className="mb-5" style={{ border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between px-4 py-2.5"
          style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            ตารางความเสี่ยง 4 × 4 — {showResidual ? 'หลังจัดการ' : 'ก่อนจัดการ'}
          </p>
          <button onClick={() => setShowResidual(v => !v)}
            className="px-3 py-1 text-[11px] font-semibold"
            style={{ border: '1px solid var(--border-mid)', color: 'var(--text-muted)' }}>
            สลับดู{showResidual ? 'ก่อนจัดการ' : 'หลังจัดการ'}
          </button>
        </div>

        <div style={{ padding: '16px 20px', overflowX: 'auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '132px repeat(4, 1fr)', gap: '2px', minWidth: '520px' }}>
            <div />
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="text-center text-[10px] font-bold pb-1.5" style={{ color: 'var(--text-muted)' }}>
                {i} {I_LABEL[i]}
              </div>
            ))}
            {[4, 3, 2, 1].map(L => (
              <>
                <div key={`l${L}`} className="text-right text-[10px] font-bold pr-2 flex items-center justify-end"
                  style={{ color: 'var(--text-muted)' }}>
                  {L} {L_LABEL[L]}
                </div>
                {[1, 2, 3, 4].map(I => {
                  const list = matrix[`${L}-${I}`] ?? []
                  const lv = levelOf(L * I)
                  return (
                    <div key={`${L}-${I}`}
                      title={list.map(r => `${r.id} ${r.asset}`).join('\n')}
                      style={{
                        background: list.length ? LEVEL_COLOR[lv] : 'var(--bg-muted)',
                        opacity: list.length ? 1 : 0.35,
                        minHeight: '42px',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#fff', fontSize: '13px', fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                      }}>
                      {list.length || ''}
                    </div>
                  )
                })}
              </>
            ))}
          </div>
          <p className="text-[10px] mt-2.5" style={{ color: 'var(--text-faint)' }}>
            แกนตั้ง = โอกาสเกิด (ความถี่) · แกนนอน = ผลกระทบ · ตัวเลขในช่อง = จำนวนความเสี่ยง ·
            เกณฑ์ระดับของบริษัท H 7–16 · M 3–6 · L 1–2
          </p>
        </div>
      </div>

      {/* ตัวกรอง */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <select value={levelFilter} onChange={e => setLevelFilter(e.target.value)} className="sw-input"
          style={{ width: 'auto', padding: '6px 10px', fontSize: '11px' }}>
          <option value="">ทุกระดับ ({risks.length})</option>
          {LEVELS.map(l =>
            <option key={l} value={l}>{LEVEL_LABEL[l]} ({stats.inh[l]})</option>)}
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="sw-input"
          style={{ width: 'auto', padding: '6px 10px', fontSize: '11px' }}>
          <option value="">ทุกสถานะ</option>
          {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]} ({stats.st[s]})</option>)}
        </select>
        {(levelFilter || statusFilter) && (
          <button onClick={() => { setLevelFilter(''); setStatusFilter('') }}
            className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>ล้างตัวกรอง</button>
        )}
        <button onClick={exportCsv} className="ml-auto px-3 py-1.5 text-[11px] font-semibold"
          style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
          ส่งออกทะเบียนความเสี่ยง
        </button>
      </div>

      {error && <div className="sw-alert sw-alert-danger mb-4 text-[12px]">{error}</div>}

      {/* รายการความเสี่ยง */}
      <div style={{ borderTop: '1px solid var(--border)' }}>
        {[...shown].sort((a, b) => score(b) - score(a)).map(r => {
          const c = cur(r)
          const s = score(r), rs = rScore(r)
          const isOpen = open === r.id
          return (
            <div key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
              <button onClick={() => isOpen ? setOpen(null) : openRisk(r)}
                className="w-full text-left"
                style={{
                  display: 'grid', gridTemplateColumns: '58px 1fr 96px 96px 128px',
                  gap: '10px', padding: '11px 14px', alignItems: 'center',
                  borderLeft: `3px solid ${LEVEL_COLOR[levelOf(s)]}`,
                  background: isOpen ? 'var(--bg-subtle)' : 'var(--bg)',
                }}>
                <span className="text-[11px] font-mono font-bold" style={{ color: 'var(--text)' }}>{r.id}</span>
                <span>
                  <span className="block text-[13px] font-semibold" style={{ color: 'var(--text)', lineHeight: 1.4 }}>
                    {r.threat}
                  </span>
                  <span className="block text-[10.5px] mt-0.5" style={{ color: 'var(--text-faint)' }}>
                    {r.asset}
                    {!c.saved && ' · ค่าประเมินตั้งต้น'}
                  </span>
                </span>
                <span className="text-[11px] font-bold text-center" style={{ color: LEVEL_COLOR[levelOf(s)] }}>
                  {c.likelihood}×{c.impact}={s}
                </span>
                <span className="text-[11px] text-center" style={{ color: LEVEL_COLOR[levelOf(rs)] }}>
                  → {rs}
                </span>
                <span className="text-[10.5px] font-bold text-right" style={{ color: STATUS_COLOR[c.status] }}>
                  {STATUS_LABEL[c.status]}
                </span>
              </button>

              {isOpen && openRiskObj && (
                <div className="px-5 pb-5 pt-2" style={{ background: 'var(--bg-subtle)' }}>

                  <div className="grid grid-cols-2 gap-x-8 gap-y-3 mb-4 text-[12px]">
                    {([
                      ['ทรัพย์สินสารสนเทศ', r.asset],
                      ['ภัยคุกคาม', r.threat],
                      ['ช่องโหว่', r.vulnerability],
                      ['มาตรการ Annex A ที่เลือกใช้', r.controls.join(' · ')],
                      ['หน้าที่ตามกฎหมาย PDPA', r.pdpa],
                      ['ประกาศ คคส. พ.ศ. 2565', r.t0028],
                    ] as [string, string][]).map(([k, v]) => (
                      <div key={k}>
                        <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>{k}</p>
                        <p style={{ color: 'var(--text)', lineHeight: 1.55 }}>{v}</p>
                      </div>
                    ))}
                  </div>

                  {/* ประเมินความเสี่ยง */}
                  <div className="grid grid-cols-2 gap-6 mb-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
                        ก่อนจัดการ
                      </p>
                      <Scale label="โอกาสเกิด" value={f.likelihood} hint={L_LABEL} onChange={v => setF({ ...f, likelihood: v })} />
                      <Scale label="ผลกระทบ" value={f.impact} hint={I_LABEL} onChange={v => setF({ ...f, impact: v })} />
                      <p className="text-[12px] mt-1.5" style={{ color: LEVEL_COLOR[levelOf(f.likelihood * f.impact)], fontWeight: 700 }}>
                        คะแนน {f.likelihood * f.impact} · {LEVEL_LABEL[levelOf(f.likelihood * f.impact)]}
                      </p>
                      <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)', lineHeight: 1.5 }}>
                        {LEVEL_ACTION[levelOf(f.likelihood * f.impact)]}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
                        หลังจัดการ (ความเสี่ยงคงเหลือ)
                      </p>
                      <Scale label="โอกาสเกิด" value={f.residualLikelihood} hint={L_LABEL} onChange={v => setF({ ...f, residualLikelihood: v })} />
                      <Scale label="ผลกระทบ" value={f.residualImpact} hint={I_LABEL} onChange={v => setF({ ...f, residualImpact: v })} />
                      <p className="text-[12px] mt-1.5" style={{ color: LEVEL_COLOR[levelOf(f.residualLikelihood * f.residualImpact)], fontWeight: 700 }}>
                        คะแนน {f.residualLikelihood * f.residualImpact} · {LEVEL_LABEL[levelOf(f.residualLikelihood * f.residualImpact)]}
                      </p>
                      <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)', lineHeight: 1.5 }}>
                        {LEVEL_ACTION[levelOf(f.residualLikelihood * f.residualImpact)]}
                      </p>
                    </div>
                  </div>

                  <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                    วิธีจัดการความเสี่ยง
                  </p>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {TREATMENTS.map(t => (
                      <button key={t} onClick={() => setF({ ...f, treatment: t })}
                        className="px-3 py-1.5 text-[11px] font-semibold"
                        style={{
                          border: '1px solid var(--border-mid)',
                          background: f.treatment === t ? 'var(--text)' : 'var(--bg)',
                          color: f.treatment === t ? 'var(--bg)' : 'var(--text-muted)',
                        }}>
                        {TREATMENT_LABEL[t]}
                      </button>
                    ))}
                  </div>

                  <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                    แผนจัดการความเสี่ยง
                  </p>
                  <textarea value={f.plan} onChange={e => setF({ ...f, plan: e.target.value })} rows={3}
                    className="sw-input mb-3" style={{ fontSize: '12px', resize: 'vertical' }} />

                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                        เจ้าของความเสี่ยง
                      </p>
                      <input value={f.owner} onChange={e => setF({ ...f, owner: e.target.value })}
                        className="sw-input" style={{ fontSize: '12px' }} />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                        กำหนดแล้วเสร็จ
                      </p>
                      <input value={f.dueDate} onChange={e => setF({ ...f, dueDate: e.target.value })}
                        className="sw-input" style={{ fontSize: '12px' }} />
                    </div>
                  </div>

                  <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                    สถานะ
                  </p>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {STATUSES.map(s2 => (
                      <button key={s2} onClick={() => setF({ ...f, status: s2 })}
                        className="px-3 py-1.5 text-[11px] font-semibold"
                        style={{
                          border: `1px solid ${STATUS_COLOR[s2]}`,
                          background: f.status === s2 ? STATUS_COLOR[s2] : 'var(--bg)',
                          color: f.status === s2 ? '#fff' : STATUS_COLOR[s2],
                        }}>
                        {STATUS_LABEL[s2]}
                      </button>
                    ))}
                  </div>

                  {f.status === 'accepted' && (
                    <div className="sw-alert sw-alert-info text-[11px] mb-3">
                      การยอมรับความเสี่ยงคงเหลือต้องกระทำโดยเจ้าของความเสี่ยงตามข้อ 6.1.3
                      ระบบจะบันทึกชื่อผู้กดและเวลาไว้เป็นหลักฐาน
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button onClick={() => save(r.id)} disabled={saving}
                      className="px-4 py-2 text-[12px] font-bold disabled:opacity-40"
                      style={{ background: 'var(--text)', color: 'var(--bg)' }}>
                      {saving ? 'กำลังบันทึก…' : 'บันทึก'}
                    </button>
                    <button onClick={() => setOpen(null)} className="ml-auto text-[11px]" style={{ color: 'var(--text-faint)' }}>
                      ปิด
                    </button>
                  </div>

                  {records[r.id] && (
                    <p className="text-[10px] mt-3" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                      บันทึกล่าสุดโดย {records[r.id].by} · {new Date(records[r.id].at).toLocaleString('th-TH')}
                      {records[r.id].acceptedAt && (
                        <> · ยอมรับความเสี่ยงคงเหลือโดย {records[r.id].acceptedBy} เมื่อ {new Date(records[r.id].acceptedAt!).toLocaleString('th-TH')}</>
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="sw-alert sw-alert-info text-[11px] mt-5">
        ค่าประเมินตั้งต้นมาจากการวิเคราะห์ระบบและช่องว่างที่พบใน SoA ยังไม่ผ่านการยืนยันของเจ้าของความเสี่ยง
        DPO และเจ้าของความเสี่ยงต้องทบทวนทีละรายการ และอนุมัติความเสี่ยงคงเหลือตามข้อ 6.1.3 ·
        ทบทวนทะเบียนนี้ตามรอบและเมื่อมีการเปลี่ยนแปลงสำคัญ ตามข้อ 8.2 และข้อ 5 ของประกาศ คคส. พ.ศ. 2565 ·
        ต้องประเมินทั้งก่อนและหลังดำเนินการตามแผนจัดการ เพื่อให้ทราบว่าแผนมีประสิทธิผลเพียงใด ตามที่เกณฑ์ของบริษัทกำหนด
      </div>
    </div>
  )
}

/** ตัวเลือกคะแนน 1 ถึง 4 ตามเกณฑ์ของบริษัท */
function Scale({ label, value, hint, onChange }: { label: string; value: number; hint: string[]; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-2 mb-1.5">
      <span className="text-[11px]" style={{ color: 'var(--text-muted)', minWidth: '62px' }}>{label}</span>
      {[1, 2, 3, 4].map(n => (
        <button key={n} onClick={() => onChange(n)}
          style={{
            width: '26px', height: '26px', fontSize: '11px', fontWeight: 700,
            border: '1px solid var(--border-mid)',
            background: value === n ? 'var(--text)' : 'var(--bg)',
            color: value === n ? 'var(--bg)' : 'var(--text-muted)',
          }}>
          {n}
        </button>
      ))}
      <span className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{hint[value]}</span>
    </div>
  )
}
