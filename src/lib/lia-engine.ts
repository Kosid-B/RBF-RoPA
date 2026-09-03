import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { audit } from './audit'
import { setLiaAssessment, type LiaAssessment, type LiaRecord } from './lia-store'
import { suggestLaws } from './law-library'
import items from '@/data/lia-items.json'
import ropa from '@/data/ropa-data.json'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

/**
 * ฐานการประมวลผลที่ผู้ควบคุมข้อมูลภาคเอกชนเลือกใช้ได้
 * ม.24(4) เป็นภารกิจของรัฐ จึงไม่อยู่ในตัวเลือก และความยินยอมอยู่ที่ ม.19 มิใช่ ม.24(1)
 */
const BASES = ['ม.19', 'ม.24(1)', 'ม.24(2)', 'ม.24(3)', 'ม.24(5)', 'ม.24(6)'] as const

/**
 * หมวดประโยชน์โดยชอบที่มีแนวคำวินิจฉัยรองรับ
 * ใช้เป็นเกณฑ์ขั้นที่หนึ่งของการทดสอบสามขั้น เพื่อไม่ให้ "ประโยชน์ที่อ้าง" เป็นถ้อยคำลอย ๆ
 */
const PURPOSE_CATEGORIES = [
  'security',      // ความมั่นคงปลอดภัยของเครือข่ายและสารสนเทศ
  'internal_admin', // การบริหารจัดการภายในองค์กรหรือภายในกลุ่มบริษัท
  'contract_debt',  // การติดตามหนี้ตามสัญญาที่มีผลบังคับ
  'asset_protect',  // การปกป้องทรัพย์สินและข้อมูลลับขององค์กร
  'due_diligence',  // การตรวจสอบคู่ค้าผ่านช่องทางที่ได้รับอนุญาต
  'other',
] as const

/**
 * รูปแบบที่ถือว่าใช้ฐานประโยชน์โดยชอบไม่ได้ตั้งแต่ต้น
 * ตรวจที่ฝั่งระบบด้วย ไม่พึ่งดุลพินิจของโมเดลอย่างเดียว
 * เพราะเป็นข้อห้ามเชิงหลักการ มิใช่เรื่องที่แก้ได้ด้วยการเพิ่มมาตรการ
 */
const PROHIBITED_PATTERNS: [RegExp, string][] = [
  [/keylog|บันทึกการกดแป้น|ดักจับการพิมพ์|สอดส่องหน้าจอ|แอบดูหน้าจอ/i,
    'การสอดส่องการใช้งานของพนักงานในลักษณะดักจับทุกการกระทำ เกินความจำเป็นตาม ม.22 และไม่ผ่านการชั่งน้ำหนัก'],
  [/ขายข้อมูล|ขายรายชื่อ|ให้เช่าข้อมูล|นายหน้าข้อมูล|data brok/i,
    'การส่งต่อข้อมูลส่วนบุคคลเพื่อประโยชน์ทางการค้าของบุคคลที่สาม ใช้ฐาน ม.24(5) ไม่ได้ ต้องใช้ความยินยอมตาม ม.19'],
  [/เผยแพร่สาธารณะ|เปิดเผยต่อสาธารณะ|public directory|เปิดให้ค้นหาได้ทั่วไป/i,
    'การเปิดเผยข้อมูลส่วนบุคคลต่อสาธารณะโดยไม่จำกัดขอบเขต เกินความคาดหมายตามสมควรของเจ้าของข้อมูล'],
  [/ติดตามพฤติกรรมข้ามเว็บ|cross-site track|ติดตามข้ามแพลตฟอร์ม|โฆษณาเจาะจงบุคคล/i,
    'การติดตามพฤติกรรมข้ามระบบโดยไม่มีช่องทางปฏิเสธที่ใช้ได้จริง ต้องใช้ความยินยอมตาม ม.19'],
]

