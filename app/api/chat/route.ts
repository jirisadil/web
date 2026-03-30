import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase-server'
import { createThread, sendMessage } from '@/lib/openai'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { message, token } = body

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    }

    if (!token || typeof token !== 'string') {
      return NextResponse.json({ error: 'Access token is required' }, { status: 401 })
    }

    const serviceClient = createServiceRoleClient()

    // Validate employee token
    const { data: employee, error: employeeError } = await serviceClient
      .from('employees')
      .select('*, organizations(openai_assistant_id, openai_vector_store_id, name)')
      .eq('access_token', token)
      .single()

    if (employeeError || !employee) {
      return NextResponse.json({ error: 'Invalid access token' }, { status: 401 })
    }

    const org = employee.organizations as { openai_assistant_id: string | null; openai_vector_store_id: string | null; name: string }

    if (!org.openai_assistant_id) {
      return NextResponse.json(
        { error: 'AI asistent zatím není nakonfigurován. HR musí nejdříve nahrát dokumenty.' },
        { status: 503 }
      )
    }

    // Get or create thread for this employee
    const { data: existingThread } = await serviceClient
      .from('employee_threads')
      .select('openai_thread_id')
      .eq('employee_id', employee.id)
      .single()

    let threadId: string

    if (existingThread) {
      threadId = existingThread.openai_thread_id
    } else {
      threadId = await createThread()
      await serviceClient.from('employee_threads').insert({
        employee_id: employee.id,
        openai_thread_id: threadId,
      })
    }

    // Save user message
    await serviceClient.from('chat_messages').insert({
      employee_id: employee.id,
      role: 'user',
      content: message.trim(),
      openai_thread_id: threadId,
    })

    // Get AI response
    const response = await sendMessage(threadId, org.openai_assistant_id, message.trim())

    // Save assistant message
    await serviceClient.from('chat_messages').insert({
      employee_id: employee.id,
      role: 'assistant',
      content: response,
      openai_thread_id: threadId,
    })

    // Update last active
    await serviceClient
      .from('employees')
      .update({ last_active_at: new Date().toISOString() })
      .eq('id', employee.id)

    return NextResponse.json({ message: response })
  } catch (error) {
    console.error('Chat error:', error)
    return NextResponse.json({ error: 'Chyba při komunikaci s AI asistentem' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')

    if (!token) {
      return NextResponse.json({ error: 'Access token required' }, { status: 401 })
    }

    const serviceClient = createServiceRoleClient()

    const { data: employee, error: employeeError } = await serviceClient
      .from('employees')
      .select('id')
      .eq('access_token', token)
      .single()

    if (employeeError || !employee) {
      return NextResponse.json({ error: 'Invalid access token' }, { status: 401 })
    }

    const { data: messages, error } = await serviceClient
      .from('chat_messages')
      .select('*')
      .eq('employee_id', employee.id)
      .order('created_at', { ascending: true })

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 })
    }

    return NextResponse.json({ messages })
  } catch (error) {
    console.error('Get messages error:', error)
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 })
  }
}
