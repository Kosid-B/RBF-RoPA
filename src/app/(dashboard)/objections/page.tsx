'use client'

import { useEffect, useMemo, useState } from 'react'

const STATUSES = ['suspended', 'overridden', 'upheld', 'withdrawn'] as const
type Status = typeof STATUSES[number]

const STATUS_LABEL: Record<Status, string> = {
  suspended:  'ระงับระหว่างพิจารณา',
  overridden: 'ยกคำคัดค้าน',
  upheld:     'รับคำคัดค้าน — ยุติการประมวลผล',
  withdrawn:  'ถอนคำคัดค้าน',
}
const STATUS_COLOR: Record<Status, string> = {
  suspended: '#92400e', overridden: '#1d4ed8', upheld: '#166534', withdrawn: 'var(--text-faint)',
}

interface Obj {
  id: string; activityId: string; activityName: string; dept: string
  subjectHash: string; contactNote: string; reason: string
  status: Status; createdAt: string; grounds: string
  decidedBy: string; decidedAt: string | null
}

/** ม.32 กำหนดให้แจ้งผลการพิจารณาภายใน 30 วันนับแต่ได้รับคำขอ */
function daysLeft(createdAt: string): number {
  return Math.ceil((new Date(createdAt).getTime() + 30 * 86400000 - Date.now()) / 86400000)
}

