import ropa from '@/data/ropa-data.json'
import ObjectionClient from './ObjectionClient'

export const metadata = {
  title: 'ใช้สิทธิคัดค้านการประมวลผล — RBF',
  description: 'แบบฟอร์มใช้สิทธิคัดค้านการเก็บรวบรวม ใช้ หรือเปิดเผยข้อมูลส่วนบุคคล ตามมาตรา 32',
}

type Row = { id: string; dept: string; activity: string; purpose: string; lawSection?: string }

export default function ObjectionPage() {
  /**
   * แสดงเฉพาะกิจกรรมที่ใช้ฐานประโยชน์โดยชอบด้วยกฎหมาย
   * เพราะสิทธิคัดค้านตาม ม.32 ใช้กับฐาน ม.24(5) เป็นหลัก
   * กิจกรรมที่ทำตามหน้าที่ตามกฎหมายหรือตามสัญญา คัดค้านด้วยเหตุนี้ไม่ได้
   */
  const items = (ropa as Row[])
    .filter(r => (r.lawSection ?? '').startsWith('ม.24(5)'))
    .map(r => ({ id: r.id, dept: r.dept, activity: r.activity, purpose: r.purpose }))
    .sort((a, b) => a.dept.localeCompare(b.dept, 'th'))

  return <ObjectionClient items={items} />
}