const tool: Anthropic.Tool = {
  name: 'assess_lia',
  description: 'ประเมินฐานการประมวลผลและการทดสอบสามขั้นของ LIA ตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562',
  input_schema: {
    type: 'object' as const,
    properties: {
      purposeAlignment: {
        type: 'string',
        enum: ['aligned', 'partial', 'mismatch'],
        description: 'วัตถุประสงค์ที่ผู้ใช้ระบุ สอดคล้องกับกิจกรรมและประเภทข้อมูลใน RoPA หรือไม่',
      },
      purposeFinding: { type: 'string', description: 'อธิบายความสอดคล้องหรือไม่สอดคล้อง อ้าง ม.21 การใช้นอกวัตถุประสงค์ และ ม.22 เก็บเท่าที่จำเป็น' },
      recommendedBasis: { type: 'string', enum: [...BASES], description: 'ฐานที่ควรใช้จริงสำหรับวัตถุประสงค์นี้' },
      basisReason: { type: 'string', description: 'เหตุผลที่เลือกฐานนี้ และเหตุผลที่ไม่ใช้ฐานอื่นที่ใกล้เคียง' },
      lawCodes: {
        type: 'array',
        items: { type: 'string' },
        description: 'รหัสกฎหมายในคลังของบริษัทที่บังคับให้ทำกิจกรรมนี้ เช่น SO18 ' +
          'ใช้เมื่อฐานที่เสนอคือ ม.24(6) เท่านั้น ให้ระบุเฉพาะรหัสที่ปรากฏในรายการที่แนบมา ' +
          'ห้ามสร้างรหัสขึ้นเอง หากไม่มีฉบับใดในรายการที่บังคับกิจกรรมนี้ ให้ส่งรายการว่าง',
      },
      liaRequired: { type: 'boolean', description: 'ต้องจัดทำ LIA หรือไม่ — จำเป็นเมื่อฐานที่ควรใช้คือ ม.24(5) เท่านั้น' },
      sensitiveFlag: { type: 'boolean', description: 'มีข้อมูลอ่อนไหวตาม ม.26 ซึ่งฐาน ม.24 เพียงลำพังใช้ไม่ได้' },
      purposeCategory: {
        type: 'string',
        enum: [...PURPOSE_CATEGORIES],
        description: 'หมวดของประโยชน์ที่อ้าง — security ความมั่นคงปลอดภัยสารสนเทศ · internal_admin การบริหารภายใน · contract_debt ติดตามหนี้ตามสัญญา · asset_protect ปกป้องทรัพย์สินและข้อมูลลับ · due_diligence ตรวจสอบคู่ค้า · other อื่น ๆ',
      },
      purposeTest: { type: 'string', description: 'ขั้นที่ 1 ประโยชน์โดยชอบคืออะไร ใครได้ประโยชน์ ชอบด้วยกฎหมายหรือไม่ และเหตุใดจึงจัดอยู่ในหมวดที่เลือก' },
      lessIntrusiveOption: { type: 'string', description: 'วิธีที่กระทบน้อยกว่าซึ่งพิจารณาแล้ว และเหตุผลที่ใช้ไม่ได้ หากไม่มีให้ระบุว่าไม่มีวิธีอื่น' },
      necessityTest: { type: 'string', description: 'ขั้นที่ 2 จำเป็นต้องใช้ข้อมูลนี้หรือไม่ มีวิธีอื่นที่กระทบน้อยกว่าหรือไม่' },
      balancingTest: { type: 'string', description: 'ขั้นที่ 3 ชั่งน้ำหนักกับสิทธิของเจ้าของข้อมูล ความคาดหมายตามสมควร และผลกระทบที่อาจเกิด' },
      balancingOutcome: {
        type: 'string',
        enum: ['pass', 'conditional', 'fail'],
        description: 'ผ่าน / ผ่านโดยมีเงื่อนไขต้องติดตั้งมาตรการเพิ่ม / ไม่ผ่าน ต้องเปลี่ยนฐานหรือยุติกิจกรรม',
      },
      safeguards: { type: 'array', items: { type: 'string' }, description: 'มาตรการคุ้มครองที่ควรติดตั้ง 3 ถึง 6 ข้อ' },
      objectionChannel: { type: 'string', description: 'ช่องทางที่เจ้าของข้อมูลใช้สิทธิคัดค้านตาม ม.32' },
      dataMinimisation: { type: 'string', description: 'ข้อมูลที่เก็บเกินความจำเป็นตาม ม.22 หากไม่มีให้ระบุว่าไม่พบ' },
      warnings: { type: 'array', items: { type: 'string' }, description: 'ข้อควรระวังทางกฎหมาย' },
      summary: { type: 'string', description: 'ข้อสรุปสำหรับ DPO ไม่เกิน 3 บรรทัด' },
    },
    required: [
      'purposeAlignment', 'purposeFinding', 'recommendedBasis', 'basisReason',
      'liaRequired', 'sensitiveFlag', 'purposeCategory', 'purposeTest', 'lessIntrusiveOption', 'necessityTest', 'balancingTest',
      'balancingOutcome', 'safeguards', 'objectionChannel', 'dataMinimisation', 'warnings', 'summary', 'lawCodes',
    ],
  },
}