export default function ObjectionsPage() {
  const [rows, setRows] = useState<Obj[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<string>('suspended')
  const [open, setOpen] = useState<string | null>(null)
  const [grounds, setGrounds] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch('/api/objections')
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d })
      .then(d => { setRows(d.objections ?? []); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUSES.map(s => [s, 0])) as Record<Status, number>
    rows.forEach(r => c[r.status]++)
    return c
  }, [rows])

  const shown = useMemo(
    () => rows.filter(r => !filter || r.status === filter)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [rows, filter])

  async function decide(id: string, status: Status) {
    setSaving(true); setError('')
    const res = await fetch('/api/objections', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, grounds }),
    })
    const d = await res.json()
    setSaving(false)
    if (!res.ok) { setError(d.error ?? 'บันทึกไม่สำเร็จ'); return }
    setRows(p => p.map(r => (r.id === id ? d.record : r)))
    setOpen(null); setGrounds('')
  }

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>
  if (error && !rows.length) return <div className="p-6"><div className="sw-alert sw-alert-danger">{error}</div></div>

  return (
    <div className="p-6 max-w-4xl">
      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        มาตรา 32 · สิทธิคัดค้าน
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        คำคัดค้านการประมวลผล
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
        เมื่อได้รับคำคัดค้าน ระบบระงับการประมวลผลกิจกรรมนั้นทันที
        จะกลับมาประมวลผลต่อได้เฉพาะเมื่อพิสูจน์ได้ว่ามีเหตุอันชอบด้วยกฎหมายที่สำคัญยิ่งกว่าสิทธิของเจ้าของข้อมูล
        และต้องแจ้งผลกลับภายใน 30 วัน
      </p>

      <div className="grid grid-cols-4 mb-5" style={{ gap: '1px', background: 'var(--border)', border: '1px solid var(--border)' }}>
        {STATUSES.map(s => (
          <button key={s} onClick={() => setFilter(filter === s ? '' : s)}
            style={{ background: filter === s ? 'var(--bg-subtle)' : 'var(--bg)', padding: '12px 14px', textAlign: 'left' }}>
            <p className="text-[20px] font-bold" style={{ color: STATUS_COLOR[s], fontVariantNumeric: 'tabular-nums' }}>
              {counts[s]}
            </p>
            <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)', lineHeight: 1.4 }}>{STATUS_LABEL[s]}</p>
          </button>
        ))}
      </div>

      {error && <div className="sw-alert sw-alert-danger mb-4 text-[12px]">{error}</div>}

      {!shown.length && (
        <p className="py-10 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>
          ไม่มีคำคัดค้านในหมวดนี้
        </p>
      )}

      <div style={{ borderTop: shown.length ? '1px solid var(--border)' : 'none' }}>
        {shown.map(r => {
          const left = daysLeft(r.createdAt)
          const isOpen = open === r.id
          return (
            <div key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
              <button onClick={() => { setOpen(isOpen ? null : r.id); setGrounds(r.grounds) }}
                className="w-full text-left px-4 py-3"
                style={{ borderLeft: `3px solid ${STATUS_COLOR[r.status]}`, background: isOpen ? 'var(--bg-subtle)' : 'var(--bg)' }}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>{r.activityName}</span>
                  <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text-faint)' }}>{r.activityId}</span>
                </div>
                <p className="text-[10.5px] mt-1" style={{ color: 'var(--text-faint)' }}>
                  {r.dept} · ยื่นเมื่อ {new Date(r.createdAt).toLocaleDateString('th-TH')} ·{' '}
                  <span style={{ color: r.status === 'suspended' && left <= 7 ? '#cc1e1e' : 'var(--text-faint)', fontWeight: left <= 7 ? 700 : 400 }}>
                    {r.status === 'suspended'
                      ? (left >= 0 ? `เหลือ ${left} วันก่อนครบกำหนดแจ้งผล` : `เกินกำหนดแจ้งผลมาแล้ว ${-left} วัน`)
                      : STATUS_LABEL[r.status]}
                  </span>
                </p>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-1" style={{ background: 'var(--bg-subtle)' }}>
                  <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                    เหตุผลของเจ้าของข้อมูล
                  </p>
                  <p className="text-[12.5px] mb-3" style={{ color: 'var(--text)', lineHeight: 1.7 }}>{r.reason}</p>

                  <div className="grid grid-cols-2 gap-4 mb-3 text-[11.5px]">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                        ช่องทางติดต่อกลับ
                      </p>
                      <p style={{ color: 'var(--text)' }}>
                        {r.contactNote || 'เจ้าของข้อมูลไม่อนุญาตให้เก็บ — ติดต่อกลับไม่ได้'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                        เลขที่คำคัดค้าน
                      </p>
                      <p className="font-mono" style={{ color: 'var(--text)' }}>{r.id}</p>
                    </div>
                  </div>

                  {r.status === 'suspended' ? (
                    <>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                        เหตุอันชอบด้วยกฎหมายที่สำคัญยิ่งกว่า (บังคับเมื่อยกคำคัดค้าน)
                      </p>
                      <textarea value={grounds} onChange={e => setGrounds(e.target.value)} rows={3}
                        placeholder="อธิบายว่าเหตุใดประโยชน์ของบริษัทจึงสำคัญยิ่งกว่าสิทธิของเจ้าของข้อมูลในกรณีนี้ อย่างน้อย 20 ตัวอักษร"
                        className="sw-input mb-3" style={{ fontSize: '12px', resize: 'vertical' }} />
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => decide(r.id, 'upheld')} disabled={saving}
                          className="px-3.5 py-2 text-[11.5px] font-bold disabled:opacity-40"
                          style={{ background: '#166534', color: '#fff' }}>
                          รับคำคัดค้าน — ยุติการประมวลผล
                        </button>
                        <button onClick={() => decide(r.id, 'overridden')} disabled={saving || grounds.trim().length < 20}
                          className="px-3.5 py-2 text-[11.5px] font-bold disabled:opacity-30"
                          style={{ border: '1px solid #1d4ed8', color: '#1d4ed8' }}>
                          ยกคำคัดค้าน — ประมวลผลต่อ
                        </button>
                        <button onClick={() => decide(r.id, 'withdrawn')} disabled={saving}
                          className="px-3 py-2 text-[11px] ml-auto"
                          style={{ color: 'var(--text-faint)' }}>
                          เจ้าของข้อมูลถอนคำคัดค้าน
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="text-[11.5px]" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
                      <p style={{ color: STATUS_COLOR[r.status], fontWeight: 700 }}>{STATUS_LABEL[r.status]}</p>
                      {r.grounds && <p className="mt-1">เหตุผล: {r.grounds}</p>}
                      <p className="mt-1">
                        ตัดสินโดย {r.decidedBy}
                        {r.decidedAt && ` · ${new Date(r.decidedAt).toLocaleString('th-TH')}`}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="sw-alert sw-alert-info text-[11px] mt-6">
        ระบบเก็บเพียงค่าที่คำนวณจากอีเมลหรือเบอร์โทรของผู้ยื่นแบบทางเดียว เพื่อกันการยื่นซ้ำ
        ช่องทางติดต่อกลับจะถูกเก็บเฉพาะเมื่อเจ้าของข้อมูลอนุญาตเท่านั้น ตามหลักเก็บเท่าที่จำเป็น ม.22 ·
        การตัดสินทุกครั้งบันทึกใน Audit Trail
      </div>
    </div>
  )
}
