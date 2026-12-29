/**
 * Learning pathway content.
 *
 * Educational claims in this file are grounded in published research; see
 * src/content/evidence.ts for the full reference list. Content is versioned
 * in git: modules are identified by stable ids so user progress rows survive
 * content edits.
 */

export interface ModuleSection {
  heading: string;
  body: string[];
  keyPoint?: string;
}

export interface LearningModule {
  id: string;
  level: "beginner" | "intermediate" | "advanced";
  title: string;
  minutes: number;
  summary: string;
  sections: ModuleSection[];
  references: string[]; // ids in src/content/evidence.ts
}

export const MODULES: LearningModule[] = [
  {
    id: "b1-what-is-automation-bias",
    level: "beginner",
    title: "What automation bias is — and what it is not",
    minutes: 12,
    summary:
      "The core concept: the tendency to favour outputs from automated systems over your own judgment or over contradictory information.",
    sections: [
      {
        heading: "A working definition",
        body: [
          "Automation bias is the tendency to trust outputs from an automated system as a starting point you never question — and sometimes as the last word — even when other available information contradicts them. Researchers distinguish two faces of it. **Commission errors** happen when you follow a wrong machine recommendation. **Omission errors** happen when the machine stays silent and you fail to act, because the absence of an alert feels like an all-clear.",
          "Both faces matter when you work with AI systems. A wrong AI draft that goes unchallenged is a commission error. A problem the AI never flagged, that you therefore never examined, is an omission error.",
        ],
        keyPoint:
          "Automation bias is about how recommendations are *used*, not about whether AI is good or bad.",
      },
      {
        heading: "It is ordinary cognition under new conditions",
        body: [
          "This is not a character flaw. Human factors research shows the effect in experienced professionals working under time pressure with systems they have used for years (Parasuraman & Manzey, 2010). Automation performs most routine work reliably, which makes occasional under-verification cheap-feeling and habit-forming.",
          "The practical response is not distrust of every output. It is *calibrated* reliance: matching the depth of verification to the stakes, the system's known failure modes, and whether the output can be checked.",
        ],
      },
      {
        heading: "What automation bias is not",
        body: [
          "It is not a mental-health diagnosis and not a fixed personal trait. The platform's indicators describe documented behaviour in a specific period — they are conversation starters for better process, not verdicts about people.",
        ],
        keyPoint:
          "Observed behaviour ≠ a psychological diagnosis. The platform monitors decisions, not minds.",
      },
    ],
    references: ["parasuraman-manzey-2010", "skitka-1999"],
  },
  {
    id: "b2-trust-is-a-dial",
    level: "beginner",
    title: "Trust is a dial, not a switch",
    minutes: 10,
    summary:
      "Appropriate reliance: the goal is matching trust to evidence, not maximizing or minimizing trust.",
    sections: [
      {
        heading: "Three reliance modes",
        body: [
          "**Over-reliance**: accepting an output with little or no checking. Cheap in the moment; expensive when wrong.",
          "**Under-reliance**: re-doing work the system does well, or ignoring correct outputs. Wasteful, and it quietly trains people to stop using useful safeguards.",
          "**Appropriate reliance**: you know *what* the system is good at, *how* it fails, and you verify the output against the stakes of the decision.",
        ],
        keyPoint: "The target is calibrated trust — high where systems earn it, low where they don't.",
      },
      {
        heading: "What moves the dial",
        body: [
          "Lee & See (2004) show trust in automation is shaped by three things people can actually inspect: **performance** (does it work?), **process** (can I see how it works?), and **purpose** (is it designed for this situation?). When you cannot inspect process — as with many AI tools — build deliberate verification steps into the workflow to compensate.",
        ],
      },
    ],
    references: ["lee-see-2004"],
  },
  {
    id: "b3-the-verification-habit",
    level: "beginner",
    title: "The 7-step verification habit",
    minutes: 15,
    summary:
      "The platform's decision verification checklist, explained step by step, with the reasoning behind each step.",
    sections: [
      {
        heading: "Before you accept anything",
        body: [
          "1. **Independent review** — form your own view before reading the AI's in detail. First impressions anchor (Kahneman, 2011).",
          "2. **Evidence check** — open at least one source the AI cites. Generative systems can produce fluent but false citations; the citation must be verified, not assumed.",
          "3. **Alternative explanations** — ask what a competent person who disagrees would say.",
          "4. **Missing information** — list what you would need to be confident, and note what is absent.",
          "5. **Contradictory evidence** — actively search for disconfirmation. This is the single strongest habit against over-reliance.",
          "6. **Consequences** — match verification depth to impact. A 5-minute check is right for a draft email; high-impact decisions deserve a full pass.",
          "7. **Expertise** — know when to escalate to a human specialist. If the domain is safety-critical or outside your competence, escalation is the correct action, not a failure.",
        ],
        keyPoint:
          "A completed checklist documents that verification happened. It does not guarantee the decision was right.",
      },
    ],
    references: ["kahneman-2011", "goddard-2012"],
  },
  {
    id: "i1-omission-and-alert-blindness",
    level: "intermediate",
    title: "Omission errors and alert blindness",
    minutes: 14,
    summary:
      "Why the absence of an AI warning is not an all-clear, and how to design countermeasures.",
    sections: [
      {
        heading: "The silence trap",
        body: [
          "Bahner, Hüper & Manzey (2008) found that experienced operators who relied on a decision-support aid stopped catching problems the aid was *supposed* to detect — including problems the aid could not actually detect. The aid's presence changed what people looked at.",
          "Applied to AI tools: if your fraud tool only flags certain patterns, the fraud outside those patterns is invisible twice over — to the tool, and to you.",
        ],
        keyPoint:
          "Map what the system does NOT cover. Un-covered ground needs its own checks.",
      },
      {
        heading: "Countermeasures that survive contact with reality",
        body: [
          "- Maintain a written list of the system's known blind spots.",
          "- Sample-check 'all-clear' outputs at a fixed rate (e.g. 1 in 10) to keep your own detection skill active.",
          "- Rotate verification duties in teams so detection skill stays distributed.",
        ],
      },
    ],
    references: ["bahner-2008", "parasuraman-manzey-2010"],
  },
  {
    id: "i2-bayesian-updating",
    level: "intermediate",
    title: "Updating on evidence: Bayes in plain language",
    minutes: 18,
    summary:
      "How strong evidence should move your belief, why rare things stay rare, and how natural frequencies prevent the classic errors.",
    sections: [
      {
        heading: "The update rule",
        body: [
          "Bayes' rule says: posterior odds = prior odds × likelihood ratio. The likelihood ratio is 'how much more likely is this evidence if the hypothesis is true than if it is false'. Strong evidence has a big ratio; weak evidence barely moves you.",
          "The classic error is ignoring the prior. A test with 80% sensitivity and 9.6% false-positive rate, applied where 1 in 100 people have the condition, produces about 950 false positives for every 80 true positives — a positive result means roughly 7.8% probability, not 80%. Rare things stay rare until the evidence is very strong. Try the numbers yourself in the Calibration Lab.",
        ],
        keyPoint:
          "Posterior odds = prior odds × likelihood ratio. Small prior → the evidence must be strong.",
      },
      {
        heading: "Natural frequencies",
        body: [
          "Gigerenzer & Hoffrage (1995) showed people make far fewer errors when probabilities are expressed as counts out of a concrete population ('10 out of 1,000') instead of percentages. The Calibration Lab always shows both forms.",
        ],
      },
    ],
    references: ["gigerenzer-hoffrage-1995", "kahneman-2011"],
  },
  {
    id: "a1-designing-oversight-processes",
    level: "advanced",
    title: "Designing organizational oversight processes",
    minutes: 20,
    summary:
      "From individual habits to organizational process: review routing, escalation design, and measurement.",
    sections: [
      {
        heading: "Tier review by impact",
        body: [
          "Not every decision deserves the same scrutiny. Define tiers: low-impact decisions may accept a lightweight check; critical decisions require the full checklist and, where available, independent human review. Publish the tiers so people know what is expected before they are mid-decision.",
        ],
      },
      {
        heading: "Make escalation an easy path",
        body: [
          "Omission and commission errors rise when escalation is slow, socially costly, or ambiguous. A good escalation design names a person, a channel, and a response-time expectation. Skitka, Mosier & Burdick (1999) showed that accountability pressures — knowing you must justify the decision — measurably reduce automation bias.",
        ],
        keyPoint:
          "Knowing you must justify a decision later is one of the cheapest reliable bias countermeasures.",
      },
      {
        heading: "Measure the process, not the person",
        body: [
          "Organization-level indicators (verification coverage, reasoning coverage, high-impact review rates) are process metrics. Use them to improve the workflow — training, staffing, tooling — not to rank individuals.",
        ],
      },
    ],
    references: ["skitka-1999", "parasuraman-manzey-2010"],
  },
  {
    id: "a2-critical-thinking-under-ai",
    level: "advanced",
    title: "Keeping critical thinking alive when AI does the drafting",
    minutes: 16,
    summary:
      "The long-term risk isn't one bad decision — it's the erosion of the skills needed to catch the next one.",
    sections: [
      {
        heading: "Skill fade is a process risk",
        body: [
          "When automation carries routine work, the human skill that monitored it can fade if never exercised. Operators who stopped practising manual detection missed more failures later (Bahner et al., 2008). The same logic applies to analysis skills in AI-assisted knowledge work.",
        ],
      },
      {
        heading: "Deliberate practice patterns",
        body: [
          "- Periodically solve a sample of problems *without* the AI first, then compare.",
          "- Track your Calibration Lab scores over time — calibration is measurable, so skill maintenance is measurable too.",
          "- Record reasoning on decisions (the platform makes this one field of friction) so the habit survives busy periods.",
        ],
        keyPoint:
          "You cannot supervise what you can no longer do. Keep the underlying skill warm on purpose.",
      },
    ],
    references: ["bahner-2008", "lee-see-2004"],
  },
];

export function getModule(id: string): LearningModule | undefined {
  return MODULES.find((m) => m.id === id);
}

export function modulesByLevel(level: LearningModule["level"]): LearningModule[] {
  return MODULES.filter((m) => m.level === level);
}
