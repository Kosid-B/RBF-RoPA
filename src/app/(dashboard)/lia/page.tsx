'use client'

import { useEffect, useMemo, useState } from 'react'

const STAGES = ['backlog', 'mapping', 'safeguard', 'review', 'active'] as const
type Stage = typeof STAGES[number]

const STAGE_LABEL: Record<Stage, string> = {
  backlog:   'รอดำเนินการ',
  mapping:   'วัตถุประสงค์ + ความจำเป็น',
  safeguard: 'มาตรการคุ้มครอง',
  review:    'DPO ตรวจสอบ',
  active:    'อนุมัติแล้ว',
}
const STAGE_HINT: Record<Stage, string> = {
  backlog:   'ยังไม่มีเอกสารรองรับการใช้ฐาน ม.24(5)',
  mapping:   'ระบุประโยชน์ที่อ้าง และพิสูจน์ว่าไม่มีวิธีอื่นที่กระทบน้อยกว่า',
  safeguard: 'กำหนดมาตรการลดผลกระทบและช่องทางคัดค้าน ม.32',
  review:    'DPO ตรวจความครบถ้วนของการทดสอบสามขั้น',
  active:    'ใช้ฐาน ม.24(5) ได้ ทบทวนใหม่ทุกปี',
}
const STAGE_COLOR: Record<Stage, string> = {
  backlog:   'var(--accent)',
  mapping:   '#92400e',
  safeguard: '#1d4ed8',
  review:    '#6b21a8',
  active:    '#166534',
}

/** มาตรการคุ้มครองมาตรฐาน — เลือกจากรายการเพื่อให้บันทึกสม่ำเสมอทั้งองค์กร */
const SAFEGUARD_OPTIONS = [
  'จำกัดสิทธิเข้าถึงตามบทบาท (RBAC)',
  'เข้ารหัสข้อมูลขณะจัดเก็บ',
  'เข้ารหัสข้อมูลขณะรับส่ง',
  'ทำข้อมูลให้เป็นนามแฝง (Pseudonymisation)',
  'เก็บเท่าที่จำเป็นตาม ม.22',
  'กำหนดระยะเวลาเก็บและลบอัตโนมัติ',
  'แจ้งเจ้าของข้อมูลล่วงหน้าตาม ม.23',
  'บันทึกการเข้าถึงย้อนหลังได้ (Audit Trail)',
  'มีข้อตกลงประมวลผลข้อมูลกับผู้ประมวลผล (DPA)',
  'จำกัดการเข้าถึงเฉพาะแผนกเจ้าของกิจกรรม',
]

interface Item {
  id: string; dept: string; activity: string; purpose: string
  dataSubject: string; dataTypes: string; recipients: string
  retention: string; securityMeasures: string
  sensitive: boolean; sensitiveType: string
}
interface Assessment {
  statedPurpose: string
  purposeAlignment: 'aligned' | 'partial' | 'mismatch'
  purposeFinding: string
  recommendedBasis: string; basisReason: string; currentBasis: string
  liaRequired: boolean; sensitiveFlag: boolean
  purposeCategory: string
  purposeTest: string; lessIntrusiveOption: string; necessityTest: string; balancingTest: string
  balancingOutcome: 'pass' | 'conditional' | 'fail'
  prohibitedPattern?: boolean
  safeguards: string[]; objectionChannel: string
  dataMinimisation: string; warnings: string[]; summary: string
  by: string; at: string; model: string
}
interface Record_ {
  id: string; stage: Stage; safeguards: string[]
  objectionChannel: string; note: string; by: string; at: string; reviewDue: string
  assessment?: Assessment
}

