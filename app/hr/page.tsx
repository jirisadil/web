import { createServerSupabaseClient, createServiceRoleClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Card, Badge, ProgressBar } from '@/components/ui-primitives'
import { EmployeeWithProgress } from '@/types'

export default async function HrDashboardPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const serviceClient = createServiceRoleClient()

  const { data: userData } = await serviceClient
    .from('users')
    .select('organization_id, full_name')
    .eq('id', user.id)
    .single()

  if (!userData) redirect('/login')

  const { data: org } = await serviceClient
    .from('organizations')
    .select('*')
    .eq('id', userData.organization_id)
    .single()

  const { data: employees } = await serviceClient
    .from('employees')
    .select('*')
    .eq('organization_id', userData.organization_id)
    .order('created_at', { ascending: false })

  const { data: items } = await serviceClient
    .from('onboarding_items')
    .select('id')
    .eq('organization_id', userData.organization_id)

  const { data: allProgress } = await serviceClient
    .from('employee_progress')
    .select('*')
    .in('employee_id', (employees ?? []).map((e) => e.id))

  const { data: documents } = await serviceClient
    .from('documents')
    .select('id')
    .eq('organization_id', userData.organization_id)

  const totalItems = items?.length ?? 0

  const employeesWithProgress: EmployeeWithProgress[] = (employees ?? []).map((emp) => {
    const progress = (allProgress ?? []).filter((p) => p.employee_id === emp.id)
    return { ...emp, progress, total_items: totalItems, completed_items: progress.length }
  })

  const now = new Date()
  const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000)

  const inactive = employeesWithProgress.filter((e) => {
    if (!e.last_active_at) return true
    return new Date(e.last_active_at) < threeDaysAgo
  })

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Vítejte, {userData.full_name.split(' ')[0]}
        </h1>
        <p className="text-gray-500 text-sm mt-1">{org?.name}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Nováčků celkem', value: employees?.length ?? 0 },
          {
            label: 'Dokončili onboarding',
            value: employeesWithProgress.filter(
              (e) => e.total_items > 0 && e.completed_items >= e.total_items
            ).length,
          },
          { label: 'Neaktivní (3+ dny)', value: inactive.length },
          { label: 'Dokumentů', value: documents?.length ?? 0 },
        ].map((stat) => (
          <Card key={stat.label} className="p-5">
            <div className="text-3xl font-bold text-gray-900">{stat.value}</div>
            <div className="text-sm text-gray-500 mt-1">{stat.label}</div>
          </Card>
        ))}
      </div>

      {/* Inactive alert */}
      {inactive.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6 flex items-start gap-3">
          <span className="text-yellow-500 text-lg">⚠</span>
          <div>
            <p className="font-medium text-yellow-800 text-sm">
              {inactive.length} nováček/nováčků je neaktivních déle než 3 dny
            </p>
            <Link href="/hr/employees" className="text-yellow-700 text-sm underline">
              Zobrazit detail →
            </Link>
          </div>
        </div>
      )}

      {/* Quick actions */}
      {(documents?.length ?? 0) === 0 && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-5 mb-6">
          <h3 className="font-semibold text-indigo-900 mb-1">Začněte nahráváním dokumentů</h3>
          <p className="text-sm text-indigo-700 mb-3">
            Než pozvete nováčky, nahrajte firemní dokumenty. AI asistent z nich bude odpovídat.
          </p>
          <Link
            href="/hr/documents"
            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            Nahrát dokumenty →
          </Link>
        </div>
      )}

      {/* Recent employees */}
      <Card>
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Nováčci</h2>
          <Link href="/hr/employees" className="text-sm text-indigo-600 hover:underline">
            Zobrazit vše
          </Link>
        </div>
        {employeesWithProgress.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-gray-500 text-sm">Zatím žádní nováčci.</p>
            <Link
              href="/hr/employees"
              className="inline-flex mt-3 text-sm text-indigo-600 font-medium hover:underline"
            >
              Přidat prvního nováčka →
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {employeesWithProgress.slice(0, 5).map((emp) => {
              const isInactive =
                !emp.last_active_at || new Date(emp.last_active_at) < threeDaysAgo
              const isDone =
                emp.total_items > 0 && emp.completed_items >= emp.total_items

              return (
                <div key={emp.id} className="px-6 py-4 flex items-center gap-4">
                  <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-semibold text-sm flex-shrink-0">
                    {emp.full_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-gray-900 truncate">
                        {emp.full_name}
                      </span>
                      {isDone && <Badge variant="green">Dokončeno</Badge>}
                      {!isDone && isInactive && <Badge variant="yellow">Neaktivní</Badge>}
                    </div>
                    <p className="text-xs text-gray-500">{emp.email}</p>
                  </div>
                  <div className="w-36">
                    <ProgressBar value={emp.completed_items} max={emp.total_items} />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
