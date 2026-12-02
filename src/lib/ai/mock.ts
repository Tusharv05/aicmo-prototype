import type {
  AIProvider,
  DraftEmailOutput,
  DraftOutboundInput,
  DraftReplyInput,
  DraftReplyOutput,
  GenerateBriefInput,
  GenerateBriefOutput,
  GeneratedQuestion,
  ResearchInterpretInput,
  ResearchInterpretOutput,
} from "./types";

function trimSubject(subject: string): string {
  const cleaned = subject.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 58) return cleaned;
  return cleaned.slice(0, 55).trimEnd() + "...";
}

function extractFirstName(fullName: string, email: string): string {
  const trimmed = fullName.trim();
  if (trimmed) {
    return trimmed.split(/\s+/)[0];
  }
  const local = email.split("@")[0] ?? "there";
  const candidate = local.split(/[._-]/)[0] ?? "there";
  return candidate.charAt(0).toUpperCase() + candidate.slice(1);
}

export class MockAIProvider implements AIProvider {
  readonly name = "mock";

  async interpretResearch(
    input: ResearchInterpretInput
  ): Promise<ResearchInterpretOutput> {
    const combined = `${input.founderNotes}\n${input.pages.map((p) => p.text).join("\n")}`.toLowerCase();

    const facts: string[] = input.pages.map(
      (p) => `${p.title}: ${p.text.slice(0, 140).trim()}${p.text.length > 140 ? "..." : ""}`
    );

    const questions: GeneratedQuestion[] = [];

    const hasExplicitIcp =
      /(vp of|head of|controller|founder|cto|cfo|engineering manager|team of \d+|series [a-c])/i.test(
        input.founderNotes
      );
    if (!hasExplicitIcp) {
      questions.push({
        text: `Who is the exact target buyer (title + company size) for ${input.productName}?`,
        category: "icp",
        blocking: true,
        suggestedAssumption: `Operations and team leads at 20–100 person B2B teams evaluating ${input.productName}.`,
      });
    }

    const hasExplicitProof =
      /(design partner|customer|case study|reduced|cut .* from|saved \d+)/i.test(
        combined
      );
    if (!hasExplicitProof) {
      questions.push({
        text: `What verifiable proof or customer outcomes can ${input.productName} cite? (If none yet, tell us so we keep proof visibly thin.)`,
        category: "proof",
        blocking: true,
        suggestedAssumption:
          "Early-stage product with thin public proof—no named logos or metrics; rely on a hands-on trial/walkthrough instead.",
      });
    }

    const hasExplicitCta =
      /(15-minute|walkthrough|demo|pilot|trial|call|reply)/i.test(
        input.founderNotes
      );
    if (!hasExplicitCta) {
      questions.push({
        text: `What specific call to action should first-touch outbound emails ask for?`,
        category: "cta",
        blocking: true,
        suggestedAssumption:
          "Ask if they are open to a 15-minute walkthrough using a sample workflow.",
      });
    }

    // Ensure at least one blocking question if everything somehow matched, unless notes explicitly cover all 4
    const hasExplicitOffer = input.founderNotes.length > 40 || input.pages.length > 0;
    if (!hasExplicitOffer) {
      questions.push({
        text: `What is the concrete core offer and pricing model for ${input.productName}?`,
        category: "offer",
        blocking: true,
        suggestedAssumption: null,
      });
    }

    // Always include one optional non-blocking tone question
    questions.push({
      text: "Are there any phrases, buzzwords, or competitor comparisons we should explicitly avoid?",
      category: "tone",
      blocking: false,
      suggestedAssumption: "Direct, plain-text, operator-to-operator tone without AI hype.",
    });

    const summary = `${input.productName} (${input.productUrl}) was analyzed across ${input.pages.length} fetched site page(s) and founder notes. ${
      questions.filter((q) => q.blocking).length
    } blocking clarification(s) are required before finalizing the campaign brief.`;

    return {
      summary,
      facts,
      questions,
      tokens: 1850 + input.pages.length * 320,
    };
  }

