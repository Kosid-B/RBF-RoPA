'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { ROPA_DB } from '@/lib/ropa-db'
import type { RopaActivity } from '@/lib/ropa-db'

const EFFECTIVE_DATE = '30 เมษายน 2569'
const VERSION = '2.1'

// ─── Data subject groups ──────────────────────────────────────────────────
interface SubjectType {
  id: string
  label: string
  icon: string
  keywords: string[]
  desc: string
}

const SUBJECT_TYPES: SubjectType[] = [
  { id: 'employee',    label: 'พนักงาน',              icon: '👤', keywords: ['พนักงาน', 'แรงงานต่างด้าว'],                              desc: 'พนักงาน / Outsource / แรงงานต่างด้าว' },
  { id: 'customer',   label: 'ลูกค้า',                icon: '🛒', keywords: ['ลูกค้า'],                                                  desc: 'ลูกค้าทั่วไปและลูกค้าที่ใช้บริการ' },
  { id: 'supplier',   label: 'คู่ค้า / ซัพพลายเออร์', icon: '🤝', keywords: ['คู่ค้า', 'หน่วยงานภายนอก'],                              desc: 'คู่ค้า ผู้รับจ้าง และหน่วยงานภายนอก' },
  { id: 'applicant',  label: 'ผู้สมัครงาน',          icon: '📝', keywords: ['ผู้สมัครงาน'],                                             desc: 'ผู้สมัครงานและผู้เข้ารับการสัมภาษณ์' },
  { id: 'shareholder',label: 'ผู้ถือหุ้น / กรรมการ',  icon: '🏛️', keywords: ['กรรมการบริษัท', 'ผู้ถือหุ้น', 'ผู้บริหาร', 'เลขานุการ'], desc: 'กรรมการบริษัท ผู้บริหาร และผู้ถือหุ้น' },
  { id: 'visitor',    label: 'บุคคลภายนอก',          icon: '🚪', keywords: ['บุคคลภายนอก', 'บุคคลทั่วไป', 'ผู้มีส่วนได้เสีย', 'ผู้ตรวจสอบ'], desc: 'ผู้มาติดต่อ ผู้ตรวจสอบ และบุคคลทั่วไป' },
]

function matchesSubject(subject: string, keywords: string[]): boolean {
  return keywords.some(kw => subject.includes(kw))
}

function filterActivities(activities: RopaActivity[], keywords: string[]): RopaActivity[] {
  return activities.filter(a => a.dataSubject && matchesSubject(a.dataSubject, keywords))
}

function deriveNoticeData(keywords: string[]) {
  const allActivities: RopaActivity[] = []
  for (const d of ROPA_DB.departments) {
    allActivities.push(...filterActivities(d.activities, keywords))
  }

  const dataTypeSet = new Set<string>()
  const recipientSet = new Set<string>()
  const retentionSet = new Set<string>()
  const purposeSet = new Set<string>()
  const lawBasisSet = new Set<string>()
  const deptSet = new Set<string>()
  let sensitiveCount = 0

  for (const a of allActivities) {
    a.dataTypes.split(/[,/\n]/).map(t => t.trim()).filter(Boolean).forEach(t => dataTypeSet.add(t))
    if (a.recipients) recipientSet.add(a.recipients.split(/[,/\n]/)[0].trim())
    if (a.retention) retentionSet.add(a.retention.trim())
    if (a.purpose) purposeSet.add(a.purpose.split(/[.。]/)[0].trim())
    if (a.lawSection) lawBasisSet.add(a.lawSection)
    if (a.dept) deptSet.add(a.dept)
    if (a.sensitive) sensitiveCount++
  }

  return {
    total: allActivities.length,
    depts: deptSet.size,
    sensitiveCount,
    dataTypes: [...dataTypeSet].slice(0, 24),
    recipients: [...recipientSet].filter(Boolean).slice(0, 10),
    retentions: [...new Set([...retentionSet].map(r => r.replace(/\s+/g, ' ')))].filter(Boolean).slice(0, 8),
    purposes: [...purposeSet].filter(Boolean).slice(0, 10),
    lawBases: [...lawBasisSet],
  }
}

const LAWFUL_LABEL: Record<string, string> = {
  'ม.24(1)': 'ความยินยอม',
  'ม.24(3)': 'สัญญา',
  'ม.24(4)': 'พันธกรณีตามกฎหมาย',
  'ม.24(5)': 'ประโยชน์โดยชอบด้วยกฎหมาย',
  'ม.24(6)': 'ภารกิจสาธารณประโยชน์',
  'ม.26':    'ความยินยอมโดยชัดแจ้ง (ข้อมูลอ่อนไหว)',
}

