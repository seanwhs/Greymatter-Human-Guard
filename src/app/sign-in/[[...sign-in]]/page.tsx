import { SignIn } from "@clerk/nextjs";
import { ConfigNotice } from "@/components/shared/config-notice";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return <ConfigNotice service="clerk" />;
  }
  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <SignIn signUpUrl="/sign-up" forceRedirectUrl="/dashboard" />
    </div>
  );
}
