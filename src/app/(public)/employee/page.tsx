import EmployeeClient from './EmployeeClient'

export const metadata = {
  title: 'บริการพนักงาน — PDPA | R&B Food Supply',
  description: 'เข้าดูประกาศความเป็นส่วนตัว บันทึกกิจกรรมการประมวลผล และแจ้งเหตุการรั่วไหลของข้อมูล ด้วยรหัสพนักงาน',
}

export default function EmployeePortalPage() {
  return <EmployeeClient />
}
