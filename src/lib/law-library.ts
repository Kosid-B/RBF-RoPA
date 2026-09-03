import library from '@/data/law-library.json'

/**
 * คลังกฎหมายของบริษัท 256 ฉบับ จัดเก็บเป็นหมวดตามลักษณะการบังคับใช้
 *
 * ใช้เป็นรายการตั้งต้นให้ระบบเลือกอ้างอิงเมื่อพิจารณาฐานหน้าที่ตามกฎหมาย ม.24(6)
 * เพื่อไม่ให้ระบบสร้างชื่อกฎหมายขึ้นเอง ซึ่งเป็นความเสี่ยงที่พบจริงระหว่างการทดสอบ
 * ทะเบียนบันทึกรายการประมวลผลตาม ม.39 ต้องอ้างกฎหมายที่มีอยู่จริงและตรวจสอบได้
 */

export interface LawEntry {
  category: string
  file: string
  code: string
  title: string
  confident: boolean
  path?: string
}

const LAWS = (library.laws as LawEntry[]).filter(l => l.confident && l.title.length > 20)

/** คำที่บ่งชี้ว่ากิจกรรมเกี่ยวข้องกับหมวดกฎหมายใด */
const CATEGORY_HINTS: [RegExp, string[]][] = [
  [/ความปลอดภัย|อาชีวอนามัย|อุบัติเหตุ|จป\.|ฝึกซ้อม|ผู้รับเหมา|work permit/i,
    ['Occupational Health', 'Fire Protection', 'Confined Space']],
  [/เครื่องจักร|ปั้นจั่น|หม้อน้ำ|ฟอร์คลิฟท์|forklift|โฟล์คลิฟท์|เครน/i,
    ['Crane,Forklift,Boiler']],
  [/สารเคมี|วัตถุอันตราย|chemical|msds|sds/i, ['Chemical']],
  [/น้ำเสีย|น้ำทิ้ง|บำบัดน้ำ/i, ['Water Pollution']],
  [/ของเสีย|กากอุตสาหกรรม|สิ่งปฏิกูล|กลิ่น|เสียงรบกวน|ขยะ/i, ['Waste,Smell and sewage']],
  [/อัคคีภัย|ดับเพลิง|หนีไฟ|fire/i, ['Fire Protection']],
  [/ก๊าซ|ปิโตรเลียม|น้ำมันเชื้อเพลิง|พลังงาน|lpg/i, ['Energy']],
  [/รังสี|เอกซเรย์|radiation/i, ['Radiation']],
  [/ขนส่ง|รถบรรทุก|ใบขับขี่|พนักงานขับรถ/i, ['Transport']],
  [/โรงงาน|ใบอนุญาตประกอบกิจการ|ประกอบกิจการ|รง\.\d/i, ['Factory']],
  [/ที่อับอากาศ|confined/i, ['Confined Space']],
]

/** ให้คะแนนความเกี่ยวข้องอย่างง่ายจากคำที่ตรงกัน */
function score(law: LawEntry, words: string[]): number {
  const t = law.title
  return words.reduce((s, w) => (w.length > 2 && t.includes(w) ? s + w.length : s), 0)
}

/**
 * เสนอรายชื่อกฎหมายในคลังที่น่าจะเกี่ยวข้องกับกิจกรรมหนึ่ง
 * คืนค่าไม่เกิน limit ฉบับ เพื่อไม่ให้คำสั่งที่ส่งให้โมเดลยาวเกินจำเป็น
 */
export function suggestLaws(text: string, limit = 8): LawEntry[] {
  const cats = new Set<string>()
  for (const [re, list] of CATEGORY_HINTS) {
    if (re.test(text)) list.forEach(c => cats.add(c))
  }

  const pool = cats.size ? LAWS.filter(l => cats.has(l.category)) : LAWS
  const words = text.split(/[\s,/()]+/).filter(w => w.length > 2)

  return [...pool]
    .map(l => ({ l, s: score(l, words) }))
    .filter(x => x.s > 0 || cats.size > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map(x => x.l)
}

export const LAW_LIBRARY_SIZE = LAWS.length