const SYSTEM_PROMPT = `คุณเป็นผู้ช่วยเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล (DPO) ของบริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)
หน้าที่: ประเมินว่าวัตถุประสงค์ที่ผู้ใช้ระบุ ควรใช้ฐานการประมวลผลใด และหากเป็นฐานประโยชน์โดยชอบด้วยกฎหมาย
ให้ทำการทดสอบสามขั้นของ Legitimate Interests Assessment

เลขมาตราที่ถูกต้อง ห้ามคลาดเคลื่อน:
- ม.19 ความยินยอม — มิใช่อนุมาตราใดของ ม.24
- ม.24(1) จดหมายเหตุ เอกสารประวัติศาสตร์ การศึกษาวิจัย หรือสถิติ
- ม.24(2) ป้องกันหรือระงับอันตรายต่อชีวิต ร่างกาย หรือสุขภาพของบุคคล
- ม.24(3) จำเป็นเพื่อการปฏิบัติตามสัญญาซึ่งเจ้าของข้อมูลเป็นคู่สัญญา หรือดำเนินการตามคำขอก่อนเข้าทำสัญญา
- ม.24(4) ภารกิจเพื่อประโยชน์สาธารณะหรือการใช้อำนาจรัฐ — บริษัทเอกชนใช้ไม่ได้ ห้ามเสนอ
- ม.24(5) ประโยชน์โดยชอบด้วยกฎหมายของผู้ควบคุมหรือบุคคลอื่น — ต้องทำ LIA และต้องไม่เกินความคาดหมายของเจ้าของข้อมูล
- ม.24(6) ปฏิบัติตามกฎหมายของผู้ควบคุมข้อมูล
- ม.26 ข้อมูลอ่อนไหว ต้องมีฐานตาม ม.26 ต่างหาก ฐาน ม.24 เพียงลำพังใช้ไม่ได้
- ม.21 ห้ามใช้นอกวัตถุประสงค์ที่แจ้งไว้ · ม.22 เก็บเท่าที่จำเป็น · ม.32 สิทธิคัดค้าน

หลักการตัดสิน:
1. ถ้ามีกฎหมายเฉพาะบังคับให้ทำ ให้ใช้ ม.24(6) ไม่ใช่ ม.24(5)
   เมื่อเลือก ม.24(6) ต้องระบุรหัสกฎหมายในช่อง lawCodes โดยเลือกจากรายการกฎหมายในคลังของบริษัทที่แนบมาเท่านั้น
   ห้ามเขียนชื่อกฎหมายขึ้นเองแม้จะมั่นใจ เพราะทะเบียนนี้เป็นหลักฐานที่ต้องตรวจสอบย้อนกลับได้
   ถ้าไม่มีฉบับใดในรายการที่บังคับกิจกรรมนี้จริง ให้เลือกฐานอื่นที่เหมาะสมแทน
   และห้ามอ้างพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคลเองเป็นเหตุให้ประมวลผล
   เพราะกฎหมายฉบับนั้นกำกับวิธีการประมวลผล มิได้บังคับให้เก็บข้อมูล
   เว้นแต่หน้าที่ที่กฎหมายนั้นกำหนดไว้โดยตรง เช่น การแจ้งข้อมูลเจ้าหน้าที่คุ้มครองข้อมูลตาม ม.41
2. ถ้าเจ้าของข้อมูลเป็นคู่สัญญาโดยตรงและกิจกรรมเป็นการปฏิบัติตามสัญญานั้น ให้ใช้ ม.24(3)
3. ฐาน ม.24(5) ใช้กับงานภายในองค์กรที่จำเป็นตามสมควรและอยู่ในความคาดหมาย
   หมวดที่มีแนวคำวินิจฉัยรองรับ ได้แก่ ความมั่นคงปลอดภัยของเครือข่ายและสารสนเทศ
   การบริหารจัดการภายในองค์กรหรือภายในกลุ่มบริษัท การติดตามหนี้ตามสัญญาที่มีผลบังคับ
   การปกป้องทรัพย์สินและข้อมูลลับขององค์กร และการตรวจสอบคู่ค้าผ่านช่องทางที่ได้รับอนุญาต
   ถ้าจัดเข้าหมวดใดไม่ได้เลย ให้เลือก other และทบทวนว่าฐานนี้เหมาะสมจริงหรือไม่

   รูปแบบที่ใช้ฐานนี้ไม่ได้ตั้งแต่ต้น ให้ผลการชั่งน้ำหนักเป็น fail เสมอ
   ได้แก่ การดักจับการใช้งานของพนักงานทุกการกระทำ การส่งต่อข้อมูลเพื่อประโยชน์ทางการค้าของบุคคลที่สาม
   การเปิดเผยต่อสาธารณะโดยไม่จำกัดขอบเขต และการติดตามพฤติกรรมข้ามระบบโดยไม่มีช่องทางปฏิเสธที่ใช้ได้จริง
4. ถ้าเจ้าของข้อมูลคาดไม่ถึงหรือกระทบสิทธิอย่างมีนัยสำคัญ ให้ผลการชั่งน้ำหนักเป็น conditional หรือ fail
5. ถ้าฐานที่ควรใช้ไม่ใช่ ม.24(5) ให้ liaRequired เป็นเท็จ และอธิบายว่าไม่ต้องทำ LIA เพราะเหตุใด
6. ถ้าวัตถุประสงค์ที่ผู้ใช้ระบุกว้างกว่าหรือต่างจากกิจกรรมใน RoPA ให้ตอบ mismatch หรือ partial และเตือนตาม ม.21

7. การตลาดหรือการเปิดเผยข้อมูลพนักงานต่อบุคคลภายนอกที่เจ้าของข้อมูลคาดไม่ถึง
   ให้ถือว่าเกินความคาดหมายตามสมควร จึงต้องใช้ฐาน ม.19 ความยินยอม
   และให้ผลการชั่งน้ำหนักเป็น fail มิใช่ conditional เพราะฐาน ม.24(5) ใช้ไม่ได้ตั้งแต่ต้น

ห้ามอ้างเลขมาตราที่ไม่ได้ระบุไว้ข้างต้นโดยเด็ดขาด การแจ้งเจ้าของข้อมูลคือ ม.23
สิทธิเจ้าของข้อมูลคือ ม.30 ถึง ม.35 และ ม.73 หากไม่แน่ใจเลขมาตรา ให้บรรยายโดยไม่ต้องอ้างเลข

ตอบเป็นภาษาไทย กระชับ อ้างมาตราทุกครั้ง แต่ละช่องไม่เกิน 5 บรรทัด
ห้ามใส่สัญลักษณ์หรืออิโมจิใด ๆ ในคำตอบ
ผลนี้เป็นข้อเสนอให้ DPO พิจารณา มิใช่คำวินิจฉัยเด็ดขาด`

