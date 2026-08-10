'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

const DISPATCH_LABEL: Record<string, string> = {
  pending:      'รอ DPO ตรวจและอนุมัติ',
  approved:     'อนุมัติแล้ว พร้อมแจ้งแผนก',
  acknowledged: 'แผนกรับทราบแล้ว',
}
const DISPATCH_COLOR: Record<string, string> = {
  pending: 'var(--text-faint)', approved: '#1d4ed8', acknowledged: '#166534',
}
const OUTCOME_LABEL: Record<string, string> = {
  pass: 'ผ่าน', conditional: 'ผ่านโดยมีเงื่อนไข', fail: 'ไม่ผ่าน', '': '—',
}
const OUTCOME_COLOR: Record<string, string> = {
  pass: '#166534', conditional: '#92400e', fail: '#cc1e1e', '': 'var(--text-faint)',
}

interface Activity {
  id: string; activity: string; assessed: boolean
  currentBasis: string; recommendedBasis: string
  liaRequired: boolean; balancingOutcome: string
  sensitive: boolean; summary: string; warningCount: number
}
interface Dept {
  dept: string; total: number; assessed: number
  notRequired: number; basisChanged: number
  outcome: { pass: number; conditional: number; fail: number }
  sensitive: number; warnings: number
  activities: Activity[]
}
interface Dispatch {
  dept: string; status: string; itemCount: number; note: string
  approvedBy: string; approvedAt: string | null
}

/** ประเมินได้ครั้งละไม่เกินสี่รายการ ตามเพดานเวลาของฟังก์ชันฝั่งเซิร์ฟเวอร์ */
const CHUNK = 4

