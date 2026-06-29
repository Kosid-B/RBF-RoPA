import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'ความยินยอม | PDPA Manager' }

const CONSENT_ACTIVITIES = [
  { dept: 'HR', func: 'รับสมัครงาน', basis: '(1) Consent', status: 'pending', note: 'ต้องมีหลักฐาน' },
  { dept: 'HR', func: 'การสัมภาษณ์งาน', basis: '(1) Consent', status: 'pending', note: 'ต้องมีหลักฐาน' },
  { dept: 'IT', func: 'CCTV', basis: '(5) Legitimate Interest', status: 'lia_required', note: 'รอทำ LIA test' },
]

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-600',
  given: 'bg-green-50 text-green-700',
  lia_required: 'bg-orange-50 text-orange-600',
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'รอหลักฐาน',
  given: 'ได้รับแล้ว',
  lia_required: 'รอ LIA',
}

export default function ConsentPage() {
  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">จัดการความยินยอม</h1>
          <p className="text-sm text-gray-500 mt-0.5">ตามมาตรา 19 — ความยินยอมต้องชัดเจน แยกส่วน และถอนได้ง่าย</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100">
          <p className="text-sm font-medium text-gray-700">กิจกรรมที่ต้องการจัดการ Consent</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-400 uppercase bg-gray-50 border-b border-gray-100">
              <th className="text-left px-4 py-2.5 font-medium">แผนก</th>
              <th className="text-left px-4 py-2.5 font-medium">กิจกรรม</th>
              <th className="text-left px-4 py-2.5 font-medium">ฐานกฎหมาย</th>
              <th className="text-center px-4 py-2.5 font-medium">สถานะ</th>
              <th className="text-left px-4 py-2.5 font-medium">หมายเหตุ</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {CONSENT_ACTIVITIES.map((a, i) => (
              <tr key={i} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-800">{a.dept}</td>
                <td className="px-4 py-3 text-gray-600">{a.func}</td>
                <td className="px-4 py-3">
                  <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">{a.basis}</span>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[a.status]}`}>
                    {STATUS_LABEL[a.status]}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-400">{a.note}</td>
                <td className="px-4 py-3 text-right">
                  <button className="text-xs text-blue-600 hover:underline">จัดการ →</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
