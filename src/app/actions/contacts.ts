"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { requireOrgContext } from "@/lib/auth/session";
import { validateAttachmentFile } from "@/lib/leads/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface ContactActionState {
  error?: string;
  success?: string;
}

const BUCKET_NAME = "smartcrm-attachments";

export async function logContactInteractionAction(input: {
  contactId: string;
  activityType: "call" | "whatsapp" | "email" | "meeting" | "note";
  summary: string;
}): Promise<ContactActionState> {
  const ctx = await requireOrgContext();
  const trimmed = input.summary.trim();
  if (trimmed.length < 2) {
    return { error: "Please enter details before saving." };
  }

  const supabase = await createClient();

  if (input.activityType === "note") {
    const { error: noteErr } = await supabase.from("notes").insert({
      organization_id: ctx.organization.id,
      contact_id: input.contactId,
      author_id: ctx.user.id,
      content: trimmed,
    });
    if (noteErr) return { error: noteErr.message };
  }

  const { error } = await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    contact_id: input.contactId,
    user_id: ctx.user.id,
    activity_type: input.activityType,
    direction: "outbound",
    summary: trimmed,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/contacts/${input.contactId}`);
  return { success: "Recorded on customer timeline." };
}

export async function uploadContactAttachmentAction(
  _prev: ContactActionState,
  formData: FormData
): Promise<ContactActionState> {
  const ctx = await requireOrgContext();
  const contactId = formData.get("contactId")?.toString();
  const file = formData.get("file") as File | null;

  if (!contactId || !file) {
    return { error: "Select a file to upload." };
  }

  const check = validateAttachmentFile({
    name: file.name,
    type: file.type,
    size: file.size,
  });
  if (!check.valid) {
    return { error: check.error };
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
  const storagePath = `${ctx.organization.id}/contacts/${contactId}/${crypto.randomUUID()}-${safeName}`;

  const supabase = await createClient();
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return {
      error: `Upload failed: ${uploadErr.message}. Ensure migration 0004_phase2_storage_and_helpers.sql was executed.`,
    };
  }

  const { error: metaErr } = await supabase.from("attachments").insert({
    organization_id: ctx.organization.id,
    contact_id: contactId,
    uploaded_by: ctx.user.id,
    file_name: file.name,
    mime_type: file.type,
    size_bytes: file.size,
    storage_path: storagePath,
  });

  if (metaErr) {
    return { error: metaErr.message };
  }

  revalidatePath(`/contacts/${contactId}`);
  return { success: `Uploaded "${file.name}" securely.` };
}

export async function getAttachmentSignedUrlAction(attachmentId: string): Promise<{
  url?: string;
  error?: string;
}> {
  const ctx = await requireOrgContext();
  const supabase = await createClient();

  const { data: att, error } = await supabase
    .from("attachments")
    .select("storage_path, organization_id")
    .eq("id", attachmentId)
    .eq("organization_id", ctx.organization.id)
    .single();

  if (error || !att) {
    return { error: "Attachment not found or access denied." };
  }

  const admin = createAdminClient();
  const { data: signed, error: signErr } = await admin.storage
    .from(BUCKET_NAME)
    .createSignedUrl(att.storage_path as string, 60);

  if (signErr || !signed?.signedUrl) {
    return { error: signErr?.message ?? "Could not generate download link." };
  }

  return { url: signed.signedUrl };
}