const ALIGN_LABEL: Record<Assessment['purposeAlignment'], string> = {
  aligned:  'วัตถุประสงค์สอดคล้องกับกิจกรรมและประเภทข้อมูล',
  partial:  'สอดคล้องบางส่วน — ต้องปรับถ้อยคำหรือลดข้อมูลที่เก็บ',
  mismatch: 'ไม่สอดคล้อง — เสี่ยงใช้นอกวัตถุประสงค์ตาม ม.21',
}
const ALIGN_COLOR: Record<Assessment['purposeAlignment'], string> = {
  aligned: '#166534', partial: '#92400e', mismatch: '#cc1e1e',
}
const CATEGORY_LABEL: Record<string, string> = {
  security:      'ความมั่นคงปลอดภัยของเครือข่ายและสารสนเทศ',
  internal_admin:'การบริหารจัดการภายในองค์กร',
  contract_debt: 'การติดตามหนี้ตามสัญญาที่มีผลบังคับ',
  asset_protect: 'การปกป้องทรัพย์สินและข้อมูลลับขององค์กร',
  due_diligence: 'การตรวจสอบคู่ค้าผ่านช่องทางที่ได้รับอนุญาต',
  other:         'อื่น ๆ — ไม่เข้าหมวดที่มีแนวคำวินิจฉัยรองรับ',
}

/** LIA ที่อนุมัติแล้วต้องทบทวนตามสถานะเทคโนโลยีที่เปลี่ยนไป อย่างน้อยปีละครั้ง */
const REVIEW_INTERVAL_DAYS = 365
function reviewOverdue(r?: Record_): boolean {
  if (!r || r.stage !== 'active') return false
  const stamp = r.assessment?.at ?? r.at
  if (!stamp) return true
  const days = (Date.now() - new Date(stamp).getTime()) / 86400000
  return days > REVIEW_INTERVAL_DAYS
}

const OUTCOME_LABEL: Record<Assessment['balancingOutcome'], string> = {
  pass:        'ผ่านการชั่งน้ำหนัก',
  conditional: 'ผ่านโดยมีเงื่อนไข — ต้องติดตั้งมาตรการเพิ่ม',
  fail:        'ไม่ผ่าน — ต้องเปลี่ยนฐานหรือยุติกิจกรรม',
}
const OUTCOME_COLOR: Record<Assessment['balancingOutcome'], string> = {
  pass: '#166534', conditional: '#92400e', fail: '#cc1e1e',
}

