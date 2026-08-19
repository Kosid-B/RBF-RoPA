'use client'

import { useEffect, useMemo, useState } from 'react'

const STATUSES = ['new', 'assessing', 'notified', 'no_risk', 'closed'] as const
type Status = typeof STATUSES[number]

const STATUS_LABEL: Record<Status, string> = {
  new:       'แจ้งเข้ามาใหม่',
  assessing: 'กำลังประเมินความเสี่ยง',
  notified:  'แจ้งสำนักงานแล้ว',
  no_risk:   'ไม่มีความเสี่ยง จึงไม่ต้องแจ้ง',
  closed:    'ปิดเรื่องแล้ว',
}
const STATUS_COLOR: Record<Status, string> = {
  new: '#cc1e1e', assessing: '#92400e', notified: '#1d4ed8',
  no_risk: '#166534', closed: 'var(--text-faint)',
}

interface Incident {
  id: string; reporterHash: string; reporterDept: string
  category: string; description: string; discoveredAt: string
  affectedScope: string; reportedAt: string
  status: Status; riskLevel: '' | 'low' | 'high'
  dpoNote: string; decidedBy: string; decidedAt: string | null
}

/** ม.37(4) ให้แจ้งสำนักงานภายใน 72 ชั่วโมงนับแต่ทราบเหตุ */
const DEADLINE_HOURS = 72
function hoursLeft(reportedAt: string): number {
  return Math.round((new Date(reportedAt).getTime() + DEADLINE_HOURS * 3600_000 - Date.now()) / 3600_000)
}
/** เรื่องที่ยังไม่ตัดสินว่าจะแจ้งหรือไม่ ยังต้องเดินนาฬิกาอยู่ */
const isOpen = (s: Status) => s === 'new' || s === 'assessing'