type Activity = {
  id: string; dept: string; activity: string; purpose: string
  dataSubject: string; dataTypes: string; recipients: string
  retention: string; securityMeasures: string
  sensitive?: boolean; sensitiveType?: string
  lawSection?: string; lawDoc?: string
}

/** หา กิจกรรมจากทะเบียน LIA ก่อน ถ้าไม่พบให้ค้นจาก RoPA ทั้งหมด */
export function findActivity(id: string): Activity | null {
  const inRopa = (ropa as Activity[]).find(r => r.id === id)
  const inLia = (items as Activity[]).find(i => i.id === id)
  if (!inLia) return inRopa ?? null
  // ทะเบียน LIA ไม่ได้เก็บ lawSection ไว้ จึงต้องอ่านฐานเดิมจาก RoPA มาประกอบ
  // มิฉะนั้นระบบจะชี้ไม่ได้ว่าฐานที่เสนอต่างจากฐานที่บันทึกไว้หรือไม่
  return { ...inLia, lawSection: inRopa?.lawSection ?? '', lawDoc: inRopa?.lawDoc ?? '' }
}


export type Activity2 = ReturnType<typeof findActivity>

export type AssessResult =
  | { ok: true; assessment: LiaAssessment; activity: Activity; stored: LiaRecord | null }
  | { ok: false; status: number; error: string }

/**
 * ประเมินฐานกฎหมายและการทดสอบสามขั้นของกิจกรรมหนึ่งรายการ
 * แยกออกจากชั้น HTTP เพื่อให้การประเมินทีละรายการและการประเมินเป็นชุด
 * ใช้ตรรกะเดียวกันทุกประการ มิฉะนั้นผลจากสองเส้นทางจะไม่ตรงกัน
 */
