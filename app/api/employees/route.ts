import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient, createServiceRoleClient } from '@/lib/supabase-server'
import { sendEmployeeInvitation } from '@/lib/email'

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

    const { data: employees, error } = await serviceClient
      .from('employees')
      .select('*')
      .eq('organization_id', userData.organization_id)
      .order('created_at', { ascending: false })

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch employees' }, { status: 500 })
    }

    // Fetch progress for each employee
    const { data: allProgress } = await serviceClient
      .from('employee_progress')
      .select('*')
      .in('employee_id', employees.map((e) => e.id))

    const { data: allItems } = await serviceClient
      .from('onboarding_items')
      .select('id')
      .eq('organization_id', userData.organization_id)

    const totalItems = allItems?.length ?? 0

    const employeesWithProgress = employees.map((employee) => {
      const progress = allProgress?.filter((p) => p.employee_id === employee.id) ?? []
      return {
        ...employee,
        progress,
        total_items: totalItems,
        completed_items: progress.length,
      }
    })

    return NextResponse.json({ employees: employeesWithProgress })
  } catch (error) {
    console.error('Get employees error:', error)
    return NextResponse.json({ error: 'Failed to fetch employees' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { email, full_name, role_title, start_date } = body

    if (!email || !full_name) {
      return NextResponse.json({ error: 'Email and full name are required' }, { status: 400 })
    }

    const serviceClient = createServiceRoleClient()

    const { data: userData } = await serviceClient
      .from('users')
      .select('organization_id, full_name')
      .eq('id', user.id)
      .single()

    if (!userData) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Check plan limits
    const { data: org } = await serviceClient
      .from('organizations')
      .select('max_employees, name, plan')
      .eq('id', userData.organization_id)
      .single()

    if (!org) {
      return NextResponse.json({ error: 'Organization not found' }, { status: 404 })
    }

    const { count: currentCount } = await serviceClient
      .from('employees')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', userData.organization_id)

    if ((currentCount ?? 0) >= org.max_employees) {
      return NextResponse.json(
        {
          error: `Dosáhli jste limitu ${org.max_employees} nováčků pro plán ${org.plan}. Upgradujte plán pro přidání dalších.`,
          upgrade_required: true,
        },
        { status: 403 }
      )
    }

    // Check for duplicate email in this org
    const { data: existingEmployee } = await serviceClient
      .from('employees')
      .select('id')
      .eq('organization_id', userData.organization_id)
      .eq('email', email)
      .single()

    if (existingEmployee) {
      return NextResponse.json(
        { error: 'Zaměstnanec s tímto emailem již existuje.' },
        { status: 409 }
      )
    }

    const { data: employee, error: insertError } = await serviceClient
      .from('employees')
      .insert({
        email,
        full_name,
        role_title: role_title || null,
        start_date: start_date || null,
        organization_id: userData.organization_id,
        invited_by: user.id,
      })
      .select()
      .single()

    if (insertError || !employee) {
      return NextResponse.json({ error: 'Failed to create employee' }, { status: 500 })
    }

    // Send invitation email
    try {
      await sendEmployeeInvitation({
        employeeEmail: employee.email,
        employeeName: employee.full_name,
        organizationName: org.name,
        accessToken: employee.access_token,
        inviterName: userData.full_name,
      })
    } catch (emailError) {
      console.error('Failed to send invitation email:', emailError)
      // Don't fail the request if email fails
    }

    return NextResponse.json({ employee }, { status: 201 })
  } catch (error) {
    console.error('Create employee error:', error)
    return NextResponse.json({ error: 'Failed to create employee' }, { status: 500 })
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
    const employeeId = searchParams.get('id')

    if (!employeeId) {
      return NextResponse.json({ error: 'Employee ID required' }, { status: 400 })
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
      .from('employees')
      .delete()
      .eq('id', employeeId)
      .eq('organization_id', userData.organization_id)

    if (error) {
      return NextResponse.json({ error: 'Failed to delete employee' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete employee error:', error)
    return NextResponse.json({ error: 'Failed to delete employee' }, { status: 500 })
  }
}
