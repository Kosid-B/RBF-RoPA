import ropaData from '@/data/ropa-data.json'
import { RBF_ADDITIONS } from '@/data/rbf-additions'

export interface RopaActivity {
  id: string
  dept: string
  activity: string
  docRef: string
  purpose: string
  dataSubject: string
  dataTypes: string
  recipients: string
  retention: string
  securityMeasures: string
  lawfulBasis: string
  lawSection: string
  lawDoc: string
  sensitive: boolean
  sensitiveData: string
  dataSource: string
  storageLocation: string
}

export interface DeptSummary {
  dept: string
  count: number
  activities: RopaActivity[]
}

const _base = ropaData as {
  generatedAt: string
  sourceFile: string
  total: number
  departments: DeptSummary[]
}

// Merge RBF-specific additions into existing departments
const _depts: DeptSummary[] = _base.departments.map((d) => {
  const extras = RBF_ADDITIONS.filter((a) => a.dept === d.dept)
  if (extras.length === 0) return d
  return { ...d, count: d.count + extras.length, activities: [...d.activities, ...extras] }
})

export const ROPA_DB = {
  ..._base,
  total: _base.total + RBF_ADDITIONS.length,
  departments: _depts,
}

export function getAllDepts(): DeptSummary[] {
  return ROPA_DB.departments
}

export function getDept(name: string): DeptSummary | undefined {
  return ROPA_DB.departments.find((d) => d.dept === name)
}

