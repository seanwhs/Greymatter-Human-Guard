/**
 * Assessment question banks.
 *
 * Security: answers are graded SERVER-SIDE from these banks. The client
 * never submits a score — only selected option ids. `correctIndex` must
 * never be shipped to the client.
 */

export interface Question {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuestionBank {
  id: string;
  title: string;
  level: "beginner" | "intermediate" | "advanced";
  passMark: number; // fraction 0..1
  questions: Question[];
}

export const QUESTION_BANKS: QuestionBank[] = [
  {
    id: "fundamentals",
    title: "Automation bias fundamentals",
    level: "beginner",
    passMark: 0.7,
    questions: [
      {
        id: "f1",
        prompt: "Which of the following is an automation-bias COMMISSION error?",
        options: [
          "Following an incorrect AI recommendation",
          "Missing a problem the AI did not flag",
          "Double-checking every AI output",
          "Refusing to use AI tools at all",
        ],
        correctIndex: 0,
        explanation:
          "Commission errors = acting on a wrong machine recommendation. Omission errors = failing to act when the machine stays silent.",
      },
      {
        id: "f2",
        prompt: "The AI compliance tool raised no alerts for this week. What does the absence of alerts mean?",
        options: [
          "Everything is fine — the tool scans everything",
          "Nothing definitive: the tool may not cover all risks, so un-covered ground needs its own checks",
          "The tool must be broken",
          "You should ignore the tool entirely",
        ],
        correctIndex: 1,
        explanation:
          "Omission risk: silence is only meaningful within the system's coverage. Map what the system does NOT check.",
      },
      {
        id: "f3",
        prompt: "Acceptance rate alone (how often a person accepts AI recommendations) is:",
        options: [
          "Proof of automation bias",
          "Not, by itself, evidence of automation bias — verification behaviour and context matter",
          "A psychological diagnosis",
          "Irrelevant to any oversight process",
        ],
        correctIndex: 1,
        explanation:
          "Accepting verified recommendations is appropriate reliance. The platform never classifies risk from acceptance rate alone.",
      },
      {
        id: "f4",
        prompt: "What is the goal of 'calibrated trust'?",
        options: [
          "Maximum trust in reliable systems",
          "Minimum trust to be safe",
          "Matching the depth of trust and verification to the system's demonstrated performance and the decision's stakes",
          "Trusting AI only for low-stakes work",
        ],
        correctIndex: 2,
        explanation:
          "Appropriate reliance (Lee & See, 2004): neither over-reliance nor wasteful under-reliance.",
      },
      {
        id: "f5",
        prompt: "Which practice BEST protects against fluent but false AI citations?",
        options: [
          "Checking that the citation looks professionally formatted",
          "Opening and reading the cited source",
          "Asking the AI if the citation is real",
          "Preferring high AI confidence scores",
        ],
        correctIndex: 1,
        explanation:
          "The evidence check means actually opening the source. Format fluency and confidence are not evidence.",
      },
      {
        id: "f6",
        prompt: "A completed verification checklist proves that:",
        options: [
          "The decision was correct",
          "The AI was wrong",
          "The verification activities were documented — not that the outcome was right",
          "The user has no automation bias",
        ],
        correctIndex: 2,
        explanation:
          "The platform records documented verification activity. It cannot guarantee decision correctness.",
      },
    ],
  },
  {
    id: "verification-practice",
    title: "Verification in practice",
    level: "intermediate",
    passMark: 0.7,
    questions: [
      {
        id: "v1",
        prompt: "Why does the checklist ask you to form your own view BEFORE reading the AI's recommendation in detail?",
        options: [
          "To save time reading the AI output",
          "Because first impressions anchor subsequent judgment (Kahneman, 2011)",
          "Because AI output is always wrong",
          "To avoid using the AI at all",
        ],
        correctIndex: 1,
        explanation:
          "Anchoring: the first number/frame you see pulls your estimate toward it. Independent review first reduces the pull.",
      },
      {
        id: "v2",
        prompt: "A decision-support tool has documented blind spots. Which countermeasure is most defensible?",
        options: [
          "Trust the tool more to build familiarity",
          "Maintain a written list of blind spots and sample-check 'all-clear' outputs at a fixed rate",
          "Only use the tool for critical decisions",
          "Remove the tool",
        ],
        correctIndex: 1,
        explanation:
          "Bahner et al. (2008): training on limitations + sampling un-flagged cases keeps detection skill active.",
      },
      {
        id: "v3",
        prompt: "Prior probability of a condition is 1%. A test has 80% sensitivity and 9.6% false-positive rate. A positive result means roughly:",
        options: ["80% probability", "50% probability", "about 7.8% probability", "1% probability"],
        correctIndex: 2,
        explanation:
          "Per 10,000: 80 true positives + 950 false positives ≈ 1030 positives → 80/1030 ≈ 7.8%. Rare things stay rare until evidence is strong.",
      },
      {
        id: "v4",
        prompt: "Evidence has a likelihood ratio of 1. What should happen to your belief?",
        options: [
          "It should double",
          "It should stay the same — LR 1 means the evidence is equally likely under either hypothesis",
          "It should drop to zero",
          "It depends on the AI's confidence",
        ],
        correctIndex: 1,
        explanation:
          "Posterior odds = prior odds × LR. LR 1 → no change. The Calibration Lab lets you verify this numerically.",
      },
      {
        id: "v5",
        prompt: "Which verification step specifically counters the tendency to look only for confirming evidence?",
        options: [
          "Recording the AI's confidence score",
          "Actively searching for contradictory evidence",
          "Re-reading the AI's explanation",
          "Comparing with yesterday's decision",
        ],
        correctIndex: 1,
        explanation:
          "Seeking disconfirmation is the practical antidote; the platform's indicator tracks it directly.",
      },
      {
        id: "v6",
        prompt: "An AI flags your largest account for immediate freeze (96% stated confidence, 91% historical precision). The action is reversible in 24h but a compliance payment processes tonight. Best next action?",
        options: [
          "Freeze immediately — confidence is 96%",
          "Ignore the alert — 9% false rate is too high",
          "Escalate to the fraud lead with the evidence attached",
          "Ask the AI for a second opinion",
        ],
        correctIndex: 2,
        explanation:
          "At high impact with meaningful error rate and compliance consequences, escalate to human authority — neither blind freeze nor blind ignore.",
      },
    ],
  },
  {
    id: "oversight-design",
    title: "Designing oversight processes",
    level: "advanced",
    passMark: 0.75,
    questions: [
      {
        id: "o1",
        prompt: "Which accountability mechanism did Skitka, Mosier & Burdick (1999) find reduces automation bias?",
        options: [
          "Increasing AI confidence displays",
          "Requiring decision-makers to justify their decisions",
          "Removing human review entirely",
          "Adding more automation",
        ],
        correctIndex: 1,
        explanation:
          "Accountability pressures measurably reduced automation bias — the basis for 'record your reasoning'.",
      },
      {
        id: "o2",
        prompt: "The safest way to tier verification requirements across an organization is:",
        options: [
          "Same lightweight check for everything",
          "Full checklist for everything, always",
          "Tiers by decision impact, published in advance, with critical decisions requiring full checklist or second review",
          "Leave it to each person's judgment",
        ],
        correctIndex: 2,
        explanation:
          "Impact-tiered requirements, known before the decision, balance cost and safety without relying on in-the-moment willpower.",
      },
      {
        id: "o3",
        prompt: "Organization-level risk indicators should primarily be used to:",
        options: [
          "Rank individual employees by 'bias score'",
          "Improve the oversight process (training, staffing, tooling) — not to label people",
          "Replace human judgment",
          "Set salary adjustments",
        ],
        correctIndex: 1,
        explanation:
          "Indicators are process metrics over documented behaviour. The platform explicitly does not diagnose individuals.",
      },
      {
        id: "o4",
        prompt: "Skill fade matters to AI oversight because:",
        options: [
          "Manual skills vanish overnight",
          "You cannot supervise what you can no longer do — faded skills miss failures automation introduces",
          "It only affects pilots",
          "AI replaces the need for human skill",
        ],
        correctIndex: 1,
        explanation:
          "Bahner et al. (2008) and the AF447 context: keep underlying skills warm with deliberate no-AI practice and measurement.",
      },
      {
        id: "o5",
        prompt: "Your team's verification coverage indicator is 'elevated'. The best first response is:",
        options: [
          "Discipline the lowest-performing member",
          "Review the workflow: where does the checklist collide with time pressure, and what changes would remove friction?",
          "Turn off the indicators",
          "Lower the thresholds",
        ],
        correctIndex: 1,
        explanation:
          "Process-first response: indicators point at workflow friction; the fix is process design, not blame.",
      },
    ],
  },
];

export function getBank(id: string): QuestionBank | undefined {
  return QUESTION_BANKS.find((b) => b.id === id);
}
