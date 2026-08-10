'use client'

import { useState } from 'react'
import Link from 'next/link'

const EFFECTIVE_DATE = '30 กรกฎาคม 2569'
const VERSION = '2.2'

interface SubjectType {
  id: string
  label: string
  desc: string
}

const SUBJECT_TYPES: SubjectType[] = [
  { id: 'employee',     label: 'พนักงาน / แรงงาน',       desc: 'พนักงาน / Outsource / แรงงานต่างด้าว' },
  { id: 'customer',     label: 'ลูกค้า',                  desc: 'ลูกค้าทั่วไปและลูกค้าที่ใช้บริการ' },
  { id: 'supplier',     label: 'คู่ค้า / ซัพพลายเออร์',  desc: 'คู่ค้า ผู้รับจ้าง และหน่วยงานภายนอก' },
  { id: 'applicant',    label: 'ผู้สมัครงาน',             desc: 'ผู้สมัครงานและผู้เข้ารับการสัมภาษณ์' },
  { id: 'shareholder',  label: 'ผู้ถือหุ้น / กรรมการ',   desc: 'กรรมการบริษัท ผู้บริหาร และผู้ถือหุ้น' },
  { id: 'visitor',      label: 'บุคคลภายนอก',             desc: 'ผู้มาติดต่อ ผู้ตรวจสอบ และบุคคลทั่วไป' },
]

/**
 * การเชื่อมโยงวัตถุประสงค์เข้ากับประเภทข้อมูลที่ประมวลผลจริง
 * ม.23 กำหนดให้แจ้งวัตถุประสงค์ ประเภทข้อมูล ระยะเวลา และผู้รับข้อมูล
 * โดยเจ้าของข้อมูลต้องเข้าใจได้ว่าข้อมูลชนิดใดถูกใช้เพื่อวัตถุประสงค์ใด
 */
export interface PurposeGroup {
  purpose: string
  count: number
  depts: string[]
  dataTypes: string[]
  dataTypesMore: number
  lawSections: string[]
  retentions: string[]
  recipients: string[]
  recipientsMore: number
  sensitive: boolean
  sensitiveTypes: string[]
}

export interface NoticeData {
  total: number
  depts: number
  sensitiveCount: number
  dataTypes: string[]
  recipients: string[]
  retentions: string[]
  purposes: string[]
  lawBases: string[]
  purposeGroups: PurposeGroup[]
}

export type AllNoticeData = Record<string, NoticeData>

import { basisShort, basisColor, DATA_SUBJECT_RIGHTS } from '@/lib/law-basis'

const RIGHTS = DATA_SUBJECT_RIGHTS

const EMPTY: NoticeData = {
  total: 0, depts: 0, sensitiveCount: 0,
  dataTypes: [], recipients: [], retentions: [], purposes: [], lawBases: [],
  purposeGroups: [],
}

