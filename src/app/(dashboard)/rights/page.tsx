'use client'
import { useState } from 'react'

// ── ประกาศ PDPC 16 ก.ค. 2569 ─────────────────────────────────────────────────
const REQUEST_TYPES = [
  { type: 'access', label: 'ขอเข้าถึง/รับสำเนา', icon: '👁️', law: 'ม.31' },
  { type: 'source', label: 'ขอทราบแหล่งที่มา', icon: '🔍', law: 'ข้อ 4(3)' }, // ใหม่จากประกาศ
  { type: 'correct', label: 'ขอแก้ไข', icon: '✏️', law: 'ม.36' },
  { type: 'delete', label: 'ขอลบ/ทำลาย', icon: '🗑️', law: 'ม.34' },
  { type: 'object', label: 'คัดค้าน', icon: '🚫', law: 'ม.33' },
  { type: 'restrict', label: 'ระงับ', icon: '⏸️', law: 'ม.35' },
  { type: 'port', label: 'โอนย้าย', icon: '📤', law: 'ม.32' },
]

const CHANNELS = [
  { id: 'electronic', label: 'อิเล็กทรอนิกส์', icon: '💻', desc: 'อีเมล / ระบบออนไลน์' },
  { id: 'inperson', label: 'ด้วยตนเอง', icon: '🏢', desc: 'ณ สถานที่ของผู้ควบคุม' },
  { id: 'mail', label: 'ไปรษณีย์', icon: '✉️', desc: 'ส่งเอกสารทางไปรษณีย์' },
]

const REJECTION_GROUNDS = [
  { code: 'ข้อ8(1)', label: 'ปฏิบัติตามกฎหมาย/คำสั่งศาล', desc: 'การดำเนินการจะขัดต่อกฎหมาย คำสั่งศาล หรือคำสั่งผู้มีอำนาจ' },
  { code: 'ข้อ8(2)', label: 'กระทบสิทธิ์ผู้อื่น/ข้อมูลลับ', desc: 'อาจกระทบสิทธิ์เสรีภาพผู้อื่น หรือเปิดเผยข้อมูลลับราชการ ความลับทางการค้า ลิขสิทธิ์ ทรัพย์สินทางปัญญา' },
]

const FEE_SCHEDULE = [
  { type: 'ถ่ายเอกสาร A4', rate: 1 },
  { type: 'ปริ้นคอมพิวเตอร์ A4 ขาว-ดำ', rate: 3 },
  { type: 'ค่ารับรองถูกต้อง', rate: 5 },
]

const ID_TYPES = ['บัตรประชาชน', 'พาสปอร์ต', 'บัตรพนักงาน', 'ใบขับขี่']
const RIGHTS = [
  { code: 'ม.30', name: 'สิทธิรับทราบ', desc: 'ได้รับแจ้งเมื่อมีการเก็บรวบรวมข้อมูล' },
  { code: 'ม.31', name: 'สิทธิเข้าถึง', desc: 'ขอสำเนา / ขอตรวจสอบข้อมูล + แหล่งที่มา (ข้อ 4 ประกาศ ก.ค. 2569)' },
  { code: 'ม.32', name: 'สิทธิโอนย้าย', desc: 'ขอรับข้อมูลในรูปแบบที่อ่านได้ด้วยเครื่อง' },
  { code: 'ม.33', name: 'สิทธิคัดค้าน', desc: 'คัดค้านการประมวลผลเพื่อวัตถุประสงค์บางอย่าง' },
  { code: 'ม.34', name: 'สิทธิลบ/ทำลาย', desc: 'ขอให้ลบหรือทำให้ข้อมูลไม่สามารถระบุตัวตนได้' },
  { code: 'ม.35', name: 'สิทธิระงับ', desc: 'ขอให้ระงับการใช้ข้อมูลชั่วคราว' },
  { code: 'ม.36', name: 'สิทธิแก้ไข', desc: 'ขอให้แก้ไขข้อมูลให้ถูกต้องและเป็นปัจจุบัน' },
]

interface RightsRequest {
  id: string
  requestType: string
  requesterName: string
  requesterContact: string
  idType: string
  requestDetail: string
  channel: string
  isRepresentative: boolean
  requestDate: string
  deadline: string
  extendedDeadline?: string
  status: 'pending' | 'processing' | 'done' | 'rejected' | 'partial'
  result?: Record<string, unknown>
  fee?: number
}

