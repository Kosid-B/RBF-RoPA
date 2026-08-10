'use client'
import { useState, useRef, useEffect } from 'react'

// ─── กฎหมาย PDPA ที่เกี่ยวข้องทั้งหมด ────────────────────────────────────────
const LAWS = [
  {
    id: 'pdpa-2562',
    code: 'พ.ร.บ. 2562',
    name: 'พระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562',
    shortName: 'PDPA',
    effectiveDate: '1 มิ.ย. 2565',
    authority: 'รัฐสภาแห่งราชอาณาจักรไทย',
    category: 'กฎหมายหลัก',
    status: 'บังคับใช้',
    sections: [
      { no: 'ม.6', topic: 'ข้อมูลส่วนบุคคล', desc: 'นิยามข้อมูลส่วนบุคคล: ข้อมูลที่ทำให้ระบุตัวบุคคลได้ไม่ว่าทางตรงหรืออ้อม' },
      { no: 'ม.22', topic: 'Data Minimization', desc: 'เก็บรวบรวมเท่าที่จำเป็นตามวัตถุประสงค์ที่กำหนด ไม่เก็บเกินความจำเป็น' },
      { no: 'ม.23', topic: 'ฐานการประมวลผล', desc: 'ต้องมีฐานกฎหมายอย่างใดอย่างหนึ่ง ก่อนประมวลผลข้อมูลส่วนบุคคล' },
      { no: 'ม.24', topic: 'ฐานกฎหมาย 6 ประเภท', desc: 'ความยินยอม / สัญญา / หน้าที่ตามกฎหมาย / ประโยชน์สำคัญต่อชีวิต / ภารกิจรัฐ / ประโยชน์โดยชอบด้วยกฎหมาย' },
      { no: 'ม.26', topic: 'ข้อมูลอ่อนไหว', desc: 'ข้อมูลอ่อนไหว 9 ประเภทต้องขอความยินยอมโดยชัดแจ้ง เว้นแต่มีข้อยกเว้น' },
      { no: 'ม.30', topic: 'การแจ้งวัตถุประสงค์', desc: 'ต้องแจ้งวัตถุประสงค์การเก็บรวบรวมก่อนหรือขณะเก็บข้อมูล' },
      { no: 'ม.32', topic: 'ความปลอดภัย', desc: 'ต้องมีมาตรการรักษาความมั่นคงปลอดภัยที่เหมาะสม' },
      { no: 'ม.37', topic: 'Data Breach', desc: 'แจ้ง PDPC ภายใน 72 ชั่วโมงเมื่อพบการละเมิด หากมีความเสี่ยงสูงต้องแจ้งเจ้าของข้อมูลด้วย' },
      { no: 'ม.39', topic: 'บันทึกรายการ RoPA', desc: 'ผู้ควบคุมต้องจัดทำบันทึกกิจกรรมการประมวลผลข้อมูล (RoPA)' },
      { no: 'ม.41-47', topic: 'สิทธิเจ้าของข้อมูล', desc: 'เข้าถึง / แก้ไข / ลบ / ระงับ / คัดค้าน / โอนย้ายข้อมูล' },
      { no: 'ม.66-67', topic: 'โทษทางแพ่งและอาญา', desc: 'โทษปรับสูงสุด 5 ล้านบาท / จำคุกสูงสุด 1 ปี สำหรับความผิดทางอาญา' },
    ],
    systemApply: [
      { feature: 'RoPA', matra: 'ม.39', desc: 'บันทึกกิจกรรมการประมวลผลทุกแผนก' },
      { feature: 'Consent', matra: 'ม.23-24', desc: 'จัดการฐานกฎหมายและความยินยอม' },
      { feature: 'Data Breach', matra: 'ม.37', desc: 'บันทึกและแจ้งเหตุละเมิดภายใน 72 ชม.' },
      { feature: 'Rights', matra: 'ม.41-47', desc: 'รับและจัดการคำขอใช้สิทธิ' },
      { feature: 'Privacy Notice', matra: 'ม.30', desc: 'แจ้งวัตถุประสงค์และข้อมูลที่เก็บ' },
    ],
    color: 'cyan',
  },
  {
    id: 't0026',
    code: 'ประกาศ T-0026',
    name: 'ประกาศคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล เรื่อง การจัดทำและเก็บรักษาบันทึกรายการของกิจกรรมการประมวลผลข้อมูลส่วนบุคคล พ.ศ. 2565',
    shortName: 'RoPA Guideline',
    effectiveDate: '2565',
    authority: 'คณะกรรมการคุ้มครองข้อมูลส่วนบุคคล (PDPC)',
    category: 'ประกาศกรรมการ',
    status: 'บังคับใช้',
    sections: [
      { no: 'ข้อ 3', topic: 'รายการขั้นต่ำใน RoPA', desc: 'ชื่อและที่อยู่ผู้ควบคุม / วัตถุประสงค์ / ประเภทเจ้าของข้อมูล / ประเภทข้อมูล / ผู้รับข้อมูล / ระยะเวลาเก็บ / มาตรการความปลอดภัย' },
      { no: 'ข้อ 4', topic: 'รูปแบบ RoPA', desc: 'จัดทำเป็นหนังสือหรือระบบอิเล็กทรอนิกส์ก็ได้ และต้องพร้อมให้ PDPC ตรวจสอบ' },
      { no: 'ข้อ 5', topic: 'การเก็บรักษา', desc: 'เก็บรักษาตลอดระยะเวลาที่มีการประมวลผลข้อมูล และหลังจากนั้นตามที่กฎหมายกำหนด' },
    ],
    systemApply: [
      { feature: 'RoPA', matra: 'ข้อ 3', desc: 'ฟอร์ม RoPA ครอบคลุมรายการตาม ข้อ 3 ทุกข้อ' },
      { feature: 'Reports', matra: 'ข้อ 4', desc: 'Export PDF/Excel เพื่อส่ง PDPC ตรวจสอบ' },
    ],
    color: 'blue',
  },
  {
    id: 't0024',
    code: 'ประกาศ T-0024',
    name: 'ประกาศคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล เรื่อง ยกเว้นการจัดทำบันทึกรายการฯ สำหรับกิจการขนาดเล็ก',
    shortName: 'RoPA Exemption',
    effectiveDate: '2565',
    authority: 'คณะกรรมการคุ้มครองข้อมูลส่วนบุคคล (PDPC)',
    category: 'ประกาศกรรมการ',
    status: 'บังคับใช้',
    sections: [
      { no: 'ข้อ 2', topic: 'กิจการที่ได้รับยกเว้น', desc: 'กิจการขนาดเล็กที่มีพนักงานน้อยกว่า 10 คน และรายได้ไม่เกินเกณฑ์ที่กำหนด เว้นแต่มีการเก็บข้อมูลอ่อนไหวหรือส่งต่างประเทศ' },
      { no: 'ข้อ 3', topic: 'เงื่อนไขที่ยกเว้นไม่ได้', desc: 'แม้จะเป็นกิจการขนาดเล็ก หากมีความเสี่ยงสูง เก็บข้อมูลอ่อนไหว หรือส่งข้อมูลออกนอกประเทศ ต้องทำ RoPA' },
    ],
    systemApply: [
      { feature: 'RoPA', matra: 'ข้อ 2-3', desc: 'RBF เป็นองค์กรขนาดใหญ่ จึงไม่ได้รับยกเว้น ต้องทำ RoPA ครบทุกกิจกรรม' },
    ],
    color: 'yellow',
  },
  {
    id: 't0028',
    code: 'ประกาศ T-0028',
    name: 'ประกาศกระทรวงดิจิทัลเพื่อเศรษฐกิจและสังคม เรื่อง มาตรฐานการรักษาความมั่นคงปลอดภัยของข้อมูลส่วนบุคคล พ.ศ. 2563',
    shortName: 'Security Standard',
    effectiveDate: '2563',
    authority: 'กระทรวงดิจิทัลเพื่อเศรษฐกิจและสังคม',
    category: 'ประกาศกระทรวง',
    status: 'บังคับใช้',
    sections: [
      { no: 'ข้อ 3', topic: 'มาตรการองค์กร', desc: 'กำหนดนโยบายและขั้นตอนความปลอดภัย จัดทำบันทึกการเข้าถึง ควบคุมสิทธิผู้ใช้' },
      { no: 'ข้อ 4', topic: 'มาตรการเทคนิค', desc: 'เข้ารหัสข้อมูล (Encryption) ควบคุมการเข้าถึง (Access Control) บันทึก Log การใช้งาน' },
      { no: 'ข้อ 5', topic: 'Audit & Review', desc: 'ตรวจสอบและทบทวนมาตรการอย่างสม่ำเสมอ' },
      { no: 'ข้อ 6', topic: 'Incident Response', desc: 'มีแผนรับมือเหตุการณ์ละเมิดข้อมูล และขั้นตอนแจ้งเหตุ' },
    ],
    systemApply: [
      { feature: 'Authentication', matra: 'ข้อ 3-4', desc: 'NextAuth + Role-based access ควบคุมการเข้าถึง' },
      { feature: 'Data Breach', matra: 'ข้อ 6', desc: 'ระบบบันทึกเหตุละเมิดและ workflow การแจ้งเหตุ' },
      { feature: 'Audit Log', matra: 'ข้อ 4-5', desc: 'บันทึก Log การกระทำสำคัญในระบบ' },
    ],
    color: 'orange',
  },
  {
    id: 't0012',
    code: 'ประกาศ T-0012',
    name: 'ประกาศคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล เรื่อง หลักเกณฑ์การให้ความยินยอม',
    shortName: 'Consent Guideline',
    effectiveDate: '2565',
    authority: 'คณะกรรมการคุ้มครองข้อมูลส่วนบุคคล (PDPC)',
    category: 'ประกาศกรรมการ',
    status: 'บังคับใช้',
    sections: [
      { no: 'ข้อ 3', topic: 'ความยินยอมที่ถูกต้อง', desc: 'ต้องเป็นการแสดงเจตนาอย่างชัดแจ้ง เป็นอิสระ เฉพาะเจาะจง และมีข้อมูลครบถ้วน' },
      { no: 'ข้อ 4', topic: 'การถอนความยินยอม', desc: 'เจ้าของข้อมูลมีสิทธิถอนความยินยอมได้ทุกเมื่อ โดยง่ายพอ ๆ กับการให้ความยินยอม' },
      { no: 'ข้อ 5', topic: 'ความยินยอมเด็ก', desc: 'เด็กอายุต่ำกว่า 10 ปี ต้องได้รับความยินยอมจากผู้ปกครอง' },
      { no: 'ข้อ 7', topic: 'บันทึกหลักฐาน', desc: 'ต้องเก็บหลักฐานการให้ความยินยอมให้ตรวจสอบได้' },
    ],
    systemApply: [
      { feature: 'Consent', matra: 'ข้อ 3-4', desc: 'ระบบ Consent รองรับการให้และถอนความยินยอมพร้อม timestamp' },
      { feature: 'Consent', matra: 'ข้อ 7', desc: 'บันทึก Consent Log ทุก action สามารถตรวจสอบย้อนหลัง' },
    ],
    color: 'green',
  },
  {
    id: 'tdpg3',
    code: 'TDPG 3.0',
    name: 'Thailand Data Protection Guideline 3.0 - C5: แนวปฏิบัติการคุ้มครองข้อมูลส่วนบุคคล',
    shortName: 'TDPG 3.0',
    effectiveDate: 'ธ.ค. 2563',
    authority: 'สำนักงานพัฒนาธุรกรรมทางอิเล็กทรอนิกส์ (ETDA)',
    category: 'แนวปฏิบัติ',
    status: 'ใช้เป็นแนวทาง',
    sections: [
      { no: 'C5.1', topic: 'Data Inventory', desc: 'การสำรวจและจำแนกประเภทข้อมูลส่วนบุคคลทั้งหมดในองค์กร' },
      { no: 'C5.2', topic: 'Privacy by Design', desc: 'ฝัง Privacy Protection ตั้งแต่ขั้นออกแบบระบบ ไม่ใช่เพิ่มทีหลัง' },
      { no: 'C5.3', topic: 'Data Mapping', desc: 'แผนที่การไหลของข้อมูล (Data Flow) ตลอดวงจร' },
      { no: 'C5.4', topic: 'DPIA', desc: 'การประเมินผลกระทบด้านการคุ้มครองข้อมูล (Data Protection Impact Assessment)' },
      { no: 'C5.5', topic: 'Third Party Management', desc: 'ตรวจสอบและควบคุมผู้ประมวลผลข้อมูลภายนอก (Data Processor)' },
    ],
    systemApply: [
      { feature: 'RoPA', matra: 'C5.1/C5.3', desc: 'RoPA ทำหน้าที่เป็น Data Inventory + Data Mapping' },
      { feature: 'Scanner', matra: 'C5.1', desc: 'OCR Scanner ช่วย Data Discovery อัตโนมัติ' },
      { feature: 'Reports', matra: 'C5.4', desc: 'รายงาน DPIA risk assessment' },
    ],
    color: 'purple',
  },
  {
    id: 'pdpa-transfer',
    code: 'ม.28-29',
    name: 'หลักเกณฑ์การส่งข้อมูลส่วนบุคคลไปต่างประเทศ (Cross-border Transfer)',
    shortName: 'Cross-border',
    effectiveDate: '1 มิ.ย. 2565',
    authority: 'คณะกรรมการคุ้มครองข้อมูลส่วนบุคคล (PDPC)',
    category: 'กฎหมายหลัก',
    status: 'บังคับใช้',
    sections: [
      { no: 'ม.28', topic: 'หลักเกณฑ์การส่งออกนอกประเทศ', desc: 'ประเทศปลายทางต้องมีมาตรฐานความคุ้มครองเพียงพอ หรือมีข้อตกลง Standard Contractual Clause (SCC)' },
      { no: 'ม.29', topic: 'ข้อยกเว้น', desc: 'ความยินยอมชัดแจ้ง / จำเป็นตามสัญญา / ประโยชน์สาธารณะ / ป้องกันอันตรายต่อชีวิต' },
    ],
    systemApply: [
      { feature: 'RoPA', matra: 'ม.28', desc: 'ฟิลด์ "ผู้รับข้อมูล" และ "การส่งต่างประเทศ" ใน RoPA' },
    ],
    color: 'red',
  },
  {
    id: 'labor',
    code: 'กฎหมายแรงงาน',
    name: 'พ.ร.บ.คุ้มครองแรงงาน พ.ศ. 2541 และกฎหมายแรงงานที่เกี่ยวข้อง',
    shortName: 'Labor Law',
    effectiveDate: '2541 (แก้ไขเพิ่มเติม 2562)',
    authority: 'กรมสวัสดิการและคุ้มครองแรงงาน',
    category: 'กฎหมายที่เกี่ยวข้อง',
    status: 'บังคับใช้',
    sections: [
      { no: 'ม.67', topic: 'หลักฐานการจ้างงาน', desc: 'นายจ้างต้องเก็บเอกสารเกี่ยวกับการจ้างงาน (บัตรประชาชน ทะเบียนบ้าน ฯลฯ) ซึ่งเป็น basis ตาม PDPA ม.24(3)' },
      { no: 'ม.120', topic: 'เอกสารการจ้างงาน', desc: 'ต้องเก็บรักษาเอกสารเกี่ยวกับลูกจ้างไม่น้อยกว่า 2 ปีหลังสิ้นสุดสัญญา' },
    ],
    systemApply: [
      { feature: 'RoPA', matra: 'ม.67, ม.120', desc: 'กิจกรรม HR ใช้ฐาน Legal Obligation ตามกฎหมายแรงงาน' },
    ],
    color: 'slate',
  },
]

