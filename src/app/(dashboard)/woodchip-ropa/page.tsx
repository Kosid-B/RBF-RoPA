'use client'

import { useEffect, useState, useCallback } from 'react'

interface Activity {
  id: string
  dept: string
  activity: string
  docRef: string
  purpose: string
  dataSubject: string
  dataTypes: string
  recipients: string
  retention: string
  lawfulBasis: string
  lawSection: string
  sensitive: boolean | string
  riskLevel: string
  storageLocation: string
  status: string
  dpoApprovedAt: string
}

interface DeptGroup { dept: string; count: number; activities: Activity[] }

const RISK_CLS: Record<string, string> = {
  'ความเสี่ยงน้อย':     'bg-green-500/10 text-green-400 border-green-500/20',
  'ความเสี่ยงปานกลาง': 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  'ความเสี่ยงสูง':      'bg-red-500/10 text-red-400 border-red-500/20',
}
const LAW_CLS: Record<string, string> = {
  'ม.24(1)': 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  'ม.24(3)': 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  'ม.24(5)': 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  'ม.24(6)': 'bg-teal-500/10 text-teal-400 border-teal-500/20',
  'ม.26':    'bg-red-500/10 text-red-400 border-red-500/20',
}

function Badge({ text, cls }: { text: string; cls?: string }) {
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${cls ?? 'bg-white/5 text-gray-400 border-white/10'}`}>
      {text}
    </span>
  )
}

export default function WoodchipRopaPage() {
  const [depts, setDepts] = useState<DeptGroup[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [noConfig, setNoConfig] = useState(false)
  const [selected, setSelected] = useState<Activity | null>(null)
  const [approving, setApproving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/woodchip-ropa?action=list')
      const json = await res.json()
      if (json.error?.includes('GOOGLE_ROPA_URL')) { setNoConfig(true); return }
      if (json.error) throw new Error(json.error)
      setDepts(json.departments ?? [])
      setTotal(json.total ?? 0)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function approve(id: string) {
    setApproving(true)
    await fetch('/api/woodchip-ropa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'approve', id }),
    })
    setApproving(false)
    setSelected(null)
    load()
  }

  // ── No config ────────────────────────────────────────────────────────────────
  if (noConfig) return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-xl font-bold text-white mb-4">Woodchip RoPA</h1>
      <div className="bg-amber-500/8 border border-amber-500/20 rounded-2xl p-6 space-y-4">
        <p className="text-amber-400 font-semibold">⚙️ ต้องตั้งค่า Google Sheets ก่อน</p>
        <ol className="text-sm text-gray-400 space-y-2 list-decimal list-inside">
          <li>เปิด Google Sheets ใหม่ → <strong className="text-gray-200">Extensions → Apps Script</strong></li>
          <li>วางไฟล์ <code className="text-cyan-400">src/data/woodchip-ropa-gas.js</code> แล้ว Save</li>
          <li>Run <code className="text-cyan-400">setApiSecret()</code> เพื่อตั้ง secret key</li>
          <li>Run <code className="text-cyan-400">setupSheet()</code> เพื่อ import ข้อมูล 36 รายการ</li>
          <li>Deploy → New deployment → <strong className="text-gray-200">Web app → Anyone → Deploy</strong></li>
          <li>Copy URL ใส่ใน <code className="text-cyan-400">.env.local</code>:<br />
            <code className="text-xs text-green-400 block mt-1 bg-white/5 px-3 py-2 rounded-lg">
              GOOGLE_ROPA_URL=https://script.google.com/macros/s/…/exec<br />
              GOOGLE_ROPA_SECRET=your_secret_key
            </code>
          </li>
          <li>Deploy ใหม่: <code className="text-cyan-400">vercel --prod</code></li>
        </ol>
      </div>
    </div>
  )

  // ── Loading ───────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="p-6 flex items-center gap-3">
      <div className="w-5 h-5 border-2 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
      <p className="text-gray-400 text-sm">กำลังโหลดข้อมูลจาก Google Sheets...</p>
    </div>
  )

  const allActivities = depts.flatMap(d => d.activities)
  const pending = allActivities.filter(a => a.status === 'pending').length
  const sensitiveCount = allActivities.filter(a => a.sensitive === true || a.sensitive === 'true').length
  const highRisk = allActivities.filter(a => a.riskLevel?.includes('สูง')).length

  return (
    <div className="p-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs px-2.5 py-1 bg-green-500/10 text-green-400 border border-green-500/20 rounded-full font-medium">Google Sheets</span>
            <span className="text-xs text-gray-500">ม.39 พ.ร.บ. PDPA 2562</span>
          </div>
          <h1 className="text-2xl font-bold text-white">Woodchip RoPA</h1>
          <p className="text-sm text-gray-500 mt-0.5">บันทึกกิจกรรมการประมวลผลข้อมูลส่วนบุคคล · Woodchip Division</p>
        </div>
        <button onClick={load} className="text-xs text-gray-500 hover:text-gray-300 border border-white/10 rounded-lg px-3 py-1.5 hover:bg-white/5 transition-colors">
          ↻ รีเฟรช
        </button>
      </div>

      {error && (
        <div className="mb-5 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400">{error}</div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          { label: 'กิจกรรมทั้งหมด', value: total, color: 'text-white' },
          { label: 'รอ DPO อนุมัติ', value: pending, color: 'text-amber-400' },
          { label: 'ข้อมูลอ่อนไหว ม.26', value: sensitiveCount, color: 'text-red-400' },
          { label: 'ความเสี่ยงสูง', value: highRisk, color: 'text-orange-400' },
        ].map(s => (
          <div key={s.label} className="bg-white/4 border border-white/8 rounded-xl p-4 text-center">
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-500 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      {depts.map(d => (
        <div key={d.dept} className="bg-white/4 border border-white/8 rounded-xl overflow-hidden mb-4">
          <div className="px-5 py-3 border-b border-white/8 flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-200">🗂 {d.dept}</p>
            <span className="text-xs text-gray-500">{d.count} รายการ</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-500 uppercase bg-white/2 border-b border-white/8">
                  <th className="text-left px-4 py-2.5 font-medium">กิจกรรม</th>
                  <th className="text-left px-4 py-2.5 font-medium">เจ้าของข้อมูล</th>
                  <th className="text-left px-4 py-2.5 font-medium">ประเภทข้อมูล</th>
                  <th className="text-center px-4 py-2.5 font-medium">ฐานกฎหมาย</th>
                  <th className="text-center px-4 py-2.5 font-medium">ความเสี่ยง</th>
                  <th className="text-center px-4 py-2.5 font-medium">สถานะ</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {d.activities.map(a => (
                  <tr key={a.id} className="hover:bg-white/3 transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-gray-200 font-medium">{a.activity}</p>
                      <p className="text-xs text-gray-600 mt-0.5">{a.id} · {a.docRef}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{a.dataSubject}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{a.dataTypes}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge text={a.lawSection} cls={LAW_CLS[a.lawSection]} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      {a.riskLevel ? <Badge text={a.riskLevel} cls={RISK_CLS[a.riskLevel]} /> : <span className="text-gray-600">—</span>}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {a.status === 'approved'
                        ? <span className="text-xs text-green-400">✓ อนุมัติ</span>
                        : <span className="text-xs text-amber-400">⏳ รอ DPO</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelected(a)}
                        className="text-xs text-cyan-500 hover:text-cyan-400 hover:underline"
                      >
                        รายละเอียด →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-[#0d0f1a] border border-white/12 rounded-2xl p-6 max-w-lg w-full max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-xs text-gray-500 mb-1">{selected.id}</p>
                <h2 className="text-base font-bold text-white">{selected.activity}</h2>
              </div>
              <button onClick={() => setSelected(null)} className="text-gray-600 hover:text-gray-300 text-lg leading-none">✕</button>
            </div>

            <div className="space-y-3 text-sm">
              {[
                ['วัตถุประสงค์', selected.purpose],
                ['เจ้าของข้อมูล', selected.dataSubject],
                ['ประเภทข้อมูล', selected.dataTypes],
                ['ผู้รับข้อมูล', selected.recipients],
                ['ระยะเวลาเก็บ', selected.retention],
                ['ที่เก็บข้อมูล', selected.storageLocation],
                ['ฐานกฎหมาย', selected.lawfulBasis],
              ].map(([label, val]) => (
                <div key={label} className="grid grid-cols-3 gap-2">
                  <p className="text-gray-500 col-span-1">{label}</p>
                  <p className="text-gray-200 col-span-2">{val || '—'}</p>
                </div>
              ))}
              <div className="flex gap-2 pt-1 flex-wrap">
                <Badge text={selected.lawSection} cls={LAW_CLS[selected.lawSection]} />
                {selected.riskLevel && <Badge text={selected.riskLevel} cls={RISK_CLS[selected.riskLevel]} />}
                {(selected.sensitive === true || selected.sensitive === 'true') && (
                  <Badge text="ม.26 อ่อนไหว" cls="bg-red-500/10 text-red-400 border-red-500/20" />
                )}
              </div>
            </div>

            {selected.status !== 'approved' && (
              <button
                onClick={() => approve(selected.id)}
                disabled={approving}
                className="mt-5 w-full py-2.5 text-sm font-bold bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl hover:from-green-400 hover:to-emerald-400 disabled:opacity-50 transition-all"
              >
                {approving ? 'กำลังบันทึก...' : '✓ DPO อนุมัติรายการนี้'}
              </button>
            )}
            {selected.status === 'approved' && selected.dpoApprovedAt && (
              <p className="mt-4 text-xs text-center text-green-500">✓ อนุมัติแล้ว · {new Date(selected.dpoApprovedAt).toLocaleDateString('th-TH')}</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
