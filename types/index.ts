export type Plan = 'startup' | 'growth' | 'scale'
export type UserRole = 'hr' | 'admin'
export type MessageRole = 'user' | 'assistant'

export interface Organization {
  id: string
  name: string
  plan: Plan
  openai_vector_store_id: string | null
  openai_assistant_id: string | null
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  max_employees: number
  created_at: string
  updated_at: string
}

export interface User {
  id: string
  email: string
  full_name: string
  role: UserRole
  organization_id: string
  created_at: string
  updated_at: string
}

export interface Document {
  id: string
  name: string
  file_type: string
  file_size: number
  openai_file_id: string | null
  storage_path: string | null
  organization_id: string
  uploaded_by: string
  created_at: string
}

export interface Employee {
  id: string
  email: string
  full_name: string
  role_title: string | null
  start_date: string | null
  organization_id: string
  invited_by: string
  access_token: string
  last_active_at: string | null
  created_at: string
  updated_at: string
}

export interface OnboardingItem {
  id: string
  text: string
  description: string | null
  required: boolean
  sort_order: number
  organization_id: string
  created_by: string
  created_at: string
  updated_at: string
}

export interface EmployeeProgress {
  id: string
  employee_id: string
  item_id: string
  completed_at: string
}

export interface ChatMessage {
  id: string
  employee_id: string
  role: MessageRole
  content: string
  openai_thread_id: string | null
  created_at: string
}

export interface Subscription {
  id: string
  organization_id: string
  stripe_subscription_id: string
  stripe_price_id: string
  status: string
  current_period_start: string | null
  current_period_end: string | null
  cancel_at_period_end: boolean
  created_at: string
  updated_at: string
}

export interface EmployeeThread {
  id: string
  employee_id: string
  openai_thread_id: string
  created_at: string
}

// Extended types with joins
export interface EmployeeWithProgress extends Employee {
  progress: EmployeeProgress[]
  total_items: number
  completed_items: number
}

export interface OnboardingItemWithProgress extends OnboardingItem {
  completed: boolean
  completed_at: string | null
}

// Plan limits
export const PLAN_LIMITS: Record<Plan, number> = {
  startup: 25,
  growth: 100,
  scale: 500,
}

export const PLAN_PRICES: Record<Plan, number> = {
  startup: 1490,
  growth: 2990,
  scale: 5990,
}