// ─── สีตาม category (light) ─────────────────────────────────────────────────
const colorMap: Record<string, string> = {
  cyan:   'bg-blue-50 text-blue-700 border-blue-200',
  blue:   'bg-blue-50 text-blue-700 border-blue-200',
  yellow: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  orange: 'bg-orange-50 text-orange-700 border-orange-200',
  green:  'bg-green-50 text-green-700 border-green-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
  red:    'bg-red-50 text-red-700 border-red-200',
  slate:  'bg-gray-100 text-gray-700 border-gray-200',
}

const badgeColor: Record<string, string> = {
  'กฎหมายหลัก':     'bg-blue-50 text-blue-700',
  'ประกาศกรรมการ':  'bg-indigo-50 text-indigo-700',
  'ประกาศกระทรวง':  'bg-orange-50 text-orange-700',
  'แนวปฏิบัติ':     'bg-purple-50 text-purple-700',
  'กฎหมายที่เกี่ยวข้อง': 'bg-gray-100 text-gray-700',
}

const featureIcon: Record<string, string> = {
  'RoPA': '📋',
  'Consent': '✅',
  'Data Breach': '🚨',
  'Rights': '👤',
  'Privacy Notice': '📄',
  'Reports': '📊',
  'Scanner': '🔍',
  'Authentication': '🔐',
  'Audit Log': '📝',
}

