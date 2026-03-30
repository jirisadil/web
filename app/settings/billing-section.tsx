'use client'

import { useState } from 'react'
import { Button, Card } from '@/components/ui-primitives'
import { Plan, PLAN_PRICES, PLAN_LIMITS } from '@/types'

interface Props {
  currentPlan: string
  hasSubscription: boolean
  hasCustomer: boolean
}

const plans: Plan[] = ['startup', 'growth', 'scale']
const planNames: Record<Plan, string> = {
  startup: 'Startup',
  growth: 'Growth',
  scale: 'Scale',
}

export default function BillingSection({ currentPlan, hasSubscription, hasCustomer }: Props) {
  const [loading, setLoading] = useState<Plan | null>(null)
  const [portalLoading, setPortalLoading] = useState(false)

  async function handleSubscribe(plan: Plan) {
    setLoading(plan)
    const res = await fetch('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan }),
    })
    const data = await res.json()
    if (data.url) {
      window.location.href = data.url
    }
    setLoading(null)
  }

  async function handlePortal() {
    setPortalLoading(true)
    const res = await fetch('/api/stripe/portal', { method: 'POST' })
    const data = await res.json()
    if (data.url) {
      window.location.href = data.url
    }
    setPortalLoading(false)
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-gray-900">Fakturace</h2>
        {hasCustomer && hasSubscription && (
          <Button variant="secondary" size="sm" onClick={handlePortal} loading={portalLoading}>
            Spravovat předplatné
          </Button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-4">
        {plans.map((plan) => {
          const isCurrent = plan === currentPlan
          return (
            <div
              key={plan}
              className={`border rounded-xl p-4 ${
                isCurrent ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200'
              }`}
            >
              <h3 className="font-semibold text-gray-900">{planNames[plan]}</h3>
              <div className="text-2xl font-bold text-gray-900 my-1">
                {PLAN_PRICES[plan].toLocaleString('cs-CZ')}
                <span className="text-sm font-normal text-gray-500"> Kč/m</span>
              </div>
              <p className="text-xs text-gray-500 mb-3">
                až {PLAN_LIMITS[plan]} zaměstnanců
              </p>
              {isCurrent ? (
                <div className="text-xs font-medium text-indigo-600">Váš aktuální plán</div>
              ) : (
                <Button
                  size="sm"
                  variant={isCurrent ? 'secondary' : 'primary'}
                  className="w-full"
                  onClick={() => handleSubscribe(plan)}
                  loading={loading === plan}
                  disabled={isCurrent}
                >
                  {plan === 'startup' && currentPlan !== 'startup'
                    ? 'Downgrade'
                    : 'Upgradovat'}
                </Button>
              )}
            </div>
          )
        })}
      </div>

      <p className="text-xs text-gray-500 mt-4">
        Všechny ceny jsou bez DPH. Platba kartou přes Stripe.
        Jednorázový setup fee se fakturuje samostatně.
      </p>
    </Card>
  )
}
