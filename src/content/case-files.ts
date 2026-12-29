/**
 * Case Files — documented incidents and published research syntheses.
 *
 * Every case here is real and publicly documented. Where details involve
 * accident or legal records we cite the official document and keep the
 * description to what those sources establish. No case is invented.
 */

export interface CaseFile {
  id: string;
  title: string;
  domain: string;
  severity: "high" | "critical";
  /** Short narrative for cards. */
  summary: string;
  /** Structured analysis for the detail page. */
  narrative: string[];
  /** What the documented sources establish. */
  establishedFacts: string[];
  /** The oversight lesson, mapped to platform features. */
  lessons: string[];
  references: string[];
}

export const CASE_FILES: CaseFile[] = [
  {
    id: "aa965-cali",
    title: "American Airlines Flight 965 — Cali, Colombia (1995)",
    domain: "Aviation",
    severity: "critical",
    summary:
      "A waypoint entered into the flight-management system was not verified against the map display; the aircraft turned toward terrain and 159 people died.",
    narrative: [
      "On 20 December 1995, a Boeing 757 descended toward Cali in poor visibility. The crew needed a course change and entered an identifier into the flight-management computer. A single letter selected a waypoint over 130 miles away in the wrong direction — and the resulting turn placed the aircraft on a path toward mountainous terrain.",
      "The official investigation (Aeronáutica Civil of the Republic of Colombia, with NTSB participation) documented that the FMS selection was not cross-checked against the map display before the aircraft followed it. Terrain warnings came too late for recovery.",
    ],
    establishedFacts: [
      "The aircraft flew toward the incorrectly selected waypoint until impact was imminent.",
      "The investigation report cites human–automation interaction factors, including the timing of the re-routing and verification of the selection.",
      "159 occupants died; 4 survivors were rescued from the crash site.",
    ],
    lessons: [
      "Automation executes exactly what is selected — verification of the *input* is part of the decision.",
      "High-impact, time-pressured moments are precisely when a quick verification step pays for itself.",
      "This is why the platform's verification checklist starts with 'independently reviewed'.",
    ],
    references: ["aa965-report", "parasuraman-manzey-2010"],
  },
  {
    id: "cds-systematic-review",
    title: "Clinical decision support — a decade of documented error patterns",
    domain: "Healthcare",
    severity: "high",
    summary:
      "A systematic review of medical-domain studies found clinicians accepting wrong machine suggestions and missing alerts — with automation bias recorded across study designs.",
    narrative: [
      "Goddard, Roudsari & Wyatt (2012) systematically reviewed studies of computer-based clinical decision support and recorded both faces of automation bias in the medical domain: clinicians following incorrect system recommendations (commission) and failing to act when the system failed to flag a problem (omission).",
      "The review is evidence that these patterns appear in real professional settings, among qualified staff, with systems designed to help — not only in laboratory novices.",
    ],
    establishedFacts: [
      "The review identified automation-bias effects in the medical domain across multiple study designs.",
      "Both commission and omission error types were documented.",
    ],
    lessons: [
      "Expertise does not immunize against over-reliance; process design is required.",
      "Verification must cover both what the system recommends and what it fails to flag.",
    ],
    references: ["goddard-2012"],
  },
  {
    id: "mata-avianca",
    title: "Mata v. Avianca — fabricated citations submitted to a court (2023)",
    domain: "Legal",
    severity: "high",
    summary:
      "Lawyers submitted a court brief containing AI-generated case citations that did not exist. The judge sanctioned them after verifying none of the cases could be found.",
    narrative: [
      "In 2023, in a personal-injury case in the U.S. District Court for the Southern District of New York, opposing counsel's brief cited multiple court decisions that could not be found in any database. The responding lawyers had used a generative AI chatbot to research the filing; the fabricated citations were not checked before submission.",
      "Judge P. Kevin Castel examined each citation, held a hearing, and imposed sanctions in June 2023. The order documents that the citations were nonexistent and that the lawyers did not verify them.",
    ],
    establishedFacts: [
      "The brief contained AI-generated citations to cases that did not exist.",
      "The court documented that the citations were not verified before filing.",
      "Sanctions were imposed in June 2023.",
    ],
    lessons: [
      "Fluency is not evidence. A confident, well-formatted citation can still be false.",
      "Cited sources must be opened and read — exactly the platform's 'evidence check' step.",
      "Professional consequences exist: this is what 'record your reasoning' protects against.",
    ],
    references: ["mata-avianca-order", "kahneman-2011"],
  },
  {
    id: "horizon",
    title: "UK Post Office Horizon — system output treated as ground truth",
    domain: "Operations",
    severity: "critical",
    summary:
      "Hundreds of subpostmasters were prosecuted on the basis of computer-generated shortfall figures. Courts later overturned convictions; a statutory public inquiry continues.",
    narrative: [
      "The UK Post Office's Horizon accounting system produced evidence of unexplained shortfalls in branch accounts. For years, the organization's processes treated the system's figures as authoritative: subpostmasters were required to cover 'shortfalls', and many were prosecuted for false accounting or theft between 1999 and 2015.",
      "High Court litigation (2019) found bugs, errors and defects in the Horizon system. In 2024, Parliament enacted legislation to quash convictions, and a statutory public inquiry chaired by Sir Wyn Williams continues to examine what went wrong.",
    ],
    establishedFacts: [
      "Convictions were based on evidence generated by the Horizon system.",
      "The 2019 High Court judgment found bugs and defects in the system.",
      "The UK enacted legislation in 2024 to quash affected convictions.",
      "A statutory public inquiry continues.",
    ],
    lessons: [
      "System output is evidence about what the system recorded — not proof of what actually happened.",
      "Oversight requires a channel for humans to contest machine records; removing that channel turns errors into injustices.",
      "Organizational design (not any single user) is where large-scale over-reliance is fixed.",
    ],
    references: ["horizon-inquiry", "horizon-judgment-2019"],
  },
];

export function getCaseFile(id: string): CaseFile | undefined {
  return CASE_FILES.find((c) => c.id === id);
}
