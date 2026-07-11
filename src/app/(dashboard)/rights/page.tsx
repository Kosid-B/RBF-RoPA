'use client'
import { useState } from 'react'
import type { Metadata } from 'next'

const RIGHTS = [
  { code: 'ม.30', name: 'สิทธิรับทราบ', desc: 'ได้รับแจ้งเมื่อมีการเก็บรวบรวมข้อมูล' },
  { code: 'ม.31', name: 'สิทธิเข้าถึง', desc: 'ขอสำเนา / ขอตรวจสอบข้อมูลส่วนบุคคล' },
  { code: 'ม.32', name: 'สิทธิโอนย้าย', desc: 'ขอรับข้อมูลในรูปแบบที่อ่านได้ด้วยเครื่อง' },
  { code: 'ม.33', name: 'สิทธิคัดค้าน', desc: 'คัดค้านการประมวลผลเพื่อวัตถุประสงค์บางอย่าง' },
  { code: 'ม.34', name: 'สิทธิลบ/ทำลาย', desc: 'ขอให้ลบหรือทำให้ข้อมูลไม่สามารถระบุตัวตนได้' },
  { code: 'ม.35', name: 'สิทธิระงับ', desc: 'ขอให้ระงับการใช้ข้อมูลชั่วคราว' },
  { code: 'ม.36', name: 'สิทธิแก้ไข', desc: 'ขอให้แก้ไขข้อมูลให้ถูกต้องและเป็นปัจจุบัน' },
]

const REQUEST_TYPES = [
  { type: 'access', label: 'ขอเข้าถึง', icon: '👁️', law: 'ม.31' },
  { type: 'correct', label: 'ขอแก้ไข', icon: '✏️', law: 'ม.36' },
  { type: 'delete', label: 'ขอลบ', icon: '🗑️', law: 'ม.34' },
  { type: 'object', label: 'คัดค้าน', icon: '🚫', law: 'ม.33' },
  { type: 'restrict', label: 'ระงับ', icon: '⏸️', law: 'ม.35' },
  { type: 'port', label: 'โอนย้าย', icon: '📤', law: 'ม.32' },
]

const ID_TYPES = ['บัตรประชาชน', 'พาสปอร์ต', 'บัตรพนักงาน', 'ใบขับขี่']

interface RightsRequest {
  id: string
  requestType: string
  requesterName: string
  requesterContact: string
  idType: string
  requestDetail: string
  requestDate: string
  deadline: string
  status: 'pending' | 'processing' | 'done' | 'rejected'
  result?: Record<string, unknown>
}

function getDeadline(fromDate: string): string {
  const d = new Date(fromDate)
  d.setDate(d.getDate() + 30)
  return d.toISOString().split('T')[0]
}

