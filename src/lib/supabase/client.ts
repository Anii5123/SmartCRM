import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env";

export function createClient() {
  const { NEXT_PUBLIC_SUPABASE_URL, supabasePublishableKey } = getPublicEnv();
  return createBrowserClient(NEXT_PUBLIC_SUPABASE_URL, supabasePublishableKey);
}
