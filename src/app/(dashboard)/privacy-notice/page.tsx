'use client'

import { useState, useEffect } from 'react'
import type { DeptSummaryItem, RopaSummary } from '@/app/api/ropa/summary/route'

type Step = 'select' | 'generating' | 'review' | 'done'

interface NoticeSection {
  title: string
  data_controller: { name: string; address?: string; contact: string; dpo_name: string; dpo_contact: string }
  section_1_purpose: string
  section_2_obligation: string
  section_3_data_retention: string
  section_4_recipients: string
  section_5_rights: string
  section_6_security: string
  effective_date: string
  version: string
}

import { basisShort } from '@/lib/law-basis'

const CHECKLIST = [
  { num: '01', text: 'วัตถุประสงค์การเก็บรวบรวม + ฐานกฎหมาย ม.24' },
  { num: '02', text: 'ข้อบังคับให้ข้อมูลและผลกระทบหากไม่ให้' },
  { num: '03', text: 'ประเภทข้อมูลและระยะเวลาเก็บรักษา' },
  { num: '04', text: 'ประเภทบุคคล/หน่วยงานที่อาจรับข้อมูล' },
  { num: '05', text: 'ข้อมูลผู้ควบคุมข้อมูล + DPO + ช่องทางติดต่อ' },
]

const selectCls = `
  w-full px-4 py-3 text-sm border rounded
  focus:outline-none focus:ring-2 focus:ring-blue-300
  appearance-none cursor-pointer
`.replace(/\s+/g, ' ').trim()

