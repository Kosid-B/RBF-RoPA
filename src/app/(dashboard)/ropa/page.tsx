import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'RoPA | PDPA Manager' }

const LAWFUL_COLOR: Record<string, string> = {
  '(1)': 'bg-blue-50 text-blue-700',
  '(3)': 'bg-green-50 text-green-700',
  '(4)': 'bg-purple-50 text-purple-700',
  '(5)': 'bg-amber-50 text-amber-700',
  '(6)': 'bg-teal-50 text-teal-700',
}

const DEPT_COUNTS = [
  { dept: 'ความปลอดภัย', count: 32, lawful: '(6)' },
  { dept: 'สิ่งแวดล้อม', count: 20, lawful: '(6)' },
  { dept: 'บัญชี', count: 19, lawful: '(3)' },
  { dept: 'IT', count: 17, lawful: '(5)' },
  { dept: 'Organization development', count: 17, lawful: '(6)' },
  { dept: 'แรงงานสัมพันธ์', count: 16, lawful: '(4)' },
  { dept: 'เลขานุการบริษัท', count: 10, lawful: '(3)' },
  { dept: 'QA', count: 10, lawful: '(6)' },
  { dept: 'จัดซื้อ', count: 9, lawful: '(3)' },
  { dept: 'ผลิต RB3', count: 9, lawful: '(3)' },
  { dept: 'HR', count: 8, lawful: '(1)' },
  { dept: 'R&D', count: 8, lawful: '(3)' },
  { dept: 'ขนส่ง', count: 7, lawful: '(3)' },
  { dept: 'คลังสินค้า', count: 7, lawful: '(3)' },
  { dept: 'ควบคุมคุณภาพ', count: 7, lawful: '(6)' },
  { dept: 'ผลิตขนมปัง', count: 7, lawful: '(3)' },
  { dept: 'credit control', count: 6, lawful: '(3)' },
  { dept: 'วางแผนการผลิต', count: 6, lawful: '(3)' },
  { dept: 'RA', count: 5, lawful: '(6)' },
  { dept: 'ขาย Modern Trade', count: 5, lawful: '(3)' },
  { dept: 'ขาย Retail', count: 5, lawful: '(3)' },
  { dept: 'ขายต่างประเทศ', count: 5, lawful: '(3)' },
  { dept: 'ขายอุตสาหกรรม', count: 5, lawful: '(3)' },
  { dept: 'ช่างซ่อมบำรุง', count: 5, lawful: '(3)' },
  { dept: 'Micro Lab', count: 3, lawful: '(6)' },
  { dept: 'Regulatory', count: 3, lawful: '(6)' },
  { dept: 'ขาย Retail Online', count: 17, lawful: '(3)' },
]

export default function RopaPage() {
  const total = DEPT_COUNTS.reduce((s, d) => s + d.count, 0)

  return (
    <div className="p-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">บันทึกกิจกรรมการประมวลผล (RoPA)</h1>
          <p className="text-sm text-gray-500 mt-0.5">ตามมาตรา 39 พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562</p>
        </div>
        <div className="flex gap-2">
          <button className="px-3 py-2 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">
            📥 Export Excel
          </button>
          <button className="px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            + เพิ่มกิจกรรม
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'กิจกรรมทั้งหมด', value: total, sub: '268 กิจกรรม' },
          { label: 'แผนก/ฝ่าย', value: DEPT_COUNTS.length, sub: '27 หน่วยงาน' },
          { label: 'อนุมัติแล้ว', value: 0, sub: 'รอ DPO อนุมัติ' },
          { label: 'LIA Pending', value: 1, sub: 'CCTV — IT' },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-400 font-medium">{s.label}</p>
            <p className="text-2xl font-semibold text-gray-800 mt-1">{s.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Department table */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <p className="text-sm font-medium text-gray-700">แผนก/ฝ่าย — ภาพรวม</p>
          <input
            type="search"
            placeholder="ค้นหาแผนก..."
            className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 w-48 focus:outline-none focus:ring-1 focus:ring-blue-300"
          />
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-400 uppercase bg-gray-50 border-b border-gray-100">
              <th className="text-left px-4 py-2.5 font-medium">แผนก/ฝ่าย</th>
              <th className="text-center px-4 py-2.5 font-medium">กิจกรรม</th>
              <th className="text-left px-4 py-2.5 font-medium">ฐานกฎหมายหลัก</th>
              <th className="text-center px-4 py-2.5 font-medium">สถานะ</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {DEPT_COUNTS.sort((a, b) => b.count - a.count).map((d) => (
              <tr key={d.dept} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 font-medium text-gray-800">{d.dept}</td>
                <td className="px-4 py-3 text-center text-gray-600">{d.count}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${LAWFUL_COLOR[d.lawful] ?? 'bg-gray-100 text-gray-600'}`}>
                    ม.24{d.lawful}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 font-medium">
                    รอ DPO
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
    </div>
  )
}
