'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import type { DeptSummaryItem, RopaSummary } from '@/app/api/ropa/summary/route'
import AddActivityModal, { type NewActivity } from './AddActivityModal'

const LAWFUL_COLOR: Record<string, string> = {
  'ม.24(1)': 'bg-blue-50 text-blue-700',
  'ม.24(2)': 'bg-rose-50 text-rose-700',
  'ม.24(3)': 'bg-green-50 text-green-700',
  'ม.24(4)': 'bg-purple-50 text-purple-700',
  'ม.24(5)': 'bg-amber-50 text-amber-700',
  'ม.24(6)': 'bg-teal-50 text-teal-700',
  'ม.26':    'bg-red-50 text-red-700',
}

const STATUS_STYLE: Record<string, string> = {
  pending:  'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-green-50 text-green-700 border-green-200',
  rejected: 'bg-red-50 text-red-600 border-red-200',
}
const STATUS_LABEL: Record<string, string> = {
  pending:  '⏳ รอ DPO รับรอง',
  approved: '✅ DPO รับรองแล้ว',
  rejected: '❌ DPO ไม่อนุมัติ',
}

const LS_KEY = 'rbf_ropa_new_activities'

export default function RopaPage() {
  const { data: session } = useSession()
  const isDpo = session?.user?.role === 'admin' || session?.user?.role === 'dpo'

  const [summary, setSummary] = useState<RopaSummary | null>(null)
  const depts: DeptSummaryItem[] = summary?.depts ?? []
  const total = summary?.total ?? 0
  const totalSensitive = depts.reduce((s, d) => s + d.sensitiveCount, 0)

  useEffect(() => {
    fetch('/api/ropa/summary').then((r) => r.json()).then(setSummary).catch(() => {})
  }, [])

  const [showModal, setShowModal] = useState(false)
  const [showGate, setShowGate] = useState(false)
  const [activities, setActivities] = useState<NewActivity[]>([])
  const [rejectTarget, setRejectTarget] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY)
      if (raw) setActivities(JSON.parse(raw))
    } catch {}
  }, [])

  function persist(updated: NewActivity[]) {
    setActivities(updated)
    try { localStorage.setItem(LS_KEY, JSON.stringify(updated)) } catch {}
  }

  function handleSave(act: NewActivity) {
    persist([...activities, { ...act, _submittedBy: session?.user?.email ?? 'ไม่ระบุ' }])
    setShowModal(false)
  }

  function approve(id: string) {
    persist(activities.map((a) =>
      a.id !== id ? a : {
        ...a,
        _status: 'approved',
        _approvedBy: session?.user?.name ?? session?.user?.email ?? 'DPO',
        _approvedAt: new Date().toISOString(),
      }
    ))
  }

  function openReject(id: string) { setRejectTarget(id); setRejectReason('') }

  function confirmReject() {
    if (!rejectTarget) return
    persist(activities.map((a) =>
      a.id !== rejectTarget ? a : {
        ...a,
        _status: 'rejected',
        _rejectedBy: session?.user?.name ?? session?.user?.email ?? 'DPO',
        _rejectedAt: new Date().toISOString(),
        _rejectReason: rejectReason,
      }
    ))
    setRejectTarget(null)
  }

  function remove(id: string) {
    persist(activities.filter((a) => a.id !== id))
  }

  const pendingCount = activities.filter((a) => a._status === 'pending').length
  const approvedCount = activities.filter((a) => a._status === 'approved').length

  return (
    <div className="p-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>บันทึกกิจกรรมการประมวลผล (RoPA)</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>ตามมาตรา 39 พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/public/ropa`) }}
            className="px-3 py-2 text-sm rounded hover:bg-gray-50 transition-colors"
            style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}
            title="คัดลอกลิงก์สาธารณะ"
          >
            🔗 ลิงก์สาธารณะ
          </button>
          <button className="px-3 py-2 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">
            📥 Export Excel
          </button>
          <button
            onClick={() => setShowGate(true)}
            className="px-3 py-2 text-sm rounded font-medium transition-colors"
            style={{ background: 'var(--text)', color: 'var(--bg)' }}
          >
            + เพิ่มกิจกรรม
          </button>
        </div>
      </div>

      {/* DPO pending banner */}
      {pendingCount > 0 && (
        <div className={`mb-5 px-4 py-3 rounded-xl border text-sm flex items-center justify-between ${isDpo ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-blue-50 border-blue-200 text-blue-800'}`}>
          <span>
            {isDpo
              ? <>⚠️ มี <strong>{pendingCount} กิจกรรม</strong> รอการรับรองจาก DPO — กรุณาตรวจสอบด้านล่าง</>
              : <>⏳ มี <strong>{pendingCount} กิจกรรม</strong> รอ DPO รับรอง — จะมีผลเมื่อได้รับการรับรองแล้ว</>}
          </span>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'กิจกรรมทั้งหมด', value: (total + approvedCount).toLocaleString(), sub: approvedCount > 0 ? `รวม ${approvedCount} กิจกรรมที่รับรองแล้ว` : 'ตามไฟล์ RoPA 2568' },
          { label: 'แผนก/ฝ่าย', value: depts.length, sub: 'หน่วยงาน' },
          { label: 'ข้อมูลอ่อนไหว ม.26', value: totalSensitive, sub: 'กิจกรรมต้อง Explicit Consent' },
          { label: 'รอ DPO รับรอง', value: pendingCount, sub: pendingCount > 0 ? 'กิจกรรมใหม่' : 'ไม่มีรายการค้าง' },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-600 font-medium">{s.label}</p>
            <p className="text-2xl font-semibold text-gray-800 mt-1">{s.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Activity approval table */}
      {activities.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-6">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50">
            <p className="text-sm font-semibold text-gray-800">กิจกรรมที่รอการรับรองจาก DPO</p>
            <div className="flex items-center gap-3">
              {isDpo && (
                <span className="text-xs text-purple-700 font-medium bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                  🔐 โหมด DPO — สามารถรับรอง/ปฏิเสธได้
                </span>
              )}
              <button
                onClick={() => persist(activities.filter((a) => a._status !== 'rejected'))}
                className="text-xs text-red-400 hover:text-red-600"
              >
                ลบที่ปฏิเสธแล้ว
              </button>
            </div>
          </div>

          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-600 uppercase bg-gray-50 border-b border-gray-100">
                <th className="text-left px-4 py-2.5 font-medium">แผนก</th>
                <th className="text-left px-4 py-2.5 font-medium">กิจกรรม</th>
                <th className="text-left px-4 py-2.5 font-medium">ฐานกฎหมาย</th>
                <th className="text-center px-4 py-2.5 font-medium">ม.26</th>
                <th className="text-center px-4 py-2.5 font-medium">สถานะ</th>
                {isDpo && <th className="px-4 py-2.5 font-medium text-center">การรับรอง DPO</th>}
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {activities.map((act) => (
                <tr key={act.id} className={`transition-colors ${act._status === 'approved' ? 'bg-green-50/30' : act._status === 'rejected' ? 'bg-red-50/30' : 'hover:bg-amber-50/30'}`}>
                  <td className="px-4 py-3 text-gray-700">{act.dept}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800">{act.activity}</p>
                    {act._submittedBy && <p className="text-xs text-gray-500 mt-0.5">โดย {act._submittedBy}</p>}
                    {act._status === 'rejected' && act._rejectReason && (
                      <p className="text-xs text-red-500 mt-0.5">เหตุผล: {act._rejectReason}</p>
                    )}
                    {act._status === 'approved' && act._approvedBy && (
                      <p className="text-xs text-green-600 mt-0.5">รับรองโดย {act._approvedBy}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${LAWFUL_COLOR[act.lawSection] ?? 'bg-gray-100 text-gray-600'}`}>
                      {act.lawSection}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {act.sensitive
                      ? <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 font-medium">ม.26</span>
                      : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`text-xs px-2 py-1 rounded-full border font-medium ${STATUS_STYLE[act._status]}`}>
                      {STATUS_LABEL[act._status]}
                    </span>
                  </td>
                  {isDpo && (
                    <td className="px-4 py-3 text-center">
                      {act._status === 'pending' ? (
                        <div className="flex gap-2 justify-center">
                          <button
                            onClick={() => approve(act.id)}
                            className="px-3 py-1 text-xs font-medium bg-green-600 text-white rounded-lg hover:bg-green-700"
                          >
                            ✓ รับรอง
                          </button>
                          <button
                            onClick={() => openReject(act.id)}
                            className="px-3 py-1 text-xs font-medium border border-red-200 text-red-600 rounded-lg hover:bg-red-50"
                          >
                            ✗ ปฏิเสธ
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => remove(act.id)} className="text-xs text-gray-400 hover:text-red-500">ลบ</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* DPO signature note */}
          {activities.some((a) => a._status === 'approved') && (
            <div className="px-4 py-3 border-t border-gray-100 bg-green-50 text-xs text-green-700">
              ✅ กิจกรรมที่ DPO รับรองแล้วถือว่ามีผลตามกฎหมาย — บันทึกไว้เพื่อการตรวจสอบตาม ม.39 พ.ร.บ. PDPA 2562
            </div>
          )}
        </div>
      )}

      {/* Department table */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <p className="text-sm font-medium text-gray-700">แผนก/ฝ่าย — ภาพรวม</p>
          <p className="text-xs text-gray-500">RoPA 2568 — {summary?.total ?? 0} กิจกรรม</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-600 uppercase bg-gray-50 border-b border-gray-100">
              <th className="text-left px-4 py-2.5 font-medium">แผนก/ฝ่าย</th>
              <th className="text-center px-4 py-2.5 font-medium">กิจกรรม</th>
              <th className="text-center px-4 py-2.5 font-medium">ม.26</th>
              <th className="text-left px-4 py-2.5 font-medium">ฐานกฎหมายหลัก</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {depts.map((d) => (
                <tr key={d.dept} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-800">{d.dept}</td>
                  <td className="px-4 py-3 text-center text-gray-600">{d.count}</td>
                  <td className="px-4 py-3 text-center">
                    {d.sensitiveCount > 0 ? (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 font-medium">{d.sensitiveCount}</span>
                    ) : (
                      <span className="text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${LAWFUL_COLOR[d.mainLawful] ?? 'bg-gray-100 text-gray-600'}`}>
                      {d.mainLawful}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/ropa/${encodeURIComponent(d.dept)}`} className="text-xs text-blue-600 hover:underline">
                      ดูรายละเอียด →
                    </Link>
                  </td>
                </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Reject reason modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-base font-semibold text-gray-900 mb-1">ปฏิเสธกิจกรรม</h3>
            <p className="text-sm text-gray-500 mb-4">กรุณาระบุเหตุผลเพื่อแจ้งผู้ยื่นขอ</p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              placeholder="เช่น ฐานกฎหมายไม่ถูกต้อง, วัตถุประสงค์ไม่ชัดเจน, ต้องระบุระยะเวลาเก็บ..."
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-300"
            />
            <div className="flex gap-3 mt-4">
              <button onClick={() => setRejectTarget(null)} className="px-4 py-2 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">
                ยกเลิก
              </button>
              <button
                onClick={confirmReject}
                disabled={!rejectReason.trim()}
                className="flex-1 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-40"
              >
                ✗ ยืนยันปฏิเสธ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gate dialog — ตรวจสอบก่อนเพิ่มใน RoPA */}
      {showGate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-start gap-3 mb-4">
              <span className="text-2xl">📋</span>
              <div>
                <h2 className="text-base font-semibold text-gray-900">ก่อนเพิ่มกิจกรรมใน RoPA</h2>
                <p className="text-xs text-gray-500 mt-0.5">ตามมาตรา 39 พ.ร.บ. PDPA 2562</p>
              </div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-5 text-sm text-blue-800">
              <p className="font-medium mb-2">RoPA จัดทำเฉพาะกิจกรรมที่มีการ<strong>จัดเก็บหรือประมวลผลข้อมูลส่วนบุคคล</strong></p>
              <ul className="space-y-1 text-xs list-disc ml-4">
                <li>กิจกรรมต้องมีการเก็บรวบรวม ใช้ หรือเปิดเผยข้อมูลส่วนบุคคล</li>
                <li>ระบุประเภทเจ้าของข้อมูลและประเภทข้อมูลได้ชัดเจน</li>
                <li>กิจกรรมที่ไม่แตะข้อมูลส่วนบุคคลไม่ต้องบันทึกใน RoPA</li>
              </ul>
            </div>
            <p className="text-sm font-medium text-gray-700 mb-4">กิจกรรมที่จะเพิ่มมีการ<span className="text-blue-700">จัดเก็บหรือประมวลผลข้อมูลส่วนบุคคล</span>หรือไม่?</p>
            <div className="flex gap-3">
              <button
                onClick={() => { setShowGate(false) }}
                className="flex-1 py-2.5 text-sm border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50"
              >
                ❌ ไม่มี — ไม่ต้องบันทึกใน RoPA
              </button>
              <button
                onClick={() => { setShowGate(false); setShowModal(true) }}
                className="flex-1 py-2.5 text-sm bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-medium"
              >
                ✅ มี — ดำเนินการต่อ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add modal */}
      {showModal && (
        <AddActivityModal
          depts={depts.map((d) => d.dept)}
          onSave={handleSave}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  )
}
