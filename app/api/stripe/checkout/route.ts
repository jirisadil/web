import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient, createServiceRoleClient } from '@/lib/supabase-server'
import { createCustomer, createCheckoutSession, STRIPE_PRICE_IDS } from '@/lib/stripe'
import { Plan } from '@/types'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { plan } = body

    if (!plan || !['startup', 'growth', 'scale'].includes(plan)) {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 })
    }

    const serviceClient = createServiceRoleClient()

    const { data: userData } = await serviceClient
      .from('users')
      .select('organization_id, email')
      .eq('id', user.id)
      .single()

    if (!userData) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { data: org } = await serviceClient
      .from('organizations')
      .select('*')
      .eq('id', userData.organization_id)
      .single()

    if (!org) {
      return NextResponse.json({ error: 'Organization not found' }, { status: 404 })
    }

    let customerId = org.stripe_customer_id

    if (!customerId) {
      customerId = await createCustomer(userData.email, org.name)
      await serviceClient
        .from('organizations')
        .update({ stripe_customer_id: customerId })
        .eq('id', org.id)
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL!
    const checkoutUrl = await createCheckoutSession(
      customerId,
      STRIPE_PRICE_IDS[plan as Plan],
      org.id,
      `${appUrl}/settings?success=true`,
      `${appUrl}/settings?canceled=true`
    )

    return NextResponse.json({ url: checkoutUrl })
  } catch (error) {
    console.error('Checkout error:', error)
    return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 })
  }
}
