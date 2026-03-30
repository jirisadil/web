import { NextRequest, NextResponse } from 'next/server'
import { constructWebhookEvent, MAX_EMPLOYEES_BY_PLAN, lookupPlanFromPriceId, retrieveSubscription } from '@/lib/stripe'
import { createServiceRoleClient } from '@/lib/supabase-server'
import Stripe from 'stripe'

export async function POST(request: NextRequest) {
  try {
    const payload = await request.text()
    const signature = request.headers.get('stripe-signature')

    if (!signature) {
      return NextResponse.json({ error: 'No signature' }, { status: 400 })
    }

    let event: Stripe.Event

    try {
      event = constructWebhookEvent(payload, signature)
    } catch (err) {
      console.error('Webhook signature verification failed:', err)
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }

    const serviceClient = createServiceRoleClient()

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        const organizationId = session.metadata?.organization_id

        if (!organizationId || !session.subscription) break

        const subscriptionId = session.subscription as string
        const subscription = await retrieveSubscription(subscriptionId)
        const priceId = subscription.items.data[0]?.price.id
        const plan = lookupPlanFromPriceId(priceId)

        if (!plan) break

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const sub = subscription as any
        await serviceClient.from('subscriptions').upsert({
          organization_id: organizationId,
          stripe_subscription_id: subscriptionId,
          stripe_price_id: priceId,
          status: subscription.status,
          current_period_start: sub.current_period_start
            ? new Date(sub.current_period_start * 1000).toISOString()
            : null,
          current_period_end: sub.current_period_end
            ? new Date(sub.current_period_end * 1000).toISOString()
            : null,
          cancel_at_period_end: subscription.cancel_at_period_end,
        }, { onConflict: 'stripe_subscription_id' })

        await serviceClient.from('organizations').update({
          plan,
          max_employees: MAX_EMPLOYEES_BY_PLAN[plan],
          stripe_subscription_id: subscriptionId,
        }).eq('id', organizationId)

        break
      }

      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription
        const priceId = subscription.items.data[0]?.price.id
        const plan = lookupPlanFromPriceId(priceId)

        const { data: existingSub } = await serviceClient
          .from('subscriptions')
          .select('organization_id')
          .eq('stripe_subscription_id', subscription.id)
          .single()

        if (!existingSub) break

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const sub2 = subscription as any
        await serviceClient.from('subscriptions').update({
          stripe_price_id: priceId,
          status: subscription.status,
          current_period_start: sub2.current_period_start
            ? new Date(sub2.current_period_start * 1000).toISOString()
            : null,
          current_period_end: sub2.current_period_end
            ? new Date(sub2.current_period_end * 1000).toISOString()
            : null,
          cancel_at_period_end: subscription.cancel_at_period_end,
        }).eq('stripe_subscription_id', subscription.id)

        if (plan) {
          await serviceClient.from('organizations').update({
            plan,
            max_employees: MAX_EMPLOYEES_BY_PLAN[plan],
          }).eq('id', existingSub.organization_id)
        }

        break
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription

        await serviceClient.from('subscriptions').update({
          status: 'canceled',
        }).eq('stripe_subscription_id', subscription.id)

        break
      }

      default:
        break
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Webhook error:', error)
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
