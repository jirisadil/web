import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient, createServiceRoleClient } from '@/lib/supabase-server'
import { uploadFileToOpenAI, addFileToVectorStore, createVectorStore, createAssistant } from '@/lib/openai'

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
]

const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20 MB

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const serviceClient = createServiceRoleClient()

    // Get user's organization
    const { data: userData, error: userError } = await serviceClient
      .from('users')
      .select('organization_id')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { data: org, error: orgError } = await serviceClient
      .from('organizations')
      .select('*')
      .eq('id', userData.organization_id)
      .single()

    if (orgError || !org) {
      return NextResponse.json({ error: 'Organization not found' }, { status: 404 })
    }

    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Nepodporovaný formát. Povoleny jsou: PDF, DOCX, TXT, MD' },
        { status: 400 }
      )
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'Soubor je příliš velký. Maximum je 20 MB.' },
        { status: 400 }
      )
    }

    const buffer = Buffer.from(await file.arrayBuffer())

    // Create vector store if it doesn't exist
    let vectorStoreId = org.openai_vector_store_id
    let assistantId = org.openai_assistant_id

    if (!vectorStoreId) {
      vectorStoreId = await createVectorStore(org.name)
      assistantId = await createAssistant(org.name, vectorStoreId)

      await serviceClient
        .from('organizations')
        .update({
          openai_vector_store_id: vectorStoreId,
          openai_assistant_id: assistantId,
        })
        .eq('id', org.id)
    }

    // Upload to OpenAI
    const openaiFileId = await uploadFileToOpenAI(buffer, file.name, file.type)
    await addFileToVectorStore(vectorStoreId, openaiFileId)

    // Save document record
    const { data: document, error: docError } = await serviceClient
      .from('documents')
      .insert({
        name: file.name,
        file_type: file.type,
        file_size: file.size,
        openai_file_id: openaiFileId,
        organization_id: org.id,
        uploaded_by: user.id,
      })
      .select()
      .single()

    if (docError) {
      return NextResponse.json({ error: 'Failed to save document record' }, { status: 500 })
    }

    return NextResponse.json({ document })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const serviceClient = createServiceRoleClient()

    const { data: userData } = await serviceClient
      .from('users')
      .select('organization_id')
      .eq('id', user.id)
      .single()

    if (!userData) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { data: documents, error } = await serviceClient
      .from('documents')
      .select('*')
      .eq('organization_id', userData.organization_id)
      .order('created_at', { ascending: false })

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch documents' }, { status: 500 })
    }

    return NextResponse.json({ documents })
  } catch (error) {
    console.error('Get documents error:', error)
    return NextResponse.json({ error: 'Failed to fetch documents' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const documentId = searchParams.get('id')

    if (!documentId) {
      return NextResponse.json({ error: 'Document ID required' }, { status: 400 })
    }

    const serviceClient = createServiceRoleClient()

    const { data: userData } = await serviceClient
      .from('users')
      .select('organization_id')
      .eq('id', user.id)
      .single()

    if (!userData) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { data: document } = await serviceClient
      .from('documents')
      .select('*')
      .eq('id', documentId)
      .eq('organization_id', userData.organization_id)
      .single()

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 })
    }

    // Delete from OpenAI if we have a file ID
    if (document.openai_file_id) {
      const { data: org } = await serviceClient
        .from('organizations')
        .select('openai_vector_store_id')
        .eq('id', userData.organization_id)
        .single()

      if (org?.openai_vector_store_id) {
        const { removeFileFromVectorStore, deleteFileFromOpenAI } = await import('@/lib/openai')
        try {
          await removeFileFromVectorStore(org.openai_vector_store_id, document.openai_file_id)
          await deleteFileFromOpenAI(document.openai_file_id)
        } catch (e) {
          console.error('Failed to delete from OpenAI:', e)
        }
      }
    }

    await serviceClient.from('documents').delete().eq('id', documentId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete document error:', error)
    return NextResponse.json({ error: 'Failed to delete document' }, { status: 500 })
  }
}
