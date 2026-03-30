export const dynamic = 'force-dynamic'

import { createServerSupabaseClient, createServiceRoleClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { Card, Badge } from '@/components/ui-primitives'
import HrNav from '@/components/hr-nav'
import BillingSection from './billing-section'

const planNames: Record<string, string> = {
  startup: 'Startup',
  growth: 'Growth',
  scale: 'Scale',
}

export default async function SettingsPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const serviceClient = createServiceRoleClient()

  const { data: userData } = await serviceClient
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!userData) redirect('/login')

  const { data: org } = await serviceClient
    .from('organizations')
    .select('*')
    .eq('id', userData.organization_id)
    .single()

  const { data: subscription } = await serviceClient
    .from('subscriptions')
    .select('*')
    .eq('organization_id', userData.organization_id)
    .eq('status', 'active')
    .single()

  const { count: employeeCount } = await serviceClient
    .from('employees')
    .select('*', { count: 'exact', head: true })
    .eq('organization_id', userData.organization_id)

  return (
    <div className="flex min-h-screen bg-gray-50">
      <HrNav />
      <div className="flex-1 p-8 max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Nastavení</h1>
        </div>

        {/* Organization info */}
        <Card className="p-6 mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">Organizace</h2>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Název firmy</span>
              <span className="text-sm font-medium">{org?.name}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Plán</span>
              <Badge variant="indigo">{planNames[org?.plan ?? 'startup']}</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Nováčci</span>
              <span className="text-sm font-medium">
                {employeeCount ?? 0} / {org?.max_employees}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">AI Vector Store</span>
              <Badge variant={org?.openai_vector_store_id ? 'green' : 'gray'}>
                {org?.openai_vector_store_id ? 'Aktivní' : 'Čeká na dokumenty'}
              </Badge>
            </div>
          </div>
        </Card>

        {/* Account info */}
        <Card className="p-6 mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">Účet</h2>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Jméno</span>
              <span className="text-sm font-medium">{userData.full_name}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Email</span>
              <span className="text-sm font-medium">{userData.email}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Role</span>
              <Badge variant="gray">{userData.role === 'admin' ? 'Admin' : 'HR'}</Badge>
            </div>
          </div>
        </Card>

        {/* Billing */}
        <BillingSection
          currentPlan={org?.plan ?? 'startup'}
          hasSubscription={!!subscription}
          hasCustomer={!!org?.stripe_customer_id}
        />
      </div>
    </div>
  )
}
