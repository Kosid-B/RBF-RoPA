import type { Metadata } from "next"
export const metadata: Metadata = { title: "Data Breach | PDPA Manager" }

export default function BreachPage() {
  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Data Breach Tracker</h1>
          <p className="text-sm text-gray-500 mt-0.5">ตามมาตรา 37(4) — ต้องแจ้ง PDPC ภายใน 72 ชั่วโมง</p>
        </div>
        <button className="px-3 py-2 text-sm bg-red-500/80 text-white rounded-lg hover:bg-red-500 transition-colors">
          🚨 แจ้ง Breach ใหม่
        </button>
      </div>
      <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 mb-6 text-sm text-blue-300">
        <strong className="text-blue-200">ขั้นตอนเมื่อพบ Data Breach:</strong>
        <ol className="mt-2 ml-4 list-decimal space-y-0.5 text-blue-400 text-xs">
          <li>บันทึกเหตุการณ์ทันที</li>
          <li>ประเมินความเสี่ยงต่อสิทธิและเสรีภาพ</li>
          <li>หากมีความเสี่ยง → แจ้ง PDPC ภายใน 72 ชั่วโมง</li>
          <li>หากความเสี่ยงสูงมาก → แจ้งเจ้าของข้อมูลด้วย</li>
          <li>ทบทวนมาตรการความปลอดภัยหลังเหตุการณ์</li>
        </ol>
      </div>
      <div className="bg-white/5 border border-white/10 rounded-xl p-8 text-center">
        <p className="text-4xl mb-3">✅</p>
        <p className="font-medium text-white">ไม่มีเหตุการณ์ Data Breach</p>
        <p className="text-sm text-gray-500 mt-1">ระบบปกติ ณ วันที่ 29 มิถุนายน 2568</p>
      </div>
    </div>
  )
}
