import { notFound } from "next/navigation";
import { PublicEnquiryForm } from "@/components/leads/public-enquiry-form";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function PublicEnquiryPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const admin = createAdminClient();

  const { data: org } = await admin
    .from("organizations")
    .select("name, slug")
    .eq("slug", orgSlug.toLowerCase())
    .single();

  if (!org) {
    notFound();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <PublicEnquiryForm orgSlug={org.slug as string} orgName={org.name as string} />
    </div>
  );
}
