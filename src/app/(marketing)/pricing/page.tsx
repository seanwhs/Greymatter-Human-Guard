import { PageHeaderHero } from "@/components/site/page-hero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Pricing" };

const TIERS = [
  {
    name: "Free",
    price: "$0",
    cadence: "forever",
    blurb: "Learn and verify — everything an individual needs to build the habit.",
    features: [
      "Full learning pathways",
      "Case files & evidence library",
      "Calibration Lab",
      "Decision verification assistant",
      "Personal dashboard & history",
      "CSV export",
    ],
  },
  {
    name: "Professional",
    price: "$12",
    cadence: "per user / month",
    blurb: "For practitioners who want deeper measurement of their own practice.",
    features: [
      "Everything in Free",
      "Extended indicator windows & trends",
      "Assessment certificates",
      "Priority support",
    ],
    highlight: true,
  },
  {
    name: "Organization",
    price: "Custom",
    cadence: "per organization",
    blurb: "Oversight visibility with strict tenant isolation.",
    features: [
      "Everything in Professional",
      "Organization dashboard & aggregate indicators",
      "Member management & invitations",
      "Organization-level CSV reports",
      "Audit logging",
    ],
  },
];

export default function PricingPage() {
  return (
    <>
      <PageHeaderHero
        eyebrow="Pricing"
        title="Pricing-ready"
        lede="The tiers below describe the intended packaging. Billing is not yet wired into this release — no charge occurs on sign-up."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-3">
        {TIERS.map((t) => (
          <Card key={t.name} className={t.highlight ? "border-primary shadow-md" : undefined}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{t.name}</CardTitle>
                {t.highlight ? <Badge>Most popular</Badge> : null}
              </div>
              <div className="pt-2">
                <span className="text-3xl font-bold">{t.price}</span>{" "}
                <span className="text-sm text-muted-foreground">{t.cadence}</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t.blurb}</p>
              <ul className="space-y-2 text-sm">
                {t.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="text-primary">✓</span> {f}
                  </li>
                ))}
              </ul>
              <Button asChild className="w-full" variant={t.highlight ? "default" : "outline"}>
                <a href="/sign-up">{t.name === "Organization" ? "Contact us" : "Start free"}</a>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="pb-14 text-center text-xs text-muted-foreground">
        Prices are illustrative placeholders for the pricing-ready page and may change before
        billing is enabled.
      </p>
    </>
  );
}
