import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL

    if (!webhookUrl) {
      // Dev mode: just return success without saving
      console.log('[save-ropa] No webhook URL configured, skipping Sheets save:', body)
      return NextResponse.json({ success: true, mode: 'dev', message: 'Webhook URL not configured' })
    }

    const payload = {
      timestamp: new Date().toISOString(),
      scanId: body.scanId,
      fileName: body.fileName,
      dept: body.dept,
      activity: body.activity,
      dataSubject: body.dataSubject,
      dataTypes: Array.isArray(body.dataTypes) ? body.dataTypes.join(', ') : body.dataTypes,
      lawfulBasis: body.lawfulBasis,
      lawSection: body.lawSection,
      isSensitive: body.isSensitive ? 'ใช่' : 'ไม่',
      purpose: body.purpose,
      retentionPeriod: body.retentionPeriod,
      securityMeasures: body.securityMeasures,
      aiConfidence: body.aiConfidence,
      dpoApprovedBy: 'โฆษิต แก้วเต่า',
      dpoApprovedAt: new Date().toISOString(),
    }

    // Apps Script redirects POST → follow redirect manually
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'follow',
    })

    const text = await res.text()
    let json: Record<string, unknown> = {}
    try { json = JSON.parse(text) } catch { /* non-JSON response */ }

    if (!res.ok && !json.success) throw new Error(`Sheets webhook error: ${res.status}`)

    return NextResponse.json({ success: true, mode: 'live', row: json.row })
  } catch (e) {
    console.error('save-ropa error:', e)
    return NextResponse.json({ error: 'save failed' }, { status: 500 })
  }
}
