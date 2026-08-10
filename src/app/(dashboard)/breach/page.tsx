import type { Metadata } from "next"
export const metadata: Metadata = { title: "Data Breach | PDPA Manager" }

export default function BreachPage() {
  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>Data Breach Tracker</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>ตามมาตรา 37(4) — ต้องแจ้ง PDPC ภายใน 72 ชั่วโมง</p>
        </div>
        <button style={{ background: 'var(--accent)', color: '#fff' }} className="px-3 py-2 text-sm hover:opacity-90 transition-opacity">
          🚨 แจ้ง Breach ใหม่
        </button>
      </div>
      <div className="rounded p-4 mb-6 text-sm" style={{ background: 'var(--info-bg)', borderLeft: '2px solid var(--info-text)', color: 'var(--info-text)' }}>
        <strong>ขั้นตอนเมื่อพบ Data Breach:</strong>
        <ol className="mt-2 ml-4 list-decimal space-y-0.5 text-xs" style={{ color: 'var(--info-text)' }}>
          <li>บันทึกเหตุการณ์ทันที</li>
          <li>ประเมินความเสี่ยงต่อสิทธิและเสรีภาพ</li>
          <li>หากมีความเสี่ยง → แจ้ง PDPC ภายใน 72 ชั่วโมง</li>
          <li>หากความเสี่ยงสูงมาก → แจ้งเจ้าของข้อมูลด้วย</li>
          <li>ทบทวนมาตรการความปลอดภัยหลังเหตุการณ์</li>
        </ol>
      </div>
      <div className="rounded p-8 text-center" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
        <p className="text-4xl mb-3">✅</p>
        <p className="font-medium" style={{ color: 'var(--text)' }}>ไม่มีเหตุการณ์ Data Breach</p>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>ระบบปกติ ณ วันที่ 29 มิถุนายน 2568</p>
      </div>
    </div>
  )
}
