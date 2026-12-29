import { PageHeaderHero } from "@/components/site/page-hero";

export const metadata = { title: "How it works" };

const STEPS = [
  {
    n: "1",
    title: "Learn",
    body: "Work through the learning pathway (beginner → advanced), read the case files, and practice with the Calibration Lab and training scenarios. Progress is saved to your account.",
  },
  {
    n: "2",
    title: "Verify",
    body: "When an AI recommendation matters, open the Decision Verification assistant. Record the recommendation, complete the seven-point checklist, and document your human decision and reasoning.",
  },
  {
    n: "3",
    title: "Measure & improve",
    body: "Your dashboard and (optionally) your organization's dashboard surface transparent indicators — verification coverage, reasoning coverage, high-impact review — with recommended interventions for the next iteration.",
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHeaderHero
        eyebrow="How it works"
        title="A closed loop: learn → verify → measure"
        lede="The platform is designed around a simple practice loop that fits real workloads."
      />
      <div className="mx-auto max-w-4xl px-4 py-14">
        <ol className="space-y-10">
          {STEPS.map((s) => (
            <li key={s.n} className="flex gap-6">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-full border bg-background text-lg font-semibold text-primary">
                {s.n}
              </div>
              <div className="space-y-2 pt-1">
                <h2 className="text-xl font-semibold">{s.title}</h2>
                <p className="text-sm text-muted-foreground">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-14 rounded-xl border bg-muted/30 p-6 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">A note on honesty</p>
          <p className="mt-2">
            The platform records and measures documented verification behaviour. It cannot read
            minds, does not diagnose bias, and does not promise better outcomes — it makes the
            practice of human oversight visible and improvable.
          </p>
        </div>
      </div>
    </>
  );
}
