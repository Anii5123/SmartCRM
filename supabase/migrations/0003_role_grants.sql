-- SmartCRM Phase 1: Explicit Schema, Table, Sequence & Function Grants
-- Ensures service_role (server-only admin) and authenticated (RLS-guarded)
-- have predictable privileges regardless of project default privilege settings.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION
  public.is_org_member(UUID),
  public.get_org_role(UUID),
  public.get_org_team(UUID, UUID),
  public.is_org_owner(UUID),
  public.is_org_manager_or_owner(UUID),
  public.can_access_org_record(UUID, UUID),
  public.create_organization_with_owner(TEXT, TEXT, TEXT)
TO authenticated;
