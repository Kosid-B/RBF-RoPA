'use client'
import { useEffect, useState } from 'react'
import type { OrganizationComplianceReport } from '@/lib/validate'
import type { BasisDistItem } from '@/app/api/ropa/summary/route'
import { basisShort, basisColor } from '@/lib/law-basis'
const GRADE_COLOR: Record<string, string> = {
  A: 'text-green-700 bg-green-50 border-green-200',
  B: 'text-blue-700 bg-blue-50 border-blue-200',
  C: 'text-amber-700 bg-amber-50 border-amber-200',
  D: 'text-orange-700 bg-orange-50 border-orange-200',
  F: 'text-red-700 bg-red-50 border-red-200',
}

export default function ReportsPage() {
  const [compliance, setCompliance] = useState<OrganizationComplianceReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [showAllDepts, setShowAllDepts] = useState(false)
  const [basisDist, setBasisDist] = useState<BasisDistItem[]>([])

  useEffect(() => {
    fetch('/api/compliance')
      .then(r => r.json())
      .then(d => { setCompliance(d); setLoading(false) })
      .catch(() => setLoading(false))
    fetch('/api/ropa/summary')
      .then(r => r.json())
      .then(d => setBasisDist(d.basisDist ?? []))
      .catch(() => {})
  }, [])

  const displayDepts = showAllDepts
    ? compliance?.depts ?? []
    : (compliance?.depts ?? []).slice(0, 8)

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>รายงาน PDPA</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>ภาพรวมการปฏิบัติตาม พ.ร.บ. PDPA 2562 — ณ วันที่ 12 กรกฎาคม 2569</p>
        </div>
        <div className="flex gap-2">
          <a href="/reports/purposes"
            className="px-3 py-2 text-sm rounded transition-colors"
            style={{ border: '1px solid var(--info-border)', background: 'var(--info-bg)', color: 'var(--info-text)' }}>
            📊 สรุปวัตถุประสงค์
          </a>
          <button className="px-3 py-2 text-sm transition-colors hover:bg-gray-50" style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
            📥 Export PDF
          </button>
        </div>
      </div>

      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="rounded p-4" style={{ background: 'var(--info-bg)', color: 'var(--info-text)', border: '1px solid var(--info-border)' }}>
          <p className="text-3xl font-bold">{compliance?.totalActivities?.toLocaleString() ?? '1,978'}</p>
          <p className="text-sm font-medium mt-1">กิจกรรมทั้งหมด (RoPA)</p>
          <p className="text-xs opacity-70 mt-0.5">{compliance?.totalDepts ?? 27} แผนก/ฝ่าย</p>
        </div>
        <div className={`rounded p-4 border ${loading ? '' : GRADE_COLOR[compliance?.grade ?? 'C']}`}
          style={loading ? { background: 'var(--bg-subtle)', border: '1px solid var(--border)' } : {}}>
          {loading ? (
            <div className="h-8 w-12 bg-gray-200 rounded animate-pulse mb-2" />
          ) : (
            <p className="text-3xl font-bold">{compliance?.orgScore ?? '—'}%</p>
          )}
          <p className="text-sm font-medium mt-1">Compliance Score รวม</p>
          <p className="text-xs opacity-70 mt-0.5">
            {compliance ? `เกรด ${compliance.grade} — คำนวณจาก RoPA จริง` : 'กำลังคำนวณ...'}
          </p>
        </div>
        <div className="rounded p-4 bg-red-50 text-red-700" style={{ border: '1px solid #fecaca' }}>
          <p className="text-3xl font-bold">{compliance?.criticalDepts.length ?? '—'}</p>
          <p className="text-sm font-medium mt-1">แผนกที่ต้องปรับปรุงเร่งด่วน</p>
          <p className="text-xs opacity-70 mt-0.5">เกรด D หรือ F</p>
        </div>
        <div className="rounded p-4 bg-green-50 text-green-700" style={{ border: '1px solid #bbf7d0' }}>
          <p className="text-3xl font-bold">0</p>
          <p className="text-sm font-medium mt-1">Data Breach YTD</p>
          <p className="text-xs opacity-70 mt-0.5">ปี 2568</p>
        </div>
      </div>

      {/* Top issues from validation */}
      {compliance?.topIssues && compliance.topIssues.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded p-4 mb-6">
          <p className="text-sm font-medium text-amber-700 mb-2">⚠ ปัญหาที่พบมากที่สุดในระบบ</p>
          <ul className="space-y-1">
            {compliance.topIssues.map((issue, i) => (
              <li key={i} className="text-xs text-amber-700 flex items-start gap-1.5">
                <span className="mt-0.5 shrink-0">•</span>{issue}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Compliance by dept */}
      <div className="rounded overflow-hidden mb-6" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
        <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border)' }}>
          <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>Compliance Score รายแผนก</p>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>เรียงจากน้อยไปมาก</span>
        </div>
        {loading ? (
          <div className="p-6 text-center text-sm" style={{ color: 'var(--text-faint)' }}>กำลังคำนวณ...</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {displayDepts.map(d => (
              <div key={d.dept} className="px-4 py-2.5 flex items-center gap-3">
                <span className={`text-xs font-bold w-6 text-center px-1 py-0.5 rounded border ${GRADE_COLOR[d.grade]}`}>{d.grade}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm truncate" style={{ color: 'var(--text)' }}>{d.dept}</span>
                    <span className="text-xs shrink-0" style={{ color: 'var(--text-muted)' }}>{d.totalActivities} กิจกรรม</span>
                  </div>
                  <div className="flex gap-3 mt-1">
                    <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${d.overallScore >= 75 ? 'bg-green-500' : d.overallScore >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                        style={{ width: `${d.overallScore}%` }} />
                    </div>
                    <span className="text-xs shrink-0 w-8 text-right" style={{ color: 'var(--text-muted)' }}>{d.overallScore}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && (compliance?.depts.length ?? 0) > 8 && (
          <button
            onClick={() => setShowAllDepts(v => !v)}
            className="w-full py-2.5 text-xs hover:bg-gray-50 transition-colors"
            style={{ color: 'var(--text-muted)', borderTop: '1px solid var(--border)' }}
          >
            {showAllDepts ? '▲ แสดงน้อยลง' : `▼ แสดงทั้งหมด ${compliance?.depts.length} แผนก`}
          </button>
        )}
      </div>

      {/* Lawful basis distribution */}
      <div className="rounded p-5 mb-6" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
        <p className="text-sm font-medium mb-4" style={{ color: 'var(--text-muted)' }}>การกระจายฐานกฎหมาย</p>
        <div className="space-y-3">
          {basisDist.map(b => (
            <div key={b.basis}>
              <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                <span>{b.basis} — {basisShort(b.basis)}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{b.count} กิจกรรม ({b.pct}%)</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-muted)' }}>
                <div className="h-full rounded-full" style={{ width: `${b.pct}%`, background: basisColor(b.basis) }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action items */}
      <div className="rounded overflow-hidden" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
        <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
          <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>รายการที่ต้องดำเนินการ</p>
        </div>
        <div className="divide-y divide-gray-100">
          {[
            { dot: 'bg-red-500', text: `เพิ่ม securityMeasures ใน ${compliance ? (compliance.depts.reduce((s,d)=>s+(d.totalActivities - Math.round(d.securityCoverage/100*d.totalActivities)),0)) : '~991'} กิจกรรม`, sub: 'ฟิลด์ securityMeasures ยังว่างในหลายแผนก — ลดคะแนน Compliance', badge: 'สำคัญ', badgeCls: 'bg-red-50 text-red-600' },
            { dot: 'bg-amber-500', text: 'จัดทำ LIA สำหรับ IT — CCTV', sub: 'ม.24(5) ต้องมีเอกสาร LIA ก่อน DPO อนุมัติ', badge: 'รอดำเนินการ', badgeCls: 'bg-amber-50 text-amber-700' },
            { dot: 'bg-blue-500', text: 'DPO อนุมัติ RoPA ทั้ง 1,978 กิจกรรม', sub: 'ลงนามรับรองในระบบก่อนส่งให้ PDPC หากถูกตรวจสอบ', badge: 'รอ DPO', badgeCls: 'bg-blue-50 text-blue-700' },
          ].map((item, i) => (
            <div key={i} className="px-4 py-3 flex items-center gap-3">
              <span className={`w-2 h-2 rounded-full ${item.dot} flex-shrink-0`} />
              <div className="flex-1">
                <p className="text-sm" style={{ color: 'var(--text)' }}>{item.text}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{item.sub}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full ${item.badgeCls}`}>{item.badge}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