export default function BreachPage() {
  const [rows, setRows] = useState<Incident[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [risk, setRisk] = useState<'' | 'low' | 'high'>('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch('/api/incidents')
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d })
      .then(d => { setRows(d.incidents ?? []); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const stats = useMemo(() => ({
    open: rows.filter(r => isOpen(r.status)).length,
    urgent: rows.filter(r => isOpen(r.status) && hoursLeft(r.reportedAt) <= 24).length,
    overdue: rows.filter(r => isOpen(r.status) && hoursLeft(r.reportedAt) < 0).length,
    total: rows.length,
  }), [rows])

  async function save(id: string, status: Status) {
    setSaving(true); setError('')
    const r = await fetch('/api/incidents', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, riskLevel: risk, dpoNote: note }),
    })
    const d = await r.json()
    setSaving(false)
    if (!r.ok) { setError(d.error ?? 'บันทึกไม่สำเร็จ'); return }
    setRows(p => p.map(x => (x.id === id ? d.record : x)))
    setOpen(null); setNote(''); setRisk('')
  }

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>
  if (error && !rows.length) return <div className="p-6"><div className="sw-alert sw-alert-danger">{error}</div></div>

  return (
    <div className="p-6 max-w-4xl">
      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        มาตรา 37(4) · ประกาศ คคส. พ.ศ. 2565 ข้อ 5
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        เหตุการรั่วไหลของข้อมูลส่วนบุคคล
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
        พนักงานแจ้งเหตุผ่านหน้าบริการพนักงาน ระบบเริ่มนับ 72 ชั่วโมงตั้งแต่วินาทีที่รับแจ้ง
        เพราะกฎหมายนับจากเวลาที่บริษัททราบเหตุ มิใช่เวลาที่ DPO เปิดอ่าน
      </p>

      <div className="grid grid-cols-4 mb-5" style={{ gap: '1px', background: 'var(--border)', border: '1px solid var(--border)' }}>
        {([
          ['รอดำเนินการ', stats.open, stats.open ? '#cc1e1e' : 'var(--text)'],
          ['เหลือไม่ถึง 24 ชั่วโมง', stats.urgent, '#92400e'],
          ['เลยกำหนดแจ้งแล้ว', stats.overdue, '#cc1e1e'],
          ['เรื่องทั้งหมด', stats.total, 'var(--text)'],
        ] as [string, number, string][]).map(([label, n, color]) => (
          <div key={label} style={{ background: 'var(--bg)', padding: '14px 16px' }}>
            <p className="text-[24px] font-bold" style={{ color, fontVariantNumeric: 'tabular-nums' }}>{n}</p>
            <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)', lineHeight: 1.4 }}>{label}</p>
          </div>
        ))}
      </div>

      {error && <div className="sw-alert sw-alert-danger mb-4 text-[12px]">{error}</div>}

      {!rows.length && (
        <div className="py-14 text-center" style={{ border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
          <p className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>ยังไม่มีการแจ้งเหตุ</p>
          <p className="text-[11.5px] mt-1.5" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
            พนักงานแจ้งเหตุได้ที่หน้าบริการพนักงาน โดยยืนยันด้วยรหัสพนักงาน<br />
            การไม่มีรายการมิได้แปลว่าไม่เคยเกิดเหตุ หากช่องทางนี้ยังไม่ได้ประชาสัมพันธ์ให้พนักงานทราบ
          </p>
        </div>
      )}

      <div style={{ borderTop: rows.length ? '1px solid var(--border)' : 'none' }}>
        {rows.map(r => {
          const left = hoursLeft(r.reportedAt)
          const running = isOpen(r.status)
          const isOpenRow = open === r.id
          return (
            <div key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
              <button onClick={() => { setOpen(isOpenRow ? null : r.id); setNote(r.dpoNote); setRisk(r.riskLevel) }}
                className="w-full text-left px-4 py-3"
                style={{ borderLeft: `3px solid ${STATUS_COLOR[r.status]}`, background: isOpenRow ? 'var(--bg-subtle)' : 'var(--bg)' }}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>{r.category}</span>
                  <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text-faint)' }}>{r.id}</span>
                </div>
                <p className="text-[10.5px] mt-1" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                  {r.reporterDept} · รับแจ้ง {new Date(r.reportedAt).toLocaleString('th-TH')} ·{' '}
                  <span style={{
                    color: running ? (left < 0 ? '#cc1e1e' : left <= 24 ? '#92400e' : 'var(--text-faint)') : STATUS_COLOR[r.status],
                    fontWeight: running && left <= 24 ? 700 : 400,
                  }}>
                    {running
                      ? (left >= 0 ? `เหลือ ${left} ชั่วโมงก่อนครบกำหนดแจ้งสำนักงาน` : `เลยกำหนดแจ้งมาแล้ว ${-left} ชั่วโมง`)
                      : STATUS_LABEL[r.status]}
                  </span>
                </p>
              </button>

              {isOpenRow && (
                <div className="px-4 pb-4 pt-1" style={{ background: 'var(--bg-subtle)' }}>
                  <div className="grid grid-cols-2 gap-4 mb-3 text-[11.5px]">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>เกิด/พบเมื่อ</p>
                      <p style={{ color: 'var(--text)' }}>{r.discoveredAt}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>ขอบเขตผู้ได้รับผลกระทบ</p>
                      <p style={{ color: 'var(--text)' }}>{r.affectedScope}</p>
                    </div>
                  </div>

                  <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>รายละเอียดจากผู้แจ้ง</p>
                  <p className="text-[12.5px] mb-3" style={{ color: 'var(--text)', lineHeight: 1.75 }}>{r.description}</p>

                  <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                    ผลการประเมินความเสี่ยงต่อสิทธิและเสรีภาพ
                  </p>
                  <div className="flex gap-2 mb-3">
                    {([['high', 'มีความเสี่ยง — ต้องแจ้งสำนักงาน'], ['low', 'ไม่มีความเสี่ยง']] as ['high' | 'low', string][]).map(([v, label]) => (
                      <button key={v} onClick={() => setRisk(v)}
                        className="px-3 py-1.5 text-[11px] font-semibold"
                        style={{
                          border: '1px solid var(--border-mid)',
                          background: risk === v ? 'var(--text)' : 'var(--bg)',
                          color: risk === v ? 'var(--bg)' : 'var(--text-muted)',
                        }}>
                        {label}
                      </button>
                    ))}
                  </div>

                  <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                    บันทึกการประเมินและการดำเนินการ
                  </p>
                  <textarea value={note} onChange={e => setNote(e.target.value)} rows={3}
                    placeholder="สรุปข้อเท็จจริง ผลกระทบต่อเจ้าของข้อมูล มาตรการที่ใช้จำกัดความเสียหาย และเหตุผลว่าต้องแจ้งสำนักงานหรือไม่"
                    className="sw-input mb-3" style={{ fontSize: '12px', resize: 'vertical' }} />

                  <div className="flex flex-wrap gap-2">
                    {STATUSES.filter(s => s !== r.status).map(s => (
                      <button key={s} onClick={() => save(r.id, s)} disabled={saving}
                        className="px-3 py-1.5 text-[11px] font-semibold disabled:opacity-40"
                        style={{ border: `1px solid ${STATUS_COLOR[s]}`, color: STATUS_COLOR[s] }}>
                        {STATUS_LABEL[s]}
                      </button>
                    ))}
                  </div>

                  <p className="text-[10.5px] mt-3" style={{ color: 'var(--text-faint)', lineHeight: 1.7 }}>
                    การสรุปว่าไม่ต้องแจ้งสำนักงานต้องมีบันทึกการประเมินประกอบเสมอ ระบบจึงไม่ยอมบันทึกหากเว้นว่าง
                  </p>
                  {r.decidedAt && (
                    <p className="text-[10px] mt-2" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                      ปรับปรุงล่าสุดโดย {r.decidedBy} · {new Date(r.decidedAt).toLocaleString('th-TH')}
                    </p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="sw-alert sw-alert-info text-[11px] mt-5">
        ขั้นตอนเมื่อได้รับแจ้ง: จำกัดความเสียหายทันที · ประเมินความเสี่ยงต่อสิทธิและเสรีภาพ ·
        หากมีความเสี่ยงให้แจ้งสำนักงานภายใน 72 ชั่วโมง และหากเสี่ยงสูงต้องแจ้งเจ้าของข้อมูลด้วยตาม ม.37(4) ·
        ทบทวนมาตรการทั้งหมดหลังเหตุการณ์ตามข้อ 5 ของประกาศ คคส. พ.ศ. 2565 ·
        ระบบไม่เก็บว่าผู้แจ้งคือใคร ทราบเพียงแผนกที่แจ้ง
      </div>
    </div>
  )
}
