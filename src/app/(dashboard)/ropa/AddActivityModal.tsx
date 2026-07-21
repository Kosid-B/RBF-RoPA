'use client'

import { useState } from 'react'
import { CANONICAL_SUBJECTS, CANONICAL_DATA_TYPES, getSuggestedDataTypes, isSensitiveDataType } from '@/lib/ropa-db'

interface LawfulBasisResult {
  primary_basis: string
  primary_basis_description: string
  secondary_basis?: string
  requires_lia: boolean
  requires_consent_form: boolean
  risk_level: 'low' | 'medium' | 'high'
  risk_reason: string
  recommendations: string[]
  lawful_basis_text: string
  toolCallLog: { tool: string }[]
}

const RISK_STYLE: Record<string, string> = {
  low: 'bg-green-50 border-green-200 text-green-800',
  medium: 'bg-amber-50 border-amber-200 text-amber-800',
  high: 'bg-red-50 border-red-200 text-red-800',
}
const RISK_LABEL: Record<string, string> = { low: 'ความเสี่ยงต่ำ', medium: 'ความเสี่ยงปานกลาง', high: 'ความเสี่ยงสูง' }

export interface NewActivity {
  id: string
  dept: string
  activity: string
  docRef: string
  purpose: string
  dataSubject: string
  dataTypes: string
  recipients: string
  retention: string
  lawfulBasis: string
  lawSection: string
  lawDoc: string
  securityMeasures: string
  dataSource: string
  storageLocation: string
  sensitive: boolean
  sensitiveData: string
  _new?: boolean
  _status: 'pending' | 'approved' | 'rejected'
  _submittedBy?: string
  _submittedAt?: string
  _approvedBy?: string
  _approvedAt?: string
  _rejectedBy?: string
  _rejectedAt?: string
  _rejectReason?: string
}

const LAW_SECTIONS = [
  { value: 'ม.24(1)', label: 'ม.24(1) — ความยินยอม (Consent)' },
  { value: 'ม.24(3)', label: 'ม.24(3) — สัญญา (Contract)' },
  { value: 'ม.24(4)', label: 'ม.24(4) — ประโยชน์สำคัญต่อชีวิต' },
  { value: 'ม.24(5)', label: 'ม.24(5) — ประโยชน์โดยชอบด้วยกฎหมาย (LIA)' },
  { value: 'ม.24(6)', label: 'ม.24(6) — พันธกรณีสาธารณะ' },
  { value: 'ม.26',   label: 'ม.26 — ข้อมูลอ่อนไหว (Explicit Consent)' },
]

const empty = (): Omit<NewActivity, 'id' | '_new' | '_status' | '_submittedBy' | '_submittedAt' | '_approvedBy' | '_approvedAt' | '_rejectedBy' | '_rejectedAt' | '_rejectReason'> => ({
  dept: '',
  activity: '',
  docRef: '',
  purpose: '',
  dataSubject: '',
  dataTypes: '',
  recipients: '',
  retention: '',
  lawfulBasis: '',
  lawSection: '',
  lawDoc: '',
  securityMeasures: '',
  dataSource: '',
  storageLocation: '',
  sensitive: false,
  sensitiveData: '',
})

interface Props {
  depts: string[]
  onSave: (act: NewActivity) => void
  onClose: () => void
}

