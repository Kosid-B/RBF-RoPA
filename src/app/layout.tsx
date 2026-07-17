import type { Metadata, Viewport } from 'next'
import { Sarabun } from 'next/font/google'
import { Providers } from './providers'
import './globals.css'

const sarabun = Sarabun({
  weight: ['300', '400', '500', '700'],
  subsets: ['thai', 'latin'],
  variable: '--font-sarabun',
})

export const metadata: Metadata = {
  title: 'PDPA Manager — R&B Food Supply',
  description: 'ระบบจัดการข้อมูลส่วนบุคคล PDPA สำหรับ DPO',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'PDPA RBF' },
}

export const viewport: Viewport = {
  themeColor: '#2563eb',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${sarabun.variable} h-full`}>
      <body className="min-h-full bg-gray-50 font-[family-name:var(--font-sarabun)]">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