export default function PublicPrivacyNoticeClient({
  allData,
  initialSubject = 'employee',
}: {
  allData: AllNoticeData
  initialSubject?: string
}) {
  const [selectedId, setSelectedId] = useState(initialSubject)
  const subject = SUBJECT_TYPES.find(s => s.id === selectedId) ?? SUBJECT_TYPES[0]
  const data = allData[selectedId] ?? EMPTY

  return (
    <div>

      {/* ── Header ──────────────────────────────────────────── */}
      <div className="mb-10">
        <div className="flex items-center gap-3 mb-4">
          <span
            className="text-[10px] font-bold tracking-[0.1em] uppercase px-2.5 py-1 font-mono"
            style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
          >
            ม.23 · PDPA 2562
          </span>
          <span className="text-[10px] font-mono" style={{ color: 'var(--text-faint)' }}>
            v{VERSION} · {EFFECTIVE_DATE}
          </span>
        </div>

        <h1
          className="font-bold mb-2"
          style={{ fontSize: '2.25rem', letterSpacing: '-0.04em', lineHeight: 1.05, color: 'var(--text)' }}
        >
          นโยบายความเป็นส่วนตัว
        </h1>
        <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
          Privacy Notice — บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)
        </p>
      </div>

      {/* ── Subject selector — Dropdown ─────────────────────── */}
      <div className="mb-10" style={{ border: '1px solid var(--border)' }}>
        <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
          <p className="text-[10px] font-bold tracking-[0.12em] uppercase mb-3" style={{ color: 'var(--text-faint)' }}>
            เลือกประเภทเจ้าของข้อมูลส่วนบุคคลของคุณ
          </p>

          <div style={{ position: 'relative' }}>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              style={{
                width: '100%',
                appearance: 'none',
                padding: '12px 44px 12px 16px',
                fontSize: '0.875rem',
                fontWeight: 600,
                color: 'var(--text)',
                background: 'var(--bg)',
                border: '1px solid var(--border-mid)',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              {SUBJECT_TYPES.map(s => (
                <option key={s.id} value={s.id}>{s.label} — {s.desc}</option>
              ))}
            </select>
            <div
              style={{
                position: 'absolute', right: '14px', top: '50%',
                transform: 'translateY(-50%)', pointerEvents: 'none',
                color: 'var(--text-faint)', fontSize: '10px',
              }}
            >
              ▼
            </div>
          </div>
        </div>

        {/* Result summary bar */}
        <div className="grid grid-cols-3">
          {[
            { value: data.total,          label: 'กิจกรรมที่เกี่ยวข้อง' },
            { value: data.depts,          label: 'แผนกที่ประมวลผล' },
            { value: data.sensitiveCount, label: 'ข้อมูลอ่อนไหว ม.26', accent: data.sensitiveCount > 0 },
          ].map((s, i) => (
            <div
              key={s.label}
              className="px-6 py-4"
              style={{ borderLeft: i > 0 ? '1px solid var(--border)' : 'none' }}
            >
              <p className="text-[9px] font-bold tracking-[0.1em] uppercase mb-1.5" style={{ color: 'var(--text-faint)' }}>
                {s.label}
              </p>
              <p
                className="font-bold"
                style={{
                  fontSize: '1.5rem', letterSpacing: '-0.04em', lineHeight: 1,
                  color: s.accent ? 'var(--accent)' : 'var(--text)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {s.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* ── สารบัญตามตัวบท ม.23 ─────────────────────────────── */}
      <div className="mb-10" style={{ border: '1px solid var(--border)' }}>
        <div className="px-4 py-2.5" style={{ borderBottom: '1px solid var(--border-mid)', background: 'var(--bg-subtle)' }}>
          <p className="text-[10px] font-bold tracking-[0.1em] uppercase" style={{ color: 'var(--text-faint)' }}>
            รายละเอียดที่ต้องแจ้งตามมาตรา 23 — ครบทั้ง 5 อนุมาตรา
          </p>
        </div>
        {[
          ['(1)', 'วัตถุประสงค์ของการเก็บรวบรวม รวมถึงวัตถุประสงค์ที่ ม.24 ให้เก็บได้โดยไม่ต้องขอความยินยอม', '#s1'],
          ['(2)', 'กรณีที่ต้องให้ข้อมูลตามกฎหมายหรือสัญญา และผลกระทบหากไม่ให้', '#s2'],
          ['(3)', 'ข้อมูลที่เก็บรวบรวมและระยะเวลาในการเก็บ', '#s3'],
          ['(4)', 'ประเภทของบุคคลหรือหน่วยงานที่ข้อมูลอาจถูกเปิดเผย', '#s4'],
          ['(5)', 'ข้อมูลผู้ควบคุมข้อมูล สถานที่ติดต่อ วิธีการติดต่อ และเจ้าหน้าที่คุ้มครองข้อมูล', '#s5'],
        ].map(([no, text, href], i) => (
          <a key={no} href={href} className="flex items-baseline gap-3 px-4 py-2.5"
            style={{ borderTop: i > 0 ? '1px solid var(--border)' : undefined, textDecoration: 'none' }}>
            <span className="text-[11px] font-mono font-bold shrink-0" style={{ color: 'var(--accent)' }}>{no}</span>
            <span className="text-[12px]" style={{ color: 'var(--text)', lineHeight: 1.5 }}>{text}</span>
          </a>
        ))}
      </div>

      {/* ── Data controller ─────────────────────────────────── */}
      <Section law="ม.23(5)" title="ผู้ควบคุมข้อมูลส่วนบุคคล" anchor="s5">
        <p className="text-[13px] font-semibold mb-1" style={{ color: 'var(--text)' }}>
          บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)
        </p>
        <p className="text-[12px]" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
          สถานที่ติดต่อ: เลขที่ 9 ซอยโพธิ์แก้ว 3 แยก 17 แขวงคลองจั่น เขตบางกะปิ กรุงเทพมหานคร 10240
        </p>
        <p className="text-[12px]" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
          วิธีการติดต่อ: ทางไปรษณีย์ตามที่อยู่ข้างต้น หรือทางอีเมลของเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล
        </p>

        <div className="mt-4 pt-4 flex items-start gap-4" style={{ borderTop: '1px solid var(--border)' }}>
          <span
            className="text-[9px] font-bold tracking-[0.08em] px-2 py-1 shrink-0 font-mono"
            style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
          >
            DPO
          </span>
          <div>
            <p className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>โฆษิต แก้วเต่า</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              เจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล (Data Protection Officer)
            </p>
            <p className="text-[11px] font-mono mt-1" style={{ color: 'var(--text-faint)' }}>
              support@b-tctraining.com
            </p>
            <p className="text-[11px] mt-1" style={{ color: 'var(--text-faint)', lineHeight: 1.55 }}>
              สถานที่ติดต่อ: ที่อยู่เดียวกับผู้ควบคุมข้อมูลส่วนบุคคลข้างต้น ·
              วิธีการติดต่อ: ทางอีเมล หรือยื่นหนังสือ ณ สำนักงานในวันและเวลาทำการ
            </p>
          </div>
        </div>
      </Section>

      {/* ── S1: Purpose ─────────────────────────────────────── */}
      <Section law="ม.23(1)" title="วัตถุประสงค์และฐานกฎหมาย" anchor="s1">
        {data.total === 0 ? (
          <p className="text-[13px]" style={{ color: 'var(--text-faint)' }}>
            ไม่พบกิจกรรมสำหรับประเภทเจ้าของข้อมูลนี้
          </p>
        ) : (
          <>
            <p className="text-[13px] mb-3" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
              บริษัทประมวลผลข้อมูลส่วนบุคคลของ
              <span style={{ color: 'var(--text)', fontWeight: 600 }}> {subject.label}</span>{' '}
              ใน <span style={{ color: 'var(--text)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{data.total}</span> กิจกรรม
              ครอบคลุม <span style={{ color: 'var(--text)', fontWeight: 700 }}>{data.depts}</span> แผนก/ฝ่าย
            </p>
            <p className="text-[12px] mb-5" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
              วัตถุประสงค์ด้านล่างนี้รวมถึงวัตถุประสงค์ที่มาตรา 24 ให้อำนาจบริษัทเก็บรวบรวมได้
              โดยไม่ต้องขอความยินยอมจากท่าน ซึ่งกำกับไว้ด้วยเลขอนุมาตราในแต่ละรายการแล้ว
            </p>

            {data.purposeGroups.length > 0 && (
              <>
                <Label>วัตถุประสงค์ · ประเภทข้อมูลที่ใช้ · ฐานกฎหมาย</Label>
                <p className="text-[11px] mb-4" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                  แต่ละวัตถุประสงค์ระบุไว้ชัดเจนว่าใช้ข้อมูลชนิดใดของท่าน อาศัยฐานกฎหมายใด
                  เก็บไว้นานเท่าใด และอาจเปิดเผยต่อผู้ใด
                </p>

                <PurposeList groups={data.purposeGroups} />
              </>
            )}

            <Label>ฐานกฎหมายที่ใช้ทั้งหมด</Label>
            <div style={{ border: '1px solid var(--border)' }}>
              {data.lawBases.map((b, i) => (
                <div
                  key={b}
                  className="flex items-center gap-4 px-4 py-2.5"
                  style={{ borderTop: i > 0 ? '1px solid var(--border)' : 'none' }}
                >
                  <span className="text-[11px] font-bold font-mono shrink-0" style={{ color: 'var(--accent)', minWidth: '58px' }}>
                    {b}
                  </span>
                  <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                    {basisShort(b)}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </Section>

      {/* ── S2: Obligation ──────────────────────────────────── */}
      <Section law="ม.23(2)" title="กรณีที่ท่านต้องให้ข้อมูล และผลกระทบหากไม่ให้" anchor="s2">
        <p className="text-[13px] mb-4" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
          ในฐานะ<span style={{ color: 'var(--text)', fontWeight: 600 }}>{subject.label}</span>
          ท่านต้องให้ข้อมูลส่วนบุคคลแก่บริษัทใน 3 กรณี ซึ่งมีผลกระทบต่างกันหากไม่ให้ ดังนี้
        </p>

        <div style={{ border: '1px solid var(--border)' }}>
          {[
            {
              case: 'เพื่อปฏิบัติตามกฎหมาย',
              basis: 'ม.24(6)',
              effect: 'บริษัทไม่อาจปฏิบัติหน้าที่ตามกฎหมายได้ และท่านอาจไม่ได้รับสิทธิประโยชน์ตามกฎหมายนั้น เช่น การนำส่งเงินสมทบประกันสังคม หรือการหักภาษี ณ ที่จ่าย',
            },
            {
              case: 'เพื่อปฏิบัติตามสัญญา หรือเพื่อเข้าทำสัญญา',
              basis: 'ม.24(3)',
              effect: 'บริษัทไม่อาจเข้าทำสัญญาหรือปฏิบัติตามสัญญากับท่านได้ เช่น ไม่อาจจ่ายค่าตอบแทน ส่งมอบสินค้า หรือดำเนินการตามคำขอของท่าน',
            },
            {
              case: 'เพื่อประโยชน์โดยชอบด้วยกฎหมายของบริษัท',
              basis: 'ม.24(5)',
              effect: 'ท่านมีสิทธิคัดค้านการประมวลผลได้ตาม ม.32 โดยบริษัทจะระงับการประมวลผล เว้นแต่พิสูจน์ได้ว่ามีเหตุอันชอบด้วยกฎหมายที่สำคัญยิ่งกว่า',
            },
          ].map((r, i) => (
            <div key={r.basis} className="px-4 py-3" style={{ borderTop: i > 0 ? '1px solid var(--border)' : undefined }}>
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-[10px] font-mono font-bold shrink-0"
                  style={{ color: basisColor(r.basis), minWidth: '52px' }}>{r.basis}</span>
                <span className="text-[12.5px] font-semibold" style={{ color: 'var(--text)' }}>{r.case}</span>
              </div>
              <p className="text-[11.5px]" style={{ color: 'var(--text-muted)', lineHeight: 1.6, paddingLeft: '60px' }}>
                {r.effect}
              </p>
            </div>
          ))}
        </div>

        <p className="text-[11.5px] mt-3" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
          บริษัทจะแจ้งให้ท่านทราบก่อนหรือในขณะเก็บรวบรวมข้อมูลทุกครั้ง
          เว้นแต่ท่านได้ทราบรายละเอียดนั้นอยู่แล้วตามข้อยกเว้นใน ม.23
        </p>
      </Section>

      {/* ── S3: Data types + retention ──────────────────────── */}
      <Section law="ม.23(3)" title="ประเภทข้อมูลและระยะเวลาเก็บรักษา" anchor="s3">
        {data.dataTypes.length > 0 ? (
          <>
            <Label>สรุปประเภทข้อมูลทั้งหมดที่เก็บรวบรวม</Label>
            <p className="text-[11px] mb-3" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
              รายการนี้เป็นภาพรวม ดูได้ในหัวข้อ ม.23(1) ว่าข้อมูลแต่ละชนิดถูกใช้เพื่อวัตถุประสงค์ใด
            </p>
            <div className="flex flex-wrap gap-1.5 mb-6">
              {data.dataTypes.map(t => (
                <span
                  key={t}
                  className="text-[11px] px-2 py-1"
                  style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}
                >
                  {t}
                </span>
              ))}
              {data.dataTypes.length >= 24 && (
                <span className="text-[11px] px-2 py-1 self-center" style={{ color: 'var(--text-faint)' }}>
                  และอื่นๆ
                </span>
              )}
            </div>
          </>
        ) : (
          <p className="text-[13px] mb-5" style={{ color: 'var(--text-faint)' }}>ไม่พบข้อมูลสำหรับประเภทนี้</p>
        )}

        {data.sensitiveCount > 0 && (
          <div
            className="px-4 py-3 mb-6"
            style={{ borderLeft: '2px solid var(--accent)', background: 'var(--accent-bg)' }}
          >
            <p className="text-[11px] font-bold mb-1" style={{ color: 'var(--accent)' }}>
              ข้อมูลอ่อนไหว — มาตรา 26
            </p>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              พบ {data.sensitiveCount} กิจกรรมที่เก็บข้อมูลอ่อนไหว บริษัทได้รับความยินยอมโดยชัดแจ้งก่อนเสมอ
            </p>
          </div>
        )}

        {data.retentions.length > 0 && (
          <>
            <Label>ระยะเวลาเก็บรักษา</Label>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {data.retentions.map((r, i) => (
                <li key={i} className="text-[12px] flex gap-3" style={{ color: 'var(--text-muted)' }}>
                  <span style={{ color: 'var(--text-faint)' }}>—</span>{r}
                </li>
              ))}
              <li className="text-[12px] flex gap-3" style={{ color: 'var(--text-faint)' }}>
                <span>—</span>เมื่อพ้นระยะเวลา บริษัทจะทำลายหรือทำให้ข้อมูลไม่สามารถระบุตัวตนได้
              </li>
              <li className="text-[12px] flex gap-3" style={{ color: 'var(--text-faint)' }}>
                <span>—</span>
                กรณีที่ไม่อาจกำหนดระยะเวลาได้ชัดเจน บริษัทจะเก็บไว้เท่าที่จำเป็นแก่วัตถุประสงค์นั้น
                โดยไม่เกินระยะเวลาที่อาจคาดหมายได้ตามมาตรฐานของการเก็บรวบรวม
                และไม่เกินอายุความตามกฎหมายที่เกี่ยวข้อง
              </li>
            </ul>
          </>
        )}
      </Section>

      {/* ── S4: Recipients ──────────────────────────────────── */}
      <Section law="ม.23(4)" title="ประเภทของบุคคลหรือหน่วยงานที่ข้อมูลอาจถูกเปิดเผย" anchor="s4">
        <p className="text-[12px] mb-3" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
          ผู้รับข้อมูลรายกิจกรรมระบุไว้ในแต่ละวัตถุประสงค์ในหัวข้อ ม.23(1) แล้ว
          ส่วนด้านล่างนี้เป็นภาพรวมตามประเภท
        </p>
        <ul style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {data.recipients.map((r, i) => (
            <li key={i} className="text-[12px] flex gap-3" style={{ color: 'var(--text-muted)' }}>
              <span style={{ color: 'var(--text-faint)' }}>—</span>{r}
            </li>
          ))}
          <li className="text-[12px] flex gap-3" style={{ color: 'var(--text-muted)' }}>
            <span style={{ color: 'var(--text-faint)' }}>—</span>หน่วยงานราชการเมื่อมีข้อบังคับตามกฎหมาย
          </li>
          <li className="text-[12px] flex gap-3" style={{ color: 'var(--text-muted)' }}>
            <span style={{ color: 'var(--text-faint)' }}>—</span>ผู้ประมวลผลข้อมูลที่บริษัทว่าจ้างภายใต้สัญญาคุ้มครองข้อมูล
          </li>
        </ul>
        <p className="text-[11px] mt-4 pt-4" style={{ color: 'var(--text-faint)', borderTop: '1px solid var(--border)' }}>
          บริษัทไม่ขายข้อมูลส่วนบุคคลให้แก่บุคคลภายนอกเพื่อวัตถุประสงค์เชิงพาณิชย์
        </p>
      </Section>

      {/* ── S5: Rights ──────────────────────────────────────── */}
      <Section law="ม.23, 30–35, 73" title="สิทธิของเจ้าของข้อมูลส่วนบุคคล">
        <div style={{ border: '1px solid var(--border)' }}>
          {RIGHTS.map((r, i) => (
            <div
              key={r.law}
              className="grid px-4 py-3 items-baseline"
              style={{
                gridTemplateColumns: '58px 110px 1fr',
                borderTop: i > 0 ? '1px solid var(--border)' : 'none',
              }}
            >
              <span className="text-[11px] font-bold font-mono" style={{ color: 'var(--accent)' }}>{r.law}</span>
              <span className="text-[12px] font-semibold" style={{ color: 'var(--text)' }}>{r.title}</span>
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{r.desc}</span>
            </div>
          ))}
        </div>

        <div
          className="mt-5 px-4 py-3"
          style={{ borderLeft: '2px solid var(--text)', background: 'var(--bg-subtle)' }}
        >
          <p className="text-[11px] font-bold mb-1" style={{ color: 'var(--text)' }}>วิธีใช้สิทธิ</p>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
            ติดต่อ DPO ที่ <span className="font-mono">support@b-tctraining.com</span> หรือยื่นคำร้องด้วยตนเอง
            บริษัทจะตอบสนองภายใน <strong style={{ color: 'var(--text)' }}>30 วัน</strong> (ขยายได้อีก 30 วันในกรณีมีเหตุจำเป็น)
          </p>
        </div>
      </Section>

      {/* ── S6: Security ────────────────────────────────────── */}
      <Section law="ม.37" title="มาตรการรักษาความมั่นคงปลอดภัย">
        <p className="text-[13px]" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
          บริษัทจัดให้มีมาตรการรักษาความมั่นคงปลอดภัยด้านความลับ (Confidentiality) ความครบถ้วน (Integrity)
          และความพร้อมใช้งาน (Availability) ตามประกาศกระทรวงดิจิทัลฯ พ.ศ. 2563 ครอบคลุมการควบคุมการเข้าถึง
          การเข้ารหัสข้อมูล Audit Log และการตรวจสอบความปลอดภัยอย่างสม่ำเสมอ
        </p>
      </Section>

      {/* ── Footer nav ──────────────────────────────────────── */}
      <div
        className="mt-10 pt-6 flex items-center justify-between gap-6"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <p className="text-[11px]" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
          นโยบายนี้อาจมีการปรับปรุงเป็นครั้งคราว บริษัทจะแจ้งการเปลี่ยนแปลงสำคัญล่วงหน้า
          <br />
          อนุมัติโดย DPO เมื่อ {EFFECTIVE_DATE}
        </p>
        <Link
          href="/public/ropa"
          className="shrink-0 text-[11px] font-bold tracking-wide uppercase px-4 py-2.5 whitespace-nowrap"
          style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}
        >
          ดู RoPA ทั้งหมด →
        </Link>
      </div>

    </div>
  )
}

const INITIAL_SHOWN = 10

/**
 * รายการวัตถุประสงค์ — แสดงทีละส่วนเพื่อให้อ่านได้จริง
 * ประกาศต้องครบถ้วนตามกฎหมาย จึงไม่ตัดรายการทิ้ง แต่ให้กางดูได้ทั้งหมด
 * และมีช่องค้นหาเพื่อให้เจ้าของข้อมูลหาวัตถุประสงค์ที่สนใจได้เร็ว
 */
function PurposeList({ groups }: { groups: PurposeGroup[] }) {
  const [expanded, setExpanded] = useState(false)
  const [q, setQ] = useState('')

  const filtered = q.trim()
    ? groups.filter(g =>
        g.purpose.includes(q.trim()) ||
        g.dataTypes.some(t => t.includes(q.trim())) ||
        g.depts.some(d => d.includes(q.trim())))
    : groups

  const shown = expanded || q.trim() ? filtered : filtered.slice(0, INITIAL_SHOWN)

  return (
    <div className="mb-6">
      <input
        value={q}
        onChange={e => setQ(e.target.value)}
        placeholder="ค้นหาวัตถุประสงค์ ประเภทข้อมูล หรือแผนก เช่น สุขภาพ, เงินเดือน, CCTV"
        className="sw-input mb-3"
        style={{ fontSize: '12px' }}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', background: 'var(--border)' }}>
        {shown.map((g, i) => <PurposeCard key={`${g.purpose}-${i}`} group={g} index={i} />)}
      </div>

      {!shown.length && (
        <p className="py-8 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>
          ไม่พบวัตถุประสงค์ที่ตรงกับคำค้น
        </p>
      )}

      {!q.trim() && filtered.length > INITIAL_SHOWN && (
        <button
          onClick={() => setExpanded(v => !v)}
          className="w-full py-2.5 text-[11px] font-bold"
          style={{ border: '1px solid var(--border)', borderTop: 'none', color: 'var(--text-muted)', background: 'var(--bg)' }}
        >
          {expanded
            ? 'ย่อรายการ'
            : `แสดงวัตถุประสงค์ทั้งหมด (อีก ${filtered.length - INITIAL_SHOWN} รายการ)`}
        </button>
      )}

      <p className="text-[10.5px] mt-2" style={{ color: 'var(--text-faint)' }}>
        รวม {groups.length} วัตถุประสงค์
        {q.trim() && ` · ตรงกับคำค้น ${filtered.length} รายการ`}
      </p>
    </div>
  )
}

/**
 * การ์ดหนึ่งใบต่อหนึ่งวัตถุประสงค์ — ผูกข้อมูลที่กฎหมายบังคับให้แจ้งไว้ในบล็อกเดียวกัน
 * เพื่อให้เจ้าของข้อมูลอ่านแล้วเข้าใจได้ทันทีว่าข้อมูลของตนถูกใช้ทำอะไร ด้วยฐานใด
 */
function PurposeCard({ group: g, index }: { group: PurposeGroup; index: number }) {
  return (
    <div style={{
      background: 'var(--bg)',
      padding: '16px 18px',
      borderLeft: g.sensitive ? '3px solid var(--accent)' : '3px solid transparent',
    }}>
      {/* หัวข้อวัตถุประสงค์ */}
      <div className="flex items-baseline gap-3 mb-3">
        <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text-faint)' }}>
          {String(index + 1).padStart(2, '0')}
        </span>
        <div className="flex-1">
          <p className="text-[13px] font-semibold" style={{ color: 'var(--text)', lineHeight: 1.5 }}>
            {g.purpose}
          </p>
          <p className="text-[10px] mt-1" style={{ color: 'var(--text-faint)' }}>
            {g.count} กิจกรรม · {g.depts.slice(0, 3).join(' · ')}
            {g.depts.length > 3 ? ` และอีก ${g.depts.length - 3} แผนก` : ''}
          </p>
        </div>
        <div className="flex gap-1 shrink-0">
          {g.lawSections.map(s => (
            <span key={s} className="text-[10px] font-mono font-bold px-1.5 py-0.5"
              style={{ color: basisColor(s), border: `1px solid ${basisColor(s)}` }}>
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* ประเภทข้อมูลที่ใช้กับวัตถุประสงค์นี้ */}
      <div style={{ paddingLeft: '30px' }}>
        <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
          ข้อมูลของท่านที่ใช้เพื่อวัตถุประสงค์นี้
        </p>
        <div className="flex flex-wrap gap-1 mb-3">
          {g.dataTypes.map(t => (
            <span key={t} className="text-[10.5px] px-1.5 py-0.5"
              style={{ background: 'var(--bg-muted)', color: 'var(--text)' }}>
              {t}
            </span>
          ))}
          {g.dataTypesMore > 0 && (
            <span className="text-[10.5px] px-1.5 py-0.5 self-center" style={{ color: 'var(--text-faint)' }}>
              และอีก {g.dataTypesMore} รายการ
            </span>
          )}
        </div>

        {g.sensitive && (
          <p className="text-[10.5px] mb-2.5" style={{ color: 'var(--accent)', lineHeight: 1.5 }}>
            มีข้อมูลอ่อนไหวตาม ม.26{g.sensitiveTypes.length ? ` — ${g.sensitiveTypes.join(', ')}` : ''} ·
            บริษัทต้องมีฐานตาม ม.26 ประกอบเพิ่มเติมจากฐาน ม.24
          </p>
        )}

        {/* ฐานกฎหมาย ระยะเวลา ผู้รับ */}
        <div className="grid grid-cols-3 gap-4 text-[10.5px]" style={{ borderTop: '1px solid var(--border)', paddingTop: '10px' }}>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>ฐานกฎหมาย</p>
            {g.lawSections.map(s => (
              <p key={s} style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>{basisShort(s)}</p>
            ))}
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>ระยะเวลาเก็บ</p>
            {g.retentions.length
              ? g.retentions.map((r, i) => <p key={i} style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>{r}</p>)
              : <p style={{ color: 'var(--text-faint)' }}>ตามความจำเป็นของวัตถุประสงค์</p>}
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>อาจเปิดเผยต่อ</p>
            {g.recipients.length
              ? <p style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  {g.recipients.join(' · ')}{g.recipientsMore > 0 ? ` และอีก ${g.recipientsMore}` : ''}
                </p>
              : <p style={{ color: 'var(--text-faint)' }}>ใช้ภายในบริษัทเท่านั้น</p>}
          </div>
        </div>
      </div>
    </div>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="text-[10px] font-bold tracking-[0.1em] uppercase mb-3"
      style={{ color: 'var(--text-faint)' }}
    >
      {children}
    </p>
  )
}

function Section({ law, title, anchor, children }: {
  law: string; title: string; anchor?: string; children: React.ReactNode
}) {
  return (
    <section className="mb-10" id={anchor} style={{ scrollMarginTop: '16px' }}>
      <div
        className="flex items-baseline gap-4 mb-5 pb-3"
        style={{ borderBottom: '2px solid var(--text)' }}
      >
        <span className="text-[11px] font-bold font-mono shrink-0" style={{ color: 'var(--accent)', minWidth: '58px' }}>
          {law}
        </span>
        <h2 style={{ fontSize: '1rem', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--text)' }}>
          {title}
        </h2>
      </div>
      {children}
    </section>
  )
}
