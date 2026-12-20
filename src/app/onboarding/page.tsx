import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { getUserMemberships, requireUser } from "@/lib/auth/session";

export default async function OnboardingPage() {
  const user = await requireUser();
  const memberships = await getUserMemberships(user.id);

  return <OnboardingForm hasExistingOrg={memberships.length > 0} />;
}
