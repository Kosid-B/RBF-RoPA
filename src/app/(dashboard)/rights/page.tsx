import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'สิทธิเจ้าของข้อมูล | PDPA Manager' }

const RIGHTS = [
  { code: 'ม.30', name: 'สิทธิรับทราบ', desc: 'ได้รับแจ้งเมื่อมีการเก็บรวบรวมข้อมูล' },
  { code: 'ม.31', name: 'สิทธิเข้าถึง', desc: 'ขอสำเนา / ขอตรวจสอบข้อมูลส่วนบุคคล' },
  { code: 'ม.32', name: 'สิทธิโอนย้าย', desc: 'ขอรับข้อมูลในรูปแบบที่อ่านได้ด้วยเครื่อง' },
  { code: 'ม.33', name: 'สิทธิคัดค้าน', desc: 'คัดค้านการประมวลผลเพื่อวัตถุประสงค์บางอย่าง' },
  { code: 'ม.34', name: 'สิทธิลบ/ทำลาย', desc: 'ขอให้ลบหรือทำให้ข้อมูลไม่สามารถระบุตัวตนได้' },
  { code: 'ม.35', name: 'สิทธิระงับ', desc: 'ขอให้ระงับการใช้ข้อมูลชั่วคราว' },
  { code: 'ม.36', name: 'สิทธิแก้ไข', desc: 'ขอให้แก้ไขข้อมูลให้ถูกต้องและเป็นปัจจุบัน' },
]

const REQUEST_TYPES = [
  { type: 'access', label: 'ขอเข้าถึง', icon: '👁️' },
  { type: 'correct', label: 'ขอแก้ไข', icon: '✏️' },
  { type: 'delete', label: 'ขอลบ', icon: '🗑️' },
  { type: 'object', label: 'คัดค้าน', icon: '🚫' },
  { type: 'restrict', label: 'ระงับ', icon: '⏸️' },
  { type: 'port', label: 'โอนย้าย', icon: '📤' },
]

export default function RightsPage() {
  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">สิทธิเจ้าของข้อมูล</h1>
          <p className="text-sm text-gray-500 mt-0.5">ตามมาตรา 30–36 — ต้องตอบสนองภายใน 30 วัน</p>
        </div>
        <button className="px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">
          + รับคำร้องใหม่
        </button>
      </div>

      {/* Rights reference */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        {RIGHTS.map(r => (
          <div key={r.code} className="bg-white rounded-xl border border-gray-100 p-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded">{r.code}</span>
              <span className="text-sm font-medium text-gray-800">{r.name}</span>
            </div>
            <p className="text-xs text-gray-400">{r.desc}</p>
          </div>
        ))}
      </div>

      {/* Quick request buttons */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6">
        <p className="text-sm font-medium text-gray-700 mb-3">รับคำร้องตามประเภท</p>
        <div className="flex flex-wrap gap-2">
          {REQUEST_TYPES.map(t => (
            <button key={t.type} className="flex items-center gap-1.5 px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-700">
              <span>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Empty state */}
      <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-gray-400">
        <p className="text-4xl mb-3">👤</p>
        <p className="font-medium text-gray-600">ยังไม่มีคำร้องสิทธิที่รอดำเนินการ</p>
        <p className="text-sm mt-1">เมื่อเจ้าของข้อมูลยื่นคำร้อง จะแสดงที่นี่พร้อม deadline 30 วัน</p>
      </div>
    </div>
  )
}
