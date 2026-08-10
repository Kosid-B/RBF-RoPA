'use client'
import { useState } from 'react'
import purposeData from '@/data/purpose-analysis.json'

// ─── Color per cluster ────────────────────────────────────────────────────────
const CLUSTER_COLORS: Record<string, { bg: string; text: string; bar: string; border: string }> = {
  HR_RECRUIT:   { bg: 'bg-sky-500/10',    text: 'text-sky-400',    bar: 'bg-sky-500',    border: 'border-sky-500/20' },
  HR_MANAGE:    { bg: 'bg-blue-500/10',   text: 'text-blue-400',   bar: 'bg-blue-500',   border: 'border-blue-500/20' },
  HR_SAFETY:    { bg: 'bg-teal-500/10',   text: 'text-teal-400',   bar: 'bg-teal-500',   border: 'border-teal-500/20' },
  LEGAL_COMPLY: { bg: 'bg-amber-500/10',  text: 'text-amber-400',  bar: 'bg-amber-500',  border: 'border-amber-500/20' },
  FINANCE:      { bg: 'bg-emerald-500/10',text: 'text-emerald-400',bar: 'bg-emerald-500',border: 'border-emerald-500/20' },
  SALES_CUST:   { bg: 'bg-cyan-500/10',   text: 'text-cyan-400',   bar: 'bg-cyan-500',   border: 'border-cyan-500/20' },
  PROCUREMENT:  { bg: 'bg-indigo-500/10', text: 'text-indigo-400', bar: 'bg-indigo-500', border: 'border-indigo-500/20' },
  PRODUCTION:   { bg: 'bg-violet-500/10', text: 'text-violet-400', bar: 'bg-violet-500', border: 'border-violet-500/20' },
  SECURITY:     { bg: 'bg-red-500/10',    text: 'text-red-400',    bar: 'bg-red-500',    border: 'border-red-500/20' },
  CORP_GOV:     { bg: 'bg-purple-500/10', text: 'text-purple-400', bar: 'bg-purple-500', border: 'border-purple-500/20' },
  IT_DATA:      { bg: 'bg-pink-500/10',   text: 'text-pink-400',   bar: 'bg-pink-500',   border: 'border-pink-500/20' },
  OTHER:        { bg: 'bg-slate-500/10',  text: 'text-slate-400',  bar: 'bg-slate-500',  border: 'border-slate-500/20' },
}

const BASIS_COLORS: Record<string, string> = {
  'Legal Obligation': 'bg-amber-500',
  'Contract':         'bg-cyan-500',
  'Legitimate Interest': 'bg-orange-500',
  'Consent':          'bg-purple-500',
  'Vital Interest':   'bg-teal-500',
}

function getBasisColor(basis: string): string {
  for (const [k, v] of Object.entries(BASIS_COLORS)) {
    if (basis.includes(k)) return v
  }
  return 'bg-gray-500'
}

function normalizeBasis(basis: string): string {
  if (basis.includes('Legal Obligation') || basis.includes('ปฏิบัติตามกฎหมาย')) return 'Legal Obligation (ม.24(6))'
  if (basis.includes('Contract') || basis.includes('สัญญา')) return 'Contract (ม.24(3))'
  if (basis.includes('Legitimate Interest') || basis.includes('ประโยชน์โดยชอบ')) return 'Legitimate Interest (ม.24(5))'
  if (basis.includes('Consent') || basis.includes('ความยินยอม')) return 'Consent'
  if (basis.includes('Vital Interest') || basis.includes('ระงับอันตราย')) return 'Vital Interest (ม.24(2))'
  return basis
}

// Merge lawful basis with normalized keys
function mergeBasis(rawList: { basis: string; count: number; pct: number }[]) {
  const map: Record<string, number> = {}
  for (const { basis, count } of rawList) {
    const k = normalizeBasis(basis)
    map[k] = (map[k] || 0) + count
  }
  const total = Object.values(map).reduce((s, v) => s + v, 0)
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .map(([basis, count]) => ({ basis, count, pct: parseFloat(((count / total) * 100).toFixed(1)) }))
}