function calcDeadline(from: string, extra = 0): string {
  const d = new Date(from)
  d.setDate(d.getDate() + 30 + extra)
  return d.toISOString().split('T')[0]
}

function daysLeft(deadline: string): number {
  return Math.ceil((new Date(deadline).getTime() - Date.now()) / 86400000)
}

function exportAuditLog(requests: RightsRequest[]) {
  // ข้อ 12: บันทึก ≥ 2 ปี — export CSV
  const header = 'รหัส,ประเภท,ชื่อ,ช่องทาง,วันรับ,กำหนด,สถานะ,ค่าธรรมเนียม'
  const rows = requests.map(r =>
    [r.id, r.requestType, r.requesterName, r.channel, r.requestDate, r.deadline, r.status, r.fee ?? 0].join(',')
  )
  const csv = [header, ...rows].join('\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url
  a.download = `rights-audit-${new Date().toISOString().split('T')[0]}.csv`
  a.click(); URL.revokeObjectURL(url)
}

export default function RightsPage() {
  const [step, setStep] = useState<'list' | 'type' | 'form' | 'processing' | 'result' | 'approved'>('list')
  const [selectedType, setSelectedType] = useState('')
  const [form, setForm] = useState({
    name: '', contact: '', idType: 'บัตรประชาชน', detail: '',
    channel: 'electronic', isRepresentative: false, representativeDoc: '',
    estimatedPages: 0,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [agentResult, setAgentResult] = useState<Record<string, unknown> | null>(null)
  const [requests, setRequests] = useState<RightsRequest[]>([])
  const [currentId, setCurrentId] = useState('')
  const [toolLog, setToolLog] = useState<string[]>([])
  const [extendRequest, setExtendRequest] = useState(false)

  async function submitRequest() {
    setLoading(true); setError(''); setToolLog([])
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
          requestDate: new Date().toISOString().split('T')[0],
          channel: form.channel,
          isRepresentative: form.isRepresentative,
          representativeDoc: form.representativeDoc,
          estimatedPages: form.estimatedPages,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? 'เกิดข้อผิดพลาด')

      const today = new Date().toISOString().split('T')[0]
      const id = `RQ-${Date.now()}`
      setRequests(prev => [...prev, {
        id, requestType: selectedType,
        requesterName: form.name, requesterContact: form.contact,
        idType: form.idType, requestDetail: form.detail,
        channel: form.channel, isRepresentative: form.isRepresentative,
        requestDate: today, deadline: calcDeadline(today),
        status: 'processing', result: data, fee: data.estimatedFee,
      }])
      setCurrentId(id)
      setAgentResult(data)
      setToolLog(data.toolCallLog ?? [])
      setStep('result')
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
    finally { setLoading(false) }
  }

  function approveAndSave(status: 'done' | 'rejected' | 'partial') {
    setRequests(prev => prev.map(r =>
      r.id === currentId ? {
        ...r, status,
        extendedDeadline: extendRequest ? calcDeadline(r.requestDate, 30) : undefined,
      } : r
    ))
    setStep('approved')
  }

  const letter = agentResult?.responseLetter as Record<string, unknown> | undefined
  const verify = agentResult?.verify as Record<string, unknown> | undefined
  const locate = agentResult?.locate as Record<string, unknown> | undefined
  const assess = agentResult?.assess as Record<string, unknown> | undefined
  const currentReq = requests.find(r => r.id === currentId)
  const typeInfo = REQUEST_TYPES.find(t => t.type === selectedType)
  const rejectionGround = REJECTION_GROUNDS.find(g => g.code === assess?.rejection_ground)

  // ── LIST ──────────────────────────────────────────────────────────────────
  if (step === 'list') return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">สิทธิเจ้าของข้อมูล</h1>
          <p className="text-sm text-gray-500 mt-0.5">ม.30–36 + ประกาศ PDPC 16 ก.ค. 2569 — ตอบภายใน 30 วัน</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => exportAuditLog(requests)}
            className="px-3 py-2 text-xs border border-white/10 text-gray-400 rounded-lg hover:bg-white/5 transition-colors"
            title="Export audit log ≥ 2 ปี (ข้อ 12)"
          >
            📥 Export Audit Log
          </button>
          <button
            onClick={() => setStep('type')}
            className="px-3 py-2 text-sm bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 font-bold rounded-lg hover:from-amber-300 hover:to-amber-400 transition-all"
          >
            + รับคำร้องใหม่
          </button>
        </div>
      </div>

      {/* Announcement banner */}
      <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-3 mb-5 text-xs text-blue-300">
        <strong className="text-blue-200">ประกาศใหม่ 16 ก.ค. 2569:</strong> รับคำขอได้ 3 ช่องทาง · ข้อ 4 เพิ่มสิทธิ์ขอทราบแหล่งที่มา · ปฏิเสธได้เฉพาะ 2 เหตุ (ข้อ 8) · บันทึก ≥ 2 ปี (ข้อ 12)
      </div>

      {/* Rights cards */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        {RIGHTS.map(r => (
          <div key={r.code} className="bg-white/5 rounded-xl border border-white/10 p-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-2 py-0.5 rounded">{r.code}</span>
              <span className="text-sm font-medium text-white">{r.name}</span>
            </div>
            <p className="text-xs text-gray-500">{r.desc}</p>
          </div>
        ))}
      </div>

      {/* Request list */}
      {requests.length === 0 ? (
        <div className="bg-white/5 border border-white/10 rounded-xl p-8 text-center">
          <p className="text-4xl mb-3">👤</p>
          <p className="font-medium text-white">ยังไม่มีคำร้องที่รอดำเนินการ</p>
          <p className="text-sm text-gray-500 mt-1">บันทึก audit log ≥ 2 ปี ตาม ข้อ 12 — กด Export เพื่อดาวน์โหลด CSV</p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">คำร้องทั้งหมด</p>
            <p className="text-xs text-gray-600">เก็บบันทึก ≥ 2 ปี (ข้อ 12)</p>
          </div>
          {requests.map(r => {
            const ti = REQUEST_TYPES.find(t => t.type === r.requestType)
            const days = daysLeft(r.extendedDeadline ?? r.deadline)
            return (
              <div key={r.id} className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center gap-3">
                <span className="text-xl">{ti?.icon ?? '📋'}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-white">{r.requesterName}</span>
                    <span className="text-xs bg-white/10 text-gray-400 px-2 py-0.5 rounded">{ti?.label}</span>
                    <span className="text-xs text-gray-600">{r.channel}</span>
                    {r.isRepresentative && <span className="text-xs bg-purple-500/20 text-purple-400 px-1.5 py-0.5 rounded">ผู้รับมอบอำนาจ</span>}
                    {r.extendedDeadline && <span className="text-xs bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded">ขยายเวลา</span>}
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{r.id} · รับ {r.requestDate} · กำหนด {r.extendedDeadline ?? r.deadline}{r.fee ? ` · ค่าธรรมเนียม ${r.fee} บาท` : ''}</p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full font-medium shrink-0 ${
                  r.status === 'done' ? 'bg-green-500/20 text-green-400' :
                  r.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                  r.status === 'partial' ? 'bg-amber-500/20 text-amber-400' :
                  days <= 7 ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'
                }`}>
                  {r.status === 'done' ? '✓ เสร็จสิ้น' : r.status === 'rejected' ? '✗ ปฏิเสธ' : r.status === 'partial' ? '~ บางส่วน' : `${days} วัน`}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  // ── SELECT TYPE ───────────────────────────────────────────────────────────
  if (step === 'type') return (
    <div className="p-6 max-w-2xl">
      <button onClick={() => setStep('list')} className="text-xs text-gray-500 hover:text-gray-300 mb-4 flex items-center gap-1">← กลับ</button>
      <h2 className="text-lg font-bold text-white mb-1">เลือกประเภทสิทธิ</h2>
      <p className="text-sm text-gray-500 mb-5">ประกาศ 16 ก.ค. 2569 เพิ่ม "ขอทราบแหล่งที่มา" (ข้อ 4)</p>
      <div className="grid grid-cols-2 gap-3">
        {REQUEST_TYPES.map(t => (
          <button
            key={t.type}
            onClick={() => { setSelectedType(t.type); setStep('form') }}
            className="p-4 rounded-xl border text-left transition-all hover:border-amber-500/50 hover:bg-amber-500/5 border-white/10 bg-white/5"
          >
            <div className="text-2xl mb-2">{t.icon}</div>
            <div className="font-medium text-white text-sm">{t.label}</div>
            <div className="text-xs text-gray-500 mt-0.5">{t.law}</div>
            {t.type === 'source' && <div className="text-xs text-blue-400 mt-1">ใหม่จากประกาศ 2569</div>}
          </button>
        ))}
      </div>
    </div>
  )

  // ── FORM ──────────────────────────────────────────────────────────────────
  if (step === 'form') return (
    <div className="p-6 max-w-2xl">
      <button onClick={() => setStep('type')} className="text-xs text-gray-500 hover:text-gray-300 mb-4 flex items-center gap-1">← เปลี่ยนประเภท</button>
      <div className="flex items-center gap-3 mb-5">
        <span className="text-2xl">{typeInfo?.icon}</span>
        <div>
          <h2 className="text-lg font-bold text-white">{typeInfo?.label}</h2>
          <p className="text-xs text-gray-500">{typeInfo?.law} · ตอบภายใน 30 วัน (ขยายได้อีก 30 วัน)</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* ช้องทางรับคำขอ (ข้อ 5) */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5 font-medium">ช่องทางยื่นคำขอ (ข้อ 5) *</label>
          <div className="grid grid-cols-3 gap-2">
            {CHANNELS.map(c => (
              <button key={c.id} onClick={() => setForm(f => ({ ...f, channel: c.id }))}
                className={`p-3 rounded-xl border text-left text-xs transition-all ${form.channel === c.id ? 'border-amber-500 bg-amber-500/10' : 'border-white/10 bg-white/5 hover:border-white/20'}`}>
                <div className="text-lg mb-1">{c.icon}</div>
                <div className={`font-medium ${form.channel === c.id ? 'text-amber-400' : 'text-gray-300'}`}>{c.label}</div>
                <div className="text-gray-600 mt-0.5">{c.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* ผู้รับมอบอำนาจ (ข้อ 5) */}
        <div>
          <label className="flex items-center gap-3 cursor-pointer mb-2">
            <div onClick={() => setForm(f => ({ ...f, isRepresentative: !f.isRepresentative }))}
              className={`w-10 h-5 rounded-full transition-colors relative ${form.isRepresentative ? 'bg-purple-500' : 'bg-white/10'}`}>
              <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${form.isRepresentative ? 'translate-x-5' : 'translate-x-0.5'}`} />
            </div>
            <span className="text-sm text-gray-300">ยื่นแทนโดยผู้รับมอบอำนาจ (ข้อ 5)</span>
          </label>
          {form.isRepresentative && (
            <input value={form.representativeDoc} onChange={e => setForm(f => ({ ...f, representativeDoc: e.target.value }))}
              placeholder="เลขที่หนังสือมอบอำนาจ / ชื่อผู้รับมอบอำนาจ"
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500/50" />
          )}
        </div>

        {/* ข้อมูลผู้ร้อง (ข้อ 6+7) */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5 font-medium">ชื่อ-สกุลเจ้าของข้อมูล (ข้อ 6) *</label>
          <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            placeholder="นาย/นาง/นางสาว ..."
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-amber-500/50" />
        </div>

        <div>
          <label className="block text-xs text-gray-400 mb-1.5 font-medium">ช่องทาง/วิธีที่ต้องการเข้าถึง (ข้อ 6)</label>
          <input value={form.contact} onChange={e => setForm(f => ({ ...f, contact: e.target.value }))}
            placeholder="อีเมล / โทรศัพท์"
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-amber-500/50" />
        </div>

        {/* เอกสารยืนยันตัวตน (ข้อ 7) */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5 font-medium">เอกสารยืนยันตัวตน (ข้อ 7) — ไม่สร้างภาระเกินสมควร</label>
          <div className="flex flex-wrap gap-2">
            {ID_TYPES.map(id => (
              <button key={id} onClick={() => setForm(f => ({ ...f, idType: id }))}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-all ${form.idType === id ? 'border-amber-500 bg-amber-500/10 text-amber-400' : 'border-white/10 bg-white/5 text-gray-400 hover:border-white/20'}`}>
                {id}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs text-gray-400 mb-1.5 font-medium">รายละเอียดข้อมูลที่ขอ (ข้อ 6)</label>
          <textarea value={form.detail} onChange={e => setForm(f => ({ ...f, detail: e.target.value }))} rows={3}
            placeholder="ระบุข้อมูลที่ต้องการ เช่น ช่วงเวลา แผนก ประเภทข้อมูล..."
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-amber-500/50 resize-none" />
        </div>

        {/* ประมาณค่าธรรมเนียม (ข้อ 11) */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5 font-medium">จำนวนหน้าโดยประมาณ (สำหรับคำนวณค่าธรรมเนียม ข้อ 11)</label>
          <div className="flex items-center gap-3">
            <input type="number" min={0} value={form.estimatedPages}
              onChange={e => setForm(f => ({ ...f, estimatedPages: Number(e.target.value) }))}
              className="w-24 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500/50" />
            <span className="text-xs text-gray-500">หน้า × 3 บาท (ปริ้น A4) = <strong className="text-white">{form.estimatedPages * 3} บาท</strong></span>
          </div>
          <p className="text-xs text-gray-600 mt-1">ปกติ: ไม่เรียกเก็บ — เรียกเฉพาะกรณีสมควร (ข้อ 11)</p>
        </div>

        {/* Fee schedule reference */}
        <div className="bg-white/3 border border-white/8 rounded-lg p-3 text-xs text-gray-500">
          <p className="text-gray-400 font-medium mb-1.5">บัญชีอัตราค่าธรรมเนียม (ข้อ 11)</p>
          <div className="grid grid-cols-3 gap-1">
            {FEE_SCHEDULE.map(f => (
              <div key={f.type}>{f.type}: <span className="text-gray-400">{f.rate} บาท</span></div>
            ))}
          </div>
        </div>

        {error && <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-sm text-red-400">{error}</div>}

        <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-xs text-blue-300">
          <strong>ข้อ 8:</strong> AI จะประเมินว่ามีเหตุปฏิเสธ/ตัดทอน และ ข้อ 12 จะบันทึก audit log ≥ 2 ปี
        </div>

        <button onClick={() => { setStep('processing'); submitRequest() }}
          disabled={!form.name || loading}
          className="w-full py-3 bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 font-bold rounded-lg hover:from-amber-300 hover:to-amber-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
          ส่งให้ AI ดำเนินการ →
        </button>
      </div>
    </div>
  )

  // ── PROCESSING ────────────────────────────────────────────────────────────
  if (step === 'processing') return (
    <div className="p-6 max-w-2xl flex flex-col items-center justify-center min-h-[400px]">
      <div className="w-12 h-12 border-2 border-amber-500/30 border-t-amber-400 rounded-full animate-spin mb-6" />
      <p className="text-white font-medium mb-3">Rights Agent กำลังดำเนินการ</p>
      {['verify_identity', 'locate_data_in_ropa', 'assess_feasibility', 'draft_response_letter'].map(tool => (
        <p key={tool} className={`text-xs font-mono ${toolLog.includes(tool) ? 'text-green-400' : 'text-gray-600'}`}>
          {toolLog.includes(tool) ? '✓' : '○'} {tool}
        </p>
      ))}
    </div>
  )

  // ── RESULT (DPO GATE) ─────────────────────────────────────────────────────
  if (step === 'result' && agentResult) return (
    <div className="p-6 max-w-2xl">
      <div className="print:hidden">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded">รออนุมัติ DPO</span>
          <span className="text-xs text-gray-500 font-mono">{currentId}</span>
        </div>
        <h2 className="text-lg font-bold text-white mb-4">AI ร่างหนังสือตอบแล้ว</h2>

        {/* Assess result */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="bg-white/5 border border-white/10 rounded-lg p-3">
            <p className="text-xs text-gray-500 mb-1">ยืนยันตัวตน (ข้อ 7)</p>
            <span className={`text-xs px-1.5 py-0.5 rounded ${verify?.verified ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
              {verify?.verified ? '✓ ผ่าน' : '✗ ไม่ผ่าน'}
            </span>
            {!!verify?.is_representative && <p className="text-xs text-purple-400 mt-1">📋 ผู้รับมอบอำนาจ</p>}
          </div>
          <div className="bg-white/5 border border-white/10 rounded-lg p-3">
            <p className="text-xs text-gray-500 mb-1">ข้อมูลที่พบ (ข้อ 4)</p>
            <p className="text-xs text-white">{locate?.estimated_records as number ?? 0} รายการ / {locate?.estimated_pages as number ?? 0} หน้า</p>
            {(locate?.data_sources as string[] ?? []).length > 0 && (
              <p className="text-xs text-gray-500 mt-0.5">แหล่งที่มา: {(locate?.data_sources as string[]).join(', ')}</p>
            )}
          </div>
          <div className={`border rounded-lg p-3 col-span-2 ${assess?.rejection_ground !== 'none' ? 'bg-red-500/10 border-red-500/20' : 'bg-white/5 border-white/10'}`}>
            <p className="text-xs text-gray-500 mb-1">การประเมิน (ข้อ 8)</p>
            {assess?.rejection_ground === 'none' ? (
              <span className="text-xs text-green-400">✓ ดำเนินการได้{assess?.partial ? ' (บางส่วน)' : ''}</span>
            ) : (
              <div>
                <span className="text-xs text-red-400">✗ ปฏิเสธ: {rejectionGround?.label}</span>
                {!!assess?.can_partial_fulfill && <p className="text-xs text-amber-400 mt-0.5">⚠ ดำเนินการบางส่วนได้ (ตัดทอนข้อมูลที่กระทบก่อนส่ง)</p>}
              </div>
            )}
            {!!assess?.needs_extension && (
              <p className="text-xs text-blue-400 mt-1">🕐 แนะนำขยายเวลา: {assess.extension_reason as string}</p>
            )}
          </div>
        </div>

        {/* Fee notice */}
        {(agentResult.estimatedFee as number) > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 mb-4 text-xs text-amber-300">
            <strong>ค่าธรรมเนียม (ข้อ 11):</strong> ประมาณ {agentResult.estimatedFee as number} บาท ({form.estimatedPages} หน้า × 3 บาท) — {assess?.fee_reason as string}
          </div>
        )}

        {/* Letter preview */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-4 mb-4">
          <p className="text-xs text-gray-500 font-medium mb-2 uppercase tracking-wider">ร่างหนังสือตอบ</p>
          <p className="text-sm font-medium text-white mb-1">{letter?.subject as string}</p>
          <p className="text-xs text-gray-300 leading-relaxed mb-3">{letter?.body as string}</p>
          <div className="border-t border-white/10 pt-3 space-y-1">
            <p className="text-xs text-gray-500"><strong>สรุป:</strong> {letter?.action_summary as string}</p>
            <p className="text-xs text-gray-500"><strong>กำหนด:</strong> {letter?.completion_date as string}</p>
            {!!letter?.extension_notice && <p className="text-xs text-blue-400"><strong>การขยายเวลา:</strong> {letter.extension_notice as string}</p>}
            {!!letter?.audit_record_retention && <p className="text-xs text-gray-600"><strong>การบันทึก (ข้อ 12):</strong> {letter.audit_record_retention as string}</p>}
          </div>
        </div>

        {/* Extension toggle (ข้อ 9) */}
        <label className="flex items-center gap-3 mb-4 cursor-pointer">
          <div onClick={() => setExtendRequest(v => !v)}
            className={`w-10 h-5 rounded-full transition-colors relative ${extendRequest ? 'bg-blue-500' : 'bg-white/10'}`}>
            <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${extendRequest ? 'translate-x-5' : 'translate-x-0.5'}`} />
          </div>
          <span className="text-sm text-gray-300">ขยายเวลาอีก 30 วัน (ข้อ 9) — ต้องแจ้งเหตุผลในหนังสือ</span>
        </label>

        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-xs text-amber-300 mb-4">
          <strong>DPO Gate:</strong> หนังสือนี้ยังไม่ถูกส่ง — DPO ต้องอนุมัติและลงนามก่อน (บันทึก audit log ≥ 2 ปี ข้อ 12)
        </div>

        <div className="flex gap-2 flex-wrap">
          <button onClick={() => approveAndSave('done')}
            className="flex-1 py-2.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white font-bold rounded-lg text-sm">
            ✓ DPO อนุมัติ
          </button>
          {!!assess?.can_partial_fulfill && (
            <button onClick={() => approveAndSave('partial')}
              className="flex-1 py-2.5 bg-amber-500/20 text-amber-400 border border-amber-500/30 font-bold rounded-lg text-sm">
              ~ ดำเนินการบางส่วน
            </button>
          )}
          <button onClick={() => approveAndSave('rejected')}
            className="px-4 py-2.5 bg-red-500/20 text-red-400 border border-red-500/30 rounded-lg text-sm">
            ✗ ปฏิเสธ
          </button>
          <button onClick={() => window.print()}
            className="px-4 py-2.5 border border-white/10 text-gray-400 rounded-lg text-sm">
            🖨️
          </button>
        </div>
      </div>

      {/* Print-only letter */}
      <div className="hidden print:block text-black bg-white font-sans text-sm">
        <div className="text-center mb-8 border-b-2 border-gray-800 pb-4">
          <p className="font-bold text-base">บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)</p>
          <p className="text-xs text-gray-600">77/1 หมู่ 6 ตำบลบางปลา อำเภอบางพลี จังหวัดสมุทรปราการ 10540</p>
          <p className="text-xs text-gray-500 mt-2">เลขที่อ้างอิง: {currentId} | วันที่: {new Date().toLocaleDateString('th-TH')}</p>
          {currentReq?.extendedDeadline && <p className="text-xs text-gray-500">ขยายกำหนดถึง: {currentReq.extendedDeadline} (ข้อ 9)</p>}
        </div>
        <p className="font-bold mb-1">เรื่อง: {letter?.subject as string}</p>
        <p className="mb-4">{letter?.salutation as string}</p>
        <div className="leading-relaxed mb-4 whitespace-pre-line">{letter?.body as string}</div>
        <p className="mb-1"><strong>สรุปการดำเนินการ:</strong> {letter?.action_summary as string}</p>
        <p className="mb-1"><strong>กำหนดแล้วเสร็จ:</strong> {letter?.completion_date as string}</p>
        {!!letter?.fee_notice && <p className="mb-1"><strong>ค่าธรรมเนียม:</strong> {letter.fee_notice as string}</p>}
        {!!letter?.audit_record_retention && <p className="mb-4 text-gray-600 text-xs">{letter.audit_record_retention as string}</p>}
        <div className="mt-16 flex justify-between">
          <div className="text-center">
            <div className="border-b border-gray-400 w-48 mb-1" />
            <p className="text-xs">DPO: {letter?.dpo_name as string ?? 'โฆษิต แก้วเต่า'}</p>
          </div>
          <div className="text-center">
            <div className="border-b border-gray-400 w-48 mb-1" />
            <p className="text-xs">ผู้มีอำนาจลงนาม</p>
          </div>
        </div>
        <p className="text-center text-xs text-gray-400 mt-6 border-t pt-3">
          อ้างอิง: {(letter?.law_references as string[] ?? []).join(', ')} · ประกาศ PDPC 16 ก.ค. 2569 · รหัส {currentId}
        </p>
      </div>
    </div>
  )

  // ── APPROVED ──────────────────────────────────────────────────────────────
  if (step === 'approved') return (
    <div className="p-6 max-w-2xl">
      <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-6 text-center mb-6">
        <p className="text-4xl mb-3">✅</p>
        <p className="font-bold text-white text-lg mb-1">DPO อนุมัติแล้ว</p>
        <p className="text-sm text-gray-400">{currentId} · บันทึก audit log ≥ 2 ปี (ข้อ 12)</p>
        {currentReq?.extendedDeadline && <p className="text-xs text-blue-400 mt-1">กำหนดขยายถึง: {currentReq.extendedDeadline}</p>}
        {(currentReq?.fee ?? 0) > 0 && <p className="text-xs text-amber-400 mt-1">ค่าธรรมเนียม: {currentReq!.fee} บาท (ข้อ 11)</p>}
      </div>
      <div className="flex gap-3">
        <button onClick={() => window.print()} className="flex-1 py-2.5 border border-white/10 text-gray-400 rounded-lg text-sm">🖨️ ปริ๊นหนังสือตอบ</button>
        <button onClick={() => exportAuditLog(requests)} className="flex-1 py-2.5 border border-white/10 text-gray-400 rounded-lg text-sm">📥 Export Audit Log</button>
        <button
          onClick={() => { setStep('list'); setAgentResult(null); setSelectedType(''); setExtendRequest(false); setForm({ name: '', contact: '', idType: 'บัตรประชาชน', detail: '', channel: 'electronic', isRepresentative: false, representativeDoc: '', estimatedPages: 0 }) }}
          className="flex-1 py-2.5 bg-white/10 text-white rounded-lg text-sm font-medium">
          กลับหน้าหลัก
        </button>
      </div>
    </div>
  )

  return null
}
