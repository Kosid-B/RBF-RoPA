/**
 * Client-side PII masking — ไม่มีข้อมูลจริงออกนอก
 * แทน PII ด้วย [TAG] ก่อนส่ง AI API ทุกครั้ง
 */

export interface PiiPattern {
  tag: string
  type: string
  law: string
  sensitive: boolean
  color: string
  regex: RegExp
}

export interface MaskResult {
  masked: string
  found: FoundPii[]
  originalLength: number
  maskedLength: number
}

export interface FoundPii {
  type: string
  law: string
  sensitive: boolean
  color: string
  count: number
  tag: string
}

export const PII_PATTERNS: PiiPattern[] = [
  {
    tag: '[ชื่อ-นามสกุล]',
    type: 'ชื่อ-นามสกุล',
    law: 'ม.24',
    sensitive: false,
    color: '#fef3c7',
    regex: /(?:นาย|นาง|นางสาว|Mr\.|Mrs\.|Ms\.)\s*[ก-๙a-zA-Z]{2,}(?:\s+[ก-๙a-zA-Z]{2,})+/g,
  },
  {
    tag: '[เลขบัตร]',
    type: 'เลขบัตรประชาชน',
    law: 'ม.24',
    sensitive: false,
    color: '#fee2e2',
    regex: /\b\d{1}-?\d{4}-?\d{5}-?\d{2}-?\d{1}\b|\b\d{13}\b/g,
  },
  {
    tag: '[โทรศัพท์]',
    type: 'หมายเลขโทรศัพท์',
    law: 'ม.24',
    sensitive: false,
    color: '#ede9fe',
    regex: /0[6-9]\d[-.\s]?\d{3}[-.\s]?\d{4}/g,
  },
  {
    tag: '[อีเมล]',
    type: 'อีเมล',
    law: 'ม.24',
    sensitive: false,
    color: '#d1fae5',
    regex: /[\w.+%-]+@[\w-]+\.[a-zA-Z]{2,}/g,
  },
  {
    tag: '[เลขบัญชี]',
    type: 'เลขบัญชีธนาคาร',
    law: 'ม.24',
    sensitive: false,
    color: '#fce7f3',
    regex: /\b\d{3}[-\s]?\d{1}[-\s]?\d{5}[-\s]?\d{1}\b|\b\d{10}\b/g,
  },
  {
    tag: '[เลขภาษี]',
    type: 'เลขประจำตัวผู้เสียภาษี',
    law: 'ม.24',
    sensitive: false,
    color: '#e0f2fe',
    regex: /\b\d{13}\b/g,
  },
  {
    tag: '[ข้อมูลสุขภาพ]',
    type: 'ข้อมูลสุขภาพ',
    law: 'ม.26',
    sensitive: true,
    color: '#fecaca',
    regex: /(?:โรค|อาการ|การรักษา|ยา\s+(?:[ก-๙]+)|แพทย์|โรงพยาบาล|ผ่าตัด|ประวัติสุขภาพ|ผลเลือด|ตรวจสุขภาพ)/g,
  },
  {
    tag: '[ศาสนา]',
    type: 'ศาสนา',
    law: 'ม.26',
    sensitive: true,
    color: '#fecaca',
    regex: /(?:ศาสนา\s*[ก-๙]+|พุทธ|คริสต์|อิสลาม|ฮินดู|ซิกข์)/g,
  },
  {
    tag: '[เชื้อชาติ]',
    type: 'เชื้อชาติ/สัญชาติ',
    law: 'ม.26',
    sensitive: true,
    color: '#fecaca',
    regex: /(?:เชื้อชาติ|ชาติพันธุ์)(?:\s*:\s*|\s+)[ก-๙a-zA-Z]+/g,
  },
  {
    tag: '[ที่อยู่]',
    type: 'ที่อยู่',
    law: 'ม.24',
    sensitive: false,
    color: '#dbeafe',
    regex: /\d+\/?\d*\s+(?:ถนน|ถ\.|ซอย|ซ\.|หมู่|ม\.|ตำบล|ต\.|อำเภอ|อ\.|จังหวัด|จ\.)\s*[ก-๙\w\s]+/g,
  },
]

export function maskPii(text: string): MaskResult {
  let masked = text
  const foundMap = new Map<string, FoundPii>()

  for (const p of PII_PATTERNS) {
    const matches = text.match(p.regex) ?? []
    if (matches.length > 0) {
      masked = masked.replace(p.regex, p.tag)
      const existing = foundMap.get(p.type)
      if (existing) existing.count += matches.length
      else foundMap.set(p.type, { type: p.type, law: p.law, sensitive: p.sensitive, color: p.color, count: matches.length, tag: p.tag })
    }
  }

  return {
    masked,
    found: Array.from(foundMap.values()),
    originalLength: text.length,
    maskedLength: masked.length,
  }
}
