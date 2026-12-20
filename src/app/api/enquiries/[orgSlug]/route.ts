import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeIndianPhone } from "@/lib/format";
import { pickNextAssignee } from "@/lib/leads/assignment";
import { deriveInitialLeadScore } from "@/lib/leads/constants";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

const enquirySchema = z.object({
  name: z.string().trim().min(2, "Full name is required.").max(150),
  phone: z.string().trim().min(8, "Valid phone number is required.").max(20),
  email: z.string().trim().email("Invalid email.").optional().or(z.literal("")),
  budgetInr: z.coerce.number().nonnegative().optional(),
  preferredLocation: z.string().trim().max(150).optional(),
  requirement: z.string().trim().max(255).optional(),
  consentGiven: z.literal(true, {
    errorMap: () => ({
      message: "Consent is required under the DPDP Act to submit an enquiry.",
    }),
  }),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ orgSlug: string }> }
) {
  const { orgSlug } = await context.params;
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";
  const rl = checkRateLimit(`enquiry:${orgSlug}:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many enquiry submissions. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSec) },
      }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = enquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: org, error: orgErr } = await admin
    .from("organizations")
    .select("id, name")
    .eq("slug", orgSlug.toLowerCase())
    .single();

  if (orgErr || !org) {
    return NextResponse.json(
      { error: "Organization enquiry endpoint not found." },
      { status: 404 }
    );
  }

  const normalizedPhone = normalizeIndianPhone(parsed.data.phone);
  if (normalizedPhone.length < 10) {
    return NextResponse.json(
      { error: "Please provide a valid 10-digit phone number." },
      { status: 400 }
    );
  }

  const email = parsed.data.email?.trim().toLowerCase() || null;

  // Duplicate detection by normalized phone or email
  const { data: existingPhone } = await admin
    .from("leads")
    .select("id, assigned_to")
    .eq("organization_id", org.id)
    .eq("normalized_phone", normalizedPhone)
    .limit(1)
    .maybeSingle();

  let existingLead = existingPhone;
  if (!existingLead && email) {
    const { data: existingEmail } = await admin
      .from("leads")
      .select("id, assigned_to")
      .eq("organization_id", org.id)
      .ilike("email", email)
      .limit(1)
      .maybeSingle();
    existingLead = existingEmail;
  }

  if (existingLead) {
    await admin.from("activities").insert({
      organization_id: org.id,
      lead_id: existingLead.id,
      activity_type: "system",
      direction: "inbound",
      summary: `Repeat website enquiry received (${parsed.data.requirement || "General enquiry"})`,
    });

    return NextResponse.json({
      status: "duplicate_merged",
      leadId: existingLead.id,
      message: "Thank you! Our team already has your enquiry and will follow up shortly.",
    });
  }

  const assigneeId = await pickNextAssignee(org.id as string);
  const scoreInfo = deriveInitialLeadScore({
    budgetInr: parsed.data.budgetInr,
    priority: "medium",
    preferredLocation: parsed.data.preferredLocation,
  });

  const { data: lead, error: insertErr } = await admin
    .from("leads")
    .insert({
      organization_id: org.id,
      name: parsed.data.name,
      phone: parsed.data.phone,
      normalized_phone: normalizedPhone,
      email,
      source: "website",
      stage: "new",
      priority: scoreInfo.score >= 70 ? "high" : "medium",
      assigned_to: assigneeId,
      budget_inr: parsed.data.budgetInr ?? null,
      preferred_location: parsed.data.preferredLocation || null,
      requirement: parsed.data.requirement || null,
      score: scoreInfo.score,
      score_breakdown: scoreInfo.breakdown,
      consent_given: true,
      consent_timestamp: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (insertErr || !lead) {
    return NextResponse.json(
      { error: insertErr?.message ?? "Could not record enquiry." },
      { status: 500 }
    );
  }

  await admin.from("activities").insert({
    organization_id: org.id,
    lead_id: lead.id,
    activity_type: "system",
    direction: "inbound",
    summary: `Website enquiry submitted (DPDP consent recorded).`,
  });

  if (assigneeId) {
    await admin.from("notifications").insert({
      organization_id: org.id,
      user_id: assigneeId,
      type: "lead.assigned",
      title: `New Website Enquiry: ${parsed.data.name}`,
      body: `${parsed.data.requirement || "Property enquiry"} · ${parsed.data.preferredLocation || ""}`.trim(),
      link: `/leads/${lead.id}`,
    });
  }

  return NextResponse.json(
    {
      status: "created",
      leadId: lead.id,
      message: "Enquiry submitted! A representative will contact you shortly.",
    },
    { status: 201 }
  );
}
