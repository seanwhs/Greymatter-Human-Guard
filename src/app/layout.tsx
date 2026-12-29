import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "GREYMATTER HUMANGUARD AI",
    template: "%s · GREYMATTER HUMANGUARD AI",
  },
  description:
    "AI decision safety, human oversight and automation-bias awareness. Think independently. Verify AI. Make better decisions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Clerk is mounted only when keys are present. Without them the app still
  // serves public pages; protected areas render configuration notices and
  // all server guards fail closed.
  const clerkReady = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
  );

  const content = clerkReady ? <ClerkProvider>{children}</ClerkProvider> : <>{children}</>;

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {content}
        <Toaster />
      </body>
    </html>
  );
}