const ALL_CATS = ['ทั้งหมด', 'กฎหมายหลัก', 'ประกาศกรรมการ', 'ประกาศกระทรวง', 'แนวปฏิบัติ', 'กฎหมายที่เกี่ยวข้อง']

// ─── Types for AI Search ──────────────────────────────────────────────────────
interface LegalSection {
  law: string
  section: string
  topic: string
  summary: string
  compliance_action: string
}

interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
  result?: {
    title: string
    answer: string
    key_laws: string[]
    practical_steps: string[]
    legal_basis_suggestion?: string
    caution?: string
    confidence: 'high' | 'medium' | 'low'
    extracted_sections: LegalSection[]
  }
}

const QUICK_QUERIES = [
  'ข้อมูลพนักงาน HR อ้างฐานกฎหมายอะไร?',
  'กล้อง CCTV ต้องใช้ฐานกฎหมายใด?',
  'ข้อมูลสุขภาพเป็น ม.26 ต้องทำอะไรเพิ่ม?',
  'Data Breach ต้องแจ้งใคร ภายในกี่ชั่วโมง?',
  'ส่งข้อมูลออกนอกประเทศต้องปฏิบัติตาม ม.ใด?',
  'RoPA ต้องมีรายการอะไรบ้าง?',
]

const confColor = { high: 'text-green-700', medium: 'text-amber-700', low: 'text-red-600' }
const confLabel = { high: 'มั่นใจสูง', medium: 'มั่นใจปานกลาง', low: 'ควรปรึกษาทนาย' }

