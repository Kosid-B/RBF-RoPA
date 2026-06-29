import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

export const metadata: Metadata = { title: 'รายละเอียด RoPA | PDPA Manager' }

// ---- Data ----

const LAWFUL_LABEL: Record<string, string> = {
  '(1)': 'ม.24(1) — สัญญา',
  '(3)': 'ม.24(3) — พันธกรณีตามกฎหมาย',
  '(4)': 'ม.24(4) — ประโยชน์สำคัญต่อชีวิต',
  '(5)': 'ม.24(5) — ประโยชน์โดยชอบด้วยกฎหมาย',
  '(6)': 'ม.24(6) — ประโยชน์สาธารณะ',
}

const LAWFUL_COLOR: Record<string, string> = {
  '(1)': 'bg-blue-50 text-blue-700 border-blue-200',
  '(3)': 'bg-green-50 text-green-700 border-green-200',
  '(4)': 'bg-purple-50 text-purple-700 border-purple-200',
  '(5)': 'bg-amber-50 text-amber-700 border-amber-200',
  '(6)': 'bg-teal-50 text-teal-700 border-teal-200',
}

type Activity = {
  id: string
  activity: string
  dataSubject: string
  dataTypes: string[]
  lawful: string
  purpose: string
  retention: string
  sensitive: boolean
}

