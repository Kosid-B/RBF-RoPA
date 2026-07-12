'use client'
import { useEffect, useState } from 'react'
import type { OrganizationComplianceReport } from '@/lib/validate'

const BASIS_DIST = [
  { basis: 'ม.24(1) Consent', count: 8, pct: 3 },
  { basis: 'ม.24(3) Contract', count: 120, pct: 45 },
  { basis: 'ม.24(4) Legal Obligation', count: 16, pct: 6 },
  { basis: 'ม.24(5) Legitimate Interest', count: 2, pct: 1 },
  { basis: 'ม.24(6) กม.เฉพาะ', count: 122, pct: 45 },
]
const BAR_COLOR: Record<string, string> = {
  'ม.24(1) Consent': 'bg-purple-500',
  'ม.24(3) Contract': 'bg-cyan-500',
  'ม.24(4) Legal Obligation': 'bg-amber-500',
  'ม.24(5) Legitimate Interest': 'bg-orange-500',
  'ม.24(6) กม.เฉพาะ': 'bg-teal-500',
}
const GRADE_COLOR: Record<string, string> = {
  A: 'text-green-400 bg-green-500/10 border-green-500/30',
  B: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
  C: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
  D: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
  F: 'text-red-400 bg-red-500/10 border-red-500/30',
}

