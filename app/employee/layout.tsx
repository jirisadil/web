import { Suspense } from 'react'
import { Spinner } from '@/components/ui-primitives'

export default function EmployeeLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Spinner />
        </div>
      }
    >
      {children}
    </Suspense>
  )
}
