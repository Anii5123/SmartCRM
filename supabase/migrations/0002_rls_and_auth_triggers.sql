-- SmartCRM Phase 1: Multi-Tenant Row Level Security, Invitations & Auth Sync
-- Run AFTER 0001_initial_schema.sql in Supabase SQL Editor.

-- 1. Organization Invitations Table
CREATE TABLE IF NOT EXISTS public.organization_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(30) NOT NULL CHECK (role IN ('owner', 'sales_manager', 'sales_executive', 'support')),
  team_name VARCHAR(80),
  token VARCHAR(120) UNIQUE NOT NULL,
  invited_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_org_invites_org_email
  ON public.organization_invitations (organization_id, LOWER(email));

-- 2. Auth User Sync Trigger (auth.users -> public.users)
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    LOWER(NEW.email)
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(NULLIF(TRIM(EXCLUDED.full_name), ''), public.users.full_name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- Backfill any existing auth.users rows
INSERT INTO public.users (id, full_name, email)
SELECT
  id,
  COALESCE(NULLIF(TRIM(raw_user_meta_data->>'full_name'), ''), split_part(email, '@', 1)),
  LOWER(email)
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- 3. SECURITY DEFINER Membership & RBAC Helper Functions (prevent RLS recursion)
CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships m
    WHERE m.organization_id = target_org_id
      AND m.user_id = auth.uid()
      AND m.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_org_role(target_org_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.role
  FROM public.memberships m
  WHERE m.organization_id = target_org_id
    AND m.user_id = auth.uid()
    AND m.status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_org_team(target_org_id UUID, target_user_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.team_name
  FROM public.memberships m
  WHERE m.organization_id = target_org_id
    AND m.user_id = target_user_id
    AND m.status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_org_owner(target_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_org_role(target_org_id) = 'owner';
$$;

CREATE OR REPLACE FUNCTION public.is_org_manager_or_owner(target_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_org_role(target_org_id) IN ('owner', 'sales_manager');
$$;

CREATE OR REPLACE FUNCTION public.can_access_org_record(target_org_id UUID, record_assignee_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE public.get_org_role(target_org_id)
    WHEN 'owner' THEN TRUE
    WHEN 'sales_manager' THEN (
      record_assignee_id IS NULL
      OR record_assignee_id = auth.uid()
      OR public.get_org_team(target_org_id, record_assignee_id) IS NOT DISTINCT FROM public.get_org_team(target_org_id, auth.uid())
    )
    WHEN 'sales_executive' THEN record_assignee_id = auth.uid()
    ELSE FALSE
  END;
$$;

-- 4. Atomic Organization + Owner + Default Pipeline Creation RPC
CREATE OR REPLACE FUNCTION public.create_organization_with_owner(
  org_name TEXT,
  org_slug TEXT,
  org_industry TEXT DEFAULT 'real_estate'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_org_id UUID;
  v_pipeline_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.organizations (name, slug, industry)
  VALUES (TRIM(org_name), LOWER(TRIM(org_slug)), COALESCE(NULLIF(TRIM(org_industry), ''), 'real_estate'))
  RETURNING id INTO v_org_id;

  INSERT INTO public.memberships (organization_id, user_id, role, status)
  VALUES (v_org_id, v_user_id, 'owner', 'active');

  INSERT INTO public.pipelines (organization_id, name, is_default)
  VALUES (v_org_id, 'Real Estate Sales Pipeline', TRUE)
  RETURNING id INTO v_pipeline_id;

  INSERT INTO public.pipeline_stages (organization_id, pipeline_id, name, slug, sort_order, default_probability, is_won, is_lost)
  VALUES
    (v_org_id, v_pipeline_id, 'Qualified', 'qualified', 1, 20, FALSE, FALSE),
    (v_org_id, v_pipeline_id, 'Site Visit', 'site_visit', 2, 40, FALSE, FALSE),
    (v_org_id, v_pipeline_id, 'Proposal', 'proposal', 3, 60, FALSE, FALSE),
    (v_org_id, v_pipeline_id, 'Negotiation', 'negotiation', 4, 80, FALSE, FALSE),
    (v_org_id, v_pipeline_id, 'Won', 'won', 5, 100, TRUE, FALSE),
    (v_org_id, v_pipeline_id, 'Lost', 'lost', 6, 0, FALSE, TRUE);

  INSERT INTO public.audit_logs (organization_id, actor_id, action, entity_type, entity_id, new_data)
  VALUES (
    v_org_id,
    v_user_id,
    'organization.created',
    'organization',
    v_org_id,
    jsonb_build_object('name', TRIM(org_name), 'slug', LOWER(TRIM(org_slug)))
  );

  RETURN v_org_id;
END;
$$;

-- 5. Enable Row Level Security on All Tables
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies (Idempotent Drop + Create)
-- Organizations
DROP POLICY IF EXISTS org_select_member ON public.organizations;
CREATE POLICY org_select_member ON public.organizations
  FOR SELECT USING (public.is_org_member(id));

DROP POLICY IF EXISTS org_update_owner ON public.organizations;
CREATE POLICY org_update_owner ON public.organizations
  FOR UPDATE USING (public.is_org_owner(id))
  WITH CHECK (public.is_org_owner(id));

-- Users
DROP POLICY IF EXISTS users_select_shared_org ON public.users;
CREATE POLICY users_select_shared_org ON public.users
  FOR SELECT USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.memberships m1
      JOIN public.memberships m2 ON m1.organization_id = m2.organization_id
      WHERE m1.user_id = auth.uid()
        AND m1.status = 'active'
        AND m2.user_id = public.users.id
    )
  );

DROP POLICY IF EXISTS users_update_self ON public.users;
CREATE POLICY users_update_self ON public.users
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Memberships
DROP POLICY IF EXISTS memberships_select_org ON public.memberships;
CREATE POLICY memberships_select_org ON public.memberships
  FOR SELECT USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS memberships_manage_owner ON public.memberships;
CREATE POLICY memberships_manage_owner ON public.memberships
  FOR ALL USING (public.is_org_owner(organization_id))
  WITH CHECK (public.is_org_owner(organization_id));

-- Organization Invitations
DROP POLICY IF EXISTS invites_manage_owner ON public.organization_invitations;
CREATE POLICY invites_manage_owner ON public.organization_invitations
  FOR ALL USING (public.is_org_owner(organization_id))
  WITH CHECK (public.is_org_owner(organization_id));

-- Products, Pipelines, Pipeline Stages
DROP POLICY IF EXISTS products_select_org ON public.products;
CREATE POLICY products_select_org ON public.products
  FOR SELECT USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS products_manage_mgr ON public.products;
CREATE POLICY products_manage_mgr ON public.products
  FOR ALL USING (public.is_org_manager_or_owner(organization_id))
  WITH CHECK (public.is_org_manager_or_owner(organization_id));

DROP POLICY IF EXISTS pipelines_select_org ON public.pipelines;
CREATE POLICY pipelines_select_org ON public.pipelines
  FOR SELECT USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS pipelines_manage_owner ON public.pipelines;
CREATE POLICY pipelines_manage_owner ON public.pipelines
  FOR ALL USING (public.is_org_owner(organization_id))
  WITH CHECK (public.is_org_owner(organization_id));

DROP POLICY IF EXISTS stages_select_org ON public.pipeline_stages;
CREATE POLICY stages_select_org ON public.pipeline_stages
  FOR SELECT USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS stages_manage_owner ON public.pipeline_stages;
CREATE POLICY stages_manage_owner ON public.pipeline_stages
  FOR ALL USING (public.is_org_owner(organization_id))
  WITH CHECK (public.is_org_owner(organization_id));

-- Leads (RBAC-scoped)
DROP POLICY IF EXISTS leads_select_rbac ON public.leads;
CREATE POLICY leads_select_rbac ON public.leads
  FOR SELECT USING (public.can_access_org_record(organization_id, assigned_to));

DROP POLICY IF EXISTS leads_insert_sales ON public.leads;
CREATE POLICY leads_insert_sales ON public.leads
  FOR INSERT WITH CHECK (
    public.get_org_role(organization_id) IN ('owner', 'sales_manager', 'sales_executive')
  );

DROP POLICY IF EXISTS leads_update_rbac ON public.leads;
CREATE POLICY leads_update_rbac ON public.leads
  FOR UPDATE USING (public.can_access_org_record(organization_id, assigned_to))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS leads_delete_owner ON public.leads;
CREATE POLICY leads_delete_owner ON public.leads
  FOR DELETE USING (public.is_org_owner(organization_id));

-- Companies & Contacts (Support can view customer history, not revenue deals)
DROP POLICY IF EXISTS companies_select_org ON public.companies;
CREATE POLICY companies_select_org ON public.companies
  FOR SELECT USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS companies_write_sales ON public.companies;
CREATE POLICY companies_write_sales ON public.companies
  FOR ALL USING (public.get_org_role(organization_id) IN ('owner', 'sales_manager', 'sales_executive'))
  WITH CHECK (public.get_org_role(organization_id) IN ('owner', 'sales_manager', 'sales_executive'));

DROP POLICY IF EXISTS contacts_select_rbac ON public.contacts;
CREATE POLICY contacts_select_rbac ON public.contacts
  FOR SELECT USING (
    public.get_org_role(organization_id) = 'support'
    OR public.can_access_org_record(organization_id, assigned_to)
  );

DROP POLICY IF EXISTS contacts_write_sales ON public.contacts;
CREATE POLICY contacts_write_sales ON public.contacts
  FOR ALL USING (public.get_org_role(organization_id) IN ('owner', 'sales_manager', 'sales_executive'))
  WITH CHECK (public.get_org_role(organization_id) IN ('owner', 'sales_manager', 'sales_executive'));

-- Deals (Support explicitly excluded from revenue deals)
DROP POLICY IF EXISTS deals_select_rbac ON public.deals;
CREATE POLICY deals_select_rbac ON public.deals
  FOR SELECT USING (public.can_access_org_record(organization_id, assigned_to));

DROP POLICY IF EXISTS deals_insert_sales ON public.deals;
CREATE POLICY deals_insert_sales ON public.deals
  FOR INSERT WITH CHECK (
    public.get_org_role(organization_id) IN ('owner', 'sales_manager', 'sales_executive')
  );

DROP POLICY IF EXISTS deals_update_rbac ON public.deals;
CREATE POLICY deals_update_rbac ON public.deals
  FOR UPDATE USING (public.can_access_org_record(organization_id, assigned_to))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS deals_delete_owner ON public.deals;
CREATE POLICY deals_delete_owner ON public.deals
  FOR DELETE USING (public.is_org_owner(organization_id));

-- Tasks
DROP POLICY IF EXISTS tasks_select_rbac ON public.tasks;
CREATE POLICY tasks_select_rbac ON public.tasks
  FOR SELECT USING (
    public.is_org_manager_or_owner(organization_id)
    OR assignee_id = auth.uid()
  );

DROP POLICY IF EXISTS tasks_write_org ON public.tasks;
CREATE POLICY tasks_write_org ON public.tasks
  FOR ALL USING (
    public.is_org_manager_or_owner(organization_id)
    OR assignee_id = auth.uid()
  )
  WITH CHECK (public.is_org_member(organization_id));

-- Activities, Notes, Attachments
DROP POLICY IF EXISTS activities_org ON public.activities;
CREATE POLICY activities_org ON public.activities
  FOR ALL USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS notes_org ON public.notes;
CREATE POLICY notes_org ON public.notes
  FOR ALL USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS attachments_org ON public.attachments;
CREATE POLICY attachments_org ON public.attachments
  FOR ALL USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

-- Notifications (strictly user's own within active org)
DROP POLICY IF EXISTS notifications_self ON public.notifications;
CREATE POLICY notifications_self ON public.notifications
  FOR ALL USING (user_id = auth.uid() AND public.is_org_member(organization_id))
  WITH CHECK (user_id = auth.uid() AND public.is_org_member(organization_id));

-- Audit Logs (Owners can read; members can append; immutable)
DROP POLICY IF EXISTS audit_logs_select_owner ON public.audit_logs;
CREATE POLICY audit_logs_select_owner ON public.audit_logs
  FOR SELECT USING (public.is_org_owner(organization_id));

DROP POLICY IF EXISTS audit_logs_insert_member ON public.audit_logs;
CREATE POLICY audit_logs_insert_member ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));
