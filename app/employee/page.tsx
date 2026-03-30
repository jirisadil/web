'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState, useRef, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { Spinner, Button } from '@/components/ui-primitives'
import { ChatMessage, OnboardingItemWithProgress } from '@/types'

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' })
}

type Tab = 'chat' | 'checklist'

export default function EmployeePage() {
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [tab, setTab] = useState<Tab>('chat')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [items, setItems] = useState<OnboardingItemWithProgress[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(true)
  const [loadingItems, setLoadingItems] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!token) {
      setInvalid(true)
      return
    }
    loadMessages()
    loadChecklist()
  }, [token])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const loadMessages = useCallback(async () => {
    setLoadingMessages(true)
    const res = await fetch(`/api/chat?token=${token}`)
    if (res.status === 401) {
      setInvalid(true)
      return
    }
    const data = await res.json()
    if (res.ok) setMessages(data.messages)
    setLoadingMessages(false)
  }, [token])

  const loadChecklist = useCallback(async () => {
    setLoadingItems(true)
    const res = await fetch(`/api/onboarding?token=${token}`)
    const data = await res.json()
    if (res.ok) setItems(data.items)
    setLoadingItems(false)
  }, [token])

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    if (!input.trim() || sending) return

    const userMsg = input.trim()
    setInput('')
    setSending(true)
    setError(null)

    // Optimistic update
    const tempMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      employee_id: '',
      role: 'user',
      content: userMsg,
      openai_thread_id: null,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempMsg])

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: userMsg, token }),
    })

    const data = await res.json()

    if (!res.ok) {
      setError(data.error ?? 'Chyba komunikace s AI')
      setMessages((prev) => prev.filter((m) => m.id !== tempMsg.id))
    } else {
      // Replace temp message + add assistant response
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempMsg.id),
        { ...tempMsg, id: `user-${Date.now()}` },
        {
          id: `assistant-${Date.now()}`,
          employee_id: '',
          role: 'assistant',
          content: data.message,
          openai_thread_id: null,
          created_at: new Date().toISOString(),
        },
      ])
    }

    setSending(false)
  }

  async function toggleItem(itemId: string, completed: boolean) {
    const method = completed ? 'DELETE' : 'POST'
    const res = await fetch('/api/onboarding/progress', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, item_id: itemId }),
    })

    if (res.ok) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? { ...item, completed: !completed, completed_at: !completed ? new Date().toISOString() : null }
            : item
        )
      )
    }
  }

  if (invalid) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <div className="text-6xl mb-4">🔒</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Neplatný odkaz</h1>
          <p className="text-gray-500 text-sm">
            Tento onboarding odkaz je neplatný nebo vypršel.
            Kontaktujte svého HR manažera pro nový odkaz.
          </p>
        </div>
      </div>
    )
  }

  const completedCount = items.filter((i) => i.completed).length
  const totalCount = items.length

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 py-4 flex items-center gap-3">
        <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
          OA
        </div>
        <div className="flex-1">
          <h1 className="font-semibold text-gray-900 text-sm">OnboardAI</h1>
          <p className="text-xs text-gray-500">Váš onboarding asistent</p>
        </div>
        {totalCount > 0 && (
          <div className="text-right">
            <div className="text-sm font-semibold text-indigo-600">
              {completedCount}/{totalCount}
            </div>
            <div className="text-xs text-gray-500">splněno</div>
          </div>
        )}
      </header>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200 flex">
        {([
          { id: 'chat' as Tab, label: 'AI Asistent' },
          { id: 'checklist' as Tab, label: `Checklist (${completedCount}/${totalCount})` },
        ] as const).map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${
              tab === id
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Chat tab */}
      {tab === 'chat' && (
        <div className="flex-1 flex flex-col max-w-2xl mx-auto w-full">
          <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
            {loadingMessages ? (
              <div className="flex justify-center pt-8">
                <Spinner />
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-4xl mb-4">👋</div>
                <h2 className="font-semibold text-gray-900 mb-2">Vítejte!</h2>
                <p className="text-gray-500 text-sm max-w-sm mx-auto">
                  Jsem váš AI onboarding asistent. Zeptejte se mě na cokoliv o firmě, procesech
                  nebo vaší nové pozici.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-7 h-7 bg-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold mr-2 flex-shrink-0 mt-0.5">
                      AI
                    </div>
                  )}
                  <div
                    className={`max-w-xs md:max-w-md rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-sm'
                        : 'bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-sm'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    <p
                      className={`text-xs mt-1 ${
                        msg.role === 'user' ? 'text-indigo-200' : 'text-gray-400'
                      }`}
                    >
                      {formatTime(msg.created_at)}
                    </p>
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="w-7 h-7 bg-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold mr-2 flex-shrink-0">
                  AI
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" />
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl text-center">
                {error}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Chat input */}
          <div className="bg-white border-t border-gray-200 px-4 py-4">
            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Zeptejte se na cokoliv..."
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                disabled={sending}
              />
              <Button type="submit" disabled={!input.trim() || sending}>
                →
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Checklist tab */}
      {tab === 'checklist' && (
        <div className="flex-1 max-w-2xl mx-auto w-full px-4 py-6">
          {loadingItems ? (
            <div className="flex justify-center pt-8">
              <Spinner />
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-4xl mb-4">📋</div>
              <h2 className="font-semibold text-gray-900 mb-2">Žádné úkoly</h2>
              <p className="text-gray-500 text-sm">HR zatím nepřidal žádné onboarding úkoly.</p>
            </div>
          ) : (
            <>
              {/* Progress bar */}
              <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4 shadow-sm">
                <div className="flex justify-between text-sm font-medium text-gray-700 mb-2">
                  <span>Váš progres</span>
                  <span>{completedCount}/{totalCount} splněno</span>
                </div>
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-2 bg-indigo-600 rounded-full transition-all"
                    style={{ width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%` }}
                  />
                </div>
                {completedCount === totalCount && totalCount > 0 && (
                  <p className="text-sm text-green-600 font-medium mt-2 text-center">
                    Gratulujeme! Dokončili jste celý onboarding.
                  </p>
                )}
              </div>

              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={`bg-white border rounded-xl p-4 shadow-sm transition-all ${
                      item.completed ? 'border-green-200 bg-green-50' : 'border-gray-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggleItem(item.id, item.completed)}
                        className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                          item.completed
                            ? 'bg-green-500 border-green-500 text-white'
                            : 'border-gray-300 hover:border-indigo-500'
                        }`}
                      >
                        {item.completed && (
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                      <div className="flex-1">
                        <p
                          className={`font-medium text-sm ${
                            item.completed ? 'text-gray-400 line-through' : 'text-gray-900'
                          }`}
                        >
                          {item.text}
                          {item.required && !item.completed && (
                            <span className="ml-1 text-xs text-red-400">*povinné</span>
                          )}
                        </p>
                        {item.description && (
                          <p className="text-xs text-gray-500 mt-0.5">{item.description}</p>
                        )}
                        {item.completed && item.completed_at && (
                          <p className="text-xs text-green-600 mt-0.5">
                            Splněno {new Date(item.completed_at).toLocaleDateString('cs-CZ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
