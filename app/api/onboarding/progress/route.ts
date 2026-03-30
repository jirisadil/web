import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase-server'
import { sendOnboardingCompletedNotification } from '@/lib/email'

// POST: mark item as complete (employee via token)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { token, item_id } = body

    if (!token || !item_id) {
      return NextResponse.json({ error: 'Token and item_id required' }, { status: 400 })
    }

    const serviceClient = createServiceRoleClient()

    const { data: employee, error: empError } = await serviceClient
      .from('employees')
      .select('id, organization_id, full_name')
      .eq('access_token', token)
      .single()

    if (empError || !employee) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    // Verify item belongs to employee's org
    const { data: item } = await serviceClient
      .from('onboarding_items')
      .select('id')
      .eq('id', item_id)
      .eq('organization_id', employee.organization_id)
      .single()

    if (!item) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 })
    }

    // Upsert progress
    const { error } = await serviceClient
      .from('employee_progress')
      .upsert(
        { employee_id: employee.id, item_id, completed_at: new Date().toISOString() },
        { onConflict: 'employee_id,item_id' }
      )

    if (error) {
      return NextResponse.json({ error: 'Failed to save progress' }, { status: 500 })
    }

    // Update last active
    await serviceClient
      .from('employees')
      .update({ last_active_at: new Date().toISOString() })
      .eq('id', employee.id)

    // Check if all items are completed
    const { data: allItems } = await serviceClient
      .from('onboarding_items')
      .select('id')
      .eq('organization_id', employee.organization_id)

    const { data: progress } = await serviceClient
      .from('employee_progress')
      .select('item_id')
      .eq('employee_id', employee.id)

    const totalItems = allItems?.length ?? 0
    const completedItems = progress?.length ?? 0

    if (totalItems > 0 && completedItems >= totalItems) {
      // All done — notify HR
      try {
        const { data: org } = await serviceClient
          .from('organizations')
          .select('name')
          .eq('id', employee.organization_id)
          .single()

        const { data: hrUsers } = await serviceClient
          .from('users')
          .select('email, full_name')
          .eq('organization_id', employee.organization_id)

        for (const hr of hrUsers ?? []) {
          await sendOnboardingCompletedNotification({
            hrEmail: hr.email,
            hrName: hr.full_name,
            employeeName: employee.full_name,
            organizationName: org?.name ?? '',
          })
        }
      } catch (emailError) {
        console.error('Failed to send completion notification:', emailError)
      }
    }

    return NextResponse.json({ success: true, completed_items: completedItems, total_items: totalItems })
  } catch (error) {
    console.error('Progress update error:', error)
    return NextResponse.json({ error: 'Failed to update progress' }, { status: 500 })
  }
}

// DELETE: unmark item (employee via token)
export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json()
    const { token, item_id } = body

    if (!token || !item_id) {
      return NextResponse.json({ error: 'Token and item_id required' }, { status: 400 })
    }

    const serviceClient = createServiceRoleClient()

    const { data: employee, error: empError } = await serviceClient
      .from('employees')
      .select('id, organization_id')
      .eq('access_token', token)
      .single()

    if (empError || !employee) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    await serviceClient
      .from('employee_progress')
      .delete()
      .eq('employee_id', employee.id)
      .eq('item_id', item_id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Progress delete error:', error)
    return NextResponse.json({ error: 'Failed to update progress' }, { status: 500 })
  }
}
