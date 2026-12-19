import { z } from "zod";

const publicEnvSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(10).optional(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(10).optional(),
    NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  })
  .refine(
    (val) =>
      Boolean(
        val.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          val.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ),
    {
      message:
        "Either NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY is required.",
    }
  );

const serverEnvSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(10).optional(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(10).optional(),
    NEXT_PUBLIC_APP_URL: z.string().url().optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(10).optional(),
    DATABASE_URL: z.string().optional(),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.string().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().default("gemini-flash-latest"),
    CRON_SECRET: z.string().optional(),
  })
  .refine(
    (val) =>
      Boolean(
        val.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          val.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ),
    {
      message:
        "Either NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY is required.",
    }
  );

export function getPublicEnv() {
  const parsed = publicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });

  return {
    NEXT_PUBLIC_SUPABASE_URL: parsed.NEXT_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: (parsed.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    NEXT_PUBLIC_APP_URL: parsed.NEXT_PUBLIC_APP_URL,
  };
}

export function getServerEnv() {
  const parsed = serverEnvSchema.parse(process.env);
  return {
    ...parsed,
    supabasePublishableKey: (parsed.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
  };
}
