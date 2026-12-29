import { SignUp } from "@clerk/nextjs";
import { ConfigNotice } from "@/components/shared/config-notice";

export const metadata = { title: "Create account" };

export default function SignUpPage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return <ConfigNotice service="clerk" />;
  }
  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <SignUp signInUrl="/sign-in" forceRedirectUrl="/dashboard" />
    </div>
  );
}
