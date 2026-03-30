import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient, createServiceRoleClient } from '@/lib/supabase-server'

// GET: fetch onboarding items (HR or employee via token)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')
    const serviceClient = createServiceRoleClient()

    if (token) {
      // Employee access via token
      const { data: employee, error: empError } = await serviceClient
        .from('employees')
        .select('id, organization_id')
        .eq('access_token', token)
        .single()

      if (empError || !employee) {
        return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
      }

      const { data: items, error } = await serviceClient
        .from('onboarding_items')
        .select('*')
        .eq('organization_id', employee.organization_id)
        .order('sort_order', { ascending: true })

      if (error) {
        return NextResponse.json({ error: 'Failed to fetch items' }, { status: 500 })
      }

      // Fetch employee's progress
      const { data: progress } = await serviceClient
        .from('employee_progress')
        .select('*')
        .eq('employee_id', employee.id)

      const itemsWithProgress = items.map((item) => {
        const completedEntry = progress?.find((p) => p.item_id === item.id)
        return {
          ...item,
          completed: !!completedEntry,
          completed_at: completedEntry?.completed_at ?? null,
        }
      })

      return NextResponse.json({ items: itemsWithProgress })
    }

    // HR access via session
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: userData } = await serviceClient
      .from('users')
      .select('organization_id')
      .eq('id', user.id)
      .single()

    if (!userData) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { data: items, error } = await serviceClient
      .from('onboarding_items')
      .select('*')
      .eq('organization_id', userData.organization_id)
      .order('sort_order', { ascending: true })

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch items' }, { status: 500 })
    }

    return NextResponse.json({ items })
  } catch (error) {
    console.error('Get onboarding items error:', error)
    return NextResponse.json({ error: 'Failed to fetch items' }, { status: 500 })
  }
}

// POST: create onboarding item (HR only)
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { text, description, required, sort_order } = body

    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return NextResponse.json({ error: 'Text is required' }, { status: 400 })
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

    // Get max sort_order if not provided
    let order = sort_order
    if (order === undefined) {
      const { data: maxItem } = await serviceClient
        .from('onboarding_items')
        .select('sort_order')
        .eq('organization_id', userData.organization_id)
        .order('sort_order', { ascending: false })
        .limit(1)
        .single()

      order = (maxItem?.sort_order ?? -1) + 1
    }

    const { data: item, error } = await serviceClient
      .from('onboarding_items')
      .insert({
        text: text.trim(),
        description: description || null,
        required: required !== false,
        sort_order: order,
        organization_id: userData.organization_id,
        created_by: user.id,
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: 'Failed to create item' }, { status: 500 })
    }

    return NextResponse.json({ item }, { status: 201 })
  } catch (error) {
    console.error('Create onboarding item error:', error)
    return NextResponse.json({ error: 'Failed to create item' }, { status: 500 })
  }
}

// PUT: update onboarding item (HR only)
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { id, text, description, required, sort_order } = body

    if (!id) {
      return NextResponse.json({ error: 'Item ID required' }, { status: 400 })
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

    const updates: Record<string, unknown> = {}
    if (text !== undefined) updates.text = text.trim()
    if (description !== undefined) updates.description = description || null
    if (required !== undefined) updates.required = required
    if (sort_order !== undefined) updates.sort_order = sort_order

    const { data: item, error } = await serviceClient
      .from('onboarding_items')
      .update(updates)
      .eq('id', id)
      .eq('organization_id', userData.organization_id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: 'Failed to update item' }, { status: 500 })
    }

    return NextResponse.json({ item })
  } catch (error) {
    console.error('Update onboarding item error:', error)
    return NextResponse.json({ error: 'Failed to update item' }, { status: 500 })
  }
}

// DELETE: remove onboarding item (HR only)
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const itemId = searchParams.get('id')

    if (!itemId) {
      return NextResponse.json({ error: 'Item ID required' }, { status: 400 })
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

    const { error } = await serviceClient
      .from('onboarding_items')
      .delete()
      .eq('id', itemId)
      .eq('organization_id', userData.organization_id)

    if (error) {
      return NextResponse.json({ error: 'Failed to delete item' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete onboarding item error:', error)
    return NextResponse.json({ error: 'Failed to delete item' }, { status: 500 })
  }
}
