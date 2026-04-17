import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Scool — Gestion scolaire',
  description: 'Plateforme SaaS multi-tenant de gestion scolaire',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  )
}