export default function ReportsPage() {
  const [compliance, setCompliance] = useState<OrganizationComplianceReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [showAllDepts, setShowAllDepts] = useState(false)

  useEffect(() => {
    fetch('/api/compliance')
      .then(r => r.json())
      .then(d => { setCompliance(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  const displayDepts = showAllDepts
    ? compliance?.depts ?? []
    : (compliance?.depts ?? []).slice(0, 8)

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">รายงาน PDPA</h1>
          <p className="text-sm text-gray-500 mt-0.5">ภาพรวมการปฏิบัติตาม พ.ร.บ. PDPA 2562 — ณ วันที่ 12 กรกฎาคม 2569</p>
        </div>
        <button className="px-3 py-2 text-sm border border-white/10 rounded-lg hover:bg-white/5 text-gray-400 hover:text-gray-200 transition-colors">
          📥 Export PDF
        </button>
      </div>

      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="rounded-xl p-4 bg-cyan-500/10 text-cyan-300">
          <p className="text-3xl font-bold">{compliance?.totalActivities?.toLocaleString() ?? '1,978'}</p>
          <p className="text-sm font-medium mt-1">กิจกรรมทั้งหมด (RoPA)</p>
          <p className="text-xs opacity-60 mt-0.5">{compliance?.totalDepts ?? 27} แผนก/ฝ่าย</p>
        </div>
        <div className={`rounded-xl p-4 border ${loading ? 'bg-white/5' : GRADE_COLOR[compliance?.grade ?? 'C']}`}>
          {loading ? (
            <div className="h-8 w-12 bg-white/10 rounded animate-pulse mb-2" />
          ) : (
            <p className="text-3xl font-bold">{compliance?.orgScore ?? '—'}%</p>
          )}
          <p className="text-sm font-medium mt-1">Compliance Score รวม</p>
          <p className="text-xs opacity-60 mt-0.5">
            {compliance ? `เกรด ${compliance.grade} — คำนวณจาก RoPA จริง` : 'กำลังคำนวณ...'}
          </p>
        </div>
        <div className="rounded-xl p-4 bg-red-500/10 text-red-300">
          <p className="text-3xl font-bold">{compliance?.criticalDepts.length ?? '—'}</p>
          <p className="text-sm font-medium mt-1">แผนกที่ต้องปรับปรุงเร่งด่วน</p>
          <p className="text-xs opacity-60 mt-0.5">เกรด D หรือ F</p>
        </div>
        <div className="rounded-xl p-4 bg-green-500/10 text-green-300">
          <p className="text-3xl font-bold">0</p>
          <p className="text-sm font-medium mt-1">Data Breach YTD</p>
          <p className="text-xs opacity-60 mt-0.5">ปี 2568</p>
        </div>
      </div>

      {/* Top issues from validation */}
      {compliance?.topIssues && compliance.topIssues.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 mb-6">
          <p className="text-sm font-medium text-amber-300 mb-2">⚠ ปัญหาที่พบมากที่สุดในระบบ</p>
          <ul className="space-y-1">
            {compliance.topIssues.map((issue, i) => (
              <li key={i} className="text-xs text-amber-400/80 flex items-start gap-1.5">
                <span className="mt-0.5 shrink-0">•</span>{issue}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Compliance by dept */}
      <div className="bg-white/5 rounded-xl border border-white/10 overflow-hidden mb-6">
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
          <p className="text-sm font-medium text-gray-300">Compliance Score รายแผนก</p>
          <span className="text-xs text-gray-500">เรียงจากน้อยไปมาก</span>
        </div>
        {loading ? (
          <div className="p-6 text-center text-gray-600 text-sm">กำลังคำนวณ...</div>
        ) : (
          <div className="divide-y divide-white/5">
            {displayDepts.map(d => (
              <div key={d.dept} className="px-4 py-2.5 flex items-center gap-3">
                <span className={`text-xs font-bold w-6 text-center px-1 py-0.5 rounded border ${GRADE_COLOR[d.grade]}`}>{d.grade}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-gray-200 truncate">{d.dept}</span>
                    <span className="text-xs text-gray-500 shrink-0">{d.totalActivities} กิจกรรม</span>
                  </div>
                  <div className="flex gap-3 mt-1">
                    <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${d.overallScore >= 75 ? 'bg-green-500' : d.overallScore >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                        style={{ width: `${d.overallScore}%` }} />
                    </div>
                    <span className="text-xs text-gray-500 shrink-0 w-8 text-right">{d.overallScore}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && (compliance?.depts.length ?? 0) > 8 && (
          <button
            onClick={() => setShowAllDepts(v => !v)}
            className="w-full py-2.5 text-xs text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors border-t border-white/8"
          >
            {showAllDepts ? '▲ แสดงน้อยลง' : `▼ แสดงทั้งหมด ${compliance?.depts.length} แผนก`}
          </button>
        )}
      </div>

      {/* Lawful basis distribution */}
      <div className="bg-white/5 rounded-xl border border-white/10 p-5 mb-6">
        <p className="text-sm font-medium text-gray-300 mb-4">การกระจายฐานกฎหมาย</p>
        <div className="space-y-3">
          {BASIS_DIST.map(b => (
            <div key={b.basis}>
              <div className="flex justify-between text-xs text-gray-400 mb-1">
                <span>{b.basis}</span>
                <span>{b.count} กิจกรรม ({b.pct}%)</span>
              </div>
              <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${BAR_COLOR[b.basis]}`} style={{ width: `${b.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action items */}
      <div className="bg-white/5 rounded-xl border border-white/10 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8">
          <p className="text-sm font-medium text-gray-300">รายการที่ต้องดำเนินการ</p>
        </div>
        <div className="divide-y divide-white/5">
          {[
            { dot: 'bg-red-400', text: `เพิ่ม securityMeasures ใน ${compliance ? (compliance.depts.reduce((s,d)=>s+(d.totalActivities - Math.round(d.securityCoverage/100*d.totalActivities)),0)) : '~991'} กิจกรรม`, sub: 'ฟิลด์ securityMeasures ยังว่างในหลายแผนก — ลดคะแนน Compliance', badge: 'สำคัญ', badgeCls: 'bg-red-500/10 text-red-400' },
            { dot: 'bg-amber-400', text: 'จัดทำ LIA สำหรับ IT — CCTV', sub: 'ม.24(5) ต้องมีเอกสาร LIA ก่อน DPO อนุมัติ', badge: 'รอดำเนินการ', badgeCls: 'bg-amber-500/10 text-amber-400' },
            { dot: 'bg-cyan-400', text: 'DPO อนุมัติ RoPA ทั้ง 1,978 กิจกรรม', sub: 'ลงนามรับรองในระบบก่อนส่งให้ PDPC หากถูกตรวจสอบ', badge: 'รอ DPO', badgeCls: 'bg-cyan-500/10 text-cyan-400' },
          ].map((item, i) => (
            <div key={i} className="px-4 py-3 flex items-center gap-3">
              <span className={`w-2 h-2 rounded-full ${item.dot} flex-shrink-0`} />
              <div className="flex-1">
                <p className="text-sm text-gray-200">{item.text}</p>
                <p className="text-xs text-gray-500 mt-0.5">{item.sub}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full ${item.badgeCls}`}>{item.badge}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