export async function assessActivity(
  id: string,
  purpose: string | undefined,
  actor: string,
  ip?: string,
  /**
   * ค่าที่เพิ่งถูกแก้ไขและยังไม่อยู่ในไฟล์ต้นฉบับ
   * ต้องประเมินจากค่าที่แก้แล้ว มิฉะนั้นจะได้ฐานกฎหมายของข้อเท็จจริงเดิมที่เลิกใช้ไปแล้ว
   */
  overrides?: Partial<Activity>,
): Promise<AssessResult> {
  const base = findActivity(id)
  const act = base ? { ...base, ...(overrides ?? {}) } : null
  if (!act) return { ok: false, status: 404, error: 'ไม่พบกิจกรรมนี้ในทะเบียน RoPA' }

  // วัตถุประสงค์ที่ผู้ใช้กำหนด เป็นตัวตั้งของการประเมิน ถ้าไม่ระบุให้ใช้ที่บันทึกไว้ใน RoPA
  const statedPurpose = (purpose ?? '').trim() || act.purpose
  if (!statedPurpose) {
    return { ok: false, status: 400, error: 'ต้องระบุวัตถุประสงค์การประมวลผล เพราะเป็นตัวตั้งของการพิจารณาฐานกฎหมาย' }
  }

  /**
   * เมื่อข้อเท็จจริงถูกแก้ไข ต้องเตือนไม่ให้ยึดฐานเดิมและกฎหมายอ้างอิงเดิม
   * เพราะทั้งสองอย่างผูกกับวัตถุประสงค์ก่อนแก้ ซึ่งอาจเลิกใช้ไปแล้ว
   * การทดสอบพบว่าหากไม่เตือน โมเดลจะสร้างเหตุผลเชื่อมโยงกฎหมายเดิมเข้ากับวัตถุประสงค์ใหม่
   */
  const editedFields = Object.keys(overrides ?? {})
  const editedNote = editedFields.length
    ? `

คำเตือน: ข้อเท็จจริงของกิจกรรมนี้เพิ่งถูกแก้ไขในช่อง ${editedFields.join(', ')}
ฐานที่บันทึกไว้เดิมและกฎหมายที่อ้างอิงไว้เดิม ผูกกับข้อเท็จจริงก่อนการแก้ไข
ห้ามถือว่ากฎหมายอ้างอิงเดิมครอบคลุมวัตถุประสงค์ใหม่โดยอัตโนมัติ
ให้พิจารณาว่ากฎหมายนั้นบังคับให้ทำสิ่งที่ระบุในวัตถุประสงค์ใหม่จริงหรือไม่
หากไม่ใช่ ให้เลือกฐานตามข้อเท็จจริงใหม่ และอธิบายว่าเหตุใดฐานเดิมจึงใช้ไม่ได้อีก`
    : ''

  /**
   * แนบเฉพาะกฎหมายที่น่าจะเกี่ยวข้องกับกิจกรรมนี้ ไม่แนบทั้งคลัง
   * เพื่อให้โมเดลเลือกจากของจริง แทนการสร้างชื่อกฎหมายขึ้นเอง
   */
  const candidates = suggestLaws(
    [act.activity, act.purpose, act.dept, statedPurpose].join(' '), 8)
  const lawList = candidates.length
    ? '\n\nกฎหมายในคลังของบริษัทที่อาจเกี่ยวข้องกับกิจกรรมนี้ ให้เลือกอ้างจากรายการนี้เท่านั้น\n'
      + candidates.map((l, i) => `${i + 1}. [${l.code}] ${l.title}`).join('\n')
    : '\n\nไม่พบกฎหมายในคลังของบริษัทที่ตรงกับกิจกรรมนี้'

  const userPrompt = `วัตถุประสงค์การประมวลผลที่ผู้ใช้กำหนด:
${statedPurpose}

ข้อมูลกิจกรรมจากทะเบียน RoPA:
- รหัส: ${act.id}
- แผนก: ${act.dept}
- กิจกรรม: ${act.activity}
- วัตถุประสงค์ที่บันทึกไว้เดิม: ${act.purpose || 'ไม่ได้ระบุ'}
- เจ้าของข้อมูล: ${act.dataSubject || 'ไม่ได้ระบุ'}
- ประเภทข้อมูล: ${act.dataTypes || 'ไม่ได้ระบุ'}
- ผู้รับข้อมูล: ${act.recipients || 'ไม่มี'}
- ระยะเวลาเก็บ: ${act.retention || 'ไม่ได้กำหนด'}
- มาตรการที่มีอยู่: ${act.securityMeasures || 'ไม่ได้ระบุ'}
- ข้อมูลอ่อนไหว: ${act.sensitive ? 'ใช่ (' + (act.sensitiveType || 'ไม่ระบุประเภท') + ')' : 'ไม่'}
- ฐานที่บันทึกไว้เดิม: ${act.lawSection || 'ไม่ได้ระบุ'}${act.lawDoc ? ' อ้างอิง ' + act.lawDoc : ''}

ประเมินโดยใช้วัตถุประสงค์ที่ผู้ใช้กำหนดเป็นตัวตั้ง แล้วตรวจว่าสอดคล้องกับกิจกรรมและประเภทข้อมูลข้างต้นหรือไม่` + lawList + editedNote

  async function generate(maxTokens: number) {
    const resp = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: maxTokens,
      system: SYSTEM_PROMPT,
      tools: [tool],
      tool_choice: { type: 'tool', name: 'assess_lia' },
      messages: [{ role: 'user', content: userPrompt }],
    })
    const b = resp.content.find(x => x.type === 'tool_use')
    return { resp, block: b?.type === 'tool_use' ? b : null }
  }

  // เผื่อโควตาให้พอปิด tool call ทั้งก้อน มิฉะนั้นฟิลด์ท้าย ๆ จะหายไปเงียบ ๆ
  let { resp, block } = await generate(6000)
  if (resp.stop_reason === 'max_tokens') {
    ;({ resp, block } = await generate(12000))
  }
  if (!block) return { ok: false, status: 500, error: 'AI ไม่สามารถประเมินได้ กรุณาลองใหม่' }
  if (resp.stop_reason === 'max_tokens') {
    return { ok: false, status: 502, error: 'ผลการประเมินยาวเกินโควตาจึงถูกตัดกลางคัน กรุณาสั่งประเมินใหม่' }
  }

  const raw = block.input as Record<string, unknown>

  // ฐานที่เสนอต้องเป็นฐานที่ผู้ควบคุมข้อมูลภาคเอกชนใช้ได้เท่านั้น
  const basis = String(raw.recommendedBasis ?? '')
  if (!BASES.includes(basis as typeof BASES[number])) {
    return { ok: false, status: 502, error: 'AI เสนอฐาน ' + basis + ' ซึ่งไม่ถูกต้องสำหรับผู้ควบคุมข้อมูลภาคเอกชน' }
  }

  /**
   * มาตราที่อนุญาตให้อ้างได้ในผลประเมิน
   * เคยพบว่าโมเดลอ้าง ม.14 ว่าเป็นหน้าที่แจ้งเจ้าของข้อมูล ซึ่งที่ถูกคือ ม.23
   */
  const ALLOWED_SECTIONS = new Set([
    '19', '21', '22', '23', '24', '25', '26', '27', '28', '29',
    '30', '31', '32', '33', '34', '35', '37', '39', '40', '41', '73',
  ])
  const badSections = (text: string) =>
    [...text.matchAll(/ม\.\s?(\d+)/g)].map(m => m[1]).filter(n => !ALLOWED_SECTIONS.has(n))

  const warnings = (Array.isArray(raw.warnings) ? raw.warnings.map(String) : [])
    .map(w => w.replace(/[^\S ]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)

  // ด่านตรวจรูปแบบต้องห้าม ตรวจจากวัตถุประสงค์โดยตรง ไม่พึ่งดุลพินิจของโมเดล
  const prohibited = PROHIBITED_PATTERNS
    .filter(([re]) => re.test(statedPurpose))
    .map(([, reason]) => reason)
  warnings.unshift(...prohibited)

  const suspect = [...new Set(
    [...warnings, String(raw.basisReason ?? ''), String(raw.summary ?? '')].flatMap(badSections))]
  if (suspect.length) {
    warnings.unshift('ระบบพบการอ้างมาตราที่ไม่อยู่ในขอบเขตการประเมิน (ม.' + suspect.join(', ม.') + ') DPO ต้องตรวจสอบก่อนนำไปใช้')
  }
  // ข้อมูลอ่อนไหวใน RoPA เป็นข้อเท็จจริง จึงต้องเตือนเสมอแม้ AI จะไม่ได้ตั้งธง
  if (act.sensitive && !raw.sensitiveFlag) {
    warnings.unshift('ทะเบียน RoPA ระบุว่ากิจกรรมนี้มีข้อมูลอ่อนไหว จึงต้องมีฐานตาม ม.26 ประกอบด้วยเสมอ')
  }

  /**
   * ตรวจว่าชื่อกฎหมายที่อ้างมีอยู่ในคลังจริง
   * หากโมเดลสร้างชื่อขึ้นเอง ต้องดักไว้ก่อนบันทึกลงทะเบียนที่ใช้เป็นหลักฐาน
   */
  /**
   * เทียบด้วยรหัสกฎหมาย มิใช่ชื่อ
   * เพราะชื่อที่อ่านจาก PDF มีอักขระคลาดเคลื่อนจากฟอนต์ราชกิจจานุเบกษา
   * การเทียบชื่อจึงไม่ผ่านแม้ระบบจะอ้างกฎหมายฉบับที่ถูกต้อง
   */
  const codes = (Array.isArray(raw.lawCodes) ? raw.lawCodes.map(String) : [])
    .map(c => c.replace(/[^A-Za-z0-9]/g, '').toUpperCase())
  const matched = candidates.filter(l => codes.includes(l.code.toUpperCase()))
  const unknown = codes.filter(c => !candidates.some(l => l.code.toUpperCase() === c))

  // เก็บชื่อจากคลังของบริษัทเอง มิใช่ชื่อที่โมเดลพิมพ์ จึงตรวจย้อนกลับไปยังไฟล์ต้นฉบับได้เสมอ
  const lawCitation = matched.map(l => `[${l.code}] ${l.title}`).join(' · ')

  if (unknown.length) {
    warnings.unshift(
      `ระบบอ้างรหัสกฎหมาย ${unknown.join(', ')} ที่ไม่มีในคลังของบริษัท จึงไม่บันทึกไว้ DPO ต้องตรวจสอบ`)
  }
  if (basis === 'ม.24(6)' && !matched.length) {
    warnings.unshift(
      'ระบบเสนอฐานหน้าที่ตามกฎหมาย แต่ไม่พบกฎหมายในคลังของบริษัทที่บังคับกิจกรรมนี้ ' +
      'DPO ต้องระบุกฎหมายที่บังคับจริงก่อนใช้ฐานนี้ หรือพิจารณาใช้ฐานอื่น')
  }

  const assessment: LiaAssessment = {
    statedPurpose,
    purposeAlignment: String(raw.purposeAlignment ?? 'partial') as LiaAssessment['purposeAlignment'],
    purposeFinding: String(raw.purposeFinding ?? ''),
    recommendedBasis: basis,
    basisReason: String(raw.basisReason ?? ''),
    currentBasis: act.lawSection ?? '',
    liaRequired: Boolean(raw.liaRequired),
    sensitiveFlag: Boolean(raw.sensitiveFlag) || Boolean(act.sensitive),
    purposeCategory: String(raw.purposeCategory ?? 'other'),
    lawCitation,
    purposeTest: String(raw.purposeTest ?? ''),
    lessIntrusiveOption: String(raw.lessIntrusiveOption ?? ''),
    necessityTest: String(raw.necessityTest ?? ''),
    balancingTest: String(raw.balancingTest ?? ''),
    balancingOutcome: (prohibited.length
      ? 'fail'
      : String(raw.balancingOutcome ?? 'conditional')) as LiaAssessment['balancingOutcome'],
    prohibitedPattern: prohibited.length > 0,
    safeguards: Array.isArray(raw.safeguards) ? raw.safeguards.map(String) : [],
    objectionChannel: String(raw.objectionChannel ?? ''),
    dataMinimisation: String(raw.dataMinimisation ?? ''),
    warnings,
    summary: String(raw.summary ?? ''),
    by: actor,
    at: new Date().toISOString(),
    model: 'claude-haiku-4-5',
  }

  const stored = await setLiaAssessment(act.id, assessment)
  await audit({
    actor,
    action: 'lia.ai_assess',
    target: act.id,
    detail: 'เสนอฐาน ' + assessment.recommendedBasis + ' · ชั่งน้ำหนัก ' + assessment.balancingOutcome,
    ip,
  })

  return { ok: true, assessment, activity: act, stored }
}