// ─── AI Search Panel ──────────────────────────────────────────────────────────
function AiLegalPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  async function send(query?: string) {
    const q = (query ?? input).trim()
    if (!q || loading) return
    setInput('')
    setMessages(prev => [...prev, { role: 'user', text: q }])
    setLoading(true)
    try {
      const res = await fetch('/api/agent/legal-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      })
      const data = await res.json()
      if (data.success) {
        setMessages(prev => [...prev, {
          role: 'assistant',
          text: data.answer,
          result: {
            title: data.title,
            answer: data.answer,
            key_laws: data.key_laws ?? [],
            practical_steps: data.practical_steps ?? [],
            legal_basis_suggestion: data.legal_basis_suggestion,
            caution: data.caution,
            confidence: data.confidence,
            extracted_sections: data.extracted_sections ?? [],
          },
        }])
      } else {
        setMessages(prev => [...prev, { role: 'assistant', text: `เกิดข้อผิดพลาด: ${data.error}` }])
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', text: 'ไม่สามารถเชื่อมต่อ AI Agent ได้' }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded flex flex-col h-[600px]" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
      {/* Panel header */}
      <div className="px-5 py-3.5 flex items-center gap-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="w-6 h-6 rounded bg-purple-600 flex items-center justify-center text-white text-xs font-bold">⚖</div>
        <div>
          <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>AI Legal Research Agent</p>
          <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>สืบค้นกฎหมาย PDPA พร้อมสรุปประเด็นและแนะนำฐานกฎหมาย</p>
        </div>
        {loading && (
          <span className="ml-auto text-[10px] text-purple-600 animate-pulse">กำลังสืบค้น...</span>
        )}
      </div>

      {/* Quick queries */}
      {messages.length === 0 && (
        <div className="px-5 pt-4 pb-2">
          <p className="text-[10px] mb-2 uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>ตัวอย่างคำถาม</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_QUERIES.map(q => (
              <button key={q} onClick={() => send(q)}
                className="text-[11px] px-2.5 py-1 text-left transition-colors hover:bg-purple-50 hover:text-purple-700"
                style={{ border: '1px solid var(--border)', color: 'var(--text-muted)', background: 'var(--bg-subtle)' }}>
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-3 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            {msg.role === 'user' ? (
              <div className="max-w-[75%] bg-purple-50 border border-purple-200 rounded px-3.5 py-2.5 text-sm text-purple-900">
                {msg.text}
              </div>
            ) : msg.result ? (
              <div className="w-full space-y-2.5">
                {/* Title + confidence */}
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>{msg.result.title}</p>
                  <span className={`text-[10px] font-medium ml-auto ${confColor[msg.result.confidence]}`}>
                    {confLabel[msg.result.confidence]}
                  </span>
                </div>

                {/* Answer */}
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>{msg.result.answer}</p>

                {/* Legal basis suggestion */}
                {msg.result.legal_basis_suggestion && (
                  <div className="flex items-center gap-2 p-2.5 rounded" style={{ background: 'var(--info-bg)', border: '1px solid var(--info-border)' }}>
                    <span className="text-xs">⚖️</span>
                    <div>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>ฐานกฎหมายที่แนะนำ</p>
                      <p className="text-xs font-semibold" style={{ color: 'var(--info-text)' }}>{msg.result.legal_basis_suggestion}</p>
                    </div>
                  </div>
                )}

                {/* Key laws */}
                {msg.result.key_laws.length > 0 && (
                  <div>
                    <p className="text-[10px] mb-1.5 uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>กฎหมายที่เกี่ยวข้อง</p>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.result.key_laws.map((l, j) => (
                        <span key={j} className="text-[11px] px-2 py-0.5 rounded" style={{ background: 'var(--info-bg)', color: 'var(--info-text)', border: '1px solid var(--info-border)' }}>{l}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Extracted sections */}
                {msg.result.extracted_sections.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>มาตราสำคัญ</p>
                    {msg.result.extracted_sections.map((s, j) => (
                      <div key={j} className="p-2.5 rounded flex gap-2.5" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                        <span className="text-[10px] font-bold shrink-0 px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-muted)', color: 'var(--text-muted)' }}>{s.section}</span>
                        <div>
                          <p className="text-[11px] font-semibold" style={{ color: 'var(--text)' }}>{s.topic}</p>
                          <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>{s.summary}</p>
                          {s.compliance_action && (
                            <p className="text-[11px] text-green-700 mt-1">✓ {s.compliance_action}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Steps */}
                {msg.result.practical_steps.length > 0 && (
                  <div className="p-3 bg-green-50 border border-green-200 rounded">
                    <p className="text-[10px] mb-2 uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>สิ่งที่ DPO ต้องทำ</p>
                    <ol className="space-y-1">
                      {msg.result.practical_steps.map((step, j) => (
                        <li key={j} className="text-xs flex gap-2" style={{ color: 'var(--text-muted)' }}>
                          <span className="text-green-700 shrink-0">{j + 1}.</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Caution */}
                {msg.result.caution && (
                  <div className="flex gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded">
                    <span className="text-sm shrink-0">⚠️</span>
                    <p className="text-xs text-amber-700">{msg.result.caution}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{msg.text}</p>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex gap-1.5 items-center" style={{ color: 'var(--text-faint)' }}>
            <div className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-bounce" style={{ animationDelay: '0ms' }} />
            <div className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-bounce" style={{ animationDelay: '150ms' }} />
            <div className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-bounce" style={{ animationDelay: '300ms' }} />
            <span className="text-xs ml-1">AI กำลังสืบค้นกฎหมาย...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-5 py-3 flex gap-2" style={{ borderTop: '1px solid var(--border)' }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
          placeholder="ถามเกี่ยวกับกฎหมาย PDPA เช่น 'ม.26 ครอบคลุมอะไรบ้าง'"
          disabled={loading}
          className="flex-1 text-sm px-3 py-2 focus:outline-none disabled:opacity-50"
          style={{ border: '1px solid var(--border)', color: 'var(--text)', background: 'var(--bg)' }}
        />
        <button onClick={() => send()} disabled={!input.trim() || loading}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-30 text-white text-sm font-medium transition-colors">
          ส่ง
        </button>
      </div>
    </div>
  )
}

export default function LegalPage() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [cat, setCat] = useState('ทั้งหมด')
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState<'registry' | 'ai'>('registry')

  const filtered = LAWS.filter(l =>
    (cat === 'ทั้งหมด' || l.category === cat) &&
    (search === '' || l.name.includes(search) || l.shortName.includes(search) || l.code.includes(search))
  )

  const selected = LAWS.find(l => l.id === selectedId)

  return (
    <div className="p-6 space-y-5">
      {/* Header + Tab */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>ทะเบียนกฎหมาย PDPA</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>กฎหมาย ประกาศ และแนวปฏิบัติที่เกี่ยวข้องกับการคุ้มครองข้อมูลส่วนบุคคล</p>
        </div>
        <div className="flex gap-1 p-1" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
          <button onClick={() => setActiveTab('registry')}
            className={`px-4 py-1.5 text-sm font-medium transition-colors ${activeTab === 'registry' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            📚 ทะเบียนกฎหมาย
          </button>
          <button onClick={() => setActiveTab('ai')}
            className={`px-4 py-1.5 text-sm font-medium transition-colors ${activeTab === 'ai' ? 'bg-purple-600 text-white' : 'text-gray-500 hover:text-gray-700'}`}>
            ⚖️ AI สืบค้นกฎหมาย
          </button>
        </div>
      </div>

      {/* AI Tab */}
      {activeTab === 'ai' && <AiLegalPanel />}

      {activeTab === 'registry' && <>
      {/* Stats */}
      <div className="grid grid-cols-5 gap-3">
        {[
          { label: 'กฎหมายทั้งหมด', value: LAWS.length, sub: 'ฉบับ' },
          { label: 'กฎหมายหลัก', value: LAWS.filter(l => l.category === 'กฎหมายหลัก').length, sub: 'ฉบับ' },
          { label: 'ประกาศกรรมการ', value: LAWS.filter(l => l.category === 'ประกาศกรรมการ').length, sub: 'ฉบับ' },
          { label: 'มาตราที่ครอบคลุม', value: LAWS.reduce((s, l) => s + l.sections.length, 0), sub: 'มาตรา' },
          { label: 'Feature ที่เชื่อมโยง', value: [...new Set(LAWS.flatMap(l => l.systemApply.map(a => a.feature)))].length, sub: 'รายการ' },
        ].map(s => (
          <div key={s.label} className="rounded p-4" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
            <p className="text-2xl font-bold" style={{ color: 'var(--text)' }}>{s.value} <span className="text-sm font-normal" style={{ color: 'var(--text-muted)' }}>{s.sub}</span></p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filter + Search */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1.5 flex-wrap">
          {ALL_CATS.map(c => (
            <button key={c} onClick={() => setCat(c)}
              className={`text-xs px-3 py-1.5 transition-colors ${
                cat === c
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
              style={{ border: cat === c ? '1px solid #bfdbfe' : '1px solid var(--border)' }}
            >{c}</button>
          ))}
        </div>
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="ค้นหากฎหมาย..."
          className="ml-auto text-sm px-3 py-1.5 focus:outline-none w-56"
          style={{ border: '1px solid var(--border)', color: 'var(--text)', background: 'var(--bg)' }}
        />
      </div>

      {/* Layout: List + Detail */}
      <div className="flex gap-4 min-h-[500px]">
        {/* Left: Law list */}
        <div className="w-72 shrink-0 space-y-2">
          {filtered.map(law => (
            <button key={law.id} onClick={() => setSelectedId(law.id === selectedId ? null : law.id)}
              className={`w-full text-left p-3.5 rounded transition-colors ${
                selectedId === law.id
                  ? 'bg-blue-50 border-blue-200'
                  : 'hover:bg-gray-50'
              }`}
              style={{ border: selectedId === law.id ? '1px solid #bfdbfe' : '1px solid var(--border)', background: selectedId === law.id ? undefined : 'var(--bg)' }}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={`text-xs font-bold mb-1 ${colorMap[law.color]?.split(' ')[1] ?? ''}`}>{law.code}</p>
                  <p className="text-xs font-semibold leading-snug line-clamp-2" style={{ color: 'var(--text)' }}>{law.shortName}</p>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded shrink-0 ${badgeColor[law.category] ?? 'bg-gray-100 text-gray-700'}`}>
                  {law.category}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-3 text-[10px]" style={{ color: 'var(--text-faint)' }}>
                <span>📅 {law.effectiveDate}</span>
                <span>📌 {law.sections.length} มาตรา</span>
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="text-sm text-center py-8" style={{ color: 'var(--text-faint)' }}>ไม่พบกฎหมายที่ค้นหา</p>
          )}
        </div>

        {/* Right: Detail */}
        <div className="flex-1">
          {selected ? (
            <div className="rounded p-5 space-y-5" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
              {/* Law header */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-xs px-2.5 py-1 rounded border font-semibold ${colorMap[selected.color] ?? ''}`}>{selected.code}</span>
                    <span className={`text-xs px-2 py-0.5 rounded ${badgeColor[selected.category] ?? ''}`}>{selected.category}</span>
                    <span className={`text-xs px-2 py-0.5 rounded ${selected.status === 'บังคับใช้' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                      {selected.status}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold leading-relaxed" style={{ color: 'var(--text)' }}>{selected.name}</h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>ออกโดย: {selected.authority} | มีผลบังคับใช้: {selected.effectiveDate}</p>
                </div>
              </div>

              {/* Sections */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>มาตรา / ข้อที่เกี่ยวข้อง</h3>
                <div className="space-y-2">
                  {selected.sections.map((s, i) => (
                    <div key={i} className="flex gap-3 p-3 rounded" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                      <span className={`text-xs font-bold shrink-0 mt-0.5 px-2 py-0.5 rounded ${colorMap[selected.color]?.split(' ').slice(0,2).join(' ') ?? ''}`}>{s.no}</span>
                      <div>
                        <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>{s.topic}</p>
                        <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>{s.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* System Apply */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>การประยุกต์ใช้ในระบบ</h3>
                <div className="grid grid-cols-2 gap-2">
                  {selected.systemApply.map((a, i) => (
                    <div key={i} className="p-3 rounded" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm">{featureIcon[a.feature] ?? '🔧'}</span>
                        <span className="text-xs font-bold" style={{ color: 'var(--text)' }}>{a.feature}</span>
                        <span className="ml-auto text-[10px]" style={{ color: 'var(--text-faint)' }}>{a.matra}</span>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>{a.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center" style={{ color: 'var(--text-faint)' }}>
              <div className="text-center">
                <p className="text-4xl mb-3">⚖️</p>
                <p className="text-sm">เลือกกฎหมายทางซ้ายเพื่อดูรายละเอียด</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Summary Table: Law × Feature matrix */}
      <div className="rounded p-5" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
        <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--text)' }}>Matrix: กฎหมาย × Feature ในระบบ</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th className="text-left font-medium pb-2 pr-4 min-w-[130px]" style={{ color: 'var(--text-muted)' }}>กฎหมาย</th>
                {['RoPA', 'Consent', 'Data Breach', 'Rights', 'Privacy Notice', 'Reports', 'Scanner'].map(f => (
                  <th key={f} className="text-center font-medium pb-2 px-2" style={{ color: 'var(--text-muted)' }}>{featureIcon[f]} {f}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {LAWS.map(law => {
                const features = new Set(law.systemApply.map(a => a.feature))
                return (
                  <tr key={law.id} className="hover:bg-gray-50 transition-colors cursor-pointer"
                    style={{ borderBottom: '1px solid var(--border)' }}
                    onClick={() => setSelectedId(law.id)}>
                    <td className="py-2 pr-4">
                      <p className={`font-bold ${colorMap[law.color]?.split(' ')[1] ?? ''}`}>{law.code}</p>
                      <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{law.shortName}</p>
                    </td>
                    {['RoPA', 'Consent', 'Data Breach', 'Rights', 'Privacy Notice', 'Reports', 'Scanner'].map(f => (
                      <td key={f} className="text-center py-2 px-2">
                        {features.has(f) ? <span className="text-green-600">✓</span> : <span style={{ color: 'var(--border)' }}>·</span>}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
      </>}
    </div>
  )
}
