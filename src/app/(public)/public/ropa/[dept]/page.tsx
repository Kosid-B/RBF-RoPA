import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getDept } from '@/lib/ropa-db'
import type { RopaActivity } from '@/lib/ropa-db'

export const metadata: Metadata = { title: 'รายละเอียด RoPA | R&B Food Supply' }

const LAWFUL_COLOR: Record<string, string> = {
  'ม.24(1)': 'bg-blue-50 text-blue-700 border-blue-200',
  'ม.24(3)': 'bg-green-50 text-green-700 border-green-200',
  'ม.24(4)': 'bg-purple-50 text-purple-700 border-purple-200',
  'ม.24(5)': 'bg-amber-50 text-amber-700 border-amber-200',
  'ม.24(6)': 'bg-teal-50 text-teal-700 border-teal-200',
  'ม.26':    'bg-red-50 text-red-700 border-red-200',
}

// Fields hidden from public view (security risk / internal only)
function toPublicActivity(act: RopaActivity) {
  return {
    id: act.id,
    activity: act.activity,
    purpose: act.purpose,
    dataSubject: act.dataSubject,
    dataTypes: act.dataTypes,
    recipients: act.recipients,
    retention: act.retention,
    lawfulBasis: act.lawfulBasis,
    lawSection: act.lawSection,
    sensitive: act.sensitive,
    // hidden: storageLocation, securityMeasures, sensitiveData, dataSource, docRef
  }
}

export default async function PublicRopaDetailPage({ params }: { params: Promise<{ dept: string }> }) {
  const { dept: deptSlug } = await params
  const deptName = decodeURIComponent(deptSlug)
  const data = getDept(deptName)

  if (!data) notFound()

  const publicActivities = data.activities.map(toPublicActivity)

  return (
    <div>
      {/* Breadcrumb */}
      <Link href="/public/ropa" className="text-sm text-blue-600 hover:underline flex items-center gap-1 mb-4">
        ← กลับรายการแผนก
      </Link>

      {/* Header */}
      <div className="mb-5">
        <div className="flex items-center gap-3 mb-1">
          <h1 className="text-xl font-bold text-gray-900">แผนก{data.dept}</h1>
          <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full border border-gray-200">
            {data.count} กิจกรรม
          </span>
        </div>
        <p className="text-sm text-gray-600">บันทึกกิจกรรมการประมวลผลข้อมูลส่วนบุคคล ตาม ม.39 พ.ร.บ. PDPA 2562</p>
      </div>

      {/* Masked fields notice */}
      <div className="mb-5 px-4 py-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700">
        ℹ️ ข้อมูลบางส่วน เช่น สถานที่จัดเก็บและมาตรการความปลอดภัย ไม่แสดงในหน้าสาธารณะเพื่อความปลอดภัย
        หากต้องการข้อมูลเพิ่มเติมติดต่อ DPO: support@b-tctraining.com
      </div>

      {/* Activity list */}
      <div className="space-y-3">
        {publicActivities.map((act) => (
          <div
            key={act.id}
            className={`bg-white rounded-xl border p-4 ${act.sensitive ? 'border-red-200' : 'border-gray-100'}`}
          >
            {/* Card header */}
            <div className="flex items-start justify-between gap-4 mb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono text-gray-500 bg-gray-100 px-2 py-0.5 rounded">{act.id}</span>
                <h3 className="text-sm font-semibold text-gray-800">{act.activity || '(ไม่ระบุชื่อกิจกรรม)'}</h3>
                {act.sensitive && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 font-medium">
                    ม.26 ข้อมูลอ่อนไหว
                  </span>
                )}
              </div>
              {act.lawSection && (
                <span className={`text-xs px-2 py-0.5 rounded-full border font-medium whitespace-nowrap ${LAWFUL_COLOR[act.lawSection] ?? 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                  {act.lawSection}
                </span>
              )}
            </div>

            {/* Detail grid */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {act.dataSubject && (
                <div>
                  <p className="text-xs text-gray-600 font-medium">เจ้าของข้อมูล</p>
                  <p className="text-gray-700">{act.dataSubject}</p>
                </div>
              )}
              {act.retention && (
                <div>
                  <p className="text-xs text-gray-600 font-medium">ระยะเวลาเก็บ</p>
                  <p className="text-gray-700">{act.retention}</p>
                </div>
              )}
              {act.purpose && (
                <div className="col-span-2">
                  <p className="text-xs text-gray-600 font-medium">วัตถุประสงค์</p>
                  <p className="text-gray-700">{act.purpose}</p>
                </div>
              )}
              {act.dataTypes && (
                <div className="col-span-2">
                  <p className="text-xs text-gray-600 font-medium mb-1">ประเภทข้อมูล</p>
                  <div className="flex flex-wrap gap-1.5">
                    {act.dataTypes.split(/[,/\n]/).map((t) => t.trim()).filter(Boolean).map((t) => (
                      <span key={t} className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">{t}</span>
                    ))}
                  </div>
                </div>
              )}
              {act.recipients && (
                <div className="col-span-2">
                  <p className="text-xs text-gray-600 font-medium">ผู้รับข้อมูล</p>
                  <p className="text-gray-600 text-xs">{act.recipients}</p>
                </div>
              )}
              {act.lawfulBasis && (
                <div className="col-span-2">
                  <p className="text-xs text-gray-600 font-medium">ฐานกฎหมาย</p>
                  <p className="text-gray-600 text-xs">{act.lawfulBasis}</p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-500 mt-6 text-center">
        อนุมัติโดย DPO: โฆษิต แก้วเต่า · อ้างอิง ม.39 พ.ร.บ. PDPA 2562
      </p>
    </div>
  )
}
