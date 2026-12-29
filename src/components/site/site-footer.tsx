import Link from "next/link";
import { BrainCircuit } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t bg-muted/30">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 font-semibold">
            <BrainCircuit className="size-5 text-primary" aria-hidden />
            GREYMATTER HUMANGUARD AI
          </div>
          <p className="text-sm text-muted-foreground">
            Think independently. Verify AI. Make better decisions.
          </p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-medium">Product</p>
          <Link className="block text-muted-foreground hover:text-foreground" href="/features">Features</Link>
          <Link className="block text-muted-foreground hover:text-foreground" href="/how-it-works">How it works</Link>
          <Link className="block text-muted-foreground hover:text-foreground" href="/pricing">Pricing</Link>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-medium">Evidence</p>
          <Link className="block text-muted-foreground hover:text-foreground" href="/research">Research &amp; evidence</Link>
          <Link className="block text-muted-foreground hover:text-foreground" href="/case-studies">Case studies</Link>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-medium">Company</p>
          <Link className="block text-muted-foreground hover:text-foreground" href="/about">About</Link>
          <Link className="block text-muted-foreground hover:text-foreground" href="/contact">Contact</Link>
        </div>
      </div>
      <div className="border-t">
        <div className="mx-auto max-w-6xl px-4 py-4 text-xs text-muted-foreground">
          The platform records observed decision-verification behaviour. It does not diagnose
          psychological conditions and does not guarantee decision outcomes.
        </div>
      </div>
    </footer>
  );
}
