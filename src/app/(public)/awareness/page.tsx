import type { Metadata } from 'next'
import AwarenessClient from './AwarenessClient'

export const metadata: Metadata = {
  title: 'รับทราบนโยบายความเป็นส่วนตัว | R&B Food Supply',
  description: 'สำหรับพนักงาน — ยืนยันตัวตนเพื่ออ่านนโยบายความเป็นส่วนตัวตามมาตรา 23',
}

export const dynamic = 'force-dynamic'

export default function AwarenessPage() {
  return <AwarenessClient noticeHtmlHref="/public/privacy-notice?subject=employee&embed=1" />
}
