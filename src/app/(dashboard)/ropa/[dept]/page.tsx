import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getDept, countSensitive } from '@/lib/ropa-db'

export const metadata: Metadata = { title: 'รายละเอียด RoPA | PDPA Manager' }

const LAWFUL_COLOR: Record<string, string> = {
  'ม.24(1)': 'bg-blue-50 text-blue-700 border-blue-200',
  'ม.24(2)': 'bg-rose-50 text-rose-700 border-rose-200',
  'ม.24(3)': 'bg-green-50 text-green-700 border-green-200',
  'ม.24(4)': 'bg-purple-50 text-purple-700 border-purple-200',
  'ม.24(5)': 'bg-amber-50 text-amber-700 border-amber-200',
  'ม.24(6)': 'bg-teal-50 text-teal-700 border-teal-200',
  'ม.26':    'bg-red-50 text-red-700 border-red-200',
}

export default async function RopaDetailPage({ params }: { params: Promise<{ dept: string }> }) {
  const { dept: deptSlug } = await params
  const deptName = decodeURIComponent(deptSlug)
  const data = getDept(deptName)

  if (!data) notFound()

  const sensCount = countSensitive(data)

  return (
    <div className="p-6 max-w-5xl">
      {/* Breadcrumb */}
      <Link href="/ropa" className="text-sm text-cyan-400 hover:text-cyan-300 flex items-center gap-1 mb-4">
        ← กลับ RoPA
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h1 className="text-xl font-semibold text-white">แผนก{data.dept}</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {data.count} กิจกรรม
            {sensCount > 0 && ` · ${sensCount} กิจกรรมมีข้อมูลอ่อนไหว (ม.26)`}
          </p>
        </div>
      </div>

      {/* Activity list */}
      <div className="space-y-2.5">
        {data.activities.map((act) => (
          <div
            key={act.id}
            className={`bg-white rounded-xl border p-4 ${act.sensitive ? 'border-red-200' : 'border-gray-100'}`}
          >
            {/* Card header */}
            <div className="flex items-start justify-between gap-4 mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono text-gray-600 bg-gray-100 px-2 py-0.5 rounded">{act.id}</span>
                <h3 className="text-sm font-semibold text-gray-800">{act.activity || '(ไม่ระบุชื่อกิจกรรม)'}</h3>
                {act.sensitive && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 font-medium">
                    ม.26 อ่อนไหว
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
              {act.storageLocation && (
                <div className="col-span-2">
                  <p className="text-xs text-gray-600 font-medium">สถานที่/ระบบจัดเก็บ</p>
                  <p className="text-gray-600 text-xs">{act.storageLocation}</p>
                </div>
              )}
              {act.securityMeasures && (
                <div className="col-span-2">
                  <p className="text-xs text-gray-600 font-medium">มาตรการรักษาความปลอดภัย</p>
                  <p className="text-gray-600 text-xs">{act.securityMeasures}</p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-500 mt-6 text-center" style={{ color: '#64748b' }}>
        อนุมัติโดย DPO: โฆษิต แก้วเต่า · อ้างอิง ม.39 พ.ร.บ. PDPA 2562
      </p>
    </div>
  )
}