export default function LiaPage() {
  const [items, setItems] = useState<Item[]>([])
  const [records, setRecords] = useState<Record<string, Record_>>({})
  const [canEdit, setCanEdit] = useState(false)
  const [blocked, setBlocked] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dept, setDept] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // ฟอร์มของรายการที่เปิดอยู่
  const [safeguards, setSafeguards] = useState<string[]>([])
  const [channel, setChannel] = useState('')
  const [note, setNote] = useState('')
  const [reviewDue, setReviewDue] = useState('')

  // การประเมินด้วย AI — วัตถุประสงค์ที่ผู้ใช้กำหนดเป็นตัวตั้งของการพิจารณาฐาน
  const [purpose, setPurpose] = useState('')
  const [assessing, setAssessing] = useState(false)
  const [assessment, setAssessment] = useState<Assessment | null>(null)

  useEffect(() => {
    fetch('/api/lia')
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d })
      .then(d => {
        setItems(d.items); setRecords(d.records ?? {})
        setBlocked(d.blocked ?? {}); setCanEdit(d.canEdit); setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const depts = useMemo(
    () => [...new Set(items.map(i => i.dept))].sort((a, b) => a.localeCompare(b, 'th')), [items])

  const stageOf = (id: string): Stage => records[id]?.stage ?? 'backlog'
  const shown = useMemo(() => items.filter(i => !dept || i.dept === dept), [items, dept])
  const counts = useMemo(() => {
    const c = Object.fromEntries(STAGES.map(s => [s, 0])) as Record<Stage, number>
    shown.forEach(i => c[stageOf(i.id)]++)
    return c
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, records])

  const overdueCount = useMemo(
    () => shown.filter(i => reviewOverdue(records[i.id])).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shown, records])

  const openItem = items.find(i => i.id === open)

  function startEdit(id: string) {
    const r = records[id]
    setOpen(id)
    setSafeguards(r?.safeguards ?? [])
    setChannel(r?.objectionChannel ?? '')
    setNote(r?.note ?? '')
    setReviewDue(r?.reviewDue ?? '')
    setAssessment(r?.assessment ?? null)
    setPurpose(r?.assessment?.statedPurpose ?? items.find(i => i.id === id)?.purpose ?? '')
    setError('')
  }

  /** สั่ง AI ประเมินฐานกฎหมายและการทดสอบสามขั้น โดยอ้างอิงข้อมูลจาก RoPA */
  async function runAssess() {
    if (!open) return
    setAssessing(true); setError('')
    try {
      const res = await fetch('/api/agent/lia-assess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: open, purpose }),
      })
      const d = await res.json()
      if (!res.ok) { setError(d.error ?? 'ประเมินไม่สำเร็จ'); return }
      setAssessment(d.assessment)
      setRecords(p => ({ ...p, [open]: d.stored ?? p[open] }))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setAssessing(false)
    }
  }

  /** นำมาตรการที่ AI เสนอมาเติมในฟอร์ม โดยไม่ลบสิ่งที่ DPO เลือกไว้แล้ว */
  function applySuggestion() {
    if (!assessment) return
    setSafeguards(p => [...new Set([...p, ...assessment.safeguards])])
    if (!channel.trim()) setChannel(assessment.objectionChannel)
    if (!note.trim()) setNote(assessment.summary)
  }

  async function save(stage: Stage) {
    if (!open) return
    setSaving(true); setError('')
    const res = await fetch('/api/lia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: open, stage, safeguards, objectionChannel: channel, note, reviewDue }),
    })
    const d = await res.json()
    setSaving(false)
    if (!res.ok) { setError(d.error ?? 'บันทึกไม่สำเร็จ'); return }
    setRecords(p => ({ ...p, [open]: d.record }))
    setOpen(null)
  }

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>
  if (error && !items.length) return <div className="p-6"><div className="sw-alert sw-alert-danger">{error}</div></div>

  return (
    <div className="p-6 max-w-6xl">

      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        มาตรา 24(5) · Legitimate Interest Assessment
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        ทะเบียนการประเมินประโยชน์โดยชอบ
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)' }}>
        กิจกรรมที่ใช้ฐาน ม.24(5) ต้องมีเอกสาร LIA ครบทั้งสามขั้นก่อนถือว่าใช้ฐานนี้ได้โดยชอบ
        {!canEdit && ' — บัญชีของคุณมีสิทธิ์ดูอย่างเดียว'}
      </p>

      {/* Progress */}
      <div className="flex mb-1 h-1.5 overflow-hidden" style={{ background: 'var(--bg-muted)' }}>
        {STAGES.map(s => counts[s] > 0 && (
          <div key={s} style={{ width: `${(counts[s] / shown.length) * 100}%`, background: STAGE_COLOR[s] }} />
        ))}
      </div>
      <p className="text-[11px] mb-5" style={{ color: 'var(--text-faint)' }}>
        อนุมัติแล้ว <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: STAGE_COLOR.active }}>{counts.active}</span>
        {' '}จาก <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: 'var(--text)' }}>{shown.length}</span> กิจกรรม
      </p>

      <div className="flex items-center gap-2 mb-4">
        <select value={dept} onChange={e => setDept(e.target.value)} className="sw-input"
          style={{ width: 'auto', padding: '6px 10px', fontSize: '11px' }}>
          <option value="">ทุกแผนก ({items.length})</option>
          {depts.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>

      {Object.keys(blocked).length > 0 && (
        <div className="sw-alert sw-alert-danger mb-4 text-[12px]">
          มี {Object.keys(blocked).length} กิจกรรมที่ถูกระงับการประมวลผลจากคำคัดค้านตาม ม.32
          ต้องตัดสินที่หน้าคำคัดค้านก่อน จึงจะอนุมัติให้ใช้ฐาน ม.24(5) ต่อได้
        </div>
      )}

      {overdueCount > 0 && (
        <div className="sw-alert sw-alert-warn mb-4 text-[12px]">
          มี {overdueCount} กิจกรรมที่อนุมัติไว้เกินหนึ่งปีแล้วยังไม่ได้ทบทวน —
          LIA ต้องทบทวนใหม่ตามสถานะเทคโนโลยีที่เปลี่ยนไป และเมื่อกิจกรรมเปลี่ยนแปลงอย่างมีนัยสำคัญ
        </div>
      )}

      {error && <div className="sw-alert sw-alert-danger mb-4 text-[12px]">{error}</div>}

      {/* Kanban */}
      <div className="grid grid-cols-5" style={{ gap: '1px', background: 'var(--border)', border: '1px solid var(--border)' }}>
        {STAGES.map(s => (
          <div key={s} style={{ background: 'var(--bg)', minHeight: '340px' }}>

            <div className="px-3 py-2.5" style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
              <div className="flex items-baseline justify-between mb-1">
                <span className="text-[11px] font-bold" style={{ color: STAGE_COLOR[s] }}>{STAGE_LABEL[s]}</span>
                <span className="text-[13px] font-bold" style={{ color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>
                  {counts[s]}
                </span>
              </div>
              <p className="text-[9.5px]" style={{ color: 'var(--text-faint)', lineHeight: 1.4 }}>{STAGE_HINT[s]}</p>
            </div>

            <div>
              {shown.filter(i => stageOf(i.id) === s).map(i => (
                <button
                  key={i.id}
                  onClick={() => startEdit(i.id)}
                  className="w-full text-left px-3 py-2.5"
                  style={{
                    borderBottom: '1px solid var(--border)',
                    borderLeft: i.sensitive ? '3px solid var(--accent)' : '3px solid transparent',
                  }}
                >
                  <p className="text-[9px] font-mono mb-0.5" style={{ color: 'var(--text-faint)' }}>{i.id}</p>
                  <p className="text-[11.5px] font-semibold" style={{ color: 'var(--text)', lineHeight: 1.35 }}>
                    {i.activity}
                  </p>
                  <p className="text-[9.5px] mt-1" style={{ color: 'var(--text-faint)' }}>{i.dept}</p>
                  {blocked[i.id] && (
                    <p className="text-[9.5px] font-bold mt-1" style={{ color: 'var(--accent)' }}>
                      ระงับตาม ม.32 — มีคำคัดค้าน {blocked[i.id]} ราย
                    </p>
                  )}
                  {reviewOverdue(records[i.id]) && (
                    <p className="text-[9.5px] font-bold mt-1" style={{ color: 'var(--accent)' }}>
                      เกินกำหนดทบทวนประจำปี
                    </p>
                  )}
                </button>
              ))}
              {counts[s] === 0 && (
                <p className="px-3 py-6 text-center text-[10px]" style={{ color: 'var(--text-faint)' }}>ว่าง</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Detail panel */}
      {openItem && (
        <div className="mt-6" style={{ border: '1px solid var(--border-mid)' }}>

          <div className="px-5 py-3.5" style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
            <p className="text-[10px] font-mono mb-1" style={{ color: 'var(--text-faint)' }}>
              {openItem.id} · {openItem.dept} · สถานะปัจจุบัน {STAGE_LABEL[stageOf(openItem.id)]}
            </p>
            <p className="text-[15px] font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.02em' }}>
              {openItem.activity}
            </p>
          </div>

          <div className="px-5 py-4 grid grid-cols-2 gap-x-8 gap-y-3 text-[12px]"
            style={{ borderBottom: '1px solid var(--border)' }}>
            {([
              ['วัตถุประสงค์', openItem.purpose],
              ['เจ้าของข้อมูล', openItem.dataSubject || '—'],
              ['ประเภทข้อมูล', openItem.dataTypes || '—'],
              ['ผู้รับข้อมูล', openItem.recipients || '—'],
              ['ระยะเวลาเก็บ', openItem.retention || '—'],
              ['มาตรการที่มีอยู่เดิม', openItem.securityMeasures || '—'],
            ] as [string, string][]).map(([k, v]) => (
              <div key={k}>
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>{k}</p>
                <p style={{ color: 'var(--text)', lineHeight: 1.55 }}>{v}</p>
              </div>
            ))}
          </div>

          {openItem.sensitive && (
            <div className="px-5 pt-4">
              <div className="sw-alert sw-alert-danger text-[11px]">
                กิจกรรมนี้มีข้อมูลอ่อนไหว{openItem.sensitiveType ? ` (${openItem.sensitiveType})` : ''} —
                ฐาน ม.24(5) เพียงลำพังใช้ไม่ได้ ต้องมีฐานตาม ม.26 ประกอบด้วย
              </div>
            </div>
          )}

          {/* ประเมินฐานกฎหมายด้วย AI จากวัตถุประสงค์ที่ผู้ใช้กำหนด */}
          {blocked[openItem.id] && (
            <div className="px-5 pt-4">
              <div className="sw-alert sw-alert-danger text-[11px]">
                กิจกรรมนี้ถูกระงับการประมวลผลตาม ม.32 จากคำคัดค้าน {blocked[openItem.id]} ราย
                การประเมิน LIA ยังทำได้ แต่จะอนุมัติให้ประมวลผลต่อไม่ได้จนกว่าจะตัดสินคำคัดค้าน
              </div>
            </div>
          )}

          <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
            <div className="flex items-baseline justify-between mb-2">
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>
                วัตถุประสงค์การประมวลผลที่ต้องการพิจารณา
              </p>
              <span className="text-[9px] font-mono" style={{ color: 'var(--text-faint)' }}>ม.19 · ม.21 · ม.24 · ม.26</span>
            </div>
            <textarea
              value={purpose}
              onChange={e => setPurpose(e.target.value)}
              disabled={!canEdit}
              rows={2}
              placeholder="ระบุวัตถุประสงค์ที่ต้องการใช้ข้อมูล ระบบจะตรวจว่าฐานกฎหมายที่ควรใช้คือฐานใด และสอดคล้องกับข้อมูลที่เก็บจริงหรือไม่"
              className="sw-input" style={{ fontSize: '12px', resize: 'vertical' }}
            />
            {canEdit && (
              <div className="flex items-center gap-2 mt-2">
                <button
                  onClick={runAssess}
                  disabled={assessing || !purpose.trim()}
                  className="px-3.5 py-1.5 text-[11.5px] font-bold disabled:opacity-40"
                  style={{ background: 'var(--text)', color: 'var(--bg)' }}>
                  {assessing ? 'กำลังประเมิน…' : 'ให้ AI ประเมินฐานกฎหมาย'}
                </button>
                {assessment && (
                  <button onClick={applySuggestion}
                    className="px-3 py-1.5 text-[11px] font-semibold"
                    style={{ border: '1px solid var(--border-mid)', color: 'var(--text-muted)' }}>
                    นำมาตรการที่เสนอมาเติมในฟอร์ม
                  </button>
                )}
                <span className="text-[10px] ml-auto" style={{ color: 'var(--text-faint)' }}>
                  เทียบกับข้อมูลจริงในทะเบียน RoPA
                </span>
              </div>
            )}

            {assessment && (
              <div className="mt-4">
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div style={{ border: '1px solid var(--border)', padding: '10px 12px' }}>
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                      ฐานที่ควรใช้
                    </p>
                    <p className="text-[15px] font-bold" style={{ color: 'var(--text)' }}>
                      {assessment.recommendedBasis}
                      {assessment.currentBasis && assessment.currentBasis !== assessment.recommendedBasis && (
                        <span className="text-[11px] font-normal ml-2" style={{ color: '#cc1e1e' }}>
                          เดิมบันทึกเป็น {assessment.currentBasis}
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
                      {assessment.basisReason}
                    </p>
                  </div>
                  <div style={{ border: '1px solid var(--border)', padding: '10px 12px' }}>
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                      ความสอดคล้องของวัตถุประสงค์
                    </p>
                    <p className="text-[12.5px] font-bold" style={{ color: ALIGN_COLOR[assessment.purposeAlignment] }}>
                      {ALIGN_LABEL[assessment.purposeAlignment]}
                    </p>
                    <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
                      {assessment.purposeFinding}
                    </p>
                  </div>
                </div>

                {!assessment.liaRequired ? (
                  <div className="sw-alert sw-alert-info text-[11px] mb-3">
                    วัตถุประสงค์นี้ควรใช้ฐาน {assessment.recommendedBasis} จึงไม่ต้องจัดทำ LIA
                    เพราะการประเมินประโยชน์โดยชอบด้วยกฎหมายใช้กับฐาน ม.24(5) เท่านั้น
                    หากยืนยันตามนี้ ให้แก้ฐานในทะเบียน RoPA แล้วถอนกิจกรรมออกจากทะเบียน LIA
                  </div>
                ) : (
                  <div className="mb-3" style={{ border: '1px solid var(--border)' }}>
                    <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--text-muted)', background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border)' }}>
                      การทดสอบสามขั้นตาม ม.24(5)
                    </p>
                    {([
                      [`1. ทดสอบวัตถุประสงค์ (Purpose Test) — หมวด: ${CATEGORY_LABEL[assessment.purposeCategory] ?? assessment.purposeCategory}`, assessment.purposeTest],
                      ['2. ทดสอบความจำเป็น (Necessity Test)', assessment.necessityTest],
                      ['วิธีที่กระทบน้อยกว่าซึ่งพิจารณาแล้ว', assessment.lessIntrusiveOption],
                      ['3. ชั่งน้ำหนักกับสิทธิเจ้าของข้อมูล (Balancing Test)', assessment.balancingTest],
                    ] as [string, string][]).map(([k, v]) => (
                      <div key={k} className="px-3 py-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
                        <p className="text-[10.5px] font-bold mb-0.5" style={{ color: 'var(--text)' }}>{k}</p>
                        <p className="text-[11.5px]" style={{ color: 'var(--text-muted)', lineHeight: 1.65 }}>{v}</p>
                      </div>
                    ))}
                    <p className="px-3 py-2 text-[12px] font-bold"
                      style={{ color: OUTCOME_COLOR[assessment.balancingOutcome] }}>
                      ผลการชั่งน้ำหนัก: {OUTCOME_LABEL[assessment.balancingOutcome]}
                    </p>
                  </div>
                )}

                {assessment.prohibitedPattern && (
                  <div className="sw-alert sw-alert-danger text-[11px] mb-3">
                    วัตถุประสงค์นี้เข้าข่ายรูปแบบที่ใช้ฐาน ม.24(5) ไม่ได้ตั้งแต่ต้น
                    ระบบจึงบังคับผลการชั่งน้ำหนักเป็นไม่ผ่าน การเพิ่มมาตรการคุ้มครองไม่ทำให้ใช้ฐานนี้ได้
                    ต้องเปลี่ยนไปใช้ความยินยอมตาม ม.19 หรือยุติกิจกรรม
                  </div>
                )}

                {assessment.purposeCategory === 'other' && !assessment.prohibitedPattern && (
                  <div className="sw-alert sw-alert-warn text-[11px] mb-3">
                    ประโยชน์ที่อ้างไม่เข้าหมวดที่มีแนวคำวินิจฉัยรองรับ DPO ควรทบทวนว่าฐาน ม.24(5) เหมาะสมจริงหรือไม่
                    ก่อนอนุมัติ เพราะภาระการพิสูจน์อยู่ที่ผู้ควบคุมข้อมูล
                  </div>
                )}

                {assessment.sensitiveFlag && (
                  <div className="sw-alert sw-alert-danger text-[11px] mb-3">
                    กิจกรรมนี้เกี่ยวข้องกับข้อมูลอ่อนไหว ฐานตาม ม.24 เพียงลำพังใช้ไม่ได้ ต้องมีฐานตาม ม.26 ประกอบ
                  </div>
                )}

                {assessment.warnings.length > 0 && (
                  <div className="mb-3" style={{ border: '1px solid var(--border)', padding: '10px 12px' }}>
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                      ข้อควรระวัง
                    </p>
                    <ul className="text-[11.5px]" style={{ color: 'var(--text)', lineHeight: 1.7 }}>
                      {assessment.warnings.map((w, i) => <li key={i}>· {w}</li>)}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 mb-2">
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                      มาตรการคุ้มครองที่เสนอ
                    </p>
                    <ul className="text-[11.5px]" style={{ color: 'var(--text)', lineHeight: 1.7 }}>
                      {assessment.safeguards.map((x, i) => <li key={i}>· {x}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                      การเก็บเท่าที่จำเป็น ม.22
                    </p>
                    <p className="text-[11.5px]" style={{ color: 'var(--text)', lineHeight: 1.65 }}>
                      {assessment.dataMinimisation}
                    </p>
                    <p className="text-[9px] font-bold uppercase tracking-wider mt-2.5 mb-1" style={{ color: 'var(--text-faint)' }}>
                      ช่องทางคัดค้าน ม.32 ที่เสนอ
                    </p>
                    <p className="text-[11.5px]" style={{ color: 'var(--text)', lineHeight: 1.65 }}>
                      {assessment.objectionChannel}
                    </p>
                  </div>
                </div>

                <p className="text-[10px] mt-2" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                  ประเมินโดย {assessment.model} · สั่งโดย {assessment.by} · {new Date(assessment.at).toLocaleString('th-TH')} ·
                  ผลนี้เป็นข้อเสนอของระบบ การตัดสินใจเป็นอำนาจของ DPO ตาม ม.41
                </p>
              </div>
            )}
          </div>

          <div className="px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
              มาตรการคุ้มครองที่ติดตั้งจริง (Balancing Test)
            </p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 mb-4">
              {SAFEGUARD_OPTIONS.map(o => (
                <label key={o} className="flex items-start gap-2 text-[11.5px]" style={{ color: 'var(--text)', cursor: canEdit ? 'pointer' : 'default' }}>
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={safeguards.includes(o)}
                    onChange={e => setSafeguards(p => e.target.checked ? [...p, o] : p.filter(x => x !== o))}
                    style={{ marginTop: '2px' }}
                  />
                  {o}
                </label>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 mb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                  ช่องทางใช้สิทธิคัดค้าน ม.32
                </p>
                <input
                  value={channel}
                  onChange={e => setChannel(e.target.value)}
                  disabled={!canEdit}
                  placeholder="เช่น แจ้ง DPO ทางอีเมล dpo@rbsupply.co.th หรือแบบฟอร์มในระบบ"
                  className="sw-input" style={{ fontSize: '12px' }}
                />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                  กำหนดทบทวนครั้งถัดไป
                </p>
                <input
                  value={reviewDue}
                  onChange={e => setReviewDue(e.target.value)}
                  disabled={!canEdit}
                  placeholder="เช่น สิงหาคม 2570"
                  className="sw-input" style={{ fontSize: '12px' }}
                />
              </div>
            </div>

            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              disabled={!canEdit}
              rows={2}
              placeholder="บันทึกผลการทดสอบสามขั้นโดยย่อ"
              className="sw-input mb-4" style={{ fontSize: '12px', resize: 'vertical' }}
            />

            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider mr-1" style={{ color: 'var(--text-faint)' }}>
                  ย้ายไปสถานะ
                </span>
                {STAGES.map(s => (
                  <button
                    key={s}
                    onClick={() => save(s)}
                    disabled={saving || s === stageOf(openItem.id)}
                    className="px-3 py-1.5 text-[11px] font-semibold disabled:opacity-25"
                    style={{
                      border: `1px solid ${STAGE_COLOR[s]}`,
                      color: s === 'active' ? 'var(--bg)' : STAGE_COLOR[s],
                      background: s === 'active' ? STAGE_COLOR[s] : 'var(--bg)',
                    }}
                  >
                    {STAGE_LABEL[s]}
                  </button>
                ))}
                <button onClick={() => setOpen(null)} className="ml-auto text-[11px]" style={{ color: 'var(--text-faint)' }}>
                  ปิด
                </button>
              </div>
            )}

            {records[openItem.id] && (
              <p className="text-[10px] mt-3" style={{ color: 'var(--text-faint)' }}>
                แก้ไขล่าสุดโดย {records[openItem.id].by} · {new Date(records[openItem.id].at).toLocaleString('th-TH')}
              </p>
            )}
          </div>
        </div>
      )}

      <p className="text-[11px] mt-6" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
        การเลื่อนเข้าสถานะอนุมัติทำได้เฉพาะ DPO หรือ Admin และต้องระบุมาตรการคุ้มครองอย่างน้อยหนึ่งข้อ
        พร้อมช่องทางใช้สิทธิคัดค้านตาม ม.32 ทุกการเปลี่ยนสถานะถูกบันทึกใน Audit Trail
      </p>
    </div>
  )
}