function daysLeft(deadline: string): number {
  const now = new Date()
  const d = new Date(deadline)
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

export default function RightsPage() {
  const [step, setStep] = useState<'list' | 'type' | 'form' | 'processing' | 'result' | 'approved'>('list')
  const [selectedType, setSelectedType] = useState('')
  const [form, setForm] = useState({ name: '', contact: '', idType: 'บัตรประชาชน', detail: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [agentResult, setAgentResult] = useState<Record<string, unknown> | null>(null)
  const [requests, setRequests] = useState<RightsRequest[]>([])
  const [currentRequestId, setCurrentRequestId] = useState('')
  const [toolLog, setToolLog] = useState<string[]>([])

  async function submitRequest() {
    setLoading(true)
    setError('')
    setToolLog([])
    try {
      const res = await fetch('/api/agent/rights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType: selectedType,
          requesterName: form.name,
          requesterContact: form.contact,
          idType: form.idType,
          requestDetail: form.detail,
          requestDate: new Date().toLocaleDateString('th-TH'),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? 'เกิดข้อผิดพลาด')

      const today = new Date().toISOString().split('T')[0]
      const id = `RQ-${Date.now()}`
      const newReq: RightsRequest = {
        id,
        requestType: selectedType,
        requesterName: form.name,
        requesterContact: form.contact,
        idType: form.idType,
        requestDetail: form.detail,
        requestDate: today,
        deadline: getDeadline(today),
        status: 'processing',
        result: data,
      }
      setRequests(prev => [...prev, newReq])
      setCurrentRequestId(id)
      setAgentResult(data)
      setToolLog(data.toolCallLog ?? [])
      setStep('result')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  function approveAndSave() {
    setRequests(prev => prev.map(r =>
      r.id === currentRequestId ? { ...r, status: 'done' } : r
    ))
    setStep('approved')
  }

  const letter = agentResult?.responseLetter as Record<string, unknown> | undefined
  const verify = agentResult?.verify as Record<string, unknown> | undefined
  const locate = agentResult?.locate as Record<string, unknown> | undefined
  const assess = agentResult?.assess as Record<string, unknown> | undefined
  const currentReq = requests.find(r => r.id === currentRequestId)

  // ── LIST VIEW ────────────────────────────────────────────────────────────
  if (step === 'list') {
    return (
      <div className="p-6 max-w-4xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white">สิทธิเจ้าของข้อมูล</h1>
            <p className="text-sm text-gray-500 mt-0.5">ตามมาตรา 30–36 — ต้องตอบสนองภายใน 30 วัน</p>
          </div>
          <button
            onClick={() => setStep('type')}
            className="px-3 py-2 text-sm bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 font-bold rounded-lg hover:from-amber-300 hover:to-amber-400 transition-all"
          >
            + รับคำร้องใหม่
          </button>
        </div>

        {/* Rights reference */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {RIGHTS.map(r => (
            <div key={r.code} className="bg-white/5 rounded-xl border border-white/10 p-4 hover:border-white/20 transition-colors">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-2 py-0.5 rounded">{r.code}</span>
                <span className="text-sm font-medium text-white">{r.name}</span>
              </div>
              <p className="text-xs text-gray-500">{r.desc}</p>
            </div>
          ))}
        </div>

        {/* Pending requests */}
        {requests.length === 0 ? (
          <div className="bg-white/5 border border-white/10 rounded-xl p-8 text-center">
            <p className="text-4xl mb-3">👤</p>
            <p className="font-medium text-white">ยังไม่มีคำร้องสิทธิที่รอดำเนินการ</p>
            <p className="text-sm text-gray-500 mt-1">เมื่อเจ้าของข้อมูลยื่นคำร้อง จะแสดงที่นี่พร้อม deadline 30 วัน</p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">คำร้องที่ดำเนินการแล้ว</p>
            {requests.map(r => {
              const days = daysLeft(r.deadline)
              const typeInfo = REQUEST_TYPES.find(t => t.type === r.requestType)
              return (
                <div key={r.id} className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{typeInfo?.icon ?? '📋'}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-white">{r.requesterName}</span>
                        <span className="text-xs bg-white/10 text-gray-400 px-2 py-0.5 rounded">{typeInfo?.label}</span>
                        <span className="text-xs font-mono text-gray-500">{r.id}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">รับเมื่อ {r.requestDate} · deadline {r.deadline}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                      r.status === 'done' ? 'bg-green-500/20 text-green-400' :
                      r.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                      days <= 7 ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      {r.status === 'done' ? '✓ เสร็จสิ้น' : r.status === 'rejected' ? '✗ ปฏิเสธ' : `${days} วัน`}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // ── SELECT TYPE ──────────────────────────────────────────────────────────
  if (step === 'type') {
    return (
      <div className="p-6 max-w-2xl">
        <button onClick={() => setStep('list')} className="text-xs text-gray-500 hover:text-gray-300 mb-4 flex items-center gap-1">← กลับ</button>
        <h2 className="text-lg font-bold text-white mb-1">รับคำร้องสิทธิใหม่</h2>
        <p className="text-sm text-gray-500 mb-6">เลือกประเภทสิทธิที่เจ้าของข้อมูลต้องการใช้</p>
        <div className="grid grid-cols-2 gap-3">
          {REQUEST_TYPES.map(t => (
            <button
              key={t.type}
              onClick={() => { setSelectedType(t.type); setStep('form') }}
              className={`p-4 rounded-xl border text-left transition-all hover:border-amber-500/50 hover:bg-amber-500/5 ${
                selectedType === t.type ? 'border-amber-500 bg-amber-500/10' : 'border-white/10 bg-white/5'
              }`}
            >
              <div className="text-2xl mb-2">{t.icon}</div>
              <div className="font-medium text-white text-sm">{t.label}</div>
              <div className="text-xs text-gray-500 mt-0.5">{t.law}</div>
            </button>
          ))}
        </div>
      </div>
    )
  }

  // ── FORM ─────────────────────────────────────────────────────────────────
  if (step === 'form') {
    const typeInfo = REQUEST_TYPES.find(t => t.type === selectedType)
    return (
      <div className="p-6 max-w-2xl">
        <button onClick={() => setStep('type')} className="text-xs text-gray-500 hover:text-gray-300 mb-4 flex items-center gap-1">← เปลี่ยนประเภท</button>
        <div className="flex items-center gap-3 mb-6">
          <span className="text-2xl">{typeInfo?.icon}</span>
          <div>
            <h2 className="text-lg font-bold text-white">{typeInfo?.label}</h2>
            <p className="text-xs text-gray-500">{typeInfo?.law} — ต้องตอบสนองภายใน 30 วัน</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5 font-medium">ชื่อ-นามสกุลผู้ร้อง *</label>
            <input
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="นาย/นาง/นางสาว ..."
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1.5 font-medium">ช่องทางติดต่อ (อีเมล/โทรศัพท์)</label>
            <input
              value={form.contact}
              onChange={e => setForm(f => ({ ...f, contact: e.target.value }))}
              placeholder="example@email.com หรือ 0812345678"
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1.5 font-medium">เอกสารยืนยันตัวตน</label>
            <div className="flex flex-wrap gap-2">
              {ID_TYPES.map(id => (
                <button
                  key={id}
                  onClick={() => setForm(f => ({ ...f, idType: id }))}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-all ${
                    form.idType === id ? 'border-amber-500 bg-amber-500/10 text-amber-400' : 'border-white/10 bg-white/5 text-gray-400 hover:border-white/20'
                  }`}
                >
                  {id}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1.5 font-medium">รายละเอียดคำร้อง</label>
            <textarea
              value={form.detail}
              onChange={e => setForm(f => ({ ...f, detail: e.target.value }))}
              rows={4}
              placeholder="ระบุรายละเอียดเพิ่มเติม เช่น ช่วงเวลาที่เกี่ยวข้อง, แผนกที่ทำงาน, เหตุผล ..."
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-amber-500/50 resize-none"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-sm text-red-400">{error}</div>
          )}

          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-xs text-blue-300">
            <strong>หมายเหตุ:</strong> AI จะยืนยันตัวตน ค้นหาข้อมูลใน RoPA และร่างหนังสือตอบ — DPO ต้องอนุมัติก่อนส่ง
          </div>

          <button
            onClick={() => { setStep('processing'); submitRequest() }}
            disabled={!form.name || loading}
            className="w-full py-3 bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 font-bold rounded-lg hover:from-amber-300 hover:to-amber-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ส่งให้ AI ดำเนินการ →
          </button>
        </div>
      </div>
    )
  }

  // ── PROCESSING ───────────────────────────────────────────────────────────
  if (step === 'processing') {
    return (
      <div className="p-6 max-w-2xl flex flex-col items-center justify-center min-h-[400px]">
        <div className="w-12 h-12 border-2 border-amber-500/30 border-t-amber-400 rounded-full animate-spin mb-6" />
        <p className="text-white font-medium mb-2">Rights Agent กำลังดำเนินการ</p>
        <div className="space-y-1 text-center">
          {['verify_identity', 'locate_data_in_ropa', 'assess_feasibility', 'draft_response_letter'].map((tool, i) => (
            <p key={tool} className={`text-xs font-mono transition-colors ${
              toolLog.includes(tool) ? 'text-green-400' : 'text-gray-600'
            }`}>
              {toolLog.includes(tool) ? '✓' : '○'} {tool}
            </p>
          ))}
        </div>
        {error && (
          <div className="mt-4 bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-sm text-red-400">{error}</div>
        )}
      </div>
    )
  }

  // ── RESULT (DPO GATE) ────────────────────────────────────────────────────
  if (step === 'result' && agentResult) {
    return (
      <div className="p-6 max-w-2xl">
        {/* Screen: DPO review */}
        <div className="print:hidden">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded">รออนุมัติ DPO</span>
            <span className="text-xs text-gray-500 font-mono">{currentReq?.id}</span>
          </div>
          <h2 className="text-lg font-bold text-white mb-1">AI ร่างหนังสือตอบแล้ว</h2>
          <p className="text-sm text-gray-500 mb-4">DPO ต้องตรวจสอบและอนุมัติก่อนส่งผู้ร้อง</p>

          {/* Agent steps */}
          <div className="grid grid-cols-2 gap-2 mb-4">
            <div className="bg-white/5 border border-white/10 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1">ยืนยันตัวตน</p>
              <p className="text-sm text-white">{verify?.identity_method as string ?? '-'}</p>
              <span className={`text-xs px-1.5 py-0.5 rounded mt-1 inline-block ${
                verify?.verified ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
              }`}>{verify?.verified ? '✓ ผ่าน' : '✗ ไม่ผ่าน'}</span>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1">พบข้อมูลใน RoPA</p>
              <p className="text-sm text-white">{(locate?.estimated_records as number ?? 0)} รายการ</p>
              <p className="text-xs text-gray-500 mt-1">{(locate?.found_in_departments as string[] ?? []).join(', ') || '-'}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1">ดำเนินการได้</p>
              <span className={`text-xs px-1.5 py-0.5 rounded inline-block ${
                assess?.feasible ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
              }`}>{assess?.feasible ? '✓ ได้' : '✗ ไม่ได้'}{assess?.partial ? ' (บางส่วน)' : ''}</span>
              <p className="text-xs text-gray-500 mt-1">~{assess?.estimated_completion_days as number ?? 30} วัน</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1">เครื่องมือที่ใช้</p>
              {(agentResult.toolCallLog as string[] ?? []).map((t: string) => (
                <p key={t} className="text-xs text-green-400 font-mono">✓ {t}</p>
              ))}
            </div>
          </div>

          {/* Letter preview */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 mb-4">
            <p className="text-xs text-gray-500 font-medium mb-2 uppercase tracking-wider">ร่างหนังสือตอบ</p>
            <p className="text-sm font-medium text-white mb-1">{letter?.subject as string}</p>
            <p className="text-xs text-gray-400 mb-2">{letter?.salutation as string}</p>
            <p className="text-xs text-gray-300 leading-relaxed mb-3">{letter?.body as string}</p>
            <div className="border-t border-white/10 pt-3">
              <p className="text-xs text-gray-500"><strong>สรุป:</strong> {letter?.action_summary as string}</p>
              <p className="text-xs text-gray-500 mt-1"><strong>กำหนดแล้วเสร็จ:</strong> {letter?.completion_date as string}</p>
              <div className="flex flex-wrap gap-1 mt-1">
                {(letter?.law_references as string[] ?? []).map((ref: string) => (
                  <span key={ref} className="text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-1.5 py-0.5 rounded">{ref}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-xs text-amber-300 mb-4">
            <strong>DPO Gate:</strong> หนังสือนี้ยังไม่ถูกส่ง — DPO ต้องอนุมัติและลงนามก่อน
          </div>

          <div className="flex gap-3">
            <button
              onClick={approveAndSave}
              className="flex-1 py-2.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white font-bold rounded-lg hover:from-green-400 hover:to-emerald-400 transition-all text-sm"
            >
              ✓ DPO อนุมัติ — บันทึกและปริ๊น
            </button>
            <button
              onClick={() => window.print()}
              className="px-4 py-2.5 border border-white/10 text-gray-400 rounded-lg hover:border-white/20 hover:text-gray-200 transition-colors text-sm"
            >
              🖨️ ปริ๊น
            </button>
            <button
              onClick={() => { setStep('list'); setAgentResult(null) }}
              className="px-4 py-2.5 border border-red-500/20 text-red-400 rounded-lg hover:bg-red-500/5 transition-colors text-sm"
            >
              ✗ ยกเลิก
            </button>
          </div>
        </div>

        {/* Print-only: formal letter */}
        <div className="hidden print:block text-black bg-white font-sans text-sm">
          <div className="text-center mb-8">
            <p className="font-bold text-base">บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)</p>
            <p className="text-xs text-gray-600">77/1 หมู่ 6 ตำบลบางปลา อำเภอบางพลี จังหวัดสมุทรปราการ 10540</p>
            <div className="border-b-2 border-gray-800 mt-4 mb-1" />
            <p className="text-xs text-gray-500">เลขที่อ้างอิง: {currentReq?.id} | วันที่: {new Date().toLocaleDateString('th-TH')}</p>
          </div>

          <div className="mb-6">
            <p className="font-bold text-sm mb-1">เรื่อง: {letter?.subject as string}</p>
            <p className="mb-4">{letter?.salutation as string}</p>
            <div className="leading-relaxed mb-4 whitespace-pre-line">{letter?.body as string}</div>
            <p className="mb-2"><strong>สรุปการดำเนินการ:</strong> {letter?.action_summary as string}</p>
            <p><strong>กำหนดแล้วเสร็จ:</strong> {letter?.completion_date as string}</p>
          </div>

          <div className="text-xs text-gray-500 border-t pt-3 mb-8">
            อ้างอิง: {(letter?.law_references as string[] ?? []).join(', ')} · พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562
          </div>

          <div className="mt-16 flex justify-between">
            <div className="text-center">
              <div className="border-b border-gray-400 w-48 mb-1" />
              <p className="text-xs">เจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล (DPO)</p>
              <p className="text-xs font-medium">{letter?.dpo_name as string ?? 'โฆษิต แก้วเต่า'}</p>
            </div>
            <div className="text-center">
              <div className="border-b border-gray-400 w-48 mb-1" />
              <p className="text-xs">ผู้บริหาร / ผู้มีอำนาจลงนาม</p>
            </div>
          </div>

          <div className="text-center text-xs text-gray-400 mt-8 border-t pt-3">
            เอกสารนี้สร้างโดย PDPA Manager · อนุมัติโดย DPO · รหัส {currentReq?.id}
          </div>
        </div>
      </div>
    )
  }

  // ── APPROVED ─────────────────────────────────────────────────────────────
  if (step === 'approved') {
    return (
      <div className="p-6 max-w-2xl">
        <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-6 text-center mb-6">
          <p className="text-4xl mb-3">✅</p>
          <p className="font-bold text-white text-lg mb-1">DPO อนุมัติแล้ว</p>
          <p className="text-sm text-gray-400">คำร้อง {currentRequestId} บันทึกเรียบร้อย</p>
          <p className="text-xs text-gray-500 mt-1">กำหนดดำเนินการแล้วเสร็จ: {currentReq?.deadline}</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => window.print()}
            className="flex-1 py-2.5 border border-white/10 text-gray-400 rounded-lg hover:border-white/20 hover:text-gray-200 transition-colors text-sm"
          >
            🖨️ ปริ๊นหนังสือตอบ
          </button>
          <button
            onClick={() => { setStep('list'); setAgentResult(null); setForm({ name: '', contact: '', idType: 'บัตรประชาชน', detail: '' }); setSelectedType('') }}
            className="flex-1 py-2.5 bg-white/10 text-white rounded-lg hover:bg-white/15 transition-colors text-sm font-medium"
          >
            กลับหน้าหลัก
          </button>
        </div>
      </div>
    )
  }

  return null
}
