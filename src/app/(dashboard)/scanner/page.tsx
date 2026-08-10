'use client'
import { useState, useRef, useCallback, useId } from 'react'
import { extractFileText, type ExtractResult } from '@/lib/extract-text'
import { maskPii, type FoundPii } from '@/lib/mask-pii'
import { CANONICAL_SUBJECTS, CANONICAL_DATA_TYPES, normaliseSubject } from '@/lib/ropa-lookup'

interface AiResult {
  dept: string; activity: string; dataSubject: string; dataTypes: string[]
  lawfulBasis: string; lawSection: string; isSensitive: boolean; sensitiveReason: string
  purpose: string; retentionPeriod: string; securityMeasures: string
  confidence: number; reasoning: string
}

type Step = 'upload' | 'extracting' | 'review' | 'done'

const SUPPORTED = [
  { ext: 'PDF',  icon: '📕', desc: 'รายงาน, สัญญา, แบบฟอร์ม' },
  { ext: 'DOCX', icon: '📘', desc: 'Word: ใบสมัคร, หนังสือแจ้ง' },
  { ext: 'XLSX', icon: '📗', desc: 'Excel: ทะเบียนพนักงาน, RoPA' },
  { ext: 'CSV',  icon: '📄', desc: 'Export ฐานข้อมูล, log' },
  { ext: 'TXT',  icon: '📝', desc: 'ข้อความดิบ' },
]

