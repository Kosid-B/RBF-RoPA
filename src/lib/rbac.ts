/**
 * แบบจำลองสิทธิ์การเข้าถึงของระบบ (RBAC)
 *
 * ระบบมีช่องทางเข้าใช้งานสองแบบซึ่งมีระดับความน่าเชื่อถือของการยืนยันตัวตนต่างกัน
 * จึงต้องแยกสิทธิ์ให้ชัด มิใช่ถือว่าผู้ใช้ทุกคนเท่ากัน
 *
 *   1. บัญชีระบบ  — อีเมลบริษัทกับรหัสผ่าน ใช้กับงานบริหารจัดการทั้งหมด
 *   2. รหัสพนักงาน — ตัวระบุอย่างเดียว ไม่มีรหัสผ่าน ใช้กับบริการพนักงาน
 *
 * ช่องทางที่สองมีความน่าเชื่อถือต่ำกว่า เพราะรหัสพนักงานเป็นตัวเลขเรียงลำดับที่คาดเดาได้
 * และมิใช่ความลับ จึงให้สิทธิ์ได้เท่าที่จำเป็นตามข้อ 4(6)(ก) ของประกาศ คคส. พ.ศ. 2565
 * ที่กำหนดหลักให้สิทธิ์เท่าที่จำเป็น (least privilege)
 *
 * ไฟล์นี้เป็นแหล่งอ้างอิงเดียวของแบบจำลองสิทธิ์ ใช้ทั้งในโค้ดและในเอกสารวิธีปฏิบัติงาน
 */

export type SystemRole = 'admin' | 'dpo' | 'dept_head' | 'viewer'
/** สิทธิ์ที่ได้จากการยืนยันด้วยรหัสพนักงาน โดยไม่ต้องมีบัญชีระบบ */
export type EmployeeTier = 'employee_code'
export type Principal = SystemRole | EmployeeTier

export const ROLE_LABEL: Record<Principal, string> = {
  admin:         'ผู้ดูแลระบบ',
  dpo:           'เจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล',
  dept_head:     'หัวหน้าแผนก',
  viewer:        'ผู้ดูข้อมูล',
  employee_code: 'พนักงาน (ยืนยันด้วยรหัสพนักงาน)',
}

export const AUTH_METHOD: Record<Principal, string> = {
  admin:         'อีเมลบริษัทและรหัสผ่าน',
  dpo:           'อีเมลบริษัทและรหัสผ่าน',
  dept_head:     'อีเมลบริษัทและรหัสผ่าน',
  viewer:        'อีเมลบริษัทและรหัสผ่าน',
  employee_code: 'รหัสพนักงานที่อยู่ในทะเบียน ไม่มีรหัสผ่าน อายุการยืนยัน 2 ชั่วโมง',
}

/** ความสามารถที่ระบบควบคุม */
export const CAPABILITIES = [
  'ropa.read.own',        // ดูกิจกรรมที่เกี่ยวกับข้อมูลของตนเอง
  'ropa.read.all',        // ดูทะเบียนทั้งหมด
  'ropa.edit.own_dept',   // แก้ไขทะเบียนของแผนกตนเอง
  'ropa.edit.any',        // แก้ไขทะเบียนทุกแผนก
  'ropa.lawbasis.decide', // ตัดสินฐานกฎหมาย
  'ropa.edit.review',     // สอบทานและย้อนกลับการแก้ไขของผู้อื่น
  'lia.fill',             // กรอกเอกสาร LIA
  'lia.approve',          // อนุมัติ LIA
  'lia.assess.batch',     // สั่งประเมินเป็นชุดทั้งองค์กร
  'incident.report',      // แจ้งเหตุการรั่วไหล
  'incident.decide',      // ตัดสินและปรับสถานะเหตุการรั่วไหล
  'objection.file',       // ยื่นคำคัดค้าน
  'objection.decide',     // ตัดสินคำคัดค้าน
  'risk.accept',          // ยอมรับความเสี่ยงคงเหลือ
  'audit.read',           // ดู Audit Trail
  'user.manage',          // จัดการผู้ใช้และสิทธิ์
] as const
export type Capability = typeof CAPABILITIES[number]

