import type { Metadata, Viewport } from 'next'
import { Kanit } from 'next/font/google'
import { Providers } from './providers'
import './globals.css'

const kanit = Kanit({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['thai', 'latin'],
  variable: '--font-kanit',
})

export const metadata: Metadata = {
  title: 'PDPA Manager — R&B Food Supply',
  description: 'ระบบจัดการข้อมูลส่วนบุคคล PDPA สำหรับ DPO',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'PDPA RBF' },
}

export const viewport: Viewport = {
  themeColor: '#cc1e1e',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${kanit.variable} h-full`}>
      <body className="min-h-full font-[family-name:var(--font-kanit)]">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