const DEPT_DATA: Record<string, { dept: string; lawful: string; activities: Activity[] }> = {
  'ความปลอดภัย': {
    dept: 'ความปลอดภัย',
    lawful: '(6)',
    activities: [
      { id: 'SF-001', activity: 'บันทึกกล้องวงจรปิด (CCTV)', dataSubject: 'พนักงาน / ผู้มาติดต่อ', dataTypes: ['ภาพนิ่ง', 'ภาพเคลื่อนไหว'], lawful: '(5)', purpose: 'ป้องกันและรักษาความปลอดภัยในพื้นที่', retention: '30 วัน', sensitive: false },
      { id: 'SF-002', activity: 'บันทึกการเข้า-ออกด้วย Access Card', dataSubject: 'พนักงาน', dataTypes: ['เลขบัตร', 'ชื่อ', 'เวลา'], lawful: '(3)', purpose: 'ควบคุมการเข้าถึงพื้นที่', retention: '1 ปี', sensitive: false },
      { id: 'SF-003', activity: 'ตรวจสอบสารเสพติดและแอลกอฮอล์', dataSubject: 'พนักงาน', dataTypes: ['ผลตรวจ', 'ชื่อ', 'วันที่ตรวจ'], lawful: '(6)', purpose: 'ความปลอดภัยในสถานประกอบการ', retention: '2 ปี', sensitive: true },
      { id: 'SF-004', activity: 'บันทึกอุบัติเหตุในที่ทำงาน', dataSubject: 'พนักงาน', dataTypes: ['ชื่อ', 'ตำแหน่ง', 'ลักษณะอุบัติเหตุ', 'บาดเจ็บ'], lawful: '(3)', purpose: 'รายงานต่อกรมแรงงาน', retention: '5 ปี', sensitive: true },
      { id: 'SF-005', activity: 'ซ้อมแผนฉุกเฉิน', dataSubject: 'พนักงาน', dataTypes: ['ชื่อ', 'แผนก', 'เบอร์โทร'], lawful: '(6)', purpose: 'เตรียมพร้อมรับสถานการณ์ฉุกเฉิน', retention: '3 ปี', sensitive: false },
    ],
  },
  'HR': {
    dept: 'HR',
    lawful: '(1)',
    activities: [
      { id: 'HR-001', activity: 'สรรหาและคัดเลือกพนักงาน', dataSubject: 'ผู้สมัครงาน', dataTypes: ['ชื่อ', 'ที่อยู่', 'ประวัติการศึกษา', 'ประวัติการทำงาน'], lawful: '(1)', purpose: 'คัดเลือกผู้ที่เหมาะสมกับตำแหน่ง', retention: '2 ปี', sensitive: false },
      { id: 'HR-002', activity: 'จัดทำสัญญาจ้างงาน', dataSubject: 'พนักงาน', dataTypes: ['ชื่อ', 'เลขบัตรประชาชน', 'ที่อยู่', 'เงินเดือน'], lawful: '(1)', purpose: 'กำหนดสิทธิและหน้าที่ตามสัญญา', retention: '10 ปี', sensitive: false },
      { id: 'HR-003', activity: 'ประเมินผลการปฏิบัติงาน', dataSubject: 'พนักงาน', dataTypes: ['ชื่อ', 'คะแนนประเมิน', 'ความเห็นผู้บังคับบัญชา'], lawful: '(1)', purpose: 'พัฒนาและปรับเงินเดือน', retention: '3 ปี', sensitive: false },
      { id: 'HR-004', activity: 'จัดการข้อมูลสุขภาพพนักงาน', dataSubject: 'พนักงาน', dataTypes: ['ผลตรวจสุขภาพ', 'ประวัติการเจ็บป่วย'], lawful: '(6)', purpose: 'ดูแลสุขภาพพนักงาน / รายงานประกันสังคม', retention: '5 ปี', sensitive: true },
      { id: 'HR-005', activity: 'จัดการเงินเดือนและสวัสดิการ', dataSubject: 'พนักงาน', dataTypes: ['เลขบัญชีธนาคาร', 'เงินเดือน', 'ค่าล่วงเวลา'], lawful: '(1)', purpose: 'จ่ายค่าตอบแทนตามสัญญา', retention: '10 ปี', sensitive: false },
      { id: 'HR-006', activity: 'จัดการการลาและเวลาทำงาน', dataSubject: 'พนักงาน', dataTypes: ['ชื่อ', 'วันลา', 'เหตุผลการลา'], lawful: '(1)', purpose: 'บริหารอัตรากำลังคน', retention: '3 ปี', sensitive: false },
      { id: 'HR-007', activity: 'ดำเนินการทางวินัย', dataSubject: 'พนักงาน', dataTypes: ['ชื่อ', 'พฤติกรรม', 'บทลงโทษ'], lawful: '(1)', purpose: 'รักษาระเบียบวินัย', retention: '5 ปี', sensitive: false },
      { id: 'HR-008', activity: 'จัดการสวัสดิการประกันสุขภาพ', dataSubject: 'พนักงาน / ครอบครัว', dataTypes: ['ชื่อ', 'เลขบัตรประชาชน', 'ข้อมูลสุขภาพ'], lawful: '(1)', purpose: 'ส่งข้อมูลบริษัทประกัน', retention: '5 ปี', sensitive: true },
    ],
  },
  'IT': {
    dept: 'IT',
    lawful: '(5)',
    activities: [
      { id: 'IT-001', activity: 'บริหารจัดการบัญชีผู้ใช้ระบบ', dataSubject: 'พนักงาน', dataTypes: ['ชื่อผู้ใช้', 'รหัสผ่าน (hash)', 'สิทธิการเข้าถึง'], lawful: '(5)', purpose: 'ควบคุมการเข้าถึงระบบสารสนเทศ', retention: 'ตลอดการจ้างงาน', sensitive: false },
      { id: 'IT-002', activity: 'ตรวจสอบ Log การใช้งานระบบ', dataSubject: 'พนักงาน', dataTypes: ['IP Address', 'เวลาเข้าใช้', 'การกระทำในระบบ'], lawful: '(5)', purpose: 'ตรวจสอบความปลอดภัยและการใช้งานผิดปกติ', retention: '1 ปี', sensitive: false },
      { id: 'IT-003', activity: 'บริหารกล้อง CCTV ระบบ IT', dataSubject: 'พนักงาน / ผู้มาติดต่อ', dataTypes: ['ภาพวิดีโอ'], lawful: '(5)', purpose: 'รักษาความปลอดภัยทรัพย์สิน IT', retention: '30 วัน', sensitive: false },
      { id: 'IT-004', activity: 'จัดการอุปกรณ์ IT พนักงาน', dataSubject: 'พนักงาน', dataTypes: ['ชื่อ', 'serial number อุปกรณ์', 'ตำแหน่ง'], lawful: '(5)', purpose: 'ติดตามและดูแลรักษาทรัพย์สิน', retention: '3 ปี', sensitive: false },
    ],
  },
  'บัญชี': {
    dept: 'บัญชี',
    lawful: '(3)',
    activities: [
      { id: 'AC-001', activity: 'จัดทำและบันทึกบัญชี', dataSubject: 'ลูกค้า / ผู้ขาย', dataTypes: ['ชื่อ', 'เลขภาษี', 'ที่อยู่', 'ข้อมูลธุรกรรม'], lawful: '(3)', purpose: 'ปฏิบัติตามพระราชบัญญัติบัญชี', retention: '5 ปี', sensitive: false },
      { id: 'AC-002', activity: 'ออกใบกำกับภาษี/ใบเสร็จ', dataSubject: 'ลูกค้า', dataTypes: ['ชื่อ', 'ที่อยู่', 'เลขภาษี', 'รายการสินค้า'], lawful: '(3)', purpose: 'ปฏิบัติตาม พ.ร.บ. ภาษีมูลค่าเพิ่ม', retention: '5 ปี', sensitive: false },
      { id: 'AC-003', activity: 'จ่ายเงินเดือนและค่าแรง', dataSubject: 'พนักงาน', dataTypes: ['ชื่อ', 'เลขบัญชี', 'รายได้', 'หัก ณ ที่จ่าย'], lawful: '(3)', purpose: 'ปฏิบัติตาม พ.ร.บ. คุ้มครองแรงงาน', retention: '5 ปี', sensitive: false },
    ],
  },
}