export default function PrivacyNoticePage() {
  const [summary, setSummary] = useState<RopaSummary | null>(null)
  const depts: DeptSummaryItem[] = summary?.depts ?? []

  useEffect(() => {
    fetch('/api/ropa/summary').then((r) => r.json()).then(setSummary).catch(() => {})
  }, [])

  const [step, setStep] = useState<Step>('select')
  const [selectedDept, setSelectedDept] = useState('')
  const [notice, setNotice] = useState<NoticeSection | null>(null)
  const [toolLog, setToolLog] = useState<{ tool: string }[]>([])
  const [error, setError] = useState('')
  const [noticeId] = useState(() => `PN-${Date.now().toString(36).toUpperCase()}`)

  const dept = depts.find((d) => d.dept === selectedDept)
  const lawful = dept?.mainLawful ?? ''

  async function generate() {
    if (!dept) return
    setStep('generating')
    setError('')
    try {
      // Pass only dept name — server computes activities/dataTypes from ropa-db
      const res = await fetch('/api/agent/privacy-notice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dept: dept.dept }),
      })
      const json = await res.json()
      if (!json.success) throw new Error(json.error)
      setNotice(json.notice as NoticeSection)
      setToolLog(json.toolCallLog ?? [])
      setStep('review')
    } catch (e) {
      setError(String(e))
      setStep('select')
    }
  }

  // ---- STEP: Select ----
  if (step === 'select') {
    return (
      <div className="p-6 max-w-2xl">
        {/* Page header */}
        <div className="mb-7">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded font-medium tracking-wide">AI Agent</span>
            <span className="text-xs" style={{ color: 'var(--text-faint)' }}>ม.23 พ.ร.บ. PDPA 2562</span>
          </div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>Privacy Notice</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>สร้างอัตโนมัติจากข้อมูล RoPA (ม.39) — DPO ต้องอนุมัติก่อนใช้งาน</p>
        </div>

        {error && (
          <div className="mb-5 px-4 py-3 rounded text-sm" style={{ background: 'var(--warn-bg)', border: '1px solid var(--warn-border)', color: 'var(--warn-text)' }}>{error}</div>
        )}

        {/* Step 1 — เลือกแผนก */}
        <div className="rounded p-5 mb-4" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center flex-shrink-0">1</span>
            <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>เลือกแผนก/ฝ่าย</p>
          </div>

          {/* Custom select wrapper */}
          <div className="relative">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className={selectCls}
              style={{ color: 'var(--text)', background: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <option value="">— เลือกแผนก —</option>
              {depts.map((d) => (
                <option key={d.dept} value={d.dept}>{d.dept} ({d.count} กิจกรรม)</option>
              ))}
            </select>
            {/* Arrow icon */}
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: 'var(--text-faint)' }}>▼</div>
          </div>

          {/* Dept info */}
          {dept && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: 'กิจกรรม', value: `${dept.count} รายการ` },
                { label: 'ฐานกฎหมาย', value: lawful },
                { label: 'อ้างอิง', value: lawful ? basisShort(lawful) : '—' },
              ].map((s) => (
                <div key={s.label} className="rounded p-3 text-center" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                  <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{s.label}</p>
                  <p className="text-sm font-semibold text-blue-600">{s.value}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Step 2 — AI Checklist */}
        <div className="rounded p-5 mb-5" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center flex-shrink-0">2</span>
            <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>AI จะสร้าง Notice ครอบคลุม ม.23</p>
          </div>
          <div className="space-y-2">
            {CHECKLIST.map((c) => (
              <div key={c.num} className="flex items-center gap-3">
                <span className="w-5 h-5 rounded bg-green-50 text-green-700 text-xs flex items-center justify-center flex-shrink-0 font-mono border border-green-200">{c.num}</span>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{c.text}</p>
              </div>
            ))}
            <div className="flex items-center gap-3 mt-1">
              <span className="w-5 h-5 rounded bg-blue-50 text-blue-700 text-xs flex items-center justify-center flex-shrink-0 border border-blue-200">+</span>
              <p className="text-xs text-blue-600">สิทธิเจ้าของข้อมูล ม.30-36 · มาตรการความปลอดภัย ม.37</p>
            </div>
          </div>
        </div>

        {/* CTA */}
        <button
          onClick={generate}
          disabled={!selectedDept}
          className="w-full py-4 text-sm font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 rounded hover:from-amber-300 hover:to-amber-400 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-lg shadow-amber-500/20 hover:shadow-amber-400/30 hover:-translate-y-0.5"
        >
          {selectedDept ? `🤖 สร้าง Privacy Notice — แผนก${selectedDept}` : '🤖 สร้าง Privacy Notice ด้วย AI'}
        </button>
        {!selectedDept && (
          <p className="text-center text-xs mt-2" style={{ color: 'var(--text-faint)' }}>เลือกแผนก/ฝ่ายก่อนเพื่อเปิดใช้งาน</p>
        )}
      </div>
    )
  }

  // ---- STEP: Generating ----
  if (step === 'generating') {
    return (
      <div className="p-6 max-w-2xl flex flex-col items-center justify-center min-h-64">
        <div className="w-14 h-14 rounded-full border-4 border-blue-100 border-t-blue-500 animate-spin mb-5" />
        <p className="text-base font-bold" style={{ color: 'var(--text)' }}>AI กำลังสร้าง Privacy Notice...</p>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>แผนก{selectedDept} · ตาม ม.23 พ.ร.บ. PDPA 2562</p>
        <div className="mt-6 space-y-2 text-xs text-center" style={{ color: 'var(--text-faint)' }}>
          {['กำลังวิเคราะห์วัตถุประสงค์...', 'ตรวจสอบข้อบังคับ...', 'จัดหมวดหมู่ข้อมูล...', 'ระบุผู้รับข้อมูล...', 'รวบรวม Notice...'].map((t, i) => (
            <p key={i} className="flex items-center gap-2 justify-center">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" style={{ animationDelay: `${i * 0.25}s` }} />
              {t}
            </p>
          ))}
        </div>
      </div>
    )
  }

  // ---- STEP: Done ----
  if (step === 'done' && notice) {
    const doneSections = [
      { badge: 'ม.23(1)', label: 'วัตถุประสงค์', content: notice.section_1_purpose },
      { badge: 'ม.23(2)', label: 'ข้อบังคับและผลกระทบ', content: notice.section_2_obligation },
      { badge: 'ม.23(3)', label: 'ประเภทข้อมูลและระยะเวลา', content: notice.section_3_data_retention },
      { badge: 'ม.23(4)', label: 'ผู้รับข้อมูล', content: notice.section_4_recipients },
      { badge: 'ม.23(5)', label: 'สิทธิเจ้าของข้อมูล', content: notice.section_5_rights },
      { badge: 'ม.37',   label: 'มาตรการรักษาความปลอดภัย', content: notice.section_6_security },
    ]
    return (
      <div className="p-6 max-w-2xl">
        {/* ── Screen: success card (hidden when printing) ── */}
        <div className="print:hidden rounded p-8 text-center mb-6" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
          <div className="text-4xl mb-3">✅</div>
          <h2 className="text-lg font-bold mb-1" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>Privacy Notice อนุมัติแล้ว</h2>
          <p className="text-sm mb-5" style={{ color: 'var(--text-muted)' }}>รหัส: {noticeId} · แผนก{selectedDept}</p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => { setStep('select'); setSelectedDept(''); setNotice(null) }}
              className="px-5 py-2.5 text-sm rounded transition-colors hover:bg-gray-50"
              style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}
            >
              สร้างใหม่
            </button>
            <button
              onClick={() => window.print()}
              className="px-5 py-2.5 text-sm font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 rounded hover:from-amber-300 hover:to-amber-400 transition-all"
            >
              🖨️ พิมพ์ / บันทึก PDF
            </button>
          </div>
        </div>

        {/* ── Print layout (hidden on screen, visible when printing) ── */}
        <div className="hidden print:block text-black bg-white font-sans text-sm leading-relaxed">
          {/* Header */}
          <div className="border-b-2 border-gray-800 pb-4 mb-6">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-xl font-bold text-gray-900">{notice.title || `ประกาศความเป็นส่วนตัว — แผนก${selectedDept}`}</h1>
                <p className="text-xs text-gray-500 mt-1">บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)</p>
              </div>
              <div className="text-right text-xs text-gray-500">
                <p>รหัส: {noticeId}</p>
                <p>เวอร์ชัน: {notice.version}</p>
                <p>มีผลบังคับใช้: {notice.effective_date}</p>
                <p className="mt-1 text-green-700 font-semibold">✓ อนุมัติโดย DPO แล้ว</p>
              </div>
            </div>
          </div>

          {/* Controller box */}
          <div className="border border-gray-300 rounded p-4 mb-6 bg-gray-50">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">ผู้ควบคุมข้อมูลส่วนบุคคล (Data Controller)</p>
            <p className="font-semibold text-gray-900">{notice.data_controller.name}</p>
            {notice.data_controller.address && <p className="text-gray-600 text-xs mt-0.5">{notice.data_controller.address}</p>}
            <p className="text-gray-600 text-xs mt-0.5">ติดต่อ: {notice.data_controller.contact}</p>
            <p className="text-gray-700 text-xs mt-1">
              เจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล (DPO):{' '}
              <span className="font-semibold">{notice.data_controller.dpo_name}</span>{' '}
              · {notice.data_controller.dpo_contact}
            </p>
          </div>

          {/* Sections */}
          <div className="space-y-5">
            {doneSections.map((s, i) => (
              <div key={s.badge}>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-xs px-2 py-0.5 border border-gray-400 rounded font-semibold text-gray-700">{s.badge}</span>
                  <p className="font-semibold text-gray-800">{i + 1}. {s.label}</p>
                </div>
                <p className="text-gray-700 whitespace-pre-wrap pl-2 border-l-2 border-gray-200">{s.content}</p>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="mt-8 pt-4 border-t border-gray-300 flex justify-between text-xs text-gray-400">
            <span>จัดทำโดย AI Agent ตาม พ.ร.บ. PDPA 2562 มาตรา 23, 39</span>
            <span>อนุมัติโดย DPO: {notice.data_controller.dpo_name}</span>
          </div>

          {/* DPO signature line */}
          <div className="mt-8 flex justify-end">
            <div className="text-center text-xs text-gray-500">
              <div className="border-b border-gray-400 w-48 mb-1" />
              <p>ลายมือชื่อ DPO</p>
              <p className="font-medium text-gray-700">{notice.data_controller.dpo_name}</p>
              <p>วันที่ ................................</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ---- STEP: Review ----
  if (!notice) return null

  const sections = [
    { badge: 'ม.23(1)', label: 'วัตถุประสงค์', content: notice.section_1_purpose },
    { badge: 'ม.23(2)', label: 'ข้อบังคับและผลกระทบ', content: notice.section_2_obligation },
    { badge: 'ม.23(3)', label: 'ประเภทข้อมูลและระยะเวลา', content: notice.section_3_data_retention },
    { badge: 'ม.23(4)', label: 'ผู้รับข้อมูล', content: notice.section_4_recipients },
    { badge: 'ม.23(5)', label: 'ข้อมูลผู้ควบคุมและ DPO', content: notice.section_5_rights },
    { badge: 'ม.37',   label: 'มาตรการรักษาความปลอดภัย', content: notice.section_6_security },
  ]

  return (
    <div className="p-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>{notice.title || `Privacy Notice — แผนก${selectedDept}`}</h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-faint)' }}>รหัส: {noticeId} · v{notice.version} · มีผล: {notice.effective_date}</p>
        </div>
        <span className="text-xs px-3 py-1 rounded bg-amber-50 text-amber-700 border border-amber-200 font-medium whitespace-nowrap">
          ⏳ รอ DPO อนุมัติ
        </span>
      </div>

      {/* Tool log */}
      <div className="mb-4 flex gap-2 flex-wrap">
        {toolLog.map((t, i) => (
          <span key={i} className="text-xs px-2 py-0.5 bg-purple-50 text-purple-700 rounded border border-purple-200">
            🤖 {t.tool}
          </span>
        ))}
      </div>

      {/* Controller info */}
      <div className="rounded p-4 mb-4" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
        <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: 'var(--text-faint)' }}>ผู้ควบคุมข้อมูลส่วนบุคคล</p>
        <p className="font-semibold" style={{ color: 'var(--text)' }}>{notice.data_controller.name}</p>
        {notice.data_controller.address && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{notice.data_controller.address}</p>}
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>ติดต่อ: {notice.data_controller.contact}</p>
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>DPO: <span className="text-blue-600 font-medium">{notice.data_controller.dpo_name}</span> · {notice.data_controller.dpo_contact}</p>
      </div>

      {/* Sections */}
      <div className="space-y-2.5 mb-5">
        {sections.map((s) => (
          <div key={s.badge} className="rounded p-4 hover:border-gray-300 transition-colors" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-medium">{s.badge}</span>
              <p className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{s.label}</p>
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--text)' }}>{s.content}</p>
          </div>
        ))}
      </div>

      {/* DPO Approval */}
      <div className="rounded p-4 mb-4" style={{ background: 'var(--warn-bg)', border: '1px solid var(--warn-border)' }}>
        <p className="text-xs font-bold mb-1" style={{ color: 'var(--warn-text)' }}>⚠️ ต้องได้รับการอนุมัติจาก DPO ก่อนใช้งาน</p>
        <p className="text-xs" style={{ color: 'var(--warn-text)' }}>ตรวจสอบความถูกต้องของ Privacy Notice นี้ก่อนกด &quot;อนุมัติและบันทึก&quot;</p>
      </div>

      <div className="flex gap-3">
        <button
          onClick={() => setStep('select')}
          className="px-5 py-2.5 text-sm rounded transition-colors hover:bg-gray-50"
          style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}
        >
          ← สร้างใหม่
        </button>
        <button
          onClick={() => setStep('done')}
          className="flex-1 py-2.5 text-sm font-bold bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded hover:from-green-400 hover:to-emerald-400 transition-all"
        >
          ✓ DPO อนุมัติและบันทึก
        </button>
      </div>
    </div>
  )
}