const RIGHTS = [
  { law: 'ม.30', title: 'สิทธิรับทราบ',   desc: 'ได้รับแจ้งวัตถุประสงค์ก่อนหรือขณะเก็บรวบรวมข้อมูล' },
  { law: 'ม.31', title: 'สิทธิเข้าถึง',   desc: 'ขอสำเนาข้อมูลส่วนบุคคลของตน' },
  { law: 'ม.32', title: 'สิทธิโอนย้าย',   desc: 'ขอให้ส่งหรือโอนข้อมูลในรูปแบบที่อ่านได้ด้วยเครื่อง' },
  { law: 'ม.33', title: 'สิทธิคัดค้าน',   desc: 'คัดค้านการประมวลผลเมื่อใดก็ได้' },
  { law: 'ม.34', title: 'สิทธิลบ/ทำลาย', desc: 'ขอให้ลบหรือทำให้ไม่สามารถระบุตัวตนได้' },
  { law: 'ม.35', title: 'สิทธิระงับ',     desc: 'ขอให้ระงับการใช้ข้อมูลชั่วคราว' },
  { law: 'ม.36', title: 'สิทธิแก้ไข',     desc: 'ขอให้แก้ไขข้อมูลให้ถูกต้องและเป็นปัจจุบัน' },
]