// slug encode/decode
const encode = (s: string) => encodeURIComponent(s)
const decode = (s: string) => decodeURIComponent(s)

export default async function RopaDetailPage({ params }: { params: Promise<{ dept: string }> }) {
  const { dept: deptSlug } = await params
  const deptName = decode(deptSlug)
  const data = DEPT_DATA[deptName]

  if (!data) {
    // Generic fallback for departments without detailed data
    return (
      <div className="p-6 max-w-5xl">
        <Link href="/ropa" className="text-sm text-blue-600 hover:underline flex items-center gap-1 mb-4">
          ← กลับ RoPA
        </Link>
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center">
          <p className="text-3xl mb-3">📋</p>
          <h2 className="text-lg font-semibold text-gray-800 mb-1">แผนก: {deptName}</h2>
          <p className="text-sm text-gray-400">ยังไม่มีรายละเอียดกิจกรรมในระบบ</p>
          <p className="text-xs text-gray-400 mt-1">ใช้ OCR Scanner เพื่อเพิ่มกิจกรรม RoPA</p>
          <Link href="/scanner" className="mt-4 inline-block px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            ไปที่ Scanner →
          </Link>
        </div>
      </div>
    )
  }

  const { dept, lawful, activities } = data
  const sensCount = activities.filter((a) => a.sensitive).length

  return (
    <div className="p-6 max-w-5xl">
      {/* Breadcrumb */}
      <Link href="/ropa" className="text-sm text-blue-600 hover:underline flex items-center gap-1 mb-4">
        ← กลับ RoPA
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">แผนก{dept}</h1>
          <p className="text-sm text-gray-400 mt-0.5">{activities.length} กิจกรรม · {sensCount > 0 ? `${sensCount} กิจกรรมมีข้อมูลอ่อนไหว (ม.26)` : 'ไม่มีข้อมูลอ่อนไหว'}</p>
        </div>
        <span className={`text-xs px-3 py-1.5 rounded-full border font-medium ${LAWFUL_COLOR[lawful] ?? 'bg-gray-100 text-gray-600 border-gray-200'}`}>
          {LAWFUL_LABEL[lawful] ?? `ม.24${lawful}`}
        </span>
      </div>

      {/* Activity cards */}
      <div className="space-y-3">
        {activities.map((act) => (
          <div key={act.id} className={`bg-white rounded-xl border p-4 ${act.sensitive ? 'border-red-200' : 'border-gray-100'}`}>
            {/* Card header */}
            <div className="flex items-start justify-between gap-4 mb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-gray-400 bg-gray-50 px-2 py-0.5 rounded">{act.id}</span>
                <h3 className="text-sm font-semibold text-gray-800">{act.activity}</h3>
                {act.sensitive && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 font-medium">ม.26 อ่อนไหว</span>
                )}
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full border font-medium whitespace-nowrap ${LAWFUL_COLOR[act.lawful] ?? 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                {act.lawful === lawful ? LAWFUL_LABEL[act.lawful]?.split('—')[0].trim() : LAWFUL_LABEL[act.lawful]?.split('—')[0].trim()}
              </span>
            </div>

            {/* Detail grid */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <div>
                <p className="text-xs text-gray-400 font-medium">เจ้าของข้อมูล</p>
                <p className="text-gray-700">{act.dataSubject}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 font-medium">ระยะเวลาเก็บ</p>
                <p className="text-gray-700">{act.retention}</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-gray-400 font-medium">วัตถุประสงค์</p>
                <p className="text-gray-700">{act.purpose}</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-gray-400 font-medium mb-1">ประเภทข้อมูล</p>
                <div className="flex flex-wrap gap-1.5">
                  {act.dataTypes.map((t) => (
                    <span key={t} className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">{t}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Footer note */}
      <p className="text-xs text-gray-400 mt-6 text-center">
        อนุมัติโดย DPO: โฆษิต แก้วเต่า · อ้างอิง ม.39 พ.ร.บ. PDPA 2562
      </p>
    </div>
  )
}
