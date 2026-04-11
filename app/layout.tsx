import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'SkillGraph — Verified Skills. Real Proof.',
  description: 'SkillGraph helps students build verified skill profiles through faculty-backed project verification, making it easier for recruiters to find trusted talent.',
  keywords: 'skills, verification, students, recruiters, faculty, portfolio, trust score',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  )
}