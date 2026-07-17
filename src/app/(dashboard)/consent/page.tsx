'use client'
import { useState } from 'react'

const PURPOSES = [
  'การสมัครงานและคัดเลือกพนักงาน',
  'การบริหารงานบุคคลและสวัสดิการ',
  'การจัดการสัญญาและนิติกรรม',
  'การตลาดและประชาสัมพันธ์',
  'การบริการลูกค้าและ after-sale',
  'การตรวจสุขภาพและความปลอดภัย',
  'อื่นๆ (ระบุเอง)',
]
const DATA_SUBJECT_TYPES = ['พนักงาน', 'ผู้สมัครงาน', 'ลูกค้า', 'คู่ค้า/Supplier', 'บุคคลทั่วไป']
const RETENTION_OPTIONS = ['1 ปี', '2 ปี', '3 ปี', '5 ปี', '7 ปี', '10 ปี', 'ตลอดระยะสัญญา + 3 ปี']

interface ConsentRecord {
  id: string
  purpose: string
  dataSubjectType: string
  isSensitive: boolean
  retentionPeriod: string
  status: 'active' | 'withdrawn' | 'expired'
  createdAt: string
  form?: Record<string, unknown>
  validation?: Record<string, unknown>
}

export default function ConsentPage() {
  const [step, setStep] = useState<'list' | 'form' | 'processing' | 'result' | 'done'>('list')
  const [records, setRecords] = useState<ConsentRecord[]>([])
  const [form, setForm] = useState({
    purpose: '',
    customPurpose: '',
    dataTypes: '',
    dataSubjectType: 'พนักงาน',
    isSensitive: false,
    retentionPeriod: '3 ปี',
    recipients: 'ภายในองค์กรเท่านั้น',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [agentResult, setAgentResult] = useState<Record<string, unknown> | null>(null)
  const [toolLog, setToolLog] = useState<string[]>([])
  const [currentId, setCurrentId] = useState('')

  const effectivePurpose = form.purpose === 'อื่นๆ (ระบุเอง)' ? form.customPurpose : form.purpose

  async function submitToAgent() {
    setLoading(true)
    setError('')
    setToolLog([])
    try {
      const res = await fetch('/api/agent/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: effectivePurpose,
          dataTypes: form.dataTypes,
          dataSubjectType: form.dataSubjectType,
          isSensitive: form.isSensitive,
          retentionPeriod: form.retentionPeriod,
          recipients: form.recipients,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? 'เกิดข้อผิดพลาด')

      const id = `CS-${Date.now()}`
      setCurrentId(id)
      setAgentResult(data)
      setToolLog(data.toolCallLog ?? [])
      setStep('result')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setStep('form')
    } finally {
      setLoading(false)
    }
  }

  function approveAndSave() {
    const cf = agentResult?.consentForm as Record<string, unknown>
    setRecords(prev => [...prev, {
      id: currentId,
      purpose: effectivePurpose,
      dataSubjectType: form.dataSubjectType,
      isSensitive: form.isSensitive,
      retentionPeriod: form.retentionPeriod,
      status: 'active',
      createdAt: new Date().toLocaleDateString('th-TH'),
      form: cf,
      validation: agentResult?.validation as Record<string, unknown>,
    }])
    setStep('done')
  }

  function withdrawConsent(id: string) {
    setRecords(prev => prev.map(r => r.id === id ? { ...r, status: 'withdrawn' as const } : r))
  }

  const consentForm = agentResult?.consentForm as Record<string, unknown> | undefined
  const validation = agentResult?.validation as Record<string, unknown> | undefined

  // ── LIST ──────────────────────────────────────────────────────────────────
  if (step === 'list') {
    return (
      <div className="p-6 max-w-4xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white">การจัดการความยินยอม</h1>
            <p className="text-sm text-gray-500 mt-0.5">ตามมาตรา 19 และประกาศ PDPC 16 ก.ค. 2569</p>
          </div>
          <button
            onClick={() => setStep('form')}
            className="px-3 py-2 text-sm bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 font-bold rounded-lg hover:from-amber-300 hover:to-amber-400 transition-all"
          >
            + บันทึกความยินยอมใหม่
          </button>
        </div>

        {/* Legal reference box */}
        <div className="bg-cyan-500/5 border border-cyan-500/20 rounded-xl p-4 mb-5 text-xs text-cyan-400">
          <p className="font-semibold text-cyan-300 mb-1.5">หลักการขอความยินยอม ม.19 + ประกาศใหม่ 16 ก.ค. 2569</p>
          <div className="grid grid-cols-2 gap-1 text-cyan-500">
            {[
              'ต้องแจ้งก่อนหรือขณะเก็บรวบรวม',
              'แยกต่างหากจากข้อกำหนดอื่น',
              'เจ้าของข้อมูลถอนได้ทุกเมื่อ',
              'ต้องเก็บหลักฐานไว้ตรวจสอบ',
              'ต้องระบุระยะเวลาเก็บรักษา',
              'ต้องระบุช่องทาง DPO',
            ].map(t => (
              <p key={t} className="flex items-start gap-1.5"><span>•</span>{t}</p>
            ))}
          </div>
        </div>

        {/* Records table */}
        <div className="bg-white/5 rounded-xl border border-white/10 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
            <p className="text-sm font-medium text-gray-300">รายการความยินยอมที่บันทึก</p>
            <span className="text-xs text-gray-600">{records.filter(r => r.status === 'active').length} ฉบับที่ active</span>
          </div>
          {records.length === 0 ? (
            <div className="py-10 text-center text-gray-600 text-sm">
              <p className="text-3xl mb-2">📋</p>
              <p>ยังไม่มีข้อมูล — กด "+ บันทึกความยินยอมใหม่" เพื่อเริ่มต้น</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-500 uppercase bg-white/3 border-b border-white/8">
                  <th className="text-left px-4 py-2.5 font-medium">รหัส</th>
                  <th className="text-left px-4 py-2.5 font-medium">วัตถุประสงค์</th>
                  <th className="text-left px-4 py-2.5 font-medium">กลุ่มเจ้าของข้อมูล</th>
                  <th className="text-left px-4 py-2.5 font-medium">วันที่</th>
                  <th className="text-center px-4 py-2.5 font-medium">สถานะ</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {records.map(r => (
                  <tr key={r.id} className="hover:bg-white/3 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{r.id}</td>
                    <td className="px-4 py-3 text-gray-200 max-w-xs truncate">
                      {r.isSensitive && <span className="text-xs bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded mr-1.5">อ่อนไหว</span>}
                      {r.purpose}
                    </td>
                    <td className="px-4 py-3 text-gray-400">{r.dataSubjectType}</td>
                    <td className="px-4 py-3 text-gray-500">{r.createdAt}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        r.status === 'active' ? 'bg-green-500/20 text-green-400' :
                        r.status === 'withdrawn' ? 'bg-gray-500/20 text-gray-500' :
                        'bg-red-500/20 text-red-400'
                      }`}>
                        {r.status === 'active' ? '✓ มีผล' : r.status === 'withdrawn' ? '— ถอนแล้ว' : 'หมดอายุ'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.status === 'active' && (
                        <button
                          onClick={() => withdrawConsent(r.id)}
                          className="text-xs text-red-400 hover:text-red-300 transition-colors"
                        >
                          ถอนความยินยอม
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    )
  }

  // ── FORM ──────────────────────────────────────────────────────────────────
  if (step === 'form') {
    return (
      <div className="p-6 max-w-2xl">
        <button onClick={() => setStep('list')} className="text-xs text-gray-500 hover:text-gray-300 mb-4 flex items-center gap-1">← กลับ</button>
        <h2 className="text-lg font-bold text-white mb-1">บันทึกความยินยอมใหม่</h2>
        <p className="text-sm text-gray-500 mb-5">AI จะตรวจสอบความถูกต้องตาม ม.19 และร่างฟอร์ม — DPO อนุมัติก่อนใช้</p>

        <div className="space-y-4">
          {/* Purpose */}
          <div>
            <label className="block text-xs text-gray-400 mb-1.5 font-medium">วัตถุประสงค์การประมวลผล *</label>
            <div className="grid grid-cols-2 gap-2 mb-2">
              {PURPOSES.map(p => (
                <button
                  key={p}
                  onClick={() => setForm(f => ({ ...f, purpose: p }))}
                  className={`text-left px-3 py-2 text-xs rounded-lg border transition-all ${
                    form.purpose === p ? 'border-amber-500 bg-amber-500/10 text-amber-400' : 'border-white/10 bg-white/5 text-gray-400 hover:border-white/20'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            {form.purpose === 'อื่นๆ (ระบุเอง)' && (
              <input
                value={form.customPurpose}
                onChange={e => setForm(f => ({ ...f, customPurpose: e.target.value }))}
                placeholder="ระบุวัตถุประสงค์..."
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-amber-500/50 mt-1"
              />
            )}
          </div>

          {/* Data types */}
          <div>
            <label className="block text-xs text-gray-400 mb-1.5 font-medium">ประเภทข้อมูลที่เก็บ</label>
            <input
              value={form.dataTypes}
              onChange={e => setForm(f => ({ ...f, dataTypes: e.target.value }))}
              placeholder="เช่น ชื่อ, เบอร์โทร, ที่อยู่, ประวัติสุขภาพ..."
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          {/* Data subject type */}
          <div>
            <label className="block text-xs text-gray-400 mb-1.5 font-medium">ประเภทเจ้าของข้อมูล</label>
            <div className="flex flex-wrap gap-2">
              {DATA_SUBJECT_TYPES.map(t => (
                <button
                  key={t}
                  onClick={() => setForm(f => ({ ...f, dataSubjectType: t }))}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-all ${
                    form.dataSubjectType === t ? 'border-amber-500 bg-amber-500/10 text-amber-400' : 'border-white/10 bg-white/5 text-gray-400 hover:border-white/20'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Sensitive */}
          <div>
            <label className="flex items-center gap-3 cursor-pointer">
              <div
                onClick={() => setForm(f => ({ ...f, isSensitive: !f.isSensitive }))}
                className={`w-10 h-5 rounded-full transition-colors relative ${form.isSensitive ? 'bg-red-500' : 'bg-white/10'}`}
              >
                <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${form.isSensitive ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
              <span className="text-sm text-gray-300">มีข้อมูลอ่อนไหว (ม.26) — ต้องขอความยินยอมโดยชัดแจ้ง</span>
            </label>
          </div>

          {/* Retention */}
          <div>
            <label className="block text-xs text-gray-400 mb-1.5 font-medium">ระยะเวลาเก็บรักษาข้อมูล</label>
            <div className="flex flex-wrap gap-2">
              {RETENTION_OPTIONS.map(r => (
                <button
                  key={r}
                  onClick={() => setForm(f => ({ ...f, retentionPeriod: r }))}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-all ${
                    form.retentionPeriod === r ? 'border-amber-500 bg-amber-500/10 text-amber-400' : 'border-white/10 bg-white/5 text-gray-400 hover:border-white/20'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Recipients */}
          <div>
            <label className="block text-xs text-gray-400 mb-1.5 font-medium">ผู้รับข้อมูล</label>
            <input
              value={form.recipients}
              onChange={e => setForm(f => ({ ...f, recipients: e.target.value }))}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-sm text-red-400">{error}</div>
          )}

          <button
            onClick={() => { setStep('processing'); submitToAgent() }}
            disabled={!effectivePurpose || loading}
            className="w-full py-3 bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 font-bold rounded-lg hover:from-amber-300 hover:to-amber-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ส่งให้ AI ตรวจสอบและร่างฟอร์ม →
          </button>
        </div>
      </div>
    )
  }

  // ── PROCESSING ────────────────────────────────────────────────────────────
  if (step === 'processing') {
    return (
      <div className="p-6 max-w-2xl flex flex-col items-center justify-center min-h-[400px]">
        <div className="w-12 h-12 border-2 border-amber-500/30 border-t-amber-400 rounded-full animate-spin mb-6" />
        <p className="text-white font-medium mb-3">Consent Agent กำลังตรวจสอบ</p>
        <div className="space-y-1 text-center">
          {['validate_consent_requirements', 'draft_consent_form'].map(tool => (
            <p key={tool} className={`text-xs font-mono ${toolLog.includes(tool) ? 'text-green-400' : 'text-gray-600'}`}>
              {toolLog.includes(tool) ? '✓' : '○'} {tool}
            </p>
          ))}
        </div>
      </div>
    )
  }

  // ── RESULT (DPO GATE) ─────────────────────────────────────────────────────
  if (step === 'result' && agentResult) {
    const score = (validation?.score as number) ?? 0
    const issues = (validation?.issues as string[]) ?? []
    const dataTypes = (consentForm?.data_types_collected as string[]) ?? []

    return (
      <div className="p-6 max-w-2xl">
        <div className="print:hidden">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded">รออนุมัติ DPO</span>
            <span className="text-xs text-gray-500 font-mono">{currentId}</span>
          </div>
          <h2 className="text-lg font-bold text-white mb-1">AI ร่างฟอร์มความยินยอมแล้ว</h2>
          <p className="text-sm text-gray-500 mb-4">DPO ต้องตรวจสอบก่อนใช้กับเจ้าของข้อมูลจริง</p>

          {/* Validation score */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="bg-white/5 border border-white/10 rounded-lg p-3 text-center">
              <p className={`text-2xl font-bold ${score >= 80 ? 'text-green-400' : score >= 60 ? 'text-amber-400' : 'text-red-400'}`}>{score}%</p>
              <p className="text-xs text-gray-500 mt-0.5">Consent Score</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-3 text-center">
              <p className="text-lg font-bold text-white">{validation?.lawful_basis as string ?? '—'}</p>
              <p className="text-xs text-gray-500 mt-0.5">ฐานกฎหมาย</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-3 text-center">
              <p className="text-lg font-bold text-white">{form.isSensitive ? 'ม.26' : 'ม.19'}</p>
              <p className="text-xs text-gray-500 mt-0.5">มาตรา</p>
            </div>
          </div>

          {/* Checklist */}
          <div className="grid grid-cols-2 gap-1.5 mb-4">
            {[
              { key: 'is_specific', label: 'วัตถุประสงค์ชัดเจน' },
              { key: 'is_informed', label: 'แจ้งข้อมูลครบถ้วน' },
              { key: 'is_freely_given', label: 'ให้โดยอิสระ' },
              { key: 'is_unambiguous', label: 'ชัดแจ้ง ไม่กำกวม' },
            ].map(c => (
              <div key={c.key} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs ${
                validation?.[c.key] ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'
              }`}>
                <span>{validation?.[c.key] ? '✓' : '✗'}</span>
                <span>{c.label}</span>
              </div>
            ))}
          </div>

          {issues.length > 0 && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-4">
              <p className="text-xs font-medium text-red-400 mb-1">ปัญหาที่พบ:</p>
              {issues.map((issue, i) => <p key={i} className="text-xs text-red-300">• {issue}</p>)}
            </div>
          )}

          {/* Draft preview */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 mb-4 space-y-3">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">ร่างฟอร์มความยินยอม</p>
            <p className="text-sm font-bold text-white">{consentForm?.title as string}</p>
            <div>
              <p className="text-xs text-gray-500 mb-0.5">วัตถุประสงค์</p>
              <p className="text-xs text-gray-300">{consentForm?.purpose_statement as string}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">ข้อมูลที่เก็บ</p>
              <div className="flex flex-wrap gap-1">
                {dataTypes.map((t: string) => (
                  <span key={t} className="text-xs bg-white/10 text-gray-400 px-2 py-0.5 rounded">{t}</span>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-0.5">ระยะเวลาเก็บ</p>
              <p className="text-xs text-gray-300">{consentForm?.retention_period as string}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-0.5">วิธีถอนความยินยอม</p>
              <p className="text-xs text-gray-300">{consentForm?.withdrawal_method as string}</p>
            </div>
            <div className="border border-amber-500/30 rounded-lg p-3 bg-amber-500/5">
              <p className="text-xs text-gray-500 mb-1">ข้อความในช่องยืนยัน (checkbox)</p>
              <p className="text-xs text-amber-300 leading-relaxed">☐ {consentForm?.consent_checkbox_text as string}</p>
            </div>
            <div className="flex flex-wrap gap-1">
              {(consentForm?.law_references as string[] ?? []).map((ref: string) => (
                <span key={ref} className="text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-1.5 py-0.5 rounded">{ref}</span>
              ))}
            </div>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-xs text-amber-300 mb-4">
            <strong>DPO Gate:</strong> ฟอร์มนี้ยังไม่ถูกนำไปใช้ — DPO ต้องอนุมัติและลงนามก่อนแจกจ่ายให้เจ้าของข้อมูล
          </div>

          <div className="flex gap-3">
            <button
              onClick={approveAndSave}
              className="flex-1 py-2.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white font-bold rounded-lg text-sm"
            >
              ✓ DPO อนุมัติ — บันทึก
            </button>
            <button onClick={() => window.print()} className="px-4 py-2.5 border border-white/10 text-gray-400 rounded-lg text-sm">🖨️</button>
            <button onClick={() => { setStep('list'); setAgentResult(null) }} className="px-4 py-2.5 border border-red-500/20 text-red-400 rounded-lg text-sm">✗</button>
          </div>
        </div>

        {/* Print version */}
        <div className="hidden print:block text-black bg-white font-sans text-sm">
          <div className="text-center mb-6 border-b-2 border-gray-800 pb-4">
            <p className="font-bold text-base">บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)</p>
            <p className="text-lg font-bold mt-2">{consentForm?.title as string}</p>
            <p className="text-xs text-gray-500">รหัส: {currentId} | วันที่: {new Date().toLocaleDateString('th-TH')}</p>
          </div>
          <p className="mb-3"><strong>ข้อมูลผู้ควบคุมข้อมูล:</strong> {consentForm?.data_controller_info as string}</p>
          <p className="mb-3"><strong>วัตถุประสงค์:</strong> {consentForm?.purpose_statement as string}</p>
          <p className="mb-3"><strong>ประเภทข้อมูล:</strong> {dataTypes.join(', ')}</p>
          <p className="mb-3"><strong>ผู้รับข้อมูล:</strong> {consentForm?.recipients as string}</p>
          <p className="mb-3"><strong>ระยะเวลาเก็บรักษา:</strong> {consentForm?.retention_period as string}</p>
          <p className="mb-3"><strong>สิทธิเจ้าของข้อมูล:</strong> {consentForm?.rights_summary as string}</p>
          <p className="mb-5"><strong>การถอนความยินยอม:</strong> {consentForm?.withdrawal_method as string}</p>
          <div className="border border-gray-400 rounded p-4 mb-8">
            <p className="mb-2 font-medium">การให้ความยินยอม:</p>
            <p>☐ {consentForm?.consent_checkbox_text as string}</p>
          </div>
          <div className="flex justify-between mt-12">
            <div className="text-center">
              <div className="border-b border-gray-400 w-48 mb-1" />
              <p className="text-xs">ลายมือชื่อเจ้าของข้อมูล</p>
              <p className="text-xs mt-1">วันที่: _______________</p>
            </div>
            <div className="text-center">
              <div className="border-b border-gray-400 w-48 mb-1" />
              <p className="text-xs">เจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล (DPO)</p>
              <p className="text-xs font-medium">โฆษิต แก้วเต่า</p>
            </div>
          </div>
          <p className="text-center text-xs text-gray-400 mt-6 border-t pt-3">
            อ้างอิง: {(consentForm?.law_references as string[] ?? []).join(', ')} · ประกาศ PDPC 16 ก.ค. 2569
          </p>
        </div>
      </div>
    )
  }

  // ── DONE ──────────────────────────────────────────────────────────────────
  if (step === 'done') {
    return (
      <div className="p-6 max-w-2xl">
        <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-6 text-center mb-6">
          <p className="text-4xl mb-3">✅</p>
          <p className="font-bold text-white text-lg mb-1">DPO อนุมัติแล้ว</p>
          <p className="text-sm text-gray-400">{currentId} บันทึกเรียบร้อย</p>
        </div>
        <div className="flex gap-3">
          <button onClick={() => window.print()} className="flex-1 py-2.5 border border-white/10 text-gray-400 rounded-lg text-sm">
            🖨️ ปริ๊นฟอร์มความยินยอม
          </button>
          <button
            onClick={() => { setStep('list'); setAgentResult(null); setForm({ purpose: '', customPurpose: '', dataTypes: '', dataSubjectType: 'พนักงาน', isSensitive: false, retentionPeriod: '3 ปี', recipients: 'ภายในองค์กรเท่านั้น' }) }}
            className="flex-1 py-2.5 bg-white/10 text-white rounded-lg text-sm font-medium"
          >
            กลับหน้าหลัก
          </button>
        </div>
      </div>
    )
  }

  return null
}