  async generateBrief(input: GenerateBriefInput): Promise<GenerateBriefOutput> {
    const byCategory = new Map<string, string>();
    const assumptions: string[] = [];

    for (const q of input.resolvedQuestions) {
      if (q.status === "answered" && q.answer?.trim()) {
        byCategory.set(q.category, q.answer.trim());
      } else if (q.status === "assumed" && q.assumptionAccepted && q.suggestedAssumption) {
        byCategory.set(q.category, q.suggestedAssumption);
        assumptions.push(
          `[${q.category.toUpperCase()}] Accepted assumption: ${q.suggestedAssumption}`
        );
      }
    }

    const siteSnippet =
      input.knowledge
        .filter((k) => k.type === "site_page")
        .map((k) => k.text)
        .join(" ")
        .slice(0, 320) ||
      `${input.productName} helps teams streamline recurring operational workflows.`;

    const manualContext = input.knowledge
      .filter((k) => k.type === "manual_context")
      .map((k) => `${k.title}: ${k.text}`)
      .join(" | ");

    const icp =
      byCategory.get("icp") ??
      (input.founderNotes.trim()
        ? `Grounded in founder notes: ${input.founderNotes.slice(0, 180)}`
        : `Team leads and operators evaluating ${input.productName}.`);

    const pains = `Teams lose hours each week to manual handoffs, brittle spreadsheets, and fragmented tooling that ${input.productName} replaces.`;

    const offerBase = `${input.productName} (${input.productUrl}): ${siteSnippet}`;
    const offer = manualContext
      ? `${offerBase} Additional context: ${manualContext.slice(0, 220)}`
      : offerBase;

    const rawProof = byCategory.get("proof");
    const proof = rawProof
      ? rawProof.toLowerCase().includes("thin") ||
        rawProof.toLowerCase().includes("no named") ||
        rawProof.toLowerCase().includes("early-stage")
        ? `Thin proof (explicitly flagged): ${rawProof}`
        : rawProof
      : "Thin proof: No verified customer metrics or named logos supplied yet. Do not invent proof points in drafts.";

    const tone =
      byCategory.get("tone") ??
      "Calm, concrete, plain-text operator tone. No hype, no fabricated personalization.";

    const cta =
      byCategory.get("cta") ??
      "Ask if they are open to a brief 15-minute walkthrough.";

    return {
      icp,
      pains,
      offer,
      proof,
      tone,
      cta,
      channels: ["email"],
      assumptions,
      tokens: 2100 + input.knowledge.length * 180,
    };
  }

  async draftOutboundEmail(
    input: DraftOutboundInput
  ): Promise<DraftEmailOutput> {
    const firstName = extractFirstName(input.lead.name, input.lead.email);
    const company = input.lead.company.trim() || "your team";
    const title = input.lead.title.trim();

    const subject = trimSubject(
      `${input.productName} for ${company}`
    );

    // Strictly ground personalization ONLY in supplied lead notes; never invent posts or mutuals.
    const openingLine = input.lead.notes.trim()
      ? `Based on our notes (${input.lead.notes.trim().replace(/\.$/, "")}), I wanted to share how ${input.productName} approaches this workflow for teams like ${company}.`
      : `I am reaching out to ${title ? `${title}s` : "operators"} at teams like ${company} who deal with recurring manual workflow bottlenecks.`;

    const offerSummary = input.brief.offer.split(".").slice(0, 2).join(".").trim() + ".";
    const proofLine = input.brief.proof.toLowerCase().includes("thin proof")
      ? `We are early and do not have public logos to wave around yet, so we prefer showing the product directly on a real workflow.`
      : `For context on where this works today: ${input.brief.proof.split(".")[0].trim()}.`;

    const knowledgeSnippet = input.retrievedKnowledge[0]
      ? `Relevant detail: ${input.retrievedKnowledge[0].title} covers how teams run this cleanly without extra overhead.`
      : "";

    const ctaLine = input.brief.cta.trim().replace(/\.$/, "") + "?";

    // Assemble and keep strictly within 90-130 words
    const body = [
      `Hi ${firstName},`,
      "",
      openingLine,
      "",
      `${offerSummary} ${proofLine}${knowledgeSnippet ? " " + knowledgeSnippet : ""}`,
      "",
      `${ctaLine}`,
      "",
      `Best,`,
      `${input.productName} Team`,
    ].join("\n");

    return {
      subject,
      body,
      tokens: 720,
    };
  }

  async draftReplyEmail(input: DraftReplyInput): Promise<DraftReplyOutput> {
    const firstName = extractFirstName(input.lead.name, "");
    const company = input.lead.company.trim() || "their team";
    const originalSubject = input.inboundMessage.subject.startsWith("Re:")
      ? input.inboundMessage.subject
      : `Re: ${input.inboundMessage.subject}`;

    const inboundSnippet = input.inboundMessage.body
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);

    const replySummary = `${input.lead.name || "Lead"} (${company}) replied: "${inboundSnippet}${
      input.inboundMessage.body.length > 200 ? "..." : ""
    }"`;

    const knowledgeLine = input.retrievedKnowledge[0]
      ? `From our product docs (${input.retrievedKnowledge[0].title}): ${input.retrievedKnowledge[0].text.slice(0, 160).trim()}.`
      : `We can walk through your exact setup without requiring production changes first.`;

    const body = [
      `Hi ${firstName},`,
      "",
      `Thanks for getting back to me—appreciate you sharing that context.`,
      "",
      `${knowledgeLine}`,
      "",
      `To answer your question directly and keep this low-friction: ${input.brief.cta.replace(/\.$/, "")}. Happy to tailor a quick 15-minute session around what you mentioned.`,
      "",
      `Would two times later this week work on your end?`,
      "",
      `Best,`,
      `${input.productName} Team`,
    ].join("\n");

    return {
      replySummary,
      subject: trimSubject(originalSubject),
      body,
      tokens: 840,
    };
  }
}
