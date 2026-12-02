export interface ResearchInterpretInput {
  productName: string;
  productUrl: string;
  founderNotes: string;
  pages: Array<{ title: string; url: string; text: string }>;
}

export interface GeneratedQuestion {
  text: string;
  category: "icp" | "offer" | "proof" | "cta" | "tone" | "general";
  blocking: boolean;
  suggestedAssumption: string | null;
}

export interface ResearchInterpretOutput {
  summary: string;
  facts: string[];
  questions: GeneratedQuestion[];
  tokens: number;
}

export interface GenerateBriefInput {
  productName: string;
  productUrl: string;
  founderNotes: string;
  knowledge: Array<{ type: string; title: string; text: string }>;
  resolvedQuestions: Array<{
    text: string;
    category: string;
    status: string;
    answer: string | null;
    suggestedAssumption: string | null;
    assumptionAccepted: boolean;
  }>;
}

export interface GenerateBriefOutput {
  icp: string;
  pains: string;
  offer: string;
  proof: string;
  tone: string;
  cta: string;
  channels: string[];
  assumptions: string[];
  tokens: number;
}

export interface DraftOutboundInput {
  productName: string;
  brief: {
    icp: string;
    pains: string;
    offer: string;
    proof: string;
    tone: string;
    cta: string;
  };
  lead: {
    email: string;
    name: string;
    company: string;
    title: string;
    notes: string;
  };
  retrievedKnowledge: Array<{ type: string; title: string; text: string }>;
}

export interface DraftEmailOutput {
  subject: string;
  body: string;
  tokens: number;
}

export interface DraftReplyInput {
  productName: string;
  brief: {
    offer: string;
    proof: string;
    tone: string;
    cta: string;
  };
  lead: {
    name: string;
    company: string;
    title: string;
    notes: string;
  };
  thread: Array<{ direction: "outbound" | "inbound"; subject: string; body: string }>;
  inboundMessage: { subject: string; body: string };
  retrievedKnowledge: Array<{ type: string; title: string; text: string }>;
}

export interface DraftReplyOutput {
  replySummary: string;
  subject: string;
  body: string;
  tokens: number;
}

export interface AIProvider {
  readonly name: string;
  interpretResearch(input: ResearchInterpretInput): Promise<ResearchInterpretOutput>;
  generateBrief(input: GenerateBriefInput): Promise<GenerateBriefOutput>;
  draftOutboundEmail(input: DraftOutboundInput): Promise<DraftEmailOutput>;
  draftReplyEmail(input: DraftReplyInput): Promise<DraftReplyOutput>;
}
