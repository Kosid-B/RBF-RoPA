import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Data Breach | PDPA Manager' }

const SEVERITY_STYLE: Record<string, string> = {
  low: 'bg-green-50 text-green-700',
  medium: 'bg-amber-50 text-amber-700',
  high: 'bg-orange-50 text-orange-700',
  critical: 'bg-red-50 text-red-700',
}

const STATUS_STYLE: Record<string, string> = {
  detected: 'bg-gray-100 text-gray-600',
  investigating: 'bg-amber-50 text-amber-600',
  notified_pdpc: 'bg-blue-50 text-blue-600',
  resolved: 'bg-green-50 text-green-700',
}

const STATUS_LABEL: Record<string, string> = {
  detected: 'ตรวจพบ',
  investigating: 'กำลังสอบสวน',
  notified_pdpc: 'แจ้ง PDPC แล้ว',
  resolved: 'ปิดแล้ว',
}

export default function BreachPage() {
  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Data Breach Tracker</h1>
          <p className="text-sm text-gray-500 mt-0.5">ตามมาตรา 37(4) — ต้องแจ้ง PDPC ภายใน 72 ชั่วโมง</p>
        </div>
        <button className="px-3 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700">
          🚨 แจ้ง Breach ใหม่
        </button>
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mb-6 text-sm text-blue-700">
        <strong>ขั้นตอนเมื่อพบ Data Breach:</strong>
        <ol className="mt-1 ml-4 list-decimal space-y-0.5 text-blue-600">
          <li>บันทึกเหตุการณ์ทันที</li>
          <li>ประเมินความเสี่ยงต่อสิทธิและเสรีภาพ</li>
          <li>หากมีความเสี่ยง → แจ้ง PDPC ภายใน <strong>72 ชั่วโมง</strong></li>
          <li>หากความเสี่ยงสูงมาก → แจ้งเจ้าของข้อมูลด้วย</li>
          <li>ทบทวนมาตรการความปลอดภัยหลังเหตุการณ์</li>
        </ol>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-gray-400">
        <p className="text-4xl mb-3">✅</p>
        <p className="font-medium text-gray-600">ไม่มีเหตุการณ์ Data Breach</p>
        <p className="text-sm mt-1">ระบบปกติ ณ วันที่ 29 มิถุนายน 2568</p>
      </div>
    </div>
  )
}
