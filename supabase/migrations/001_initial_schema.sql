-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================================
-- ORGANIZATIONS
-- ============================================================
create table organizations (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  plan text not null default 'startup' check (plan in ('startup', 'growth', 'scale')),
  openai_vector_store_id text,
  openai_assistant_id text,
  stripe_customer_id text,
  stripe_subscription_id text,
  max_employees integer not null default 25,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- USERS (HR staff)
-- ============================================================
create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null default 'hr' check (role in ('hr', 'admin')),
  organization_id uuid not null references organizations(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- DOCUMENTS
-- ============================================================
create table documents (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  file_type text not null,
  file_size integer not null,
  openai_file_id text,
  storage_path text,
  organization_id uuid not null references organizations(id) on delete cascade,
  uploaded_by uuid not null references users(id),
  created_at timestamptz not null default now()
);

-- ============================================================
-- EMPLOYEES (nováčci)
-- ============================================================
create table employees (
  id uuid primary key default uuid_generate_v4(),
  email text not null,
  full_name text not null,
  role_title text,
  start_date date,
  organization_id uuid not null references organizations(id) on delete cascade,
  invited_by uuid not null references users(id),
  access_token text not null unique default encode(gen_random_bytes(32), 'hex'),
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- ONBOARDING ITEMS (checklist)
-- ============================================================
create table onboarding_items (
  id uuid primary key default uuid_generate_v4(),
  text text not null,
  description text,
  required boolean not null default true,
  sort_order integer not null default 0,
  organization_id uuid not null references organizations(id) on delete cascade,
  created_by uuid not null references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- EMPLOYEE PROGRESS
-- ============================================================
create table employee_progress (
  id uuid primary key default uuid_generate_v4(),
  employee_id uuid not null references employees(id) on delete cascade,
  item_id uuid not null references onboarding_items(id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique(employee_id, item_id)
);

-- ============================================================
-- CHAT MESSAGES
-- ============================================================
create table chat_messages (
  id uuid primary key default uuid_generate_v4(),
  employee_id uuid not null references employees(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  openai_thread_id text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- SUBSCRIPTIONS
-- ============================================================
create table subscriptions (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references organizations(id) on delete cascade,
  stripe_subscription_id text not null unique,
  stripe_price_id text not null,
  status text not null,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- OPENAI THREADS (per employee)
-- ============================================================
create table employee_threads (
  id uuid primary key default uuid_generate_v4(),
  employee_id uuid not null references employees(id) on delete cascade unique,
  openai_thread_id text not null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- UPDATED_AT triggers
-- ============================================================
create or replace function handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger organizations_updated_at before update on organizations
  for each row execute procedure handle_updated_at();

create trigger users_updated_at before update on users
  for each row execute procedure handle_updated_at();

create trigger employees_updated_at before update on employees
  for each row execute procedure handle_updated_at();

create trigger onboarding_items_updated_at before update on onboarding_items
  for each row execute procedure handle_updated_at();

create trigger subscriptions_updated_at before update on subscriptions
  for each row execute procedure handle_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

alter table organizations enable row level security;
alter table users enable row level security;
alter table documents enable row level security;
alter table employees enable row level security;
alter table onboarding_items enable row level security;
alter table employee_progress enable row level security;
alter table chat_messages enable row level security;
alter table subscriptions enable row level security;
alter table employee_threads enable row level security;

-- Helper function to get user's organization_id
create or replace function get_user_organization_id()
returns uuid as $$
  select organization_id from users where id = auth.uid();
$$ language sql security definer stable;

-- Organizations: HR can see their own org only
create policy "users see own org" on organizations
  for select using (id = get_user_organization_id());

create policy "users update own org" on organizations
  for update using (id = get_user_organization_id());

-- Users: see only users in same org
create policy "users see same org users" on users
  for select using (organization_id = get_user_organization_id());

create policy "users insert own record" on users
  for insert with check (id = auth.uid());

create policy "users update own record" on users
  for update using (id = auth.uid());

-- Documents: HR sees own org documents
create policy "hr sees own org documents" on documents
  for select using (organization_id = get_user_organization_id());

create policy "hr inserts documents" on documents
  for insert with check (
    organization_id = get_user_organization_id()
    and uploaded_by = auth.uid()
  );

create policy "hr deletes own org documents" on documents
  for delete using (organization_id = get_user_organization_id());

-- Employees: HR sees own org employees
create policy "hr sees own org employees" on employees
  for select using (organization_id = get_user_organization_id());

create policy "hr inserts employees" on employees
  for insert with check (
    organization_id = get_user_organization_id()
    and invited_by = auth.uid()
  );

create policy "hr updates own org employees" on employees
  for update using (organization_id = get_user_organization_id());

create policy "hr deletes own org employees" on employees
  for delete using (organization_id = get_user_organization_id());

-- Onboarding items: HR manages own org items
create policy "hr sees own org items" on onboarding_items
  for select using (organization_id = get_user_organization_id());

create policy "hr inserts items" on onboarding_items
  for insert with check (
    organization_id = get_user_organization_id()
    and created_by = auth.uid()
  );

create policy "hr updates own org items" on onboarding_items
  for update using (organization_id = get_user_organization_id());

create policy "hr deletes own org items" on onboarding_items
  for delete using (organization_id = get_user_organization_id());

-- Employee progress: HR sees own org progress
create policy "hr sees own org progress" on employee_progress
  for select using (
    employee_id in (
      select id from employees where organization_id = get_user_organization_id()
    )
  );

-- Chat messages: HR sees own org messages
create policy "hr sees own org messages" on chat_messages
  for select using (
    employee_id in (
      select id from employees where organization_id = get_user_organization_id()
    )
  );

-- Subscriptions: HR sees own org subscriptions
create policy "hr sees own org subscriptions" on subscriptions
  for select using (organization_id = get_user_organization_id());

-- Employee threads: HR sees own org threads
create policy "hr sees own org threads" on employee_threads
  for select using (
    employee_id in (
      select id from employees where organization_id = get_user_organization_id()
    )
  );

-- ============================================================
-- SERVICE ROLE POLICIES (for API routes using service role key)
-- These allow server-side operations bypassing RLS
-- ============================================================
-- Note: service role key bypasses RLS automatically in Supabase

-- ============================================================
-- INDEXES
-- ============================================================
create index employees_organization_id_idx on employees(organization_id);
create index employees_access_token_idx on employees(access_token);
create index documents_organization_id_idx on documents(organization_id);
create index onboarding_items_organization_id_idx on onboarding_items(organization_id);
create index onboarding_items_sort_order_idx on onboarding_items(organization_id, sort_order);
create index employee_progress_employee_id_idx on employee_progress(employee_id);
create index chat_messages_employee_id_idx on chat_messages(employee_id);
create index employee_threads_employee_id_idx on employee_threads(employee_id);