export default function ScannerPage() {
  const [step, setStep]             = useState<Step>('upload')
  const [fileName, setFileName]     = useState('')
  const [extract, setExtract]       = useState<ExtractResult | null>(null)
  const [masked, setMasked]         = useState('')
  const [piiFound, setPiiFound]     = useState<FoundPii[]>([])
  const [progress, setProgress]     = useState('')
  const [aiResult, setAiResult]     = useState<AiResult | null>(null)
  const [aiLoading, setAiLoading]   = useState(false)
  const [edited, setEdited]         = useState<Partial<AiResult>>({})
  const [saving, setSaving]         = useState(false)
  const [savedId, setSavedId]       = useState('')
  const [error, setError]           = useState('')
  const [textPreview, setTextPreview] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const scanId = useId()

  const merged = { ...aiResult, ...edited } as AiResult

  const handleFile = useCallback(async (file: File) => {
    setFileName(file.name)
    setError('')
    setStep('extracting')
    setProgress('กำลังโหลดไฟล์...')

    try {
      // Step 1: Extract text from file (on-device)
      setProgress(`แยกข้อความจาก ${file.name.split('.').pop()?.toUpperCase()}...`)
      const result = await extractFileText(file)
      setExtract(result)
      setTextPreview(result.text.slice(0, 500))

      // Step 2: Mask PII client-side
      setProgress('ตรวจหาและ mask ข้อมูลส่วนบุคคล...')
      const { masked: maskedText, found } = maskPii(result.text)
      setMasked(maskedText)
      setPiiFound(found)

      // Step 3: Call AI with masked text only
      setProgress('AI วิเคราะห์ประเภทข้อมูลและแนะนำฐานกฎหมาย...')
      setAiLoading(true)

      const res = await fetch('/api/agent/ropa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maskedText: maskedText.slice(0, 8000),
          detectedPatterns: found.map(f => f.type),
          fileName: file.name,
        }),
      })
      const data = await res.json()

      if (data.success && data.ropaEntry) {
        const e = data.ropaEntry as Record<string, unknown>
        setAiResult({
          dept:             String(e.dept ?? ''),
          activity:         String(e.activity ?? ''),
          dataSubject:      normaliseSubject(String(e.data_subject ?? '')),
          dataTypes:        Array.isArray(e.data_types) ? e.data_types : [],
          lawfulBasis:      String(e.lawful_basis ?? ''),
          lawSection:       String(e.law_section ?? ''),
          isSensitive:      Boolean(e.is_sensitive),
          sensitiveReason:  String(e.dpo_notes ?? ''),
          purpose:          String(e.purpose ?? ''),
          retentionPeriod:  String(e.retention_period ?? ''),
          securityMeasures: String(e.security_measures ?? ''),
          confidence:       Number(e.overall_confidence ?? 0),
          reasoning:        String(e.dpo_notes ?? ''),
        })
      } else {
        setError('AI Agent ไม่สามารถวิเคราะห์ได้ กรุณากรอกข้อมูลเอง')
      }
    } catch (e) {
      console.error(e)
      setError(`ไม่สามารถโหลดไฟล์ได้: ${(e as Error).message}`)
    } finally {
      setAiLoading(false)
      setStep('review')
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleApprove = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/save-ropa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scanId, fileName, ...merged }),
      })
      const data = await res.json()
      if (data.success) { setSavedId(scanId); setStep('done') }
      else setError('บันทึกไม่สำเร็จ')
    } catch { setError('เกิดข้อผิดพลาด') }
    finally { setSaving(false) }
  }

  const reset = () => {
    setStep('upload'); setFileName(''); setExtract(null); setMasked(''); setPiiFound([])
    setProgress(''); setAiResult(null); setEdited({}); setSaving(false)
    setSavedId(''); setError(''); setTextPreview('')
  }

  return (
    <div className="p-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>🔍 สแกนเอกสาร — ระบุข้อมูลส่วนบุคคล</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>โหลดไฟล์โดยตรง (ไม่ใช้ OCR) → mask PII → AI Agent วิเคราะห์ → บันทึก RoPA</p>
        </div>
        {step !== 'upload' && (
          <button onClick={reset} className="px-3 py-2 text-sm hover:bg-gray-50 transition-colors" style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
            + โหลดไฟล์ใหม่
          </button>
        )}
      </div>

      {/* Ethics banner */}
      <div className="bg-blue-50 border border-blue-100 rounded p-3 mb-5 text-sm text-blue-700 flex gap-2">
        <span>🛡️</span>
        <span>
          <strong>AI Ethics:</strong> ข้อความถูก mask บนเครื่อง — AI ได้รับเฉพาะ [TAG] pattern •
          ไม่มีข้อมูลจริง (ชื่อ, เลขบัตร) ออกนอกองค์กร • DPO ต้องอนุมัติก่อนบันทึก
        </span>
      </div>

      {/* Step: Upload */}
      {step === 'upload' && (
        <div>
          <div
            className="border-2 border-dashed border-gray-200 rounded p-10 text-center cursor-pointer hover:border-blue-400 hover:bg-gray-50 transition-colors mb-5"
            onDrop={handleDrop}
            onDragOver={e => e.preventDefault()}
            onClick={() => fileRef.current?.click()}
          >
            <input
              ref={fileRef} type="file" className="hidden"
              accept=".pdf,.docx,.xlsx,.xls,.csv,.txt"
              onChange={e => { if (e.target.files?.[0]) handleFile(e.target.files[0]) }}
            />
            <div className="text-5xl mb-4">📂</div>
            <p className="text-base font-semibold mb-1" style={{ color: 'var(--text)' }}>ลากไฟล์มาวางหรือคลิกเลือก</p>
            <p className="text-sm mb-5" style={{ color: 'var(--text-muted)' }}>อ่านข้อความโดยตรงจากไฟล์ดิจิทัล — ไม่ต้องถ่ายภาพ</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {SUPPORTED.map(s => (
                <span key={s.ext} className="bg-gray-100 text-gray-700 text-xs px-3 py-1 rounded font-semibold">
                  {s.icon} {s.ext}
                </span>
              ))}
            </div>
          </div>

          {/* File type guide */}
          <div className="grid grid-cols-2 gap-3">
            {SUPPORTED.map(s => (
              <div key={s.ext} className="bg-white rounded border border-gray-100 p-3 flex items-center gap-3">
                <span className="text-2xl">{s.icon}</span>
                <div>
                  <p className="text-sm font-semibold text-gray-700">.{s.ext.toLowerCase()}</p>
                  <p className="text-xs text-gray-600">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step: Extracting */}
      {step === 'extracting' && (
        <div className="bg-white rounded border border-gray-100 p-10 text-center">
          <div className="text-4xl mb-4 animate-pulse">⚙️</div>
          <p className="font-semibold text-gray-800 mb-1">{fileName}</p>
          <p className="text-sm text-gray-500 mb-5">{progress}</p>
          <div className="flex gap-2 justify-center items-center">
            <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: '0ms' }} />
            <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: '150ms' }} />
            <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          <p className="text-xs text-gray-500 mt-5">ทุกขั้นตอนทำงานบนเครื่องของคุณ — ไม่ส่งไฟล์ออกไปไหน</p>
        </div>
      )}

      {/* Step: Review */}
      {step === 'review' && (
        <div className="grid grid-cols-2 gap-4">
          {/* Left column */}
          <div className="space-y-4">
            {/* File info */}
            {extract && (
              <div className="bg-white rounded border border-gray-100 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg">
                    {extract.fileType === 'PDF' ? '📕' : extract.fileType === 'DOCX' ? '📘' : extract.fileType.includes('XLS') ? '📗' : '📄'}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{fileName}</p>
                    <p className="text-xs text-gray-600">
                      {extract.fileType}
                      {extract.pages ? ` · ${extract.pages} หน้า` : ''}
                      {extract.sheets ? ` · ${extract.sheets.length} sheets` : ''}
                      {extract.rows ? ` · ${extract.rows.toLocaleString()} แถว` : ''}
                      {` · ${extract.text.length.toLocaleString()} อักขระ`}
                    </p>
                  </div>
                </div>
                {/* Text preview (before mask) */}
                <div className="bg-gray-50 rounded p-3 text-xs text-gray-500 font-mono max-h-24 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {textPreview || '(ว่าง)'}
                  {extract.text.length > 500 && <span className="text-gray-500"> ...และอีก {(extract.text.length - 500).toLocaleString()} อักขระ</span>}
                </div>
                {extract.warning && (
                  <p className="text-xs text-amber-500 mt-2">⚠️ {extract.warning}</p>
                )}
              </div>
            )}

            {/* PII detected */}
            <div className="bg-white rounded border border-gray-100 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between">
                <p className="text-sm font-semibold text-gray-800">🤖 ข้อมูลส่วนบุคคลที่พบ</p>
                <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-semibold">
                  {piiFound.length} ประเภท
                </span>
              </div>
              {piiFound.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-gray-400">
                  ไม่พบข้อมูลส่วนบุคคลในเอกสาร<br />
                  <span className="text-xs text-gray-500">กรุณาตรวจสอบและกรอกข้อมูลด้วยตนเอง</span>
                </div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {piiFound.map(p => (
                    <div key={p.type} className="px-4 py-3 flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: p.color, border: '2px solid rgba(0,0,0,0.1)' }} />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-800">{p.type}</p>
                        <p className="text-xs text-gray-600">
                          {p.law}{p.sensitive ? ' — ⚠️ อ่อนไหว ม.26' : ''} · พบ {p.count} รายการ · แทนด้วย <code className="bg-gray-100 px-1 rounded text-xs">{p.tag}</code>
                        </p>
                      </div>
                      {p.sensitive && (
                        <span className="text-xs bg-red-50 text-red-600 px-2 py-0.5 rounded font-bold">ม.26</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Masked text preview */}
            <div className="bg-white rounded border border-gray-100 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-50">
                <p className="text-sm font-semibold text-gray-800">🔒 ข้อความหลัง Mask (ที่ส่ง AI)</p>
              </div>
              <div className="px-4 py-3 text-xs text-gray-500 font-mono max-h-28 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                {masked.slice(0, 600) || '(ว่าง)'}
                {masked.length > 600 && <span className="text-gray-500"> ...{(masked.length - 600).toLocaleString()} อักขระ</span>}
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-100 rounded px-4 py-3 text-sm text-red-600">{error}</div>
            )}
            {piiFound.some(p => p.sensitive) && (
              <div className="bg-orange-50 border border-orange-200 rounded p-3 text-sm text-orange-700">
                ⚠️ <strong>พบข้อมูลอ่อนไหว ม.26</strong> — ต้องมี Explicit Consent และระบุฐาน ม.26(1) แยกต่างหาก
              </div>
            )}
          </div>

          {/* Right column: RoPA form */}
          <div className="bg-white rounded border border-gray-100 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-800">📝 RoPA Entry — DPO ตรวจสอบก่อนบันทึก</p>
              {aiLoading && <span className="text-xs text-blue-500 animate-pulse">AI กำลังวิเคราะห์...</span>}
              {aiResult && !aiLoading && (
                <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded">
                  AI Agent {Math.round((aiResult.confidence ?? 0) * 100)}%
                </span>
              )}
            </div>
            <div className="px-4 py-3 space-y-3 overflow-y-auto max-h-[500px]">
              {/* text fields (ยกเว้น dataSubject และ dataTypes ซึ่งใช้ control แบบพิเศษ) */}
              {[
                { key: 'dept',            label: 'แผนก/ฝ่าย' },
                { key: 'activity',        label: 'ชื่อกิจกรรม' },
                { key: 'lawfulBasis',     label: 'ฐานกฎหมาย' },
                { key: 'purpose',         label: 'วัตถุประสงค์' },
                { key: 'retentionPeriod', label: 'ระยะเวลาเก็บ' },
                { key: 'securityMeasures', label: 'มาตรการความปลอดภัย' },
              ].map(({ key, label }) => (
                <div key={key} className="grid grid-cols-[110px_1fr] gap-2 items-start">
                  <label className="text-xs font-semibold text-gray-500 pt-2">{label}</label>
                  <div className="relative">
                    <input
                      className={`w-full text-sm border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 ${
                        aiResult && !edited[key as keyof AiResult]
                          ? 'border-blue-200 bg-blue-50'
                          : 'border-gray-200 bg-white'
                      }`}
                      value={String(edited[key as keyof AiResult] ?? merged[key as keyof AiResult] ?? '')}
                      onChange={e => setEdited(prev => ({ ...prev, [key]: e.target.value }))}
                    />
                    {aiResult && !edited[key as keyof AiResult] && (
                      <span className="absolute right-2 top-2 text-[10px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-bold">AI</span>
                    )}
                  </div>
                </div>
              ))}

              {/* dataSubject — dropdown canonical */}
              <div className="grid grid-cols-[110px_1fr] gap-2 items-start">
                <label className="text-xs font-semibold text-gray-500 pt-2">เจ้าของข้อมูล</label>
                <div className="relative">
                  <select
                    className={`w-full text-sm border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 ${
                      aiResult && !edited.dataSubject ? 'border-blue-200 bg-blue-50' : 'border-gray-200 bg-white'
                    }`}
                    value={String(edited.dataSubject ?? merged.dataSubject ?? '')}
                    onChange={e => setEdited(prev => ({ ...prev, dataSubject: e.target.value }))}
                  >
                    <option value="">— เลือกประเภท —</option>
                    {CANONICAL_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  {aiResult && !edited.dataSubject && (
                    <span className="absolute right-7 top-2 text-[10px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-bold">AI</span>
                  )}
                </div>
              </div>

              {/* dataTypes — chip picker canonical */}
              <div className="grid grid-cols-[110px_1fr] gap-2 items-start">
                <label className="text-xs font-semibold text-gray-500 pt-1">ประเภทข้อมูล</label>
                <div className="border border-gray-200 rounded p-2 bg-white">
                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {CANONICAL_DATA_TYPES.map(t => {
                      const currentTypes: string[] = edited.dataTypes
                        ? (edited.dataTypes as unknown as string[])
                        : (merged.dataTypes ?? [])
                      const active = currentTypes.includes(t)
                      return (
                        <button key={t} type="button"
                          onClick={() => {
                            const cur: string[] = edited.dataTypes
                              ? (edited.dataTypes as unknown as string[])
                              : [...(merged.dataTypes ?? [])]
                            const next = active ? cur.filter(x => x !== t) : [...cur, t]
                            setEdited(prev => ({ ...prev, dataTypes: next as unknown as string[] }))
                          }}
                          className={`text-xs px-2 py-0.5 rounded border transition-colors ${
                            active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
                          }`}
                        >{t}</button>
                      )
                    })}
                  </div>
                  {(() => {
                    const cur: string[] = edited.dataTypes
                      ? (edited.dataTypes as unknown as string[])
                      : (merged.dataTypes ?? [])
                    return cur.length > 0 && (
                      <p className="text-xs text-gray-400 border-t border-gray-100 pt-1">เลือก {cur.length} รายการ</p>
                    )
                  })()}
                </div>
              </div>

              {merged.isSensitive && (
                <div className="bg-red-50 border border-red-100 rounded px-3 py-2 text-xs text-red-600">
                  ⚠️ ข้อมูลอ่อนไหว ม.26 — {merged.sensitiveReason || 'ต้องได้รับ Explicit Consent'}
                </div>
              )}

              {aiResult?.reasoning && (
                <div className="bg-gray-50 border border-gray-100 rounded px-3 py-2 text-xs text-gray-500">
                  🤖 <strong>AI reasoning:</strong> {aiResult.reasoning}
                </div>
              )}
            </div>

            <div className="px-4 py-3 border-t border-gray-50 flex items-center gap-2">
              <p className="flex-1 text-xs text-red-500 font-medium">⚠️ DPO ต้องตรวจสอบก่อนบันทึก</p>
              <button onClick={reset} className="px-3 py-2 text-sm border border-gray-200 rounded hover:bg-gray-50 text-gray-600">
                ยกเลิก
              </button>
              <button
                onClick={handleApprove}
                disabled={saving || aiLoading}
                className="px-4 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 font-semibold"
              >
                {saving ? 'กำลังบันทึก...' : '✓ อนุมัติ & บันทึก RoPA'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step: Done */}
      {step === 'done' && (
        <div className="bg-white rounded border border-gray-100 p-12 text-center">
          <div className="text-5xl mb-4">✅</div>
          <p className="text-lg font-semibold text-gray-800 mb-1">บันทึก RoPA สำเร็จ</p>
          <p className="text-sm text-gray-400 mb-2">
            Scan ID: <span className="font-mono text-xs text-gray-600">{savedId}</span>
          </p>
          <p className="text-sm text-gray-400 mb-6">
            อนุมัติโดย DPO: <strong>โฆษิต แก้วเต่า</strong> — {new Date().toLocaleString('th-TH')}
          </p>
          <div className="flex gap-3 justify-center">
            <button onClick={reset} className="px-5 py-2.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 font-semibold">
              + โหลดไฟล์ใหม่
            </button>
            <a href="/ropa" className="px-5 py-2.5 text-sm border border-gray-200 rounded hover:bg-gray-50 text-gray-700">
              ดู RoPA ทั้งหมด →
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