export default function PurposesPage() {
  const [selectedCluster, setSelectedCluster] = useState<string | null>(null)
  const [expandedPurpose, setExpandedPurpose] = useState<string | null>(null)

  const clusters = purposeData.clusters
  const basisData = mergeBasis(purposeData.lawfulBasis)
  const total = purposeData.totalActivities

  const selected = clusters.find(c => c.key === selectedCluster)

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">สรุปวัตถุประสงค์การประมวลผลข้อมูลส่วนบุคคล</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            วิเคราะห์จาก {total.toLocaleString()} กิจกรรม · {purposeData.totalDepts} แผนก ·
            {' '}{purposeData.uniquePurposes} วัตถุประสงค์ที่ไม่ซ้ำกัน
          </p>
        </div>
        <a href="/reports" className="text-xs text-gray-500 hover:text-gray-300 flex items-center gap-1">← กลับรายงาน</a>
      </div>

      {/* Summary KPI */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'กิจกรรมทั้งหมด', value: total.toLocaleString(), sub: `${purposeData.totalDepts} แผนก`, color: 'text-white' },
          { label: 'วัตถุประสงค์ไม่ซ้ำ', value: purposeData.uniquePurposes, sub: 'จัดกลุ่มได้ 11 หมวด', color: 'text-cyan-400' },
          { label: 'ข้อมูลอ่อนไหว ม.26', value: `${purposeData.sensitiveData.pct}%`, sub: `${purposeData.sensitiveData.total} รายการ`, color: 'text-red-400' },
          { label: 'ฐานกฎหมายหลัก', value: 'Legal Obligation', sub: `${basisData[0]?.pct ?? 0}% ของทั้งหมด`, color: 'text-amber-400' },
        ].map(k => (
          <div key={k.label} className="bg-[#0d0f1a] border border-white/5 rounded-xl p-4">
            <p className={`text-2xl font-bold ${k.color}`}>{k.value}</p>
            <p className="text-xs font-medium text-gray-300 mt-1">{k.label}</p>
            <p className="text-[10px] text-gray-600 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Two-column layout */}
      <div className="flex gap-4">
        {/* Left: clusters list */}
        <div className="w-80 shrink-0 space-y-1.5">
          <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">หมวดวัตถุประสงค์</p>
          {clusters.map(c => {
            const col = CLUSTER_COLORS[c.key] ?? CLUSTER_COLORS.OTHER
            const isSelected = selectedCluster === c.key
            return (
              <button key={c.key} onClick={() => setSelectedCluster(isSelected ? null : c.key)}
                className={`w-full text-left p-3 rounded-xl border transition-colors ${
                  isSelected ? `${col.bg} ${col.border}` : 'bg-[#0d0f1a] border-white/5 hover:border-white/10'
                }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-xs font-semibold ${isSelected ? col.text : 'text-gray-300'}`}>{c.label}</span>
                  <span className={`text-[10px] font-bold ${col.text}`}>{c.pct}%</span>
                </div>
                <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${col.bar}`} style={{ width: `${c.pct}%` }} />
                </div>
                <div className="flex justify-between mt-1.5 text-[10px] text-gray-600">
                  <span>{c.totalCount.toLocaleString()} รายการ</span>
                  <span>{c.uniquePurposes} วัตถุประสงค์</span>
                </div>
              </button>
            )
          })}
        </div>

        {/* Right: detail or overview */}
        <div className="flex-1 space-y-4">
          {selected ? (
            /* Cluster detail */
            <div className="bg-[#0d0f1a] border border-white/8 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div>
                  <p className={`text-lg font-bold ${CLUSTER_COLORS[selected.key]?.text ?? 'text-white'}`}>{selected.label}</p>
                  <p className="text-xs text-gray-500">{selected.totalCount.toLocaleString()} รายการ · {selected.uniquePurposes} วัตถุประสงค์ · {selected.pct}% ของทั้งหมด</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] text-gray-500 uppercase tracking-wider">วัตถุประสงค์ (เรียงตามจำนวน)</p>
                {selected.topPurposes.map((p, i) => (
                  <div key={i} className="border border-white/5 rounded-lg overflow-hidden">
                    <button
                      className="w-full text-left p-3 flex items-start gap-3 hover:bg-white/3 transition-colors"
                      onClick={() => setExpandedPurpose(expandedPurpose === `${selected.key}-${i}` ? null : `${selected.key}-${i}`)}
                    >
                      <span className="text-xs font-bold text-gray-600 w-5 shrink-0 mt-0.5">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-gray-200 leading-relaxed">{p.purpose}</p>
                        <div className="flex items-center gap-3 mt-1.5">
                          <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${CLUSTER_COLORS[selected.key]?.bar ?? 'bg-gray-500'}`}
                              style={{ width: `${Math.min((p.count / selected.topPurposes[0].count) * 100, 100)}%` }} />
                          </div>
                          <span className="text-[10px] text-gray-500 shrink-0">{p.count} รายการ</span>
                        </div>
                      </div>
                      <span className="text-gray-600 text-xs ml-1">{expandedPurpose === `${selected.key}-${i}` ? '▲' : '▼'}</span>
                    </button>

                    {expandedPurpose === `${selected.key}-${i}` && (
                      <div className="px-4 pb-3 pt-0 border-t border-white/5 bg-white/2 space-y-2">
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {p.depts.map(d => (
                            <span key={d} className="text-[10px] px-2 py-0.5 bg-white/8 text-gray-400 rounded">{d}</span>
                          ))}
                        </div>
                        <div>
                          <p className="text-[10px] text-gray-600 mb-1">เจ้าของข้อมูล</p>
                          <div className="flex flex-wrap gap-1">
                            {p.subjects.map(s => (
                              <span key={s} className="text-[10px] px-2 py-0.5 bg-blue-500/10 text-blue-300 rounded">{s}</span>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="text-[10px] text-gray-600 mb-1">ฐานกฎหมาย</p>
                          <div className="flex flex-wrap gap-1">
                            {p.bases.map(b => (
                              <span key={b} className="text-[10px] px-2 py-0.5 bg-amber-500/10 text-amber-300 rounded">{b}</span>
                            ))}
                          </div>
                        </div>
                        {p.sampleActivities.length > 0 && (
                          <div>
                            <p className="text-[10px] text-gray-600 mb-1">ตัวอย่างกิจกรรม</p>
                            {p.sampleActivities.map(a => (
                              <p key={a} className="text-[11px] text-gray-500 leading-relaxed">• {a}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Overview cards */
            <div className="space-y-4">
              {/* Lawful Basis */}
              <div className="bg-[#0d0f1a] border border-white/8 rounded-xl p-5">
                <h3 className="text-sm font-bold text-white mb-4">ฐานกฎหมาย ม.24 ที่ใช้ทั้งหมด</h3>
                <div className="space-y-3">
                  {basisData.map(b => (
                    <div key={b.basis}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-300">{b.basis}</span>
                        <span className="text-gray-500">{b.count.toLocaleString()} ({b.pct}%)</span>
                      </div>
                      <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${getBasisColor(b.basis)}`} style={{ width: `${b.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Data Subjects */}
              <div className="bg-[#0d0f1a] border border-white/8 rounded-xl p-5">
                <h3 className="text-sm font-bold text-white mb-4">เจ้าของข้อมูลส่วนบุคคล</h3>
                <div className="space-y-2">
                  {purposeData.dataSubjects.slice(0, 10).map(s => (
                    <div key={s.subject} className="flex items-center gap-3">
                      <span className="text-xs text-gray-300 w-44 truncate">{s.subject}</span>
                      <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full rounded-full bg-cyan-500" style={{ width: `${s.pct}%` }} />
                      </div>
                      <span className="text-[10px] text-gray-500 w-20 text-right">{s.count.toLocaleString()} ({s.pct}%)</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sensitive Data */}
              <div className="bg-[#0d0f1a] border border-white/8 rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-white">ข้อมูลอ่อนไหว ม.26</h3>
                  <span className="text-xs text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full border border-red-500/20">
                    {purposeData.sensitiveData.total} รายการ ({purposeData.sensitiveData.pct}%)
                  </span>
                </div>
                <div className="space-y-2">
                  {purposeData.sensitiveData.types.filter(t => !['No','NO','Yes','NA'].includes(t.type)).slice(0,8).map(t => (
                    <div key={t.type} className="flex items-center gap-3">
                      <span className="text-xs text-gray-300 w-48 truncate">{t.type}</span>
                      <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full rounded-full bg-red-500"
                          style={{ width: `${Math.min((t.count / 13) * 100, 100)}%` }} />
                      </div>
                      <span className="text-[10px] text-gray-500 w-10 text-right">{t.count}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-gray-600 mt-3">
                  * ต้องใช้ Explicit Consent (ม.26) หรือข้อยกเว้น ม.26(1)-(6) ทุกรายการ
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Full purposes table */}
      <div className="bg-[#0d0f1a] border border-white/8 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/8">
          <p className="text-sm font-bold text-white">ตารางสรุปวัตถุประสงค์ตามหมวด</p>
          <p className="text-xs text-gray-500 mt-0.5">คลิกแถวซ้ายเพื่อดูรายละเอียดวัตถุประสงค์ในหมวดนั้น</p>
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-white/8">
              <th className="text-left text-gray-500 font-medium px-5 py-2.5">หมวดวัตถุประสงค์</th>
              <th className="text-right text-gray-500 font-medium px-3 py-2.5">จำนวน</th>
              <th className="text-right text-gray-500 font-medium px-3 py-2.5">%</th>
              <th className="text-right text-gray-500 font-medium px-3 py-2.5">วัตถุประสงค์</th>
              <th className="text-left text-gray-500 font-medium px-3 py-2.5 min-w-[200px]">ตัวอย่างวัตถุประสงค์</th>
              <th className="text-left text-gray-500 font-medium px-5 py-2.5">ฐานกฎหมายหลัก</th>
            </tr>
          </thead>
          <tbody>
            {clusters.map(c => {
              const col = CLUSTER_COLORS[c.key] ?? CLUSTER_COLORS.OTHER
              const topBasis = c.topPurposes[0]?.bases[0] ?? '—'
              return (
                <tr key={c.key}
                  onClick={() => setSelectedCluster(c.key === selectedCluster ? null : c.key)}
                  className={`border-b border-white/5 hover:bg-white/3 cursor-pointer transition-colors ${selectedCluster === c.key ? col.bg : ''}`}>
                  <td className="px-5 py-2.5">
                    <span className={`font-semibold ${col.text}`}>{c.label}</span>
                  </td>
                  <td className="text-right px-3 py-2.5 text-gray-300">{c.totalCount.toLocaleString()}</td>
                  <td className="text-right px-3 py-2.5">
                    <div className="flex items-center gap-2 justify-end">
                      <div className="w-16 h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${col.bar}`} style={{ width: `${c.pct}%` }} />
                      </div>
                      <span className="text-gray-400 w-10 text-right">{c.pct}%</span>
                    </div>
                  </td>
                  <td className="text-right px-3 py-2.5 text-gray-500">{c.uniquePurposes}</td>
                  <td className="px-3 py-2.5 text-gray-500 max-w-xs">
                    <span className="line-clamp-1">{c.topPurposes[0]?.purpose ?? '—'}</span>
                  </td>
                  <td className="px-5 py-2.5">
                    <span className="text-amber-400/80 text-[10px]">{normalizeBasis(topBasis)}</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-white/8 bg-white/2">
              <td className="px-5 py-2.5 text-gray-400 font-semibold">รวม</td>
              <td className="text-right px-3 py-2.5 text-white font-bold">{total.toLocaleString()}</td>
              <td className="text-right px-3 py-2.5 text-gray-400">100%</td>
              <td className="text-right px-3 py-2.5 text-gray-400">{purposeData.uniquePurposes}</td>
              <td colSpan={2} className="px-5 py-2.5" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
