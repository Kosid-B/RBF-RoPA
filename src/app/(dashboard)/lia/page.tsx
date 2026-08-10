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
interface Record_ {
  id: string; stage: Stage; safeguards: string[]
  objectionChannel: string; note: string; by: string; at: string; reviewDue: string
}

export default function LiaPage() {
  const [items, setItems] = useState<Item[]>([])
  const [records, setRecords] = useState<Record<string, Record_>>({})
  const [canEdit, setCanEdit] = useState(false)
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

  useEffect(() => {
    fetch('/api/lia')
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d })
      .then(d => { setItems(d.items); setRecords(d.records ?? {}); setCanEdit(d.canEdit); setLoading(false) })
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

  const openItem = items.find(i => i.id === open)

  function startEdit(id: string) {
    const r = records[id]
    setOpen(id)
    setSafeguards(r?.safeguards ?? [])
    setChannel(r?.objectionChannel ?? '')
    setNote(r?.note ?? '')
    setReviewDue(r?.reviewDue ?? '')
    setError('')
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
                  placeholder="เช่น แจ้ง DPO ทางอีเมล support@b-tctraining.com หรือแบบฟอร์มในระบบ"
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
