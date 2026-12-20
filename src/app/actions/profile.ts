"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOrgContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export interface ProfileActionState {
  error?: string;
  message?: string;
}

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(150),
  phone: z
    .string()
    .trim()
    .max(20, "Phone number must be at most 20 characters.")
    .optional()
    .or(z.literal("")),
  avatarUrl: z
    .string()
    .trim()
    .url("Avatar URL must be a valid http(s) URL.")
    .optional()
    .or(z.literal("")),
});

export async function updateProfileAction(
  _prev: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const auth = await requireOrgContext();
  const parsed = profileSchema.safeParse({
    fullName: formData.get("fullName")?.toString() ?? "",
    phone: formData.get("phone")?.toString() ?? "",
    avatarUrl: formData.get("avatarUrl")?.toString() ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid profile details.",
    };
  }

  const fullName = parsed.data.fullName;
  const phone = parsed.data.phone ? parsed.data.phone : null;
  const avatarUrl = parsed.data.avatarUrl ? parsed.data.avatarUrl : null;

  const supabase = await createClient();

  const [{ error: dbError }, { error: authError }] = await Promise.all([
    supabase
      .from("users")
      .update({
        full_name: fullName,
        phone,
        avatar_url: avatarUrl,
      })
      .eq("id", auth.user.id),
    supabase.auth.updateUser({
      data: { full_name: fullName },
    }),
  ]);

  if (dbError) {
    return { error: dbError.message };
  }
  if (authError) {
    return { error: authError.message };
  }

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/team");

  return { message: "Profile settings saved successfully." };
}

export async function updateProfilePasswordAction(
  _prev: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  await requireOrgContext();

  const password = formData.get("password")?.toString() ?? "";
  const confirm = formData.get("confirmPassword")?.toString() ?? "";

  if (password.length < 8) {
    return { error: "New password must be at least 8 characters." };
  }
  if (password !== confirm) {
    return { error: "Passwords do not match." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: error.message };
  }

  return { message: "Password updated successfully." };
}