export function getDeptLawful(dept: DeptSummary): string {
  // Find the most common lawSection
  const counts: Record<string, number> = {}
  for (const a of dept.activities) {
    const k = a.lawSection || 'ม.24'
    counts[k] = (counts[k] ?? 0) + 1
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'ม.24'
}

export function countSensitive(dept: DeptSummary): number {
  return dept.activities.filter((a) => a.sensitive).length
}

// ─── Canonical lookup lists (derived from cleaned data) ───────────────────

/** 18 canonical data-subject types, ordered by frequency in RoPA */
export const CANONICAL_SUBJECTS: string[] = [
  'พนักงาน',
  'กรรมการบริษัท',
  'คู่ค้า',
  'แรงงานต่างด้าว',
  'ลูกค้า',
  'ผู้สมัครงาน',
  'ผู้ตรวจสอบภายใน',
  'บุคคลภายนอก',
  'ผู้บริหาร',
  'หน่วยงานภายนอก',
  'ผู้ถือหุ้น',
  'ผู้มีส่วนได้เสีย',
  'บุคคลทั่วไป',
  'ผู้ตรวจสอบบัญชี',
  'กรรมการบริษัท / เลขานุการบริษัท',
  'กรรมการบริษัท (Outsource)',
  'พนักงาน (Outsource)',
  'เจ้าหน้าที่คุ้มครองข้อมูล (DPO)',
]

/** Common personal data types, ordered by frequency */
export const CANONICAL_DATA_TYPES: string[] = [
  'ชื่อ-นามสกุล',
  'ลายมือชื่อ',
  'เบอร์โทรศัพท์',
  'ที่อยู่',
  'วันเดือนปีเกิด',
  'อีเมล',
  'ตำแหน่ง',
  'รูปภาพ',
  'หมายเลขประจำตัวประชาชน',
  'เพศ',
  'สัญชาติ',
  'หมายเลขประจำตัวหนังสือเดินทาง',
  'อายุ',
  'เลขทะเบียนรถ',
  'ศาสนา',
  'รหัสพนักงาน',
  'ใบอนุญาต จป.วิชาชีพ',
  'ID LINE',
  'ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)',
  'ชื่อ-นามสกุล (บิดา-มารดา)',
  'เลขบัญชีธนาคาร',
  'สถานที่เกิด',
  'ประวัติการศึกษา',
  'ประวัติการทำงาน',
  'เลขใบอนุญาตทำงาน',
  'Barcode ตม.',
  'ข้อมูลสุขภาพ',
  'แผนก',
  'ประวัติการดำรงตำแหน่ง',
  'ประวัติการอบรม',
  'จำนวนหุ้นที่ถือครอง',
  'สถานภาพ',
]

/** Normalise a free-text dataSubject to the nearest canonical value (exact match first, then prefix) */
export function normaliseSubject(raw: string): string {
  const t = raw.trim()
  if (CANONICAL_SUBJECTS.includes(t)) return t
  const found = CANONICAL_SUBJECTS.find(s => t.includes(s) || s.includes(t))
  return found ?? t
}

// ─── Subject → Data-Type mapping (derived from cleaned RoPA) ─────────────────

export interface SubjectDataProfile {
  /** ประเภทข้อมูลส่วนบุคคลทั้งหมดที่ประมวลผล */
  dataTypes: string[]
  /** ข้อมูลอ่อนไหว ม.26 ที่ต้องได้รับความยินยอมโดยชัดแจ้ง */
  sensitiveTypes: string[]
}

/** Mapping เจ้าของข้อมูล → ประเภทข้อมูลที่ประมวลผลจริง (จาก RoPA ที่ cleanse แล้ว) */
export const SUBJECT_DATA_MAP: Record<string, SubjectDataProfile> = {
  'พนักงาน': {
    dataTypes: ['ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)','ข้อมูลสุขภาพ','ความสัมพันธ์','จำนวนหุ้นที่ถือครอง','ชื่อ-นามสกุล','ตำแหน่ง','ทะเบียนบ้าน','ที่อยู่','ประวัติการดำรงตำแหน่ง','ประวัติการทำงาน','ประวัติการศึกษา','ประวัติการอบรม','ภาพเคลื่อนไหวบุคคล','รหัสพนักงาน','รูปภาพ','ลายมือชื่อ','วันเดือนปีเกิด','ศาสนา','สถานภาพ','สัญชาติ','หมายเลขประจำตัวประชาชน','หมายเลขประจำตัวหนังสือเดินทาง','อายุ','อีเมล','เงินเดือน','เชื้อชาติ','เบอร์โทรศัพท์','เพศ','เลขทะเบียนรถ','เลขบัญชีธนาคาร','เลขประกันสังคม','แผนก'],
    sensitiveTypes: ['ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)','ข้อมูลสุขภาพ','ศาสนา','เชื้อชาติ'],
  },
  'กรรมการบริษัท': {
    dataTypes: ['จำนวนหุ้นที่ถือครอง','ชื่อ-นามสกุล','ชื่อ-นามสกุล (คู่สมรสของบุตร)','ชื่อ-นามสกุล (คู่สมรสของบุตรบุญธรรม)','ชื่อ-นามสกุล (บิดา-มารดา)','ชื่อ-นามสกุลเดิม','ตำแหน่ง','ที่อยู่','ประวัติการดำรงตำแหน่ง','ประวัติการทำงาน','ประวัติการศึกษา','ประวัติการอบรม','รูปภาพ','ลายมือชื่อ','วันเดือนปีเกิด','ศาสนา','สัญชาติ','หมายเลขบัตรประชาชน (คู่สมรส)','หมายเลขบัตรประชาชน (คู่สมรสของบุตรที่บรรลุนิติภาวะ)','หมายเลขบัตรประชาชน (บิดา)','หมายเลขบัตรประชาชน (บุตร)','หมายเลขบัตรประชาชน (บุตรที่บรรลุนิติภาวะ)','หมายเลขบัตรประชาชน (บุตรที่ยังไม่บรรลุนิติภาวะ)','หมายเลขบัตรประชาชน (บุตรบุญธรรม)','หมายเลขบัตรประชาชน (บุตรบุญธรรมที่ยังไม่บรรลุนิติภาวะ)','หมายเลขบัตรประชาชน (มารดา)','หมายเลขประจำตัวประชาชน','อายุ','อีเมล','เบอร์โทรศัพท์','เพศ'],
    sensitiveTypes: ['ศาสนา'],
  },
  'คู่ค้า': {
    dataTypes: ['ID LINE','ชื่อ-นามสกุล','ชื่อ-นามสกุล (บิดา-มารดา)','ตำแหน่ง','ที่อยู่','รหัสพนักงาน','รูปภาพ','ลายมือชื่อ','วันเดือนปีเกิด','ศาสนา','สัญชาติ','หมายเลขประจำตัวประชาชน','อายุ','อีเมล','เบอร์โทรศัพท์','เพศ','เลขทะเบียนรถ','เลขบัญชีธนาคาร','เลขประจำตัวผู้เสียภาษี'],
    sensitiveTypes: ['ศาสนา'],
  },
  'แรงงานต่างด้าว': {
    dataTypes: ['Barcode ตม.','ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)','ข้อมูลสุขภาพ','ชื่อ-นามสกุล','ที่อยู่','รูปภาพ','ลายนิ้วมือ','ลายมือชื่อ','วันเดือนปีเกิด','สถานที่เกิด','สัญชาติ','หมายเลขประจำตัวหนังสือเดินทาง','อายุ','เบอร์โทรศัพท์','เพศ','เลขใบอนุญาตทำงาน'],
    sensitiveTypes: ['ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)','ข้อมูลสุขภาพ','ลายนิ้วมือ'],
  },
  'ลูกค้า': {
    dataTypes: ['Facebook','ID LINE','ชื่อ-นามสกุล','ตำแหน่ง','ที่อยู่','พฤติกรรมผู้บริโภค','ภาพเคลื่อนไหวบุคคล','รูปภาพ','ลายมือชื่อ','วันเดือนปีเกิด','ศาสนา','หมายเลขประจำตัวประชาชน','อีเมล','เบอร์โทรศัพท์','เลขประจำตัวผู้เสียภาษี'],
    sensitiveTypes: ['พฤติกรรมผู้บริโภค','ศาสนา'],
  },
  'ผู้สมัครงาน': {
    dataTypes: ['ข้อมูลการเลิกจ้าง','ข้อมูลพิพากษา','ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)','ข้อมูลสุขภาพ','ความรู้ด้านภาษาต่างประเทศ','ชื่อ-นามสกุล','ที่อยู่','ประวัติการทำงาน','ประวัติการศึกษา','วันเดือนปีเกิด','ศาสนา','สถานภาพ','สัญชาติ','หมายเลขประจำตัวประชาชน','อายุ','เชื้อชาติ','เบอร์โทรศัพท์','เพศ'],
    sensitiveTypes: ['ข้อมูลการเลิกจ้าง','ข้อมูลพิพากษา','ข้อมูลร่างกาย (ส่วนสูง/น้ำหนัก)','ข้อมูลสุขภาพ','ศาสนา','เชื้อชาติ'],
  },
  'ผู้ตรวจสอบภายใน': {
    dataTypes: ['ข้อมูลใบอนุญาตประกอบวิชาชีพ','ชื่อ-นามสกุล','ตำแหน่ง','ประวัติการทำงาน','ประวัติการศึกษา','รูปภาพ','ลายมือชื่อ','อีเมล','เบอร์โทรศัพท์','เลขทะเบียนผู้สอบบัญชีรับอนุญาต (CPA)'],
    sensitiveTypes: [],
  },
  'บุคคลภายนอก': {
    dataTypes: ['ID LINE','ชื่อ-นามสกุล','ที่อยู่','รูปภาพ','ลายมือชื่อ','หมายเลขประจำตัวประชาชน','อาชีพ','เบอร์โทรศัพท์','เพศ','เลขทะเบียนรถ'],
    sensitiveTypes: [],
  },
  'ผู้บริหาร': {
    dataTypes: ['ชื่อ-นามสกุล','ลายมือชื่อ','วันเดือนปีเกิด','หมายเลขบัตรประชาชน (คู่สมรส)','หมายเลขบัตรประชาชน (บิดา)','หมายเลขบัตรประชาชน (บุตรที่บรรลุนิติภาวะ)','หมายเลขบัตรประชาชน (บุตรที่ยังไม่บรรลุนิติภาวะ)','หมายเลขบัตรประชาชน (มารดา)','อายุ'],
    sensitiveTypes: [],
  },
  'หน่วยงานภายนอก': {
    dataTypes: ['ชื่อ-นามสกุล','ชื่อหน่วยงาน','ตำแหน่ง','ที่อยู่หน่วยงาน','รหัสประจำตัว','รูปภาพ','ลายมือชื่อ','อีเมล','เบอร์โทรศัพท์','เลขบัญชี'],
    sensitiveTypes: [],
  },
  'ผู้ถือหุ้น': {
    dataTypes: ['ชื่อ-นามสกุล','ที่อยู่','หมายเลขประจำตัวประชาชน','อีเมล','เบอร์โทรศัพท์','เลขบัญชีธนาคาร','สัญชาติ'],
    sensitiveTypes: [],
  },
  'ผู้มีส่วนได้เสีย': {
    dataTypes: ['ชื่อ-นามสกุล','ตำแหน่ง','รูปภาพ','ลายมือชื่อ'],
    sensitiveTypes: [],
  },
  'บุคคลทั่วไป': {
    dataTypes: ['ชื่อ-นามสกุล','ใบอนุญาต จป.วิชาชีพ'],
    sensitiveTypes: [],
  },
  'ผู้ตรวจสอบบัญชี': {
    dataTypes: ['ชื่อ-นามสกุล','ประวัติการศึกษา','ลายมือชื่อ','เลขที่ผู้สอบบัญชีรับอนุญาต'],
    sensitiveTypes: [],
  },
  'กรรมการบริษัท / เลขานุการบริษัท': {
    dataTypes: ['ชื่อ-นามสกุล','หมายเลขประจำตัวประชาชน','อีเมล','เบอร์โทรศัพท์'],
    sensitiveTypes: [],
  },
  'กรรมการบริษัท (Outsource)': {
    dataTypes: ['ชื่อ-นามสกุล','ตำแหน่ง','ลายมือชื่อ'],
    sensitiveTypes: [],
  },
  'พนักงาน (Outsource)': {
    dataTypes: ['ชื่อ-นามสกุล','ตำแหน่ง','ลายมือชื่อ'],
    sensitiveTypes: [],
  },
  'เจ้าหน้าที่คุ้มครองข้อมูล (DPO)': {
    dataTypes: ['ชื่อ-นามสกุล','ตำแหน่ง','เบอร์โทรศัพท์','อีเมล'],
    sensitiveTypes: [],
  },
}

/** ตรวจสอบว่า dataType ใดเป็นข้อมูลอ่อนไหว ม.26 */
export function isSensitiveDataType(t: string): boolean {
  const KEYWORDS = ['ศาสนา','สุขภาพ','ร่างกาย','ลายนิ้วมือ','พิพากษา','การเลิกจ้าง','พฤติกรรม','เชื้อชาติ']
  return KEYWORDS.some(k => t.includes(k))
}

/** ดึงประเภทข้อมูลที่ suggest สำหรับ dataSubject ที่กำหนด */
export function getSuggestedDataTypes(subject: string): SubjectDataProfile {
  return SUBJECT_DATA_MAP[subject] ?? { dataTypes: [], sensitiveTypes: [] }
}
