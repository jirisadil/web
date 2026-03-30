import Stripe from 'stripe'
import { Plan } from '@/types'

function getStripeClient(): Stripe {
  return new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: '2026-03-25.dahlia',
  })
}

export const STRIPE_PRICE_IDS: Record<Plan, string> = {
  startup: process.env.STRIPE_PRICE_STARTUP ?? '',
  growth: process.env.STRIPE_PRICE_GROWTH ?? '',
  scale: process.env.STRIPE_PRICE_SCALE ?? '',
}

export const PLAN_FROM_PRICE_ID: Record<string, Plan> = {}

// Populated at runtime to avoid build-time env access
function getPlanFromPriceId(): Record<string, Plan> {
  return {
    [process.env.STRIPE_PRICE_STARTUP ?? '']: 'startup',
    [process.env.STRIPE_PRICE_GROWTH ?? '']: 'growth',
    [process.env.STRIPE_PRICE_SCALE ?? '']: 'scale',
  }
}

export const MAX_EMPLOYEES_BY_PLAN: Record<Plan, number> = {
  startup: 25,
  growth: 100,
  scale: 500,
}

export function lookupPlanFromPriceId(priceId: string): Plan | undefined {
  return getPlanFromPriceId()[priceId]
}

export async function createCustomer(
  email: string,
  organizationName: string
): Promise<string> {
  const stripe = getStripeClient()
  const customer = await stripe.customers.create({
    email,
    name: organizationName,
    metadata: { platform: 'onboardai' },
  })
  return customer.id
}

export async function createCheckoutSession(
  customerId: string,
  priceId: string,
  organizationId: string,
  successUrl: string,
  cancelUrl: string
): Promise<string> {
  const stripe = getStripeClient()
  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    payment_method_types: ['card'],
    line_items: [{ price: priceId, quantity: 1 }],
    mode: 'subscription',
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: { organization_id: organizationId },
    allow_promotion_codes: true,
  })
  return session.url!
}

export async function createBillingPortalSession(
  customerId: string,
  returnUrl: string
): Promise<string> {
  const stripe = getStripeClient()
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  })
  return session.url
}

export function constructWebhookEvent(
  payload: string | Buffer,
  signature: string
): Stripe.Event {
  const stripe = getStripeClient()
  return stripe.webhooks.constructEvent(
    payload,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!
  )
}

export async function retrieveSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
  const stripe = getStripeClient()
  return stripe.subscriptions.retrieve(subscriptionId)
}
