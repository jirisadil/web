'use client'

import { useEffect, useRef, useState } from 'react'
import { Button, Card, Spinner } from '@/components/ui-primitives'
import { Document } from '@/types'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function fileTypeLabel(mimeType: string): string {
  const map: Record<string, string> = {
    'application/pdf': 'PDF',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
    'text/plain': 'TXT',
    'text/markdown': 'MD',
  }
  return map[mimeType] ?? mimeType
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function loadDocuments() {
    setLoading(true)
    const res = await fetch('/api/upload')
    const data = await res.json()
    if (res.ok) {
      setDocuments(data.documents)
    }
    setLoading(false)
  }

  useEffect(() => { loadDocuments() }, [])

  async function handleUpload(files: FileList | null) {
    if (!files || files.length === 0) return

    setError(null)
    setSuccess(null)
    setUploading(true)

    let uploadedCount = 0

    for (const file of Array.from(files)) {
      const formData = new FormData()
      formData.append('file', file)

      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error ?? 'Nahrávání selhalo')
      } else {
        uploadedCount++
      }
    }

    if (uploadedCount > 0) {
      setSuccess(`${uploadedCount} soubor(ů) úspěšně nahráno`)
      await loadDocuments()
    }

    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleDelete(documentId: string) {
    if (!confirm('Opravdu chcete smazat tento dokument?')) return

    const res = await fetch(`/api/upload?id=${documentId}`, { method: 'DELETE' })
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== documentId))
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    handleUpload(e.dataTransfer.files)
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Dokumenty</h1>
        <p className="text-gray-500 text-sm mt-1">
          Nahrajte firemní dokumenty. AI asistent z nich bude odpovídat nováčkům.
        </p>
      </div>

      {/* Upload zone */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center mb-6 hover:border-indigo-400 transition-colors cursor-pointer"
        onClick={() => fileInputRef.current?.click()}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-3">
            <Spinner />
            <p className="text-sm text-gray-600">Nahrávám dokumenty do AI...</p>
          </div>
        ) : (
          <>
            <div className="text-4xl mb-3">📄</div>
            <p className="font-medium text-gray-700">Přetáhněte soubory sem nebo klikněte</p>
            <p className="text-sm text-gray-500 mt-1">PDF, DOCX, TXT, MD — max. 20 MB</p>
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => handleUpload(e.target.files)}
        />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg mb-4">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-3 rounded-lg mb-4">
          {success}
        </div>
      )}

      {/* Document list */}
      <Card>
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">
            Nahrané dokumenty ({documents.length})
          </h2>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : documents.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-gray-500 text-sm">Zatím žádné dokumenty.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {documents.map((doc) => (
              <div key={doc.id} className="px-6 py-4 flex items-center gap-4">
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-xs font-bold text-gray-500 flex-shrink-0">
                  {fileTypeLabel(doc.file_type)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm text-gray-900 truncate">{doc.name}</p>
                  <p className="text-xs text-gray-500">
                    {formatBytes(doc.file_size)} ·{' '}
                    {new Date(doc.created_at).toLocaleDateString('cs-CZ')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-green-600 font-medium">
                    {doc.openai_file_id ? '✓ AI' : '⏳'}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(doc.id)}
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
