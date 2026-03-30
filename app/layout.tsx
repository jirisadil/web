import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: 'OnboardAI — AI onboarding pro firmy',
  description: 'Automatizujte onboarding nových zaměstnanců pomocí AI.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="cs" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  )
}
