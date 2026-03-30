'use client'

import { useEffect, useState } from 'react'
import { Button, Card, Badge, ProgressBar, Input, Spinner } from '@/components/ui-primitives'
import { EmployeeWithProgress } from '@/types'

function daysSince(dateStr: string | null): number | null {
  if (!dateStr) return null
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24))
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<EmployeeWithProgress[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    role_title: '',
    start_date: '',
  })

  async function loadEmployees() {
    setLoading(true)
    const res = await fetch('/api/employees')
    const data = await res.json()
    if (res.ok) setEmployees(data.employees)
    setLoading(false)
  }

  useEffect(() => { loadEmployees() }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const res = await fetch('/api/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const data = await res.json()

    if (!res.ok) {
      setError(data.error ?? 'Chyba při přidávání nováčka')
      setSubmitting(false)
      return
    }

    setShowForm(false)
    setForm({ full_name: '', email: '', role_title: '', start_date: '' })
    await loadEmployees()
    setSubmitting(false)
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Opravdu chcete smazat nováčka ${name}?`)) return

    const res = await fetch(`/api/employees?id=${id}`, { method: 'DELETE' })
    if (res.ok) {
      setEmployees((prev) => prev.filter((e) => e.id !== id))
    }
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Nováčci</h1>
          <p className="text-gray-500 text-sm mt-1">Správa nových zaměstnanců a jejich onboardingu</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Zrušit' : '+ Přidat nováčka'}
        </Button>
      </div>

      {showForm && (
        <Card className="p-6 mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">Nový nováček</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Celé jméno *"
                placeholder="Jana Nováková"
                value={form.full_name}
                onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                required
              />
              <Input
                label="Email *"
                type="email"
                placeholder="jana@firma.cz"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
              <Input
                label="Pozice"
                placeholder="Barista"
                value={form.role_title}
                onChange={(e) => setForm((p) => ({ ...p, role_title: e.target.value }))}
              />
              <Input
                label="Datum nástupu"
                type="date"
                value={form.start_date}
                onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))}
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <Button type="submit" loading={submitting}>
                Přidat a odeslat pozvánku
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => { setShowForm(false); setError(null) }}
              >
                Zrušit
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Přehled nováčků ({employees.length})</h2>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : employees.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-gray-500 text-sm">Zatím žádní nováčci.</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => setShowForm(true)}
            >
              Přidat prvního nováčka
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {employees.map((emp) => {
              const days = daysSince(emp.last_active_at)
              const isInactive = days === null || days >= 3
              const isDone = emp.total_items > 0 && emp.completed_items >= emp.total_items

              return (
                <div key={emp.id} className="px-6 py-5 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-semibold flex-shrink-0">
                    {emp.full_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-medium text-sm text-gray-900">{emp.full_name}</span>
                      {isDone && <Badge variant="green">Dokončeno</Badge>}
                      {!isDone && isInactive && <Badge variant="yellow">Neaktivní</Badge>}
                      {!isDone && !isInactive && <Badge variant="indigo">Probíhá</Badge>}
                    </div>
                    <p className="text-xs text-gray-500">{emp.email}</p>
                    {emp.role_title && (
                      <p className="text-xs text-gray-400">{emp.role_title}</p>
                    )}
                  </div>
                  <div className="w-40">
                    <ProgressBar value={emp.completed_items} max={emp.total_items} />
                    <p className="text-xs text-gray-400 mt-1">
                      {days !== null ? `Aktivní před ${days} dny` : 'Nikdy neotevřel/a'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(
                          `${window.location.origin}/employee?token=${emp.access_token}`
                        )
                      }}
                      className="text-xs text-indigo-600 hover:underline"
                      title="Kopírovat onboarding odkaz"
                    >
                      Kopírovat odkaz
                    </button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(emp.id, emp.full_name)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    >
                      Smazat
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
