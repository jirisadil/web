'use client'

import { useEffect, useState } from 'react'
import { Button, Card, Input, Textarea, Spinner } from '@/components/ui-primitives'
import { OnboardingItem } from '@/types'

export default function ChecklistPage() {
  const [items, setItems] = useState<OnboardingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({ text: '', description: '', required: true })

  async function loadItems() {
    setLoading(true)
    const res = await fetch('/api/onboarding')
    const data = await res.json()
    if (res.ok) setItems(data.items)
    setLoading(false)
  }

  useEffect(() => { loadItems() }, [])

  function resetForm() {
    setForm({ text: '', description: '', required: true })
    setEditingId(null)
    setShowForm(false)
    setError(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const payload = editingId
      ? { id: editingId, ...form }
      : form

    const res = await fetch('/api/onboarding', {
      method: editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    const data = await res.json()

    if (!res.ok) {
      setError(data.error ?? 'Chyba při ukládání')
      setSubmitting(false)
      return
    }

    await loadItems()
    resetForm()
    setSubmitting(false)
  }

  function handleEdit(item: OnboardingItem) {
    setForm({
      text: item.text,
      description: item.description ?? '',
      required: item.required,
    })
    setEditingId(item.id)
    setShowForm(true)
  }

  async function handleDelete(id: string) {
    if (!confirm('Opravdu chcete smazat tuto položku?')) return
    const res = await fetch(`/api/onboarding?id=${id}`, { method: 'DELETE' })
    if (res.ok) setItems((prev) => prev.filter((i) => i.id !== id))
  }

  async function moveItem(id: string, direction: 'up' | 'down') {
    const idx = items.findIndex((i) => i.id === id)
    if (direction === 'up' && idx === 0) return
    if (direction === 'down' && idx === items.length - 1) return

    const other = items[direction === 'up' ? idx - 1 : idx + 1]
    const current = items[idx]

    // Swap sort orders
    await Promise.all([
      fetch('/api/onboarding', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: current.id, sort_order: other.sort_order }),
      }),
      fetch('/api/onboarding', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: other.id, sort_order: current.sort_order }),
      }),
    ])

    await loadItems()
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Onboarding checklist</h1>
          <p className="text-gray-500 text-sm mt-1">
            Úkoly, které musí každý nováček splnit. Pořadí určuje, v jakém pořadí je uvidí.
          </p>
        </div>
        <Button onClick={() => { setShowForm((v) => !v); setEditingId(null); setForm({ text: '', description: '', required: true }) }}>
          {showForm && !editingId ? 'Zrušit' : '+ Přidat položku'}
        </Button>
      </div>

      {showForm && (
        <Card className="p-6 mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">
            {editingId ? 'Upravit položku' : 'Nová položka checklistu'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Název úkolu *"
              placeholder="Přečíst pracovní řád"
              value={form.text}
              onChange={(e) => setForm((p) => ({ ...p, text: e.target.value }))}
              required
            />
            <Textarea
              label="Popis (volitelně)"
              placeholder="Detailní popis úkolu, co nováček musí udělat..."
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              rows={3}
            />
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.required}
                onChange={(e) => setForm((p) => ({ ...p, required: e.target.checked }))}
                className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm text-gray-700">Povinná položka</span>
            </label>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <Button type="submit" loading={submitting}>
                {editingId ? 'Uložit změny' : 'Přidat položku'}
              </Button>
              <Button type="button" variant="secondary" onClick={resetForm}>
                Zrušit
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Položky checklistu ({items.length})</h2>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-gray-500 text-sm">Zatím žádné položky.</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => setShowForm(true)}
            >
              Přidat první položku
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {items.map((item, idx) => (
              <div key={item.id} className="px-6 py-4 flex items-start gap-4">
                <div className="flex flex-col gap-1 mt-1">
                  <button
                    onClick={() => moveItem(item.id, 'up')}
                    disabled={idx === 0}
                    className="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs leading-none"
                  >
                    ▲
                  </button>
                  <button
                    onClick={() => moveItem(item.id, 'down')}
                    disabled={idx === items.length - 1}
                    className="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs leading-none"
                  >
                    ▼
                  </button>
                </div>
                <div className="w-6 h-6 rounded border-2 border-gray-300 flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-gray-900">{item.text}</span>
                    {item.required && (
                      <span className="text-xs text-red-500 font-medium">*povinné</span>
                    )}
                  </div>
                  {item.description && (
                    <p className="text-xs text-gray-500 mt-0.5">{item.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEdit(item)}
                  >
                    Upravit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(item.id)}
                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                  >
                    Smazat
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