export default function LiaDispatchPage() {
  const [depts, setDepts] = useState<Dept[]>([])
  const [dispatches, setDispatches] = useState<Record<string, Dispatch>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  // สถานะการประเมินเป็นชุด
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0, failed: 0 })
  const [stop, setStop] = useState(false)

  const load = useCallback(async () => {
    const r = await fetch('/api/lia/dispatch')
    const d = await r.json()
    if (!r.ok) { setError(d.error ?? 'โหลดข้อมูลไม่สำเร็จ'); setLoading(false); return }
    setDepts(d.depts ?? []); setDispatches(d.dispatches ?? {}); setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const totals = useMemo(() => depts.reduce((m, d) => ({
    total: m.total + d.total,
    assessed: m.assessed + d.assessed,
    notRequired: m.notRequired + d.notRequired,
    basisChanged: m.basisChanged + d.basisChanged,
    fail: m.fail + d.outcome.fail,
  }), { total: 0, assessed: 0, notRequired: 0, basisChanged: 0, fail: 0 }), [depts])

  const pendingIds = useMemo(
    () => depts.flatMap(d => d.activities.filter(a => !a.assessed).map(a => a.id)), [depts])

  /** ทยอยส่งทีละชุด เพื่อไม่ให้ชนเพดานเวลาของฟังก์ชัน */
  async function runBatch(ids: string[]) {
    setRunning(true); setStop(false); setError('')
    setProgress({ done: 0, total: ids.length, failed: 0 })
    let done = 0, failed = 0
    for (let i = 0; i < ids.length; i += CHUNK) {
      if (stop) break
      const chunk = ids.slice(i, i + CHUNK)
      try {
        const r = await fetch('/api/agent/lia-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: chunk }),
        })
        const d = await r.json()
        if (!r.ok) { setError(d.error ?? 'ประเมินไม่สำเร็จ'); break }
        done += d.done; failed += d.failed
        // แสดงรายการที่ล้มเหลวให้เห็น แทนที่จะรู้เพียงจำนวน
        const firstErr = (d.results ?? []).find((x: { ok: boolean }) => !x.ok) as { id: string; error: string } | undefined
        if (firstErr) setError(`บางรายการประเมินไม่สำเร็จ เช่น ${firstErr.id}: ${firstErr.error}`)
      } catch (e) {
        failed += chunk.length
        setError((e as Error).message)
      }
      setProgress({ done, total: ids.length, failed })
    }
    setRunning(false)
    await load()
  }

  async function approve(dept: string, status: string) {
    setSaving(true); setError('')
    const r = await fetch('/api/lia/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dept, status, note }),
    })
    const d = await r.json()
    setSaving(false)
    if (!r.ok) { setError(d.error ?? 'บันทึกไม่สำเร็จ'); return }
    setDispatches(p => ({ ...p, [dept]: d.record }))
    setNote('')
  }

  function exportDept(d: Dept) {
    const head = ['รหัส', 'กิจกรรม', 'ฐานเดิม', 'ฐานที่ควรใช้', 'ต้องทำ LIA', 'ผลชั่งน้ำหนัก', 'ข้อมูลอ่อนไหว', 'ข้อสรุป']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = d.activities.map(a => [
      a.id, a.activity, a.currentBasis || '—', a.recommendedBasis || '—',
      a.assessed ? (a.liaRequired ? 'ต้องทำ' : 'ไม่ต้องทำ') : 'ยังไม่ประเมิน',
      OUTCOME_LABEL[a.balancingOutcome] ?? '—',
      a.sensitive ? 'ใช่' : 'ไม่', a.summary,
    ].map(esc).join(','))
    const url = URL.createObjectURL(
      new Blob(['﻿' + [head.join(','), ...rows].join('\n')], { type: 'text/csv' }))
    const el = document.createElement('a')
    el.href = url; el.download = `LIA-${d.dept}.csv`; el.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>
  if (error && !depts.length) return <div className="p-6"><div className="sw-alert sw-alert-danger">{error}</div></div>

  return (
    <div className="p-6 max-w-5xl">
      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        มาตรา 24(5) · มาตรา 41
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        ประเมินเป็นชุดและอนุมัติรายแผนก
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
        ระบบประเมินฐานกฎหมายให้ได้ทั้งชุด แต่การอนุมัติและการแจ้งแผนกเป็นอำนาจของ DPO ตาม ม.41
        อนุมัติเป็นกลุ่มได้เมื่อประเมินครบทุกกิจกรรมของแผนกนั้นแล้ว
      </p>

      {/* สรุปภาพรวม */}
      <div className="grid grid-cols-5 mb-5" style={{ gap: '1px', background: 'var(--border)', border: '1px solid var(--border)' }}>
        {([
          ['กิจกรรมทั้งหมด', totals.total, 'var(--text)'],
          ['ประเมินแล้ว', totals.assessed, '#1d4ed8'],
          ['ไม่ต้องทำ LIA', totals.notRequired, '#166534'],
          ['ฐานต่างจากเดิม', totals.basisChanged, '#92400e'],
          ['ไม่ผ่านการชั่งน้ำหนัก', totals.fail, '#cc1e1e'],
        ] as [string, number, string][]).map(([label, n, color]) => (
          <div key={label} style={{ background: 'var(--bg)', padding: '13px 15px' }}>
            <p className="text-[21px] font-bold" style={{ color, fontVariantNumeric: 'tabular-nums' }}>{n}</p>
            <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)', lineHeight: 1.4 }}>{label}</p>
          </div>
        ))}
      </div>

      {/* แถบสั่งประเมิน */}
      <div className="mb-5 px-4 py-3.5" style={{ border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
        {running ? (
          <>
            <div className="flex items-baseline justify-between mb-2">
              <span className="text-[12px] font-semibold" style={{ color: 'var(--text)' }}>
                กำลังประเมิน {progress.done} / {progress.total} รายการ
                {progress.failed > 0 && ` · ไม่สำเร็จ ${progress.failed}`}
              </span>
              <button onClick={() => setStop(true)} className="text-[11px]" style={{ color: 'var(--accent)' }}>
                หยุดหลังชุดปัจจุบัน
              </button>
            </div>
            <div style={{ height: '4px', background: 'var(--bg-muted)' }}>
              <div style={{
                height: '100%', background: 'var(--text)',
                width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%`,
                transition: 'width .3s',
              }} />
            </div>
            <p className="text-[10.5px] mt-2" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
              ประเมินครั้งละ {CHUNK} รายการ ใช้เวลาราว 15 วินาทีต่อชุด กรุณาเปิดหน้านี้ค้างไว้จนเสร็จ
            </p>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => runBatch(pendingIds)}
              disabled={!pendingIds.length}
              className="px-4 py-2 text-[12px] font-bold disabled:opacity-35"
              style={{ background: 'var(--text)', color: 'var(--bg)' }}>
              ประเมินที่เหลือทั้งหมด ({pendingIds.length} รายการ)
            </button>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
              {pendingIds.length
                ? `ใช้เวลาประมาณ ${Math.ceil(pendingIds.length / CHUNK * 16 / 60)} นาที`
                : 'ประเมินครบทุกกิจกรรมแล้ว'}
            </span>
          </div>
        )}
      </div>

      {error && <div className="sw-alert sw-alert-danger mb-4 text-[12px]">{error}</div>}

      {/* รายแผนก */}
      <div style={{ borderTop: '1px solid var(--border)' }}>
        {depts.map(d => {
          const disp = dispatches[d.dept]
          const status = disp?.status ?? 'pending'
          const complete = d.assessed === d.total
          const isOpen = open === d.dept
          return (
            <div key={d.dept} style={{ borderBottom: '1px solid var(--border)' }}>
              <button onClick={() => { setOpen(isOpen ? null : d.dept); setNote(disp?.note ?? '') }}
                className="w-full text-left px-4 py-3"
                style={{ borderLeft: `3px solid ${DISPATCH_COLOR[status]}`, background: isOpen ? 'var(--bg-subtle)' : 'var(--bg)' }}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13.5px] font-semibold" style={{ color: 'var(--text)' }}>{d.dept}</span>
                  <span className="text-[10.5px] font-bold shrink-0" style={{ color: DISPATCH_COLOR[status] }}>
                    {DISPATCH_LABEL[status]}
                  </span>
                </div>
                <p className="text-[10.5px] mt-1" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                  ประเมินแล้ว {d.assessed}/{d.total}
                  {d.notRequired > 0 && ` · ไม่ต้องทำ LIA ${d.notRequired}`}
                  {d.basisChanged > 0 && ` · ฐานต่างจากเดิม ${d.basisChanged}`}
                  {d.outcome.fail > 0 && ` · ไม่ผ่าน ${d.outcome.fail}`}
                  {d.sensitive > 0 && ` · อ่อนไหว ${d.sensitive}`}
                </p>
              </button>

              {isOpen && (
                <div className="px-4 pb-4" style={{ background: 'var(--bg-subtle)' }}>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="w-full text-[11.5px]" style={{ borderCollapse: 'collapse', minWidth: '640px' }}>
                      <thead>
                        <tr>
                          {['รหัส', 'กิจกรรม', 'ฐานเดิม', 'ฐานที่ควรใช้', 'LIA', 'ชั่งน้ำหนัก'].map(h => (
                            <th key={h} className="text-left py-1.5 pr-3 text-[9px] font-bold uppercase tracking-wider"
                              style={{ color: 'var(--text-faint)', borderBottom: '1px solid var(--border)' }}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {d.activities.map(a => (
                          <tr key={a.id} style={{ borderBottom: '1px solid var(--border)' }}>
                            <td className="py-1.5 pr-3 font-mono text-[10px]" style={{ color: 'var(--text-faint)' }}>{a.id}</td>
                            <td className="py-1.5 pr-3" style={{ color: 'var(--text)' }}>
                              {a.activity}
                              {a.sensitive && <span style={{ color: 'var(--accent)', fontWeight: 700 }}> · อ่อนไหว</span>}
                            </td>
                            <td className="py-1.5 pr-3" style={{ color: 'var(--text-muted)' }}>{a.currentBasis || '—'}</td>
                            <td className="py-1.5 pr-3 font-semibold"
                              style={{ color: a.recommendedBasis && a.recommendedBasis !== a.currentBasis ? '#92400e' : 'var(--text)' }}>
                              {a.recommendedBasis || '—'}
                            </td>
                            <td className="py-1.5 pr-3" style={{ color: 'var(--text-muted)' }}>
                              {a.assessed ? (a.liaRequired ? 'ต้องทำ' : 'ไม่ต้อง') : '—'}
                            </td>
                            <td className="py-1.5 pr-3 font-semibold" style={{ color: OUTCOME_COLOR[a.balancingOutcome] }}>
                              {OUTCOME_LABEL[a.balancingOutcome] ?? '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-3">
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                      บันทึกของ DPO ที่จะแจ้งให้แผนกทราบ
                    </p>
                    <textarea value={note} onChange={e => setNote(e.target.value)} rows={2}
                      placeholder="เช่น ให้แก้ฐานกฎหมายในทะเบียน RoPA ตามที่เสนอ และส่งมาตรการคุ้มครองที่ติดตั้งจริงกลับภายใน 30 วัน"
                      className="sw-input mb-3" style={{ fontSize: '12px', resize: 'vertical' }} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!complete && (
                      <button onClick={() => runBatch(d.activities.filter(a => !a.assessed).map(a => a.id))}
                        disabled={running}
                        className="px-3.5 py-2 text-[11.5px] font-bold disabled:opacity-40"
                        style={{ border: '1px solid var(--border-mid)', color: 'var(--text)' }}>
                        ประเมินเฉพาะแผนกนี้ ({d.total - d.assessed} รายการ)
                      </button>
                    )}
                    <button onClick={() => approve(d.dept, 'approved')}
                      disabled={saving || !complete || status === 'approved'}
                      className="px-3.5 py-2 text-[11.5px] font-bold disabled:opacity-30"
                      style={{ background: complete ? '#1d4ed8' : 'var(--bg-muted)', color: '#fff' }}>
                      อนุมัติทั้งแผนก
                    </button>
                    {status === 'approved' && (
                      <button onClick={() => approve(d.dept, 'acknowledged')} disabled={saving}
                        className="px-3.5 py-2 text-[11.5px] font-bold"
                        style={{ border: '1px solid #166534', color: '#166534' }}>
                        บันทึกว่าแผนกรับทราบแล้ว
                      </button>
                    )}
                    <button onClick={() => exportDept(d)}
                      className="px-3 py-2 text-[11px] ml-auto"
                      style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                      ส่งออกรายการของแผนก
                    </button>
                  </div>

                  {!complete && (
                    <p className="text-[10.5px] mt-2" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                      ต้องประเมินครบทุกกิจกรรมของแผนกก่อน จึงจะอนุมัติทั้งกลุ่มได้
                    </p>
                  )}
                  {disp?.approvedAt && (
                    <p className="text-[10px] mt-2" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                      อนุมัติโดย {disp.approvedBy} · {new Date(disp.approvedAt).toLocaleString('th-TH')}
                    </p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="sw-alert sw-alert-info text-[11px] mt-5">
        ผลการประเมินเป็นข้อเสนอของระบบ การอนุมัติและการแจ้งแผนกเป็นอำนาจของ DPO ตาม ม.41 ·
        การอนุมัติทุกครั้งบันทึกชื่อผู้อนุมัติและเวลาไว้ใน Audit Trail ·
        แผนกที่ระบบเสนอให้เปลี่ยนฐาน ต้องแก้ไขในทะเบียน RoPA ให้ตรงกันด้วย
      </div>
    </div>
  )
}
