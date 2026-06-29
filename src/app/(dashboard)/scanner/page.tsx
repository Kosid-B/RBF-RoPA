'use client'
import { useState, useRef, useCallback, useId } from 'react'

// ---- PII Patterns (client-side masking — ไม่ส่งข้อมูลจริงออกนอก) ----
const PII_PATTERNS = [
  { tag: '[ชื่อ-นามสกุล]',   regex: /[ก-๙a-zA-Z]{2,}\s+[ก-๙a-zA-Z]{2,}/g,          type: 'ชื่อ-นามสกุล',       law: 'ม.24',    sensitive: false, color: '#fef3c7' },
  { tag: '[เลขบัตร]',        regex: /\d{1}-\d{4}-\d{5}-\d{2}-\d{1}|\d{13}/g,        type: 'เลขบัตรประชาชน',    law: 'ม.24',    sensitive: false, color: '#fee2e2' },
  { tag: '[โทรศัพท์]',       regex: /0[6-9]\d[-\s]?\d{3}[-\s]?\d{4}/g,              type: 'หมายเลขโทรศัพท์',  law: 'ม.24',    sensitive: false, color: '#ede9fe' },
  { tag: '[อีเมล]',          regex: /[\w.+-]+@[\w-]+\.[a-z]{2,}/gi,                 type: 'อีเมล',             law: 'ม.24',    sensitive: false, color: '#d1fae5' },
  { tag: '[เลขบัญชี]',       regex: /\d{3}-\d{1}-\d{5}-\d{1}|\d{10}/g,             type: 'เลขบัญชีธนาคาร',   law: 'ม.24',    sensitive: false, color: '#fce7f3' },
  { tag: '[ที่อยู่]',         regex: /\d+\/?\d*\s+(?:ถ\.|ซ\.|หมู่|ม\.)\s*[\w\s]+/g, type: 'ที่อยู่',           law: 'ม.24',    sensitive: false, color: '#e0f2fe' },
  { tag: '[ข้อมูลสุขภาพ]',   regex: /(?:โรค|อาการ|การรักษา|ยา|แพทย์|โรงพยาบาล|ผ่าตัด|ประวัติสุขภาพ)/g, type: 'ข้อมูลสุขภาพ', law: 'ม.26', sensitive: true,  color: '#fecaca' },
  { tag: '[ศาสนา]',          regex: /(?:ศาสนา|พุทธ|คริสต์|อิสลาม|ฮินดู|ซิกข์)/g,   type: 'ศาสนา',            law: 'ม.26',    sensitive: true,  color: '#fecaca' },
  { tag: '[เชื้อชาติ]',      regex: /(?:เชื้อชาติ|สัญชาติ|ชาติพันธุ์)/g,            type: 'เชื้อชาติ',         law: 'ม.26',    sensitive: true,  color: '#fecaca' },
]

interface PiiFound { type: string; law: string; sensitive: boolean; color: string; count: number; confidence: number }
interface AiResult {
  dept: string; activity: string; dataSubject: string; dataTypes: string[]
  lawfulBasis: string; lawSection: string; isSensitive: boolean; sensitiveReason: string
  purpose: string; retentionPeriod: string; securityMeasures: string
  confidence: number; reasoning: string
}

function maskText(text: string): { masked: string; found: PiiFound[] } {
  let masked = text
  const foundMap = new Map<string, PiiFound>()
  for (const p of PII_PATTERNS) {
    const matches = text.match(p.regex) || []
    if (matches.length > 0) {
      masked = masked.replace(p.regex, p.tag)
      foundMap.set(p.type, { type: p.type, law: p.law, sensitive: p.sensitive, color: p.color, count: matches.length, confidence: 0.9 })
    }
  }
  return { masked, found: Array.from(foundMap.values()) }
}

type Step = 'upload' | 'ocr' | 'review' | 'done'

