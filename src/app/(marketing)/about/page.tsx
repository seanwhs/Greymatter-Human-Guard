import { PageHeaderHero } from "@/components/site/page-hero";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16">
      <PageHeaderHero
        eyebrow="About"
        title="Built on human-factors research, not hype"
        lede="GREYMATTER HUMANGUARD AI exists to keep humans in command of AI-assisted decisions — with clear boundaries about what software can and cannot know."
      />
      <div className="prose prose-neutral max-w-none dark:prose-invert">
        <h2>Why this product</h2>
        <p>
          Organizations are adopting AI recommendations faster than they are adopting oversight
          practices for them. The research is clear that over-reliance is a predictable,
          well-documented pattern — and that it is addressable through process: verification
          steps, recorded reasoning, accountability, and training.
        </p>
        <h2>Our commitments</h2>
        <ul>
          <li>
            <strong>Behaviour, not diagnosis.</strong> The platform records documented
            verification activity. It never diagnoses psychological conditions or labels people
            as biased or incompetent.
          </li>
          <li>
            <strong>Transparency.</strong> Every indicator shows its supporting observations,
            sample size, time window and formula. No black-box risk scores.
          </li>
          <li>
            <strong>No fabricated analytics.</strong> Dashboards compute from your recorded
            decisions. Nothing is simulated to look impressive.
          </li>
          <li>
            <strong>Honest limits.</strong> A completed verification checklist documents that
            verification happened. It does not prove a decision was correct.
          </li>
        </ul>
        <h2>Grounded in the literature</h2>
        <p>
          The curriculum and indicator framework draw on published human-factors research —
          including Parasuraman &amp; Manzey (2010), Skitka, Mosier &amp; Burdick (1999),
          Goddard et al. (2012), Bahner et al. (2008), and Lee &amp; See (2004) — all cited with
          references in the in-app Evidence Library.
        </p>
      </div>
    </div>
  );
}
