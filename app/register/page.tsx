'use client'

export const dynamic = 'force-dynamic'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button, Input, Card } from '@/components/ui-primitives'

export default function RegisterPage() {
  const router = useRouter()

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    organization_name: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  function handleChange(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })

    const data = await res.json()

    if (!res.ok) {
      setError(data.error ?? 'Registrace se nezdařila')
      setLoading(false)
      return
    }

    router.push('/login?registered=true')
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-bold">
              OA
            </div>
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">Vytvořit účet</h1>
          <p className="text-gray-500 text-sm mt-1">Začněte s AI onboardingem zdarma</p>
        </div>

        <Card className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Vaše jméno"
              placeholder="Jan Novák"
              value={form.full_name}
              onChange={(e) => handleChange('full_name', e.target.value)}
              required
            />
            <Input
              label="Název firmy"
              placeholder="Acme s.r.o."
              value={form.organization_name}
              onChange={(e) => handleChange('organization_name', e.target.value)}
              required
            />
            <Input
              label="Pracovní email"
              type="email"
              placeholder="jan@firma.cz"
              value={form.email}
              onChange={(e) => handleChange('email', e.target.value)}
              required
              autoComplete="email"
            />
            <Input
              label="Heslo"
              type="password"
              placeholder="Min. 8 znaků"
              value={form.password}
              onChange={(e) => handleChange('password', e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" loading={loading}>
              Vytvořit účet
            </Button>
          </form>
        </Card>

        <p className="text-center text-sm text-gray-500 mt-6">
          Již máte účet?{' '}
          <Link href="/login" className="text-indigo-600 font-medium hover:underline">
            Přihlásit se
          </Link>
        </p>
      </div>
    </div>
  )
}