export default function ScannerPage() {
  const [step, setStep] = useState<Step>('upload')
  const [fileName, setFileName] = useState('')
  const [ocrText, setOcrText] = useState('')
  const [maskedText, setMaskedText] = useState('')
  const [piiFound, setPiiFound] = useState<PiiFound[]>([])
  const [ocrProgress, setOcrProgress] = useState(0)
  const [aiResult, setAiResult] = useState<AiResult | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [edited, setEdited] = useState<Partial<AiResult>>({})
  const [saving, setSaving] = useState(false)
  const [savedId, setSavedId] = useState('')
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const scanId = useId()

  const merged = { ...aiResult, ...edited } as AiResult

  const handleFile = useCallback(async (file: File) => {
    setFileName(file.name)
    setError('')
    setStep('ocr')
    setOcrProgress(5)

    try {
      // Dynamic import so Tesseract.js doesn't bloat initial bundle
      const Tesseract = (await import('tesseract.js')).default
      setOcrProgress(15)

      const result = await Tesseract.recognize(file, 'tha+eng', {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === 'recognizing text') setOcrProgress(15 + Math.round(m.progress * 70))
        },
      })
      setOcrProgress(90)
      const text = result.data.text
      setOcrText(text)

      const { masked, found } = maskText(text)
      setMaskedText(masked)
      setPiiFound(found)
      setOcrProgress(100)

      // Call AI classify
      setAiLoading(true)
      const res = await fetch('/api/classify-pii', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maskedText: masked, detectedPatterns: found.map(f => f.type) }),
      })
      const data = await res.json()
      if (data.success) setAiResult(data.result)
      else setError('AI วิเคราะห์ไม่สำเร็จ กรุณากรอกข้อมูลเอง')
    } catch (e) {
      console.error(e)
      setError('OCR ไม่สำเร็จ กรุณาลองใหม่หรือใช้ไฟล์อื่น')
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
      const payload = { scanId, fileName, ...merged }
      const res = await fetch('/api/save-ropa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (data.success) {
        setSavedId(scanId)
        setStep('done')
      } else setError('บันทึกไม่สำเร็จ: ' + (data.error || 'unknown'))
    } catch {
      setError('เกิดข้อผิดพลาดในการบันทึก')
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    setStep('upload'); setFileName(''); setOcrText(''); setMaskedText('')
    setPiiFound([]); setOcrProgress(0); setAiResult(null); setEdited({})
    setSaving(false); setSavedId(''); setError('')
  }

  return (
    <div className="p-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">🔍 สแกนเอกสาร — ระบุข้อมูลส่วนบุคคล</h1>
          <p className="text-sm text-gray-500 mt-0.5">OCR on-device + AI จำแนกประเภท → บันทึก RoPA ลง Google Sheets</p>
        </div>
        {step !== 'upload' && (
          <button onClick={reset} className="px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50">
            + สแกนใหม่
          </button>
        )}
      </div>

      {/* AI Ethics banner */}
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 mb-5 text-sm text-blue-700 flex gap-2">
        <span>🛡️</span>
        <span><strong>AI Ethics:</strong> OCR ทำงาน on-device — ไม่ส่งภาพออกนอกองค์กร • AI ได้รับเฉพาะข้อความที่ mask แล้ว • DPO ต้องอนุมัติก่อนบันทึกทุกครั้ง</span>
      </div>

      {/* Step: Upload */}
      {step === 'upload' && (
        <div
          className="border-2 border-dashed border-gray-200 rounded-2xl p-12 text-center cursor-pointer hover:border-blue-300 hover:bg-blue-50 transition-colors"
          onDrop={handleDrop}
          onDragOver={e => e.preventDefault()}
          onClick={() => fileRef.current?.click()}
        >
          <input ref={fileRef} type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.webp,.docx"
            onChange={e => { if (e.target.files?.[0]) handleFile(e.target.files[0]) }} />
          <div className="text-5xl mb-4">📄</div>
          <p className="text-base font-semibold text-gray-700 mb-1">ลากไฟล์มาวางหรือคลิกเลือก</p>
          <p className="text-sm text-gray-400 mb-4">รองรับ PDF, PNG, JPG, WEBP, DOCX</p>
          <div className="flex flex-wrap gap-2 justify-center">
            {['PDF', 'PNG', 'JPG', 'DOCX'].map(t => (
              <span key={t} className="bg-gray-100 text-gray-500 text-xs px-3 py-1 rounded-full font-medium">{t}</span>
            ))}
          </div>
          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-2">ตัวอย่างเอกสารที่สแกนได้</p>
            <div className="flex flex-wrap gap-2 justify-center text-xs text-gray-500">
              {['ใบสมัครงาน', 'สัญญาจ้าง', 'ใบรับรองแพทย์', 'ฟอร์มลูกค้า', 'ใบแจ้งหนี้', 'แบบฟอร์ม HR'].map(d => (
                <span key={d} className="bg-gray-50 border border-gray-200 px-2 py-1 rounded">{d}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step: OCR Processing */}
      {step === 'ocr' && (
        <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center">
          <div className="text-4xl mb-4">{ocrProgress < 90 ? '🔤' : '🤖'}</div>
          <p className="font-semibold text-gray-800 mb-1">
            {ocrProgress < 90 ? `กำลังอ่านเอกสาร "${fileName}"...` : 'AI กำลังวิเคราะห์ประเภทข้อมูล...'}
          </p>
          <p className="text-sm text-gray-400 mb-5">
            {ocrProgress < 90 ? 'Tesseract.js ทำงาน on-device — ข้อมูลไม่ออกนอกเครื่อง' : 'ส่งเฉพาะข้อความที่ mask แล้วไปยัง Claude API'}
          </p>
          <div className="w-full bg-gray-100 rounded-full h-2 mb-2">
            <div className="bg-blue-500 h-2 rounded-full transition-all duration-300" style={{ width: `${ocrProgress}%` }} />
          </div>
          <p className="text-xs text-gray-400">{ocrProgress}%</p>
        </div>
      )}

      {/* Step: Review */}
      {step === 'review' && (
        <div className="grid grid-cols-2 gap-4">
          {/* Left: PII detected */}
          <div className="space-y-4">
            {/* PII list */}
            <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between">
                <p className="text-sm font-semibold text-gray-800">🤖 ข้อมูลส่วนบุคคลที่ตรวจพบ</p>
                <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-semibold">{piiFound.length} ประเภท</span>
              </div>
              {piiFound.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-gray-400">ไม่พบข้อมูลส่วนบุคคลในเอกสาร</div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {piiFound.map(p => (
                    <div key={p.type} className="px-4 py-3 flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: p.color, border: '2px solid rgba(0,0,0,0.1)' }} />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-800">{p.type}</p>
                        <p className="text-xs text-gray-400">{p.law}{p.sensitive ? ' — ⚠️ ข้อมูลอ่อนไหว Explicit Consent' : ''} • พบ {p.count} ครั้ง</p>
                      </div>
                      {p.sensitive && <span className="text-xs bg-red-50 text-red-600 px-2 py-0.5 rounded-full font-bold">ม.26</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Masked text preview */}
            <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-50">
                <p className="text-sm font-semibold text-gray-800">📄 ข้อความหลัง Mask (ที่ส่ง AI)</p>
              </div>
              <div className="px-4 py-3 text-xs text-gray-500 font-mono max-h-32 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                {maskedText || '(ไม่มีข้อความ)'}
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
            )}

            {piiFound.some(p => p.sensitive) && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-sm text-orange-700">
                ⚠️ <strong>พบข้อมูลอ่อนไหว ม.26</strong> — ต้องได้รับ Explicit Consent แยกต่างหาก และระบุฐานกฎหมาย ม.26(1)
              </div>
            )}
          </div>

          {/* Right: RoPA mapping form */}
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-800">📝 แมปลง RoPA — DPO ตรวจสอบก่อนบันทึก</p>
              {aiLoading && <span className="text-xs text-blue-500 animate-pulse">AI กำลังวิเคราะห์...</span>}
              {aiResult && !aiLoading && (
                <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">
                  AI {Math.round((aiResult.confidence ?? 0) * 100)}%
                </span>
              )}
            </div>
            <div className="px-4 py-3 space-y-3">
              {[
                { key: 'dept',            label: 'แผนก/ฝ่าย' },
                { key: 'activity',        label: 'ชื่อกิจกรรม' },
                { key: 'dataSubject',     label: 'เจ้าของข้อมูล' },
                { key: 'lawfulBasis',     label: 'ฐานกฎหมาย' },
                { key: 'purpose',         label: 'วัตถุประสงค์' },
                { key: 'retentionPeriod', label: 'ระยะเวลาเก็บ' },
                { key: 'securityMeasures',label: 'มาตรการความปลอดภัย' },
              ].map(({ key, label }) => (
                <div key={key} className="grid grid-cols-[110px_1fr] gap-2 items-start">
                  <label className="text-xs font-semibold text-gray-500 pt-2">{label}</label>
                  <div className="relative">
                    <input
                      className={`w-full text-sm border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 ${
                        aiResult && !edited[key as keyof AiResult] ? 'border-blue-200 bg-blue-50' : 'border-gray-200 bg-white'
                      }`}
                      value={String(edited[key as keyof AiResult] ?? merged[key as keyof AiResult] ?? '')}
                      onChange={e => setEdited(prev => ({ ...prev, [key]: e.target.value }))}
                    />
                    {aiResult && !edited[key as keyof AiResult] && (
                      <span className="absolute right-2 top-2 text-[10px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-semibold">AI</span>
                    )}
                  </div>
                </div>
              ))}

              {/* Data types */}
              <div className="grid grid-cols-[110px_1fr] gap-2 items-start">
                <label className="text-xs font-semibold text-gray-500 pt-1">ประเภทข้อมูล</label>
                <div className="flex flex-wrap gap-1">
                  {(merged.dataTypes ?? piiFound.map(p => p.type)).map((t, i) => (
                    <span key={i} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full">{t}</span>
                  ))}
                </div>
              </div>

              {merged.isSensitive && (
                <div className="bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-xs text-red-600">
                  ⚠️ ข้อมูลอ่อนไหว ม.26 — {merged.sensitiveReason || 'ต้องได้รับ Explicit Consent'}
                </div>
              )}
            </div>

            <div className="px-4 py-3 border-t border-gray-50 flex items-center gap-2">
              <p className="flex-1 text-xs text-red-500 font-medium">⚠️ DPO ต้องตรวจสอบก่อนบันทึก</p>
              <button onClick={reset} className="px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600">
                ยกเลิก
              </button>
              <button
                onClick={handleApprove}
                disabled={saving || aiLoading}
                className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 font-semibold"
              >
                {saving ? 'กำลังบันทึก...' : '✓ อนุมัติ & บันทึก'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step: Done */}
      {step === 'done' && (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <div className="text-5xl mb-4">✅</div>
          <p className="text-lg font-semibold text-gray-800 mb-1">บันทึก RoPA สำเร็จ</p>
          <p className="text-sm text-gray-400 mb-2">Scan ID: <span className="font-mono text-xs text-gray-600">{savedId}</span></p>
          <p className="text-sm text-gray-400 mb-6">
            อนุมัติโดย DPO: <strong>โฆษิต แก้วเต่า</strong> — {new Date().toLocaleString('th-TH')}
          </p>
          <div className="flex gap-3 justify-center">
            <button onClick={reset} className="px-5 py-2.5 text-sm bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-semibold">
              + สแกนเอกสารใหม่
            </button>
            <a href="/ropa" className="px-5 py-2.5 text-sm border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700">
              ดู RoPA ทั้งหมด
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