export default function PublicPrivacyNoticePage() {
  const [selectedId, setSelectedId] = useState('employee')
  const subject = SUBJECT_TYPES.find(s => s.id === selectedId)!
  const data = useMemo(() => deriveNoticeData(subject.keywords), [subject.keywords])

  return (
    <div className="max-w-3xl mx-auto">
      {/* ─── Header ─── */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-xs px-2.5 py-1 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-full font-medium">ม.23 พ.ร.บ. PDPA 2562</span>
          <span className="text-xs text-gray-500">v{VERSION}</span>
        </div>
        <h1 className="text-2xl font-bold text-white mb-1">นโยบายความเป็นส่วนตัว</h1>
        <p className="text-sm text-gray-400">Privacy Notice — บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)</p>
        <p className="text-xs text-gray-600 mt-1.5">ฉบับแก้ไขล่าสุด: <span className="text-gray-500">{EFFECTIVE_DATE}</span></p>
      </div>

      {/* ─── Subject Type Selector ─── */}
      <div className="bg-white/4 border border-white/10 rounded-2xl p-4 mb-6">
        <p className="text-xs font-semibold text-gray-400 mb-3">เลือกประเภทเจ้าของข้อมูลส่วนบุคคล</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {SUBJECT_TYPES.map(s => (
            <button
              key={s.id}
              onClick={() => setSelectedId(s.id)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all ${
                selectedId === s.id
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-white'
                  : 'bg-white/3 border-white/8 text-gray-400 hover:bg-white/6 hover:text-gray-300 hover:border-white/15'
              }`}
            >
              <span className="text-lg leading-none">{s.icon}</span>
              <div className="min-w-0">
                <p className={`text-xs font-semibold truncate ${selectedId === s.id ? 'text-cyan-300' : ''}`}>{s.label}</p>
              </div>
            </button>
          ))}
        </div>
        {/* selected description + stats */}
        <div className="mt-3 pt-3 border-t border-white/8 flex items-center justify-between">
          <p className="text-xs text-gray-500">{subject.icon} {subject.desc}</p>
          <div className="flex gap-3 text-xs">
            <span className="text-cyan-500 font-medium">{data.total} กิจกรรม</span>
            <span className="text-gray-600">{data.depts} แผนก</span>
          </div>
        </div>
      </div>

      {/* ─── Controller Box ─── */}
      <div className="bg-white/5 border border-white/10 rounded-xl p-5 mb-4">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">ผู้ควบคุมข้อมูลส่วนบุคคล (Data Controller)</p>
        <div className="space-y-0.5 text-sm">
          <p className="font-semibold text-white">บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)</p>
          <p className="text-gray-500 text-xs">77/1 หมู่ 6 ตำบลบางปลา อำเภอบางพลี จังหวัดสมุทรปราการ 10540</p>
          <p className="text-gray-500 text-xs">โทรศัพท์: 02-xxx-xxxx</p>
        </div>
        <div className="mt-3 pt-3 border-t border-white/8 flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 flex items-center justify-center text-cyan-400 text-xs font-bold flex-shrink-0">DPO</div>
          <div>
            <p className="text-sm font-semibold text-cyan-300">โฆษิต แก้วเต่า</p>
            <p className="text-xs text-gray-500">เจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล (Data Protection Officer)</p>
            <p className="text-xs text-gray-500 mt-0.5">dpo@rbfood.co.th · 02-xxx-xxxx ต่อ xxx</p>
          </div>
        </div>
      </div>

      {/* ─── Section 1: Purpose ─── */}
      <Section badge="ม.23(1)" title="วัตถุประสงค์และฐานกฎหมายในการประมวลผล">
        {data.total === 0 ? (
          <p className="text-sm text-gray-500">ไม่พบกิจกรรมสำหรับประเภทเจ้าของข้อมูลนี้</p>
        ) : (
          <>
            <p className="text-sm text-gray-300 leading-relaxed mb-4">
              บริษัทประมวลผลข้อมูลส่วนบุคคลของ<span className="text-white font-medium">{subject.label}</span> ({subject.desc}) ใน {data.total} กิจกรรมครอบคลุม {data.depts} แผนก/ฝ่าย เพื่อวัตถุประสงค์ ได้แก่:
            </p>
            <ul className="space-y-1 mb-4">
              {data.purposes.map((p, i) => (
                <li key={i} className="text-xs text-gray-400 flex gap-1.5">
                  <span className="text-cyan-600 shrink-0 mt-0.5">•</span>{p}
                </li>
              ))}
            </ul>
            <p className="text-xs font-medium text-gray-500 mb-2">ฐานกฎหมายที่ใช้:</p>
            <div className="flex flex-wrap gap-2">
              {data.lawBases.map(b => (
                <div key={b} className="flex items-center gap-1.5 bg-white/4 rounded-lg px-2.5 py-1.5">
                  <span className="text-xs font-mono text-cyan-400">{b}</span>
                  <span className="text-xs text-gray-500">{LAWFUL_LABEL[b] ?? b}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </Section>

      {/* ─── Section 2: Obligation ─── */}
      <Section badge="ม.23(2)" title="ข้อบังคับให้ข้อมูลและผลกระทบ">
        <p className="text-sm text-gray-300 leading-relaxed">
          ในกรณีที่การประมวลผลมีความจำเป็นตามสัญญาหรือตามกฎหมาย หากท่านในฐานะ<span className="text-white font-medium">{subject.label}</span>ไม่ให้ข้อมูลส่วนบุคคลที่จำเป็น บริษัทอาจไม่สามารถปฏิบัติตามข้อผูกพันหรือให้บริการแก่ท่านได้ ทั้งนี้บริษัทจะแจ้งให้ทราบล่วงหน้าก่อนหรือขณะเก็บรวบรวมข้อมูลทุกครั้ง
        </p>
      </Section>

      {/* ─── Section 3: Data Types & Retention ─── */}
      <Section badge="ม.23(3)" title="ประเภทข้อมูลส่วนบุคคลและระยะเวลาเก็บรักษา">
        {data.dataTypes.length > 0 ? (
          <>
            <p className="text-xs text-gray-500 mb-2">ประเภทข้อมูลที่เก็บรวบรวมจาก{subject.label}:</p>
            <div className="flex flex-wrap gap-1.5 mb-4">
              {data.dataTypes.map(t => (
                <span key={t} className="text-xs px-2 py-0.5 bg-white/6 text-gray-400 border border-white/10 rounded-full">{t}</span>
              ))}
              {data.dataTypes.length >= 24 && <span className="text-xs text-gray-600 self-center">และอื่นๆ</span>}
            </div>
          </>
        ) : (
          <p className="text-sm text-gray-500 mb-3">ไม่พบข้อมูลสำหรับประเภทนี้</p>
        )}
        {data.sensitiveCount > 0 && (
          <div className="bg-red-500/8 border border-red-500/20 rounded-lg p-3 mb-3">
            <p className="text-xs font-semibold text-red-400 mb-0.5">⚠ ข้อมูลอ่อนไหว (ม.26)</p>
            <p className="text-xs text-red-400/70">พบ {data.sensitiveCount} กิจกรรมที่เก็บข้อมูลอ่อนไหว บริษัทได้รับความยินยอมโดยชัดแจ้งก่อนเสมอ</p>
          </div>
        )}
        {data.retentions.length > 0 && (
          <>
            <p className="text-xs font-medium text-gray-500 mb-2">ระยะเวลาเก็บรักษา:</p>
            <ul className="space-y-1">
              {data.retentions.map((r, i) => (
                <li key={i} className="text-xs text-gray-400 flex gap-1.5">
                  <span className="text-gray-600 shrink-0">•</span>{r}
                </li>
              ))}
              <li className="text-xs text-gray-500 flex gap-1.5">
                <span className="text-gray-600 shrink-0">•</span>
                เมื่อพ้นระยะเวลา บริษัทจะทำลายหรือทำให้ข้อมูลไม่สามารถระบุตัวตนได้
              </li>
            </ul>
          </>
        )}
      </Section>

      {/* ─── Section 4: Recipients ─── */}
      <Section badge="ม.23(4)" title="บุคคลหรือหน่วยงานที่อาจได้รับข้อมูล">
        <ul className="space-y-1.5">
          {data.recipients.map((r, i) => (
            <li key={i} className="text-xs text-gray-400 flex gap-1.5">
              <span className="text-cyan-600 shrink-0 mt-0.5">•</span>{r}
            </li>
          ))}
          <li className="text-xs text-gray-400 flex gap-1.5"><span className="text-cyan-600 shrink-0 mt-0.5">•</span>หน่วยงานราชการเมื่อมีข้อบังคับตามกฎหมาย</li>
          <li className="text-xs text-gray-400 flex gap-1.5"><span className="text-cyan-600 shrink-0 mt-0.5">•</span>ผู้ประมวลผลข้อมูลที่บริษัทว่าจ้างภายใต้สัญญาคุ้มครองข้อมูล</li>
        </ul>
        <p className="text-xs text-gray-600 mt-3">บริษัทไม่ขายข้อมูลส่วนบุคคลให้แก่บุคคลภายนอกเพื่อวัตถุประสงค์เชิงพาณิชย์</p>
      </Section>

      {/* ─── Section 5: Rights ─── */}
      <Section badge="ม.30–36" title="สิทธิของเจ้าของข้อมูลส่วนบุคคล">
        <div className="grid grid-cols-1 gap-2 mb-4">
          {RIGHTS.map(r => (
            <div key={r.law} className="flex items-start gap-3 bg-white/4 border border-white/8 rounded-lg p-2.5">
              <span className="text-xs px-1.5 py-0.5 bg-purple-500/10 text-purple-400 border border-purple-500/20 rounded font-mono shrink-0 mt-0.5">{r.law}</span>
              <div>
                <p className="text-xs font-semibold text-gray-300">{r.title}</p>
                <p className="text-xs text-gray-500 mt-0.5">{r.desc}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="bg-cyan-500/5 border border-cyan-500/15 rounded-lg p-3">
          <p className="text-xs font-semibold text-cyan-400 mb-1">วิธีใช้สิทธิ</p>
          <p className="text-xs text-cyan-500/80">ติดต่อ DPO ที่ dpo@rbfood.co.th หรือยื่นคำร้องด้วยตนเอง บริษัทจะตอบสนองภายใน <strong>30 วัน</strong> (ขยายได้อีก 30 วันในกรณีมีเหตุจำเป็น)</p>
        </div>
      </Section>

      {/* ─── Section 6: Security ─── */}
      <Section badge="ม.37" title="มาตรการรักษาความมั่นคงปลอดภัย">
        <p className="text-sm text-gray-300 leading-relaxed">
          บริษัทจัดให้มีมาตรการรักษาความมั่นคงปลอดภัยด้านความลับ (Confidentiality) ความครบถ้วน (Integrity) และความพร้อมใช้งาน (Availability) ตามประกาศกระทรวงดิจิทัลฯ พ.ศ. 2563 ครอบคลุมการควบคุมการเข้าถึง การเข้ารหัสข้อมูล Audit Log และการตรวจสอบความปลอดภัยอย่างสม่ำเสมอ
        </p>
      </Section>

      {/* ─── Footer ─── */}
      <div className="mt-8 pt-6 border-t border-white/8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="text-xs text-gray-600 space-y-0.5">
          <p>นโยบายนี้อาจมีการปรับปรุงเป็นครั้งคราว บริษัทจะแจ้งการเปลี่ยนแปลงสำคัญล่วงหน้า</p>
          <p>อนุมัติโดย DPO เมื่อ {EFFECTIVE_DATE}</p>
        </div>
        <div className="flex gap-3 text-xs shrink-0">
          <Link href="/public/ropa" className="px-3 py-1.5 border border-white/10 rounded-lg text-gray-400 hover:text-gray-200 hover:border-white/20 transition-colors">
            📋 RoPA
          </Link>
          <Link href="/rights" className="px-3 py-1.5 bg-cyan-500/10 border border-cyan-500/20 rounded-lg text-cyan-400 hover:bg-cyan-500/20 transition-colors">
            ✉️ ใช้สิทธิ PDPA
          </Link>
        </div>
      </div>
    </div>
  )
}

function Section({ badge, title, children }: { badge: string; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white/4 border border-white/10 rounded-xl p-5 mb-4 hover:border-white/18 transition-colors">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-medium shrink-0">{badge}</span>
        <h2 className="text-sm font-semibold text-white">{title}</h2>
      </div>
      {children}
    </div>
  )
}
