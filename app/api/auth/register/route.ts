import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient, createServiceRoleClient } from '@/lib/supabase-server'
import { createVectorStore, createAssistant } from '@/lib/openai'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, password, full_name, organization_name } = body

    if (!email || !password || !full_name || !organization_name) {
      return NextResponse.json(
        { error: 'Vyplňte prosím všechna pole' },
        { status: 400 }
      )
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Heslo musí mít alespoň 8 znaků' },
        { status: 400 }
      )
    }

    const supabase = await createServerSupabaseClient()
    const serviceClient = createServiceRoleClient()

    // Create auth user
    const { data: authData, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
    })

    if (signUpError || !authData.user) {
      return NextResponse.json(
        { error: signUpError?.message ?? 'Registrace se nezdařila' },
        { status: 400 }
      )
    }

    // Create organization with vector store
    let vectorStoreId: string | null = null
    let assistantId: string | null = null

    try {
      vectorStoreId = await createVectorStore(organization_name)
      assistantId = await createAssistant(organization_name, vectorStoreId)
    } catch (openaiError) {
      console.error('Failed to create OpenAI resources:', openaiError)
      // Continue without — will be created on first upload
    }

    const { data: org, error: orgError } = await serviceClient
      .from('organizations')
      .insert({
        name: organization_name,
        openai_vector_store_id: vectorStoreId,
        openai_assistant_id: assistantId,
      })
      .select()
      .single()

    if (orgError || !org) {
      // Rollback auth user
      await serviceClient.auth.admin.deleteUser(authData.user.id)
      return NextResponse.json({ error: 'Nepodařilo se vytvořit organizaci' }, { status: 500 })
    }

    // Create user record
    const { error: userError } = await serviceClient.from('users').insert({
      id: authData.user.id,
      email,
      full_name,
      role: 'hr',
      organization_id: org.id,
    })

    if (userError) {
      await serviceClient.auth.admin.deleteUser(authData.user.id)
      await serviceClient.from('organizations').delete().eq('id', org.id)
      return NextResponse.json({ error: 'Nepodařilo se vytvořit uživatele' }, { status: 500 })
    }

    return NextResponse.json({ success: true, organization: org }, { status: 201 })
  } catch (error) {
    console.error('Registration error:', error)
    return NextResponse.json({ error: 'Registrace se nezdařila' }, { status: 500 })
  }
}
