'use client'
import { useState } from 'react'
import { DATA_SUBJECT_RIGHTS } from '@/lib/law-basis'

// ── ประกาศ PDPC 16 ก.ค. 2569 ─────────────────────────────────────────────────
const REQUEST_TYPES = [
  { type: 'access', label: 'ขอเข้าถึง/รับสำเนา', icon: '👁️', law: 'ม.30' },
  { type: 'source', label: 'ขอทราบแหล่งที่มา', icon: '🔍', law: 'ข้อ 4(3)' }, // ใหม่จากประกาศ
  { type: 'correct', label: 'ขอแก้ไข', icon: '✏️', law: 'ม.35' },
  { type: 'delete', label: 'ขอลบ/ทำลาย', icon: '🗑️', law: 'ม.33' },
  { type: 'object', label: 'คัดค้าน', icon: '🚫', law: 'ม.32' },
  { type: 'restrict', label: 'ระงับ', icon: '⏸️', law: 'ม.34' },
  { type: 'port', label: 'โอนย้าย', icon: '📤', law: 'ม.31' },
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
const RIGHTS = DATA_SUBJECT_RIGHTS.map(r => ({ code: r.law, name: r.title, desc: r.desc }))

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
          <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>สิทธิเจ้าของข้อมูล</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>ม.30–36 + ประกาศ PDPC 16 ก.ค. 2569 — ตอบภายใน 30 วัน</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => exportAuditLog(requests)}
            className="px-3 py-2 text-xs transition-colors hover:bg-gray-50"
            style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}
            title="Export audit log ≥ 2 ปี (ข้อ 12)"
          >
            📥 Export Audit Log
          </button>
          <button
            onClick={() => setStep('type')}
            className="px-3 py-2 text-sm bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 font-bold hover:from-amber-300 hover:to-amber-400 transition-all"
          >
            + รับคำร้องใหม่
          </button>
        </div>
      </div>

      {/* Announcement banner */}
      <div className="rounded p-3 mb-5 text-xs" style={{ background: 'var(--info-bg)', borderLeft: '2px solid var(--info-text)', color: 'var(--info-text)' }}>
        <strong>ประกาศใหม่ 16 ก.ค. 2569:</strong> รับคำขอได้ 3 ช่องทาง · ข้อ 4 เพิ่มสิทธิ์ขอทราบแหล่งที่มา · ปฏิเสธได้เฉพาะ 2 เหตุ (ข้อ 8) · บันทึก ≥ 2 ปี (ข้อ 12)
      </div>

      {/* Rights cards */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        {RIGHTS.map(r => (
          <div key={r.code} className="rounded p-4" style={{ border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ background: 'var(--info-bg)', color: 'var(--info-text)', border: '1px solid var(--info-border)' }}>{r.code}</span>
              <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>{r.name}</span>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{r.desc}</p>
          </div>
        ))}
      </div>

      {/* Request list */}
      {requests.length === 0 ? (
        <div className="rounded p-8 text-center" style={{ border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
          <p className="text-4xl mb-3">👤</p>
          <p className="font-medium" style={{ color: 'var(--text)' }}>ยังไม่มีคำร้องที่รอดำเนินการ</p>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>บันทึก audit log ≥ 2 ปี ตาม ข้อ 12 — กด Export เพื่อดาวน์โหลด CSV</p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>คำร้องทั้งหมด</p>
            <p className="text-xs" style={{ color: 'var(--text-faint)' }}>เก็บบันทึก ≥ 2 ปี (ข้อ 12)</p>
          </div>
          {requests.map(r => {
            const ti = REQUEST_TYPES.find(t => t.type === r.requestType)
            const days = daysLeft(r.extendedDeadline ?? r.deadline)
            return (
              <div key={r.id} className="rounded p-4 flex items-center gap-3" style={{ border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
                <span className="text-xl">{ti?.icon ?? '📋'}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>{r.requesterName}</span>
                    <span className="text-xs border border-gray-200 text-gray-600 px-2 py-0.5 rounded">{ti?.label}</span>
                    <span className="text-xs" style={{ color: 'var(--text-faint)' }}>{r.channel}</span>
                    {r.isRepresentative && <span className="text-xs bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded">ผู้รับมอบอำนาจ</span>}
                    {r.extendedDeadline && <span className="text-xs bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded">ขยายเวลา</span>}
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{r.id} · รับ {r.requestDate} · กำหนด {r.extendedDeadline ?? r.deadline}{r.fee ? ` · ค่าธรรมเนียม ${r.fee} บาท` : ''}</p>
                </div>
                <span className={`text-xs px-2 py-1 rounded font-medium shrink-0 ${
                  r.status === 'done' ? 'bg-green-50 text-green-700' :
                  r.status === 'rejected' ? 'bg-red-50 text-red-600' :
                  r.status === 'partial' ? 'bg-amber-50 text-amber-700' :
                  days <= 7 ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'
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
      <button onClick={() => setStep('list')} className="text-xs mb-4 flex items-center gap-1 hover:underline" style={{ color: 'var(--text-muted)' }}>← กลับ</button>
      <h2 className="text-lg font-bold mb-1" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>เลือกประเภทสิทธิ</h2>
      <p className="text-sm mb-5" style={{ color: 'var(--text-muted)' }}>ประกาศ 16 ก.ค. 2569 เพิ่ม &quot;ขอทราบแหล่งที่มา&quot; (ข้อ 4)</p>
      <div className="grid grid-cols-2 gap-3">
        {REQUEST_TYPES.map(t => (
          <button
            key={t.type}
            onClick={() => { setSelectedType(t.type); setStep('form') }}
            className="p-4 rounded text-left transition-all hover:bg-gray-50"
            style={{ border: '1px solid var(--border)', background: 'var(--bg)' }}
          >
            <div className="text-2xl mb-2">{t.icon}</div>
            <div className="font-medium text-sm" style={{ color: 'var(--text)' }}>{t.label}</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t.law}</div>
            {t.type === 'source' && <div className="text-xs mt-1" style={{ color: 'var(--info-text)' }}>ใหม่จากประกาศ 2569</div>}
          </button>
        ))}
      </div>
    </div>
  )

  // ── FORM ──────────────────────────────────────────────────────────────────
  if (step === 'form') return (
    <div className="p-6 max-w-2xl">
      <button onClick={() => setStep('type')} className="text-xs mb-4 flex items-center gap-1 hover:underline" style={{ color: 'var(--text-muted)' }}>← เปลี่ยนประเภท</button>
      <div className="flex items-center gap-3 mb-5">
        <span className="text-2xl">{typeInfo?.icon}</span>
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>{typeInfo?.label}</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{typeInfo?.law} · ตอบภายใน 30 วัน (ขยายได้อีก 30 วัน)</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* ช้องทางรับคำขอ (ข้อ 5) */}
        <div>
          <label className="block text-xs mb-1.5 font-medium" style={{ color: 'var(--text-muted)' }}>ช่องทางยื่นคำขอ (ข้อ 5) *</label>
          <div className="grid grid-cols-3 gap-2">
            {CHANNELS.map(c => (
              <button key={c.id} onClick={() => setForm(f => ({ ...f, channel: c.id }))}
                className={`p-3 rounded text-left text-xs transition-all ${form.channel === c.id ? 'border-amber-500 bg-amber-50' : 'hover:bg-gray-50'}`}
                style={form.channel === c.id ? { border: '1px solid #f59e0b' } : { border: '1px solid var(--border)', background: 'var(--bg)' }}>
                <div className="text-lg mb-1">{c.icon}</div>
                <div className={`font-medium ${form.channel === c.id ? 'text-amber-700' : ''}`} style={form.channel === c.id ? {} : { color: 'var(--text)' }}>{c.label}</div>
                <div className="mt-0.5" style={{ color: 'var(--text-faint)' }}>{c.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* ผู้รับมอบอำนาจ (ข้อ 5) */}
        <div>
          <label className="flex items-center gap-3 cursor-pointer mb-2">
            <div onClick={() => setForm(f => ({ ...f, isRepresentative: !f.isRepresentative }))}
              className={`w-10 h-5 rounded-full transition-colors relative ${form.isRepresentative ? 'bg-purple-500' : 'bg-gray-200'}`}>
              <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${form.isRepresentative ? 'translate-x-5' : 'translate-x-0.5'}`} />
            </div>
            <span className="text-sm" style={{ color: 'var(--text-muted)' }}>ยื่นแทนโดยผู้รับมอบอำนาจ (ข้อ 5)</span>
          </label>
          {form.isRepresentative && (
            <input value={form.representativeDoc} onChange={e => setForm(f => ({ ...f, representativeDoc: e.target.value }))}
              placeholder="เลขที่หนังสือมอบอำนาจ / ชื่อผู้รับมอบอำนาจ"
              className="w-full px-3 py-2 text-sm focus:outline-none"
              style={{ border: '1px solid var(--border)', color: 'var(--text)', background: 'var(--bg)' }} />
          )}
        </div>

        {/* ข้อมูลผู้ร้อง (ข้อ 6+7) */}
        <div>
          <label className="block text-xs mb-1.5 font-medium" style={{ color: 'var(--text-muted)' }}>ชื่อ-สกุลเจ้าของข้อมูล (ข้อ 6) *</label>
          <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            placeholder="นาย/นาง/นางสาว ..."
            className="w-full px-3 py-2 text-sm focus:outline-none"
            style={{ border: '1px solid var(--border)', color: 'var(--text)', background: 'var(--bg)' }} />
        </div>

        <div>
          <label className="block text-xs mb-1.5 font-medium" style={{ color: 'var(--text-muted)' }}>ช่องทาง/วิธีที่ต้องการเข้าถึง (ข้อ 6)</label>
          <input value={form.contact} onChange={e => setForm(f => ({ ...f, contact: e.target.value }))}
            placeholder="อีเมล / โทรศัพท์"
            className="w-full px-3 py-2 text-sm focus:outline-none"
            style={{ border: '1px solid var(--border)', color: 'var(--text)', background: 'var(--bg)' }} />
        </div>

        {/* เอกสารยืนยันตัวตน (ข้อ 7) */}
        <div>
          <label className="block text-xs mb-1.5 font-medium" style={{ color: 'var(--text-muted)' }}>เอกสารยืนยันตัวตน (ข้อ 7) — ไม่สร้างภาระเกินสมควร</label>
          <div className="flex flex-wrap gap-2">
            {ID_TYPES.map(id => (
              <button key={id} onClick={() => setForm(f => ({ ...f, idType: id }))}
                className={`px-3 py-1.5 text-xs transition-all ${form.idType === id ? 'border-amber-500 bg-amber-50 text-amber-700' : 'text-gray-600 hover:border-gray-300'}`}
                style={form.idType === id ? { border: '1px solid #f59e0b' } : { border: '1px solid var(--border)', background: 'var(--bg)' }}>
                {id}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs mb-1.5 font-medium" style={{ color: 'var(--text-muted)' }}>รายละเอียดข้อมูลที่ขอ (ข้อ 6)</label>
          <textarea value={form.detail} onChange={e => setForm(f => ({ ...f, detail: e.target.value }))} rows={3}
            placeholder="ระบุข้อมูลที่ต้องการ เช่น ช่วงเวลา แผนก ประเภทข้อมูล..."
            className="w-full px-3 py-2 text-sm focus:outline-none resize-none"
            style={{ border: '1px solid var(--border)', color: 'var(--text)', background: 'var(--bg)' }} />
        </div>

        {/* ประมาณค่าธรรมเนียม (ข้อ 11) */}
        <div>
          <label className="block text-xs mb-1.5 font-medium" style={{ color: 'var(--text-muted)' }}>จำนวนหน้าโดยประมาณ (สำหรับคำนวณค่าธรรมเนียม ข้อ 11)</label>
          <div className="flex items-center gap-3">
            <input type="number" min={0} value={form.estimatedPages}
              onChange={e => setForm(f => ({ ...f, estimatedPages: Number(e.target.value) }))}
              className="w-24 px-3 py-2 text-sm focus:outline-none"
              style={{ border: '1px solid var(--border)', color: 'var(--text)', background: 'var(--bg)' }} />
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>หน้า × 3 บาท (ปริ้น A4) = <strong style={{ color: 'var(--text)' }}>{form.estimatedPages * 3} บาท</strong></span>
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--text-faint)' }}>ปกติ: ไม่เรียกเก็บ — เรียกเฉพาะกรณีสมควร (ข้อ 11)</p>
        </div>

        {/* Fee schedule reference */}
        <div className="rounded p-3 text-xs" style={{ border: '1px solid var(--border)', background: 'var(--bg-subtle)', color: 'var(--text-muted)' }}>
          <p className="font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>บัญชีอัตราค่าธรรมเนียม (ข้อ 11)</p>
          <div className="grid grid-cols-3 gap-1">
            {FEE_SCHEDULE.map(f => (
              <div key={f.type}>{f.type}: <span style={{ color: 'var(--text)' }}>{f.rate} บาท</span></div>
            ))}
          </div>
        </div>

        {error && <div className="bg-red-50 border border-red-200 rounded p-3 text-sm text-red-600">{error}</div>}

        <div className="rounded p-3 text-xs" style={{ background: 'var(--info-bg)', borderLeft: '2px solid var(--info-text)', color: 'var(--info-text)' }}>
          <strong>ข้อ 8:</strong> AI จะประเมินว่ามีเหตุปฏิเสธ/ตัดทอน และ ข้อ 12 จะบันทึก audit log ≥ 2 ปี
        </div>

        <button onClick={() => { setStep('processing'); submitRequest() }}
          disabled={!form.name || loading}
          className="w-full py-3 bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 font-bold hover:from-amber-300 hover:to-amber-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
          ส่งให้ AI ดำเนินการ →
        </button>
      </div>
    </div>
  )

  // ── PROCESSING ────────────────────────────────────────────────────────────
  if (step === 'processing') return (
    <div className="p-6 max-w-2xl flex flex-col items-center justify-center min-h-[400px]">
      <div className="w-12 h-12 border-2 border-amber-200 border-t-amber-500 rounded-full animate-spin mb-6" />
      <p className="font-medium mb-3" style={{ color: 'var(--text)' }}>Rights Agent กำลังดำเนินการ</p>
      {['verify_identity', 'locate_data_in_ropa', 'assess_feasibility', 'draft_response_letter'].map(tool => (
        <p key={tool} className={`text-xs font-mono ${toolLog.includes(tool) ? 'text-green-600' : ''}`} style={toolLog.includes(tool) ? {} : { color: 'var(--text-faint)' }}>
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
          <span className="text-xs font-mono bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded">รออนุมัติ DPO</span>
          <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{currentId}</span>
        </div>
        <h2 className="text-lg font-bold mb-4" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>AI ร่างหนังสือตอบแล้ว</h2>

        {/* Assess result */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="rounded p-3" style={{ border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
            <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>ยืนยันตัวตน (ข้อ 7)</p>
            <span className={`text-xs px-1.5 py-0.5 rounded ${verify?.verified ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
              {verify?.verified ? '✓ ผ่าน' : '✗ ไม่ผ่าน'}
            </span>
            {!!verify?.is_representative && <p className="text-xs text-purple-700 mt-1">📋 ผู้รับมอบอำนาจ</p>}
          </div>
          <div className="rounded p-3" style={{ border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
            <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>ข้อมูลที่พบ (ข้อ 4)</p>
            <p className="text-xs" style={{ color: 'var(--text)' }}>{locate?.estimated_records as number ?? 0} รายการ / {locate?.estimated_pages as number ?? 0} หน้า</p>
            {(locate?.data_sources as string[] ?? []).length > 0 && (
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>แหล่งที่มา: {(locate?.data_sources as string[]).join(', ')}</p>
            )}
          </div>
          <div className={`border rounded p-3 col-span-2 ${assess?.rejection_ground !== 'none' ? 'bg-red-50 border-red-200' : ''}`}
            style={assess?.rejection_ground === 'none' ? { border: '1px solid var(--border)', background: 'var(--bg-subtle)' } : {}}>
            <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>การประเมิน (ข้อ 8)</p>
            {assess?.rejection_ground === 'none' ? (
              <span className="text-xs text-green-700">✓ ดำเนินการได้{assess?.partial ? ' (บางส่วน)' : ''}</span>
            ) : (
              <div>
                <span className="text-xs text-red-600">✗ ปฏิเสธ: {rejectionGround?.label}</span>
                {!!assess?.can_partial_fulfill && <p className="text-xs text-amber-700 mt-0.5">⚠ ดำเนินการบางส่วนได้ (ตัดทอนข้อมูลที่กระทบก่อนส่ง)</p>}
              </div>
            )}
            {!!assess?.needs_extension && (
              <p className="text-xs mt-1" style={{ color: 'var(--info-text)' }}>🕐 แนะนำขยายเวลา: {assess.extension_reason as string}</p>
            )}
          </div>
        </div>

        {/* Fee notice */}
        {(agentResult.estimatedFee as number) > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded p-3 mb-4 text-xs text-amber-700">
            <strong>ค่าธรรมเนียม (ข้อ 11):</strong> ประมาณ {agentResult.estimatedFee as number} บาท ({form.estimatedPages} หน้า × 3 บาท) — {assess?.fee_reason as string}
          </div>
        )}

        {/* Letter preview */}
        <div className="rounded p-4 mb-4" style={{ border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
          <p className="text-xs font-medium mb-2 uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>ร่างหนังสือตอบ</p>
          <p className="text-sm font-medium mb-1" style={{ color: 'var(--text)' }}>{letter?.subject as string}</p>
          <p className="text-xs leading-relaxed mb-3" style={{ color: 'var(--text-muted)' }}>{letter?.body as string}</p>
          <div className="pt-3 space-y-1" style={{ borderTop: '1px solid var(--border)' }}>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}><strong>สรุป:</strong> {letter?.action_summary as string}</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}><strong>กำหนด:</strong> {letter?.completion_date as string}</p>
            {!!letter?.extension_notice && <p className="text-xs" style={{ color: 'var(--info-text)' }}><strong>การขยายเวลา:</strong> {letter.extension_notice as string}</p>}
            {!!letter?.audit_record_retention && <p className="text-xs" style={{ color: 'var(--text-faint)' }}><strong>การบันทึก (ข้อ 12):</strong> {letter.audit_record_retention as string}</p>}
          </div>
        </div>

        {/* Extension toggle (ข้อ 9) */}
        <label className="flex items-center gap-3 mb-4 cursor-pointer">
          <div onClick={() => setExtendRequest(v => !v)}
            className={`w-10 h-5 rounded-full transition-colors relative ${extendRequest ? 'bg-blue-500' : 'bg-gray-200'}`}>
            <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${extendRequest ? 'translate-x-5' : 'translate-x-0.5'}`} />
          </div>
          <span className="text-sm" style={{ color: 'var(--text-muted)' }}>ขยายเวลาอีก 30 วัน (ข้อ 9) — ต้องแจ้งเหตุผลในหนังสือ</span>
        </label>

        <div className="bg-amber-50 border border-amber-200 rounded p-3 text-xs text-amber-700 mb-4">
          <strong>DPO Gate:</strong> หนังสือนี้ยังไม่ถูกส่ง — DPO ต้องอนุมัติและลงนามก่อน (บันทึก audit log ≥ 2 ปี ข้อ 12)
        </div>

        <div className="flex gap-2 flex-wrap">
          <button onClick={() => approveAndSave('done')}
            className="flex-1 py-2.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white font-bold text-sm">
            ✓ DPO อนุมัติ
          </button>
          {!!assess?.can_partial_fulfill && (
            <button onClick={() => approveAndSave('partial')}
              className="flex-1 py-2.5 bg-amber-50 text-amber-700 border border-amber-200 font-bold text-sm">
              ~ ดำเนินการบางส่วน
            </button>
          )}
          <button onClick={() => approveAndSave('rejected')}
            className="px-4 py-2.5 bg-red-50 text-red-600 border border-red-200 text-sm">
            ✗ ปฏิเสธ
          </button>
          <button onClick={() => window.print()}
            className="px-4 py-2.5 text-sm" style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
            🖨️
          </button>
        </div>
      </div>

      {/* Print-only letter */}
      <div className="hidden print:block text-black bg-white font-sans text-sm">
        <div className="text-center mb-8 border-b-2 border-gray-800 pb-4">
          <p className="font-bold text-base">บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)</p>
          <p className="text-xs text-gray-600">เลขที่ 9 ซอยโพธิ์แก้ว 3 แยก 17 แขวงคลองจั่น เขตบางกะปิ กรุงเทพมหานคร 10240</p>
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
      <div className="bg-green-50 border border-green-200 rounded p-6 text-center mb-6">
        <p className="text-4xl mb-3">✅</p>
        <p className="font-bold text-lg mb-1" style={{ color: 'var(--text)' }}>DPO อนุมัติแล้ว</p>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{currentId} · บันทึก audit log ≥ 2 ปี (ข้อ 12)</p>
        {currentReq?.extendedDeadline && <p className="text-xs mt-1" style={{ color: 'var(--info-text)' }}>กำหนดขยายถึง: {currentReq.extendedDeadline}</p>}
        {(currentReq?.fee ?? 0) > 0 && <p className="text-xs text-amber-700 mt-1">ค่าธรรมเนียม: {currentReq!.fee} บาท (ข้อ 11)</p>}
      </div>
      <div className="flex gap-3">
        <button onClick={() => window.print()} className="flex-1 py-2.5 text-sm" style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>🖨️ ปริ๊นหนังสือตอบ</button>
        <button onClick={() => exportAuditLog(requests)} className="flex-1 py-2.5 text-sm" style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>📥 Export Audit Log</button>
        <button
          onClick={() => { setStep('list'); setAgentResult(null); setSelectedType(''); setExtendRequest(false); setForm({ name: '', contact: '', idType: 'บัตรประชาชน', detail: '', channel: 'electronic', isRepresentative: false, representativeDoc: '', estimatedPages: 0 }) }}
          className="flex-1 py-2.5 text-sm font-medium"
          style={{ background: 'var(--text)', color: 'var(--bg)' }}>
          กลับหน้าหลัก
        </button>
      </div>
    </div>
  )

  return null
}
