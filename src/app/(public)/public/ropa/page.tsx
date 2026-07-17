import type { Metadata } from "next"
import Link from "next/link"
import { getAllDepts, getDeptLawful, ROPA_DB } from "@/lib/ropa-db"
export const metadata: Metadata = { title: "RoPA สาธารณะ | R&B Food Supply" }


const LAWFUL_COLOR: Record<string, string> = {
  "ม.24(1)": "bg-blue-500/10 text-blue-400 border-blue-500/20",
  "ม.24(3)": "bg-green-500/10 text-green-400 border-green-500/20",
  "ม.24(4)": "bg-purple-500/10 text-purple-400 border-purple-500/20",
  "ม.24(5)": "bg-amber-500/10 text-amber-400 border-amber-500/20",
  "ม.24(6)": "bg-teal-500/10 text-teal-400 border-teal-500/20",
  "ม.26":    "bg-red-500/10 text-red-400 border-red-500/20",
}

export default function PublicRopaPage() {
  const depts = getAllDepts()
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">บันทึกกิจกรรมการประมวลผลข้อมูลส่วนบุคคล</h1>
        <p className="text-gray-500 mt-1">Record of Processing Activities (RoPA) ตามมาตรา 39 พ.ร.บ. PDPA 2562</p>
      </div>
      <div className="flex justify-end mb-4">
        <Link href="/public/privacy-notice" className="text-xs px-3 py-1.5 bg-purple-500/10 border border-purple-500/20 text-purple-400 rounded-lg hover:bg-purple-500/20 transition-colors">
          📄 นโยบายความเป็นส่วนตัว →
        </Link>
      </div>
      <div className="bg-cyan-500/5 border border-cyan-500/20 rounded-xl p-4 mb-6 text-sm text-cyan-300">
        <p className="font-semibold mb-1">ข้อมูลนี้เปิดเผยเพื่อความโปร่งใสตามกฎหมาย PDPA</p>
        <p className="text-cyan-500 text-xs">บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด เปิดเผยรายการกิจกรรมการประมวลผลข้อมูลส่วนบุคคล เพื่อให้เจ้าของข้อมูลสามารถตรวจสอบสิทธิ์ของตนได้ตาม ม.30-36</p>
      </div>
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { value: ROPA_DB.total.toLocaleString(), label: "กิจกรรมการประมวลผล" },
          { value: depts.length, label: "แผนก/ฝ่าย" },
          { value: "2568", label: "ปีที่อัปเดต" },
        ].map(s => (
          <div key={s.label} className="bg-white/5 rounded-xl border border-white/10 p-4 text-center">
            <p className="text-2xl font-bold text-white">{s.value}</p>
            <p className="text-xs text-gray-500 mt-1">{s.label}</p>
          </div>
        ))}
      </div>
      <div className="bg-white/5 rounded-xl border border-white/10 overflow-hidden">
        <div className="px-5 py-3 border-b border-white/8">
          <p className="text-sm font-semibold text-gray-300">รายการแผนก/ฝ่าย</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-500 uppercase bg-white/3 border-b border-white/8">
              <th className="text-left px-5 py-3 font-medium">แผนก/ฝ่าย</th>
              <th className="text-center px-4 py-3 font-medium">กิจกรรม</th>
              <th className="text-left px-4 py-3 font-medium">ฐานกฎหมายหลัก</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {depts.map(d => {
              const lawful = getDeptLawful(d)
              return (
                <tr key={d.dept} className="hover:bg-white/3 transition-colors">
                  <td className="px-5 py-3 font-medium text-gray-200">{d.dept}</td>
                  <td className="px-4 py-3 text-center text-gray-400">{d.count}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${LAWFUL_COLOR[lawful] ?? "bg-white/5 text-gray-400 border-white/10"}`}>{lawful}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/public/ropa/${encodeURIComponent(d.dept)}`} className="text-xs text-cyan-500 hover:text-cyan-400 hover:underline">ดูรายละเอียด →</Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-6 bg-white/5 rounded-xl border border-white/10 p-4 text-xs text-gray-500">
        <p className="font-semibold text-gray-400 mb-2">สิทธิของเจ้าของข้อมูลส่วนบุคคล (ม.30-36)</p>
        <div className="grid grid-cols-2 gap-1">
          {["ม.30 สิทธิรับทราบ","ม.31 สิทธิเข้าถึง","ม.32 สิทธิโอนย้าย","ม.33 สิทธิคัดค้าน","ม.34 สิทธิลบ/ทำลาย","ม.36 สิทธิแก้ไข"].map(r => <p key={r}>• {r}</p>)}
        </div>
        <p className="mt-2 text-gray-600">ติดต่อ DPO: <span className="text-gray-400 font-medium">โฆษิต แก้วเต่า</span> · support@b-tctraining.com</p>
      </div>
    </div>
  )
}
