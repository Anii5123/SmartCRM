-- SmartCRM Phase 2: Private Supabase Storage Bucket & Org-Scoped Policies
-- Run in Supabase SQL Editor before testing file uploads.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'smartcrm-attachments',
  'smartcrm-attachments',
  FALSE,
  10485760, -- 10 MB
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'text/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = FALSE,
    file_size_limit = 10485760;

-- Storage objects policies: first folder segment MUST equal organization_id
DROP POLICY IF EXISTS smartcrm_attachments_select ON storage.objects;
CREATE POLICY smartcrm_attachments_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'smartcrm-attachments'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_org_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS smartcrm_attachments_insert ON storage.objects;
CREATE POLICY smartcrm_attachments_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'smartcrm-attachments'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_org_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS smartcrm_attachments_delete ON storage.objects;
CREATE POLICY smartcrm_attachments_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'smartcrm-attachments'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_org_owner(((storage.foldername(name))[1])::uuid)
  );
