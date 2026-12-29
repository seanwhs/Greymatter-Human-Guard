/**
 * Evidence Library — curated, real research references.
 *
 * Each entry cites a real publication. Summaries describe only what the
 * source establishes, at the confidence level we can defend. When we are not
 * certain of a bibliographic detail (e.g. exact page numbers), we omit it
 * rather than guess.
 */

export interface EvidenceItem {
  id: string;
  title: string;
  authors: string;
  year: number;
  venue: string;
  type: "journal" | "book" | "report" | "legal" | "review";
  summary: string;
  relevance: string;
  /** Stable public locator (DOI landing page, court document, official report). */
  locator?: string;
}

export const EVIDENCE_LIBRARY: EvidenceItem[] = [
  {
    id: "parasuraman-manzey-2010",
    title: "Complacency and bias in human use of automation: An attentional integration",
    authors: "Raja Parasuraman & Dietrich H. Manzey",
    year: 2010,
    venue: "Human Factors, 52(3)",
    type: "journal",
    summary:
      "Integrates decades of human-factors research on automation use. Defines complacency and automation bias, documents both commission and omission errors, and proposes attentional mechanisms that explain why they occur even among experienced professionals.",
    relevance:
      "The foundational reference for this platform's definition of automation bias and its two error types.",
    locator: "https://doi.org/10.1177/0018720810375555",
  },
  {
    id: "skitka-1999",
    title: "Does automation bias decision-making?",
    authors: "Linda J. Skitka, Kathleen L. Mosier & Mark D. Burdick",
    year: 1999,
    venue: "International Journal of Human-Computer Studies, 51(5)",
    type: "journal",
    summary:
      "Experimental studies showing automation bias effects on decision quality — and that accountability manipulations (having to justify decisions) reduce them.",
    relevance:
      "Directly motivates the platform's 'record your reasoning' requirement: accountability is a practical countermeasure.",
    locator: "https://doi.org/10.1006/ijhc.1999.0254",
  },
  {
    id: "goddard-2012",
    title: "Automation bias: a systematic review of how automation affects human decision-making and actions in the medical domain",
    authors: "Keren Goddard, Abdul Roudsari & Jeremy C. Wyatt",
    year: 2012,
    venue: "Journal of the American Medical Informatics Association, 19(4)",
    type: "review",
    summary:
      "Systematic review of clinical decision-support studies; documents commission and omission errors by clinicians, and notes factors that increase or decrease the effect.",
    relevance:
      "Evidence that automation bias occurs among qualified professionals in a high-stakes domain.",
    locator: "https://doi.org/10.1136/amiajnl-2011-000380",
  },
  {
    id: "bahner-2008",
    title: "Misuse of automated decision aids: Complacency, automation bias and the impact of experience and training",
    authors: "Jan-Erik Bahner, Anja-Doris Hüper & Dietrich Manzey",
    year: 2008,
    venue: "Human Factors, 50(3)",
    type: "journal",
    summary:
      "Process-control experiments showing that experienced operators missed faults their automated aid was supposed to detect — including faults the aid could not detect — and that training on the aid's limitations reduced the errors.",
    relevance:
      "The case for teaching users what a system does NOT cover (omission-error defense) and for scenario training.",
    locator: "https://doi.org/10.1518/001872008X312008",
  },
  {
    id: "lee-see-2004",
    title: "Trust in automation: Designing for appropriate reliance",
    authors: "John D. Lee & Katrina A. See",
    year: 2004,
    venue: "Human Factors, 46(1)",
    type: "journal",
    summary:
      "Framework for trust in automation built on performance, process and purpose; argues the design goal is calibrated, appropriate reliance rather than maximal trust.",
    relevance:
      "Basis for the platform's 'trust is a dial' module and its emphasis on inspecting how systems fail.",
    locator: "https://doi.org/10.1518/hfes.46.1.50_30392",
  },
  {
    id: "gigerenzer-hoffrage-1995",
    title: "How to improve Bayesian reasoning without instruction: Probability formats",
    authors: "Gerd Gigerenzer & Ulrich Hoffrage",
    year: 1995,
    venue: "Psychological Review, 102(4)",
    type: "journal",
    summary:
      "Shows people reason far more accurately about probabilities when information is presented as natural frequencies (counts in a concrete population) instead of conditional percentages.",
    relevance:
      "The Calibration Lab always presents Bayesian exercises in both formats, for exactly this reason.",
    locator: "https://doi.org/10.1037/0033-295X.102.4.684",
  },
  {
    id: "kahneman-2011",
    title: "Thinking, Fast and Slow",
    authors: "Daniel Kahneman",
    year: 2011,
    venue: "Farrar, Straus and Giroux",
    type: "book",
    summary:
      "Synthesis of judgment-and-decision-making research: anchoring, substitution of easy questions for hard ones, and the conditions under which intuitive judgment misleads.",
    relevance:
      "Why the verification checklist requires forming an independent view *before* reading the AI's recommendation in detail.",
  },
  {
    id: "mosier-skitka-1996",
    title: "Human decision makers and automated decision aids: Made for each other?",
    authors: "Kathleen L. Mosier & Linda J. Skitka",
    year: 1996,
    venue: "In R. Parasuraman & M. Mouloua (Eds.), Automation and Human Performance: Theory and Applications",
    type: "book",
    summary:
      "Chapter laying out early evidence of automation bias with automated aids and the conditions that produce it.",
    relevance:
      "Historical grounding: the concern predates modern AI systems.",
  },
  {
    id: "aa965-report",
    title: "Aircraft Accident Report: Controlled Flight Into Terrain — American Airlines Flight 965, Boeing 757-223, near Cali, Colombia, 20 December 1995",
    authors: "Aeronáutica Civil of the Republic of Colombia (with NTSB participation)",
    year: 1996,
    venue: "Official accident investigation report",
    type: "report",
    summary:
      "Official investigation into the CFIT accident; documents the flight-management-system waypoint selection that was not verified against the map display, among other human–automation interaction findings.",
    relevance:
      "Case File: verification of automation *inputs*, not just outputs.",
  },
  {
    id: "bea-af447-2012",
    title: "Final Report: On the accident on 1st June 2009 to the Airbus A330-203 operated by Air France flight AF 447 Rio de Janeiro – Paris",
    authors: "Bureau d'Enquêtes et d'Analyses (BEA), France",
    year: 2012,
    venue: "Official accident investigation report",
    type: "report",
    summary:
      "Final report on the Atlantic Ocean accident; documents crew/system interaction difficulties when automated protection behaviour changed and the crew had to re-assess the situation manually under stress.",
    relevance:
      "Case context: keeping manual skill and understanding of failure modes alive (skill-fade module).",
    locator: "https://www.bea.aero/en/investigation-reports/notified-events/detail/01-06-2009-air-france-af447/",
  },
  {
    id: "mata-avianca-order",
    title: "Mata v. Avianca, Inc. — Order imposing sanctions for fabricated citations",
    authors: "United States District Court, Southern District of New York (Judge P. Kevin Castel)",
    year: 2023,
    venue: "Federal court order",
    type: "legal",
    summary:
      "Court order documenting that a brief cited AI-generated court decisions that did not exist, that the citations were not verified, and imposing sanctions (June 2023).",
    relevance:
      "Case File: the cost of skipping the evidence check, documented by a court.",
  },
  {
    id: "horizon-inquiry",
    title: "The Post Office Horizon Inquiry (statutory public inquiry)",
    authors: "Chaired by Sir Wyn Williams",
    year: 2020,
    venue: "UK statutory public inquiry (ongoing)",
    type: "report",
    summary:
      "Statutory inquiry into the Post Office's Horizon system and the prosecutions based on its output; evidence continues to be published publicly.",
    relevance:
      "Case File: organizational over-reliance on system records without effective human contest channels.",
    locator: "https://www.postofficehorizoninquiry.org.uk/",
  },
  {
    id: "horizon-judgment-2019",
    title: "Bates & Others v Post Office Ltd — Common Issues judgment",
    authors: "High Court of Justice of England and Wales (Judge Fraser)",
    year: 2019,
    venue: "High Court judgment",
    type: "legal",
    summary:
      "Judgment finding bugs, errors and defects in the Horizon system as part of the group litigation brought by subpostmasters.",
    relevance:
      "Supports the Horizon case file's established facts.",
  },
];

export function getEvidenceItem(id: string): EvidenceItem | undefined {
  return EVIDENCE_LIBRARY.find((e) => e.id === id);
}