export const CAPABILITY_LABEL: Record<Capability, string> = {
  'ropa.read.own':        'ดูกิจกรรมที่ประมวลผลข้อมูลของตนเอง',
  'ropa.read.all':        'ดูทะเบียนบันทึกรายการประมวลผลทั้งหมด',
  'ropa.edit.own_dept':   'แก้ไขทะเบียนของแผนกตนเอง',
  'ropa.edit.any':        'แก้ไขทะเบียนได้ทุกแผนก',
  'ropa.lawbasis.decide': 'ตัดสินฐานการประมวลผลตาม ม.24',
  'ropa.edit.review':     'สอบทานและย้อนกลับการแก้ไขของผู้อื่น',
  'lia.fill':             'กรอกเอกสารประเมินประโยชน์โดยชอบ',
  'lia.approve':          'อนุมัติเอกสาร LIA',
  'lia.assess.batch':     'สั่งประเมินฐานกฎหมายเป็นชุดทั้งองค์กร',
  'incident.report':      'แจ้งเหตุการรั่วไหลของข้อมูล',
  'incident.decide':      'ตัดสินและปรับสถานะเหตุการรั่วไหล',
  'objection.file':       'ยื่นคำคัดค้านการประมวลผล',
  'objection.decide':     'ตัดสินคำคัดค้านตาม ม.32',
  'risk.accept':          'ยอมรับความเสี่ยงคงเหลือ',
  'audit.read':           'ดูบันทึกการเข้าถึงย้อนหลัง',
  'user.manage':          'จัดการผู้ใช้และสิทธิ์',
}

const ALL: Capability[] = [...CAPABILITIES]

export const MATRIX: Record<Principal, Capability[]> = {
  admin: ALL,

  dpo: ALL.filter(c => c !== 'user.manage'),

  dept_head: [
    'ropa.read.all', 'ropa.edit.own_dept', 'lia.fill', 'incident.report', 'objection.file',
  ],

  viewer: ['ropa.read.all'],

  /**
   * รหัสพนักงานให้สิทธิ์แก้ไขทะเบียนของแผนกตนเองได้
   * เพราะผู้ปฏิบัติงานในแผนกคือผู้ที่ทราบข้อเท็จจริงของกิจกรรมดีที่สุด
   * และ ม.39 กำหนดให้ทะเบียนต้องถูกต้องเป็นปัจจุบัน
   *
   * แต่ไม่ให้สิทธิ์ตัดสินฐานกฎหมาย อนุมัติ LIA หรือสอบทานการแก้ไขของผู้อื่น
   * เพราะเป็นอำนาจของ DPO ตาม ม.41 และการยืนยันด้วยรหัสอย่างเดียวยังไม่เพียงพอ
   * ที่จะรองรับการตัดสินใจซึ่งมีผลผูกพันทางกฎหมาย
   */
  employee_code: [
    'ropa.read.own', 'ropa.edit.own_dept', 'incident.report', 'objection.file',
  ],
}

export function can(principal: Principal, capability: Capability): boolean {
  return MATRIX[principal].includes(capability)
}

/** มาตรการชดเชยสำหรับช่องทางที่ยืนยันตัวตนด้วยรหัสพนักงานอย่างเดียว */
export const EMPLOYEE_CODE_SAFEGUARDS = [
  'จำกัดขอบเขตการแก้ไขไว้เฉพาะกิจกรรมของแผนกตนเอง',
  'ฐานกฎหมายและการจัดประเภทข้อมูลอ่อนไหวแก้ไขไม่ได้',
  'เก็บค่าเดิมไว้ทุกครั้ง จึงย้อนกลับได้ทุกรายการ',
  'บันทึกการแก้ไขทุกครั้งใน Audit Trail พร้อมแผนกของผู้แก้',
  'จำกัดการยืนยันตัวตน 10 ครั้งต่อ 10 นาทีต่อหนึ่งหมายเลขไอพี',
  'การยืนยันมีอายุ 2 ชั่วโมง แล้วต้องยืนยันใหม่',
] as const
