import { NextResponse } from "next/server";

export async function GET() {
  const checks = {
    supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    supabasePublishableKey: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
    supabaseServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    databaseUrl: Boolean(process.env.DATABASE_URL),
    smtpConfigured: Boolean(
      process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    ),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  };

  return NextResponse.json({
    status: "ok",
    phase: "Phase 0 - Foundation",
    timestamp: new Date().toISOString(),
    checks,
  });
}