export default function AddActivityModal({ depts, onSave, onClose }: Props) {
  const [form, setForm] = useState(empty())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<LawfulBasisResult | null>(null)
  const [analysisError, setAnalysisError] = useState('')

  // dataTypes chip state (comma-separated in form.dataTypes)
  const selectedTypes = form.dataTypes ? form.dataTypes.split(',').map(t => t.trim()).filter(Boolean) : []

  // PDPA real-time checks
  const profile = getSuggestedDataTypes(form.dataSubject)
  const selectedSensitive = selectedTypes.filter(isSensitiveDataType)
  const outOfScope = form.dataSubject
    ? selectedTypes.filter(t => profile.dataTypes.length > 0 && !profile.dataTypes.includes(t))
    : []
  const needsM26 = selectedSensitive.length > 0
  const m26Mismatch = needsM26 && form.lawSection !== 'ม.26'

  function toggleType(t: string) {
    const next = selectedTypes.includes(t)
      ? selectedTypes.filter(x => x !== t)
      : [...selectedTypes, t]
    set('dataTypes', next.join(', '))
    // auto-force ม.26 ถ้าเลือก sensitive type
    if (!selectedTypes.includes(t) && isSensitiveDataType(t)) {
      setForm(f => ({ ...f, dataTypes: next.join(', '), sensitive: true, lawSection: 'ม.26' }))
      setErrors(e => { const n = { ...e }; delete n.dataTypes; delete n.lawSection; return n })
    }
  }

  // เมื่อเลือก dataSubject ให้ suggest dataTypes จาก mapping
  function handleSubjectChange(subject: string) {
    set('dataSubject', subject)
    if (subject && form.dataTypes === '') {
      const p = getSuggestedDataTypes(subject)
      if (p.dataTypes.length > 0) {
        const canonical = p.dataTypes.filter(t => CANONICAL_DATA_TYPES.includes(t))
        if (canonical.length > 0) set('dataTypes', canonical.join(', '))
      }
    }
    if (subject) {
      const p = getSuggestedDataTypes(subject)
      if (p.sensitiveTypes.length > 0) set('sensitive', true)
    }
  }

  async function analyzeLawfulBasis() {
    if (!form.activity.trim() || !form.purpose.trim()) {
      setAnalysisError('กรุณาระบุ "ชื่อกิจกรรม" และ "วัตถุประสงค์" ก่อนวิเคราะห์')
      return
    }
    setAnalyzing(true)
    setAnalysisError('')
    setAnalysisResult(null)
    try {
      const res = await fetch('/api/agent/lawful-basis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activity: form.activity,
          purpose: form.purpose,
          dataSubject: form.dataSubject,
          dataTypes: form.dataTypes,
          dept: form.dept,
        }),
      })
      const json = await res.json()
      if (!json.success) throw new Error(json.error)
      setAnalysisResult(json as LawfulBasisResult)
      // Auto-fill lawSection and lawfulBasis
      set('lawSection', json.primary_basis === 'Consent' ? 'ม.24(1)' : json.primary_basis)
      set('lawfulBasis', json.lawful_basis_text)
    } catch (e) {
      setAnalysisError(String(e))
    } finally {
      setAnalyzing(false)
    }
  }

  function set(key: keyof typeof form, value: string | boolean) {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => { const n = { ...e }; delete n[key]; return n })
  }

  function validate() {
    const e: Record<string, string> = {}
    if (!form.dept) e.dept = 'กรุณาเลือกแผนก'
    if (!form.activity.trim()) e.activity = 'กรุณาระบุชื่อกิจกรรม'
    if (!form.purpose.trim()) e.purpose = 'กรุณาระบุวัตถุประสงค์ (ม.23(1))'
    // ม.39 — ต้องระบุทั้ง dataSubject และ dataTypes
    if (!form.dataSubject.trim()) e.dataSubject = 'กรุณาระบุประเภทเจ้าของข้อมูล (ม.39) — RoPA ต้องระบุเสมอ'
    if (!form.dataTypes.trim()) e.dataTypes = 'กรุณาระบุประเภทข้อมูลส่วนบุคคล (ม.39) — กิจกรรมใน RoPA ต้องมีข้อมูลส่วนบุคคล'
    if (!form.retention.trim()) e.retention = 'กรุณาระบุระยะเวลาเก็บ (ม.39)'
    // ม.26 — ถ้ามี sensitive type ต้องใช้ ม.26 เท่านั้น
    if (needsM26 && form.lawSection !== 'ม.26')
      e.lawSection = 'ข้อมูลอ่อนไหว (ม.26) ต้องใช้ฐานกฎหมาย ม.26 — Explicit Consent เท่านั้น'
    else if (!form.lawSection)
      e.lawSection = 'กรุณาเลือกฐานกฎหมาย (ม.24)'
    if (!form.lawfulBasis.trim()) e.lawfulBasis = 'กรุณาอธิบายฐานกฎหมาย'
    return e
  }

  function handleSave() {
    const e = validate()
    if (Object.keys(e).length > 0) { setErrors(e); return }
    const id = `NEW-${Date.now().toString(36).toUpperCase()}`
    onSave({
      ...form,
      id,
      _new: true,
      _status: 'pending',
      _submittedAt: new Date().toISOString(),
    })
  }

  const inputCls = (field: string) =>
    `w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-300 text-gray-900 ${errors[field] ? 'border-red-400 bg-red-50' : 'border-gray-200'}`

  const labelCls = 'block text-xs font-medium text-gray-700 mb-1'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-base font-semibold text-gray-900">เพิ่มกิจกรรมการประมวลผล</h2>
            <p className="text-xs text-gray-500 mt-0.5">ตามมาตรา 39 พ.ร.บ. PDPA 2562</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">✕</button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-6 py-4 space-y-5 flex-1">

          {/* PDPA scope reminder */}
          <div className="flex items-start gap-2 px-3 py-2.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-700">
            <span className="text-base leading-none mt-0.5">📋</span>
            <span><strong>RoPA บันทึกเฉพาะกิจกรรมที่มีการจัดเก็บหรือประมวลผลข้อมูลส่วนบุคคล</strong> (ม.39) — ต้องระบุเจ้าของข้อมูลและประเภทข้อมูลให้ครบ</span>
          </div>

          {/* ข้อมูลพื้นฐาน */}
          <section>
            <p className="text-xs font-bold text-blue-700 uppercase tracking-wide mb-3 pb-1 border-b border-blue-100">ข้อมูลพื้นฐาน</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>แผนก/ฝ่าย <span className="text-red-500">*</span></label>
                <select value={form.dept} onChange={(e) => set('dept', e.target.value)} className={inputCls('dept')}>
                  <option value="">— เลือกแผนก —</option>
                  {depts.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                {errors.dept && <p className="text-xs text-red-500 mt-1">{errors.dept}</p>}
              </div>
              <div>
                <label className={labelCls}>เลขที่เอกสาร / Doc Ref</label>
                <input value={form.docRef} onChange={(e) => set('docRef', e.target.value)} placeholder="เช่น HR-RoPA-001" className={inputCls('docRef')} />
              </div>
              <div className="col-span-2">
                <label className={labelCls}>ชื่อกิจกรรมการประมวลผล <span className="text-red-500">*</span></label>
                <input value={form.activity} onChange={(e) => set('activity', e.target.value)} placeholder="เช่น การจัดทำสัญญาจ้างงาน" className={inputCls('activity')} />
                {errors.activity && <p className="text-xs text-red-500 mt-1">{errors.activity}</p>}
              </div>
            </div>
          </section>

          {/* ม.23(1) วัตถุประสงค์ */}
          <section>
            <div className="flex items-center justify-between mb-3 pb-1 border-b border-blue-100">
              <p className="text-xs font-bold text-blue-700 uppercase tracking-wide">วัตถุประสงค์และฐานกฎหมาย — ม.23(1), ม.24</p>
              <button
                type="button"
                onClick={analyzeLawfulBasis}
                disabled={analyzing}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors"
              >
                {analyzing ? (
                  <><span className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin inline-block" /> กำลังวิเคราะห์...</>
                ) : (
                  <>🤖 AI วิเคราะห์ฐานกฎหมาย ม.24</>
                )}
              </button>
            </div>

            {analysisError && (
              <div className="mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600">{analysisError}</div>
            )}

            {analysisResult && (
              <div className={`mb-4 p-3 rounded-xl border text-xs ${RISK_STYLE[analysisResult.risk_level]}`}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-bold text-sm">{analysisResult.primary_basis}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/60 font-medium">{RISK_LABEL[analysisResult.risk_level]}</span>
                  {analysisResult.requires_lia && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-800 font-medium">⚠️ ต้องทำ LIA</span>
                  )}
                  {analysisResult.requires_consent_form && (
                    <span className="px-2 py-0.5 rounded-full bg-blue-200 text-blue-800 font-medium">📝 ต้องมี Consent Form</span>
                  )}
                </div>
                <p className="mb-1.5">{analysisResult.primary_basis_description}</p>
                {analysisResult.secondary_basis && (
                  <p className="text-xs opacity-80 mb-1.5">ฐานสำรอง: {analysisResult.secondary_basis}</p>
                )}
                <p className="font-medium mb-1">ความเสี่ยง: {analysisResult.risk_reason}</p>
                {analysisResult.recommendations.length > 0 && (
                  <ul className="list-disc ml-4 space-y-0.5 mt-1">
                    {analysisResult.recommendations.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                )}
                <div className="flex gap-1 flex-wrap mt-2 pt-2 border-t border-current/20">
                  {analysisResult.toolCallLog.map((t, i) => (
                    <span key={i} className="px-2 py-0.5 bg-white/50 rounded-full text-xs">🤖 {t.tool}</span>
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-3">
              <div>
                <label className={labelCls}>วัตถุประสงค์การเก็บรวบรวมข้อมูล <span className="text-red-500">*</span> <span className="text-gray-400 font-normal">(ม.23(1))</span></label>
                <textarea value={form.purpose} onChange={(e) => set('purpose', e.target.value)} rows={2} placeholder="เช่น เพื่อดำเนินการตามสัญญาจ้างงาน การคำนวณเงินเดือน..." className={inputCls('purpose')} />
                {errors.purpose && <p className="text-xs text-red-500 mt-1">{errors.purpose}</p>}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>ฐานกฎหมาย <span className="text-red-500">*</span> <span className="text-gray-400 font-normal">(ม.24)</span></label>
                  <select
                    value={form.lawSection}
                    onChange={(e) => set('lawSection', e.target.value)}
                    className={`${inputCls('lawSection')} ${m26Mismatch ? 'border-red-400 bg-red-50' : ''}`}
                  >
                    <option value="">— เลือกมาตรา —</option>
                    {LAW_SECTIONS.map((l) => (
                      <option key={l.value} value={l.value} disabled={needsM26 && l.value !== 'ม.26'}>
                        {l.label}{needsM26 && l.value !== 'ม.26' ? ' (ไม่ได้ — มีข้อมูลอ่อนไหว)' : ''}
                      </option>
                    ))}
                  </select>
                  {m26Mismatch && (
                    <p className="text-xs text-red-600 mt-1 font-medium">
                      🔴 ม.26 — กิจกรรมนี้มีข้อมูลอ่อนไหว ต้องใช้ฐาน ม.26 เท่านั้น
                    </p>
                  )}
                  {errors.lawSection && !m26Mismatch && <p className="text-xs text-red-500 mt-1">{errors.lawSection}</p>}
                </div>
                <div>
                  <label className={labelCls}>อ้างอิงกฎหมาย/เอกสาร <span className="text-gray-400 font-normal">(lawDoc)</span></label>
                  <input value={form.lawDoc} onChange={(e) => set('lawDoc', e.target.value)} placeholder="เช่น พ.ร.บ.แรงงาน มาตรา 17" className={inputCls('lawDoc')} />
                </div>
              </div>
              <div>
                <label className={labelCls}>คำอธิบายฐานกฎหมาย <span className="text-red-500">*</span></label>
                <input value={form.lawfulBasis} onChange={(e) => set('lawfulBasis', e.target.value)} placeholder="เช่น Contract — สัญญาจ้างงาน" className={inputCls('lawfulBasis')} />
                {errors.lawfulBasis && <p className="text-xs text-red-500 mt-1">{errors.lawfulBasis}</p>}
              </div>
            </div>
          </section>

          {/* ม.39 ข้อมูลที่เก็บ */}
          <section>
            <p className="text-xs font-bold text-blue-700 uppercase tracking-wide mb-3 pb-1 border-b border-blue-100">ข้อมูลที่ประมวลผล — ม.39</p>
            <div className="space-y-3">
              {/* dataSubject — dropdown จาก canonical list */}
              <div>
                <label className={labelCls}>ประเภทเจ้าของข้อมูล <span className="text-red-500">*</span> <span className="text-gray-400 font-normal">(ม.39)</span></label>
                <select value={form.dataSubject} onChange={(e) => handleSubjectChange(e.target.value)} className={inputCls('dataSubject')}>
                  <option value="">— เลือกประเภทเจ้าของข้อมูล —</option>
                  {CANONICAL_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                {errors.dataSubject && <p className="text-xs text-red-500 mt-1">{errors.dataSubject}</p>}
                {form.dataSubject && getSuggestedDataTypes(form.dataSubject).sensitiveTypes.length > 0 && (
                  <p className="text-xs text-red-600 mt-1">
                    ⚠️ เจ้าของข้อมูลนี้มีข้อมูลอ่อนไหว: {getSuggestedDataTypes(form.dataSubject).sensitiveTypes.join(', ')}
                  </p>
                )}
              </div>

              {/* dataTypes — chip multi-picker จาก canonical list */}
              <div>
                <label className={labelCls}>
                  ประเภทข้อมูลส่วนบุคคล <span className="text-red-500">*</span>{' '}
                  <span className="text-gray-400 font-normal">(ม.39) — เก็บเฉพาะที่จำเป็น ม.22</span>
                </label>
                <div className={`rounded-lg border p-2.5 min-h-[80px] ${errors.dataTypes ? 'border-red-400 bg-red-50' : 'border-gray-200'}`}>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {CANONICAL_DATA_TYPES.map(t => {
                      const selected = selectedTypes.includes(t)
                      const sensitive = isSensitiveDataType(t)
                      const isOutScope = form.dataSubject && profile.dataTypes.length > 0 && !profile.dataTypes.includes(t)
                      return (
                        <button
                          key={t} type="button"
                          onClick={() => toggleType(t)}
                          title={isOutScope ? `⚠️ ข้อมูลนี้ไม่ปกติสำหรับ ${form.dataSubject}` : undefined}
                          className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                            selected
                              ? sensitive
                                ? 'bg-red-500 text-white border-red-500'
                                : 'bg-blue-600 text-white border-blue-600'
                              : isOutScope
                                ? 'bg-white text-amber-600 border-amber-300 hover:border-amber-500'
                                : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400 hover:text-blue-600'
                          }`}
                        >{t}{isOutScope && !selected ? ' ⚠' : ''}</button>
                      )
                    })}
                  </div>
                  {selectedTypes.length > 0 && (
                    <p className="text-xs text-gray-500 border-t border-gray-100 pt-1.5 mt-1">
                      เลือก {selectedTypes.length} รายการ: {selectedTypes.join(', ')}
                    </p>
                  )}
                </div>
                {errors.dataTypes && <p className="text-xs text-red-500 mt-1">{errors.dataTypes}</p>}
                {/* ม.22 Data minimization warning */}
                {outOfScope.length > 0 && (
                  <div className="mt-1.5 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700">
                    ⚠️ <strong>ม.22 Data minimization</strong> — ข้อมูลต่อไปนี้ไม่อยู่ในขอบเขตปกติของ <strong>{form.dataSubject}</strong> กรุณายืนยันว่าจำเป็นต้องเก็บ: <span className="font-medium">{outOfScope.join(', ')}</span>
                  </div>
                )}
                {/* ม.26 sensitive warning */}
                {selectedSensitive.length > 0 && (
                  <div className="mt-1.5 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                    🔴 <strong>ม.26 ข้อมูลอ่อนไหว</strong> — ต้องใช้ฐานกฎหมาย <strong>ม.26 Explicit Consent</strong> และต้องมี Consent Form แยกต่างหาก
                  </div>
                )}
              </div>
              <div>
                <label className={labelCls}>ระยะเวลาเก็บรักษา <span className="text-red-500">*</span> <span className="text-gray-400 font-normal">(ม.39)</span></label>
                <input value={form.retention} onChange={(e) => set('retention', e.target.value)} placeholder="เช่น 5 ปีหลังสิ้นสุดสัญญาจ้าง" className={inputCls('retention')} />
                {errors.retention && <p className="text-xs text-red-500 mt-1">{errors.retention}</p>}
              </div>
              <div>
                <label className={labelCls}>แหล่งที่มาของข้อมูล <span className="text-gray-400 font-normal">(ม.25)</span></label>
                <input value={form.dataSource} onChange={(e) => set('dataSource', e.target.value)} placeholder="เช่น เก็บจากผู้สมัครโดยตรง, ผ่านฟอร์มใบสมัคร" className={inputCls('dataSource')} />
              </div>
            </div>
          </section>

          {/* ม.23(4) ผู้รับข้อมูล */}
          <section>
            <p className="text-xs font-bold text-blue-700 uppercase tracking-wide mb-3 pb-1 border-b border-blue-100">ผู้รับข้อมูลและการจัดเก็บ — ม.23(4)</p>
            <div className="space-y-3">
              <div>
                <label className={labelCls}>ผู้รับข้อมูล/ผู้ประมวลผลข้อมูล <span className="text-gray-400 font-normal">(ม.23(4))</span></label>
                <input value={form.recipients} onChange={(e) => set('recipients', e.target.value)} placeholder="เช่น ธนาคาร, สรรพากร, ประกันสังคม" className={inputCls('recipients')} />
              </div>
              <div>
                <label className={labelCls}>สถานที่/ระบบจัดเก็บ</label>
                <input value={form.storageLocation} onChange={(e) => set('storageLocation', e.target.value)} placeholder="เช่น ระบบ SAP HR, เซิร์ฟเวอร์ภายใน, Google Drive" className={inputCls('storageLocation')} />
              </div>
            </div>
          </section>

          {/* ม.37 มาตรการความปลอดภัย */}
          <section>
            <p className="text-xs font-bold text-blue-700 uppercase tracking-wide mb-3 pb-1 border-b border-blue-100">มาตรการความปลอดภัย — ม.37</p>
            <div>
              <label className={labelCls}>มาตรการรักษาความปลอดภัย <span className="text-gray-400 font-normal">(ม.37)</span></label>
              <textarea value={form.securityMeasures} onChange={(e) => set('securityMeasures', e.target.value)} rows={2} placeholder="เช่น การเข้ารหัส AES-256, Access Control, Backup รายวัน" className={inputCls('securityMeasures')} />
            </div>
          </section>

          {/* ม.26 ข้อมูลอ่อนไหว */}
          <section>
            <p className="text-xs font-bold text-red-600 uppercase tracking-wide mb-3 pb-1 border-b border-red-100">ข้อมูลอ่อนไหว — ม.26</p>
            <label className="flex items-center gap-2 cursor-pointer mb-3">
              <input type="checkbox" checked={form.sensitive} onChange={(e) => set('sensitive', e.target.checked)} className="w-4 h-4 rounded text-red-600" />
              <span className="text-sm text-gray-700">กิจกรรมนี้มีการประมวลผล <strong>ข้อมูลอ่อนไหว (ม.26)</strong> เช่น สุขภาพ, ศาสนา, พันธุกรรม</span>
            </label>
            {form.sensitive && (
              <div>
                <label className={labelCls}>ระบุประเภทข้อมูลอ่อนไหว <span className="text-red-500">*</span></label>
                <input value={form.sensitiveData} onChange={(e) => set('sensitiveData', e.target.value)} placeholder="เช่น ข้อมูลสุขภาพ (ใบรับรองแพทย์), เชื้อชาติ" className={inputCls('sensitiveData')} />
              </div>
            )}
            {form.sensitive && (
              <div className="mt-2 p-3 bg-red-50 rounded-lg text-xs text-red-700">
                ⚠️ ข้อมูลอ่อนไหวต้องได้รับ <strong>Explicit Consent</strong> จากเจ้าของข้อมูล และ DPO ต้องอนุมัติก่อนใช้งาน
              </div>
            )}
          </section>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex gap-3 flex-shrink-0 bg-gray-50 rounded-b-2xl">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-100">
            ยกเลิก
          </button>
          <button onClick={handleSave} className="flex-1 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
            💾 บันทึกกิจกรรม (รอ DPO อนุมัติ)
          </button>
        </div>
      </div>
    </div>
  )
}
