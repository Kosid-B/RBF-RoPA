import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'รายงาน | PDPA Manager' }

const SUMMARY = [
  { label: 'กิจกรรมทั้งหมด (RoPA)', value: '268', sub: '27 แผนก/ฝ่าย', color: 'blue' },
  { label: 'ต้องทำ LIA', value: '1', sub: 'IT — CCTV', color: 'orange' },
  { label: 'ข้อมูลอ่อนไหว ม.26', value: '0', sub: 'ไม่พบในปัจจุบัน', color: 'green' },
  { label: 'Data Breach YTD', value: '0', sub: 'ปี 2568', color: 'green' },
]

const BASIS_DIST = [
  { basis: 'ม.24(1) Consent', count: 8, pct: 3 },
  { basis: 'ม.24(3) Contract', count: 120, pct: 45 },
  { basis: 'ม.24(4) Legal Obligation', count: 16, pct: 6 },
  { basis: 'ม.24(5) Legitimate Interest', count: 2, pct: 1 },
  { basis: 'ม.24(6) Legal Obligation (กม.เฉพาะ)', count: 122, pct: 45 },
]

const COLOR: Record<string, string> = {
  blue: 'bg-blue-50 text-blue-700',
  orange: 'bg-orange-50 text-orange-700',
  green: 'bg-green-50 text-green-700',
}

const BAR_COLOR: Record<string, string> = {
  'ม.24(1) Consent': 'bg-purple-400',
  'ม.24(3) Contract': 'bg-blue-400',
  'ม.24(4) Legal Obligation': 'bg-amber-400',
  'ม.24(5) Legitimate Interest': 'bg-orange-400',
  'ม.24(6) Legal Obligation (กม.เฉพาะ)': 'bg-teal-400',
}

export default function ReportsPage() {
  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">รายงาน PDPA</h1>
          <p className="text-sm text-gray-500 mt-0.5">ภาพรวมการปฏิบัติตาม พ.ร.บ. PDPA 2562 — ณ วันที่ 29 มิถุนายน 2568</p>
        </div>
        <button className="px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-700">
          📥 Export PDF
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        {SUMMARY.map(s => (
          <div key={s.label} className={`rounded-xl p-4 ${COLOR[s.color]}`}>
            <p className="text-3xl font-bold">{s.value}</p>
            <p className="text-sm font-medium mt-1">{s.label}</p>
            <p className="text-xs opacity-70 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Lawful basis distribution */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6">
        <p className="text-sm font-medium text-gray-700 mb-4">การกระจายฐานกฎหมาย</p>
        <div className="space-y-3">
          {BASIS_DIST.map(b => (
            <div key={b.basis}>
              <div className="flex justify-between text-xs text-gray-600 mb-1">
                <span>{b.basis}</span>
                <span>{b.count} กิจกรรม ({b.pct}%)</span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${BAR_COLOR[b.basis]}`}
                  style={{ width: `${b.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action items */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100">
          <p className="text-sm font-medium text-gray-700">รายการที่ต้องดำเนินการ</p>
        </div>
        <div className="divide-y divide-gray-50">
          <div className="px-4 py-3 flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-orange-400 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm text-gray-800">จัดทำ LIA (Legitimate Interest Assessment) สำหรับ IT — CCTV</p>
              <p className="text-xs text-gray-400 mt-0.5">ม.24(5) ต้องมีเอกสาร LIA ก่อน DPO อนุมัติ</p>
            </div>
            <span className="text-xs bg-orange-50 text-orange-600 px-2 py-0.5 rounded-full">รอดำเนินการ</span>
          </div>
          <div className="px-4 py-3 flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm text-gray-800">ระบุแหล่งที่มาของข้อมูล (ม.25) ที่ยังว่างอยู่ ~85 กิจกรรม</p>
              <p className="text-xs text-gray-400 mt-0.5">กรอกช่อง data_source ในไฟล์ Excel แล้ว import</p>
            </div>
            <span className="text-xs bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full">ต้องแก้ไข</span>
          </div>
          <div className="px-4 py-3 flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm text-gray-800">ระบุมาตรการความปลอดภัย ~28 กิจกรรมที่ยังว่าง</p>
              <p className="text-xs text-gray-400 mt-0.5">กรอกช่อง security_measures ตาม CIA Triad</p>
            </div>
            <span className="text-xs bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full">ต้องแก้ไข</span>
          </div>
          <div className="px-4 py-3 flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-blue-400 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm text-gray-800">DPO อนุมัติ RoPA ทั้ง 268 กิจกรรม</p>
              <p className="text-xs text-gray-400 mt-0.5">ลงนามรับรองในระบบก่อนส่งให้ PDPC หากถูกตรวจสอบ</p>
            </div>
            <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">รอ DPO</span>
          </div>
        </div>
      </div>
    </div>
  )
}
