import type {
  AIProvider,
  DraftEmailOutput,
  DraftOutboundInput,
  DraftReplyInput,
  DraftReplyOutput,
  GenerateBriefInput,
  GenerateBriefOutput,
  ResearchInterpretInput,
  ResearchInterpretOutput,
} from "./types";
import { MockAIProvider } from "./mock";

interface LiveConfig {
  vendor: "openai" | "anthropic";
  apiKey: string;
  model: string;
}

export class LiveAIProvider implements AIProvider {
  readonly name: string;
  private config: LiveConfig;
  private fallback = new MockAIProvider();

  constructor(config: LiveConfig) {
    this.config = config;
    this.name = `live:${config.vendor}`;
  }

  private async callJson<T>(
    systemPrompt: string,
    userPrompt: string
  ): Promise<{ data: T; tokens: number }> {
    if (this.config.vendor === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: this.config.model,
          response_format: { type: "json_object" },
          temperature: 0.3,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (!res.ok) {
        throw new Error(`OpenAI API error: ${res.status} ${await res.text()}`);
      }
      const json = (await res.json()) as {
        choices: Array<{ message: { content: string } }>;
        usage?: { total_tokens?: number };
      };
      const content = json.choices[0]?.message?.content ?? "{}";
      return {
        data: JSON.parse(content) as T,
        tokens: json.usage?.total_tokens ?? 1200,
      };
    }

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.config.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.config.model,
        max_tokens: 1600,
        system: `${systemPrompt}\nRespond with valid JSON only, no markdown fences.`,
        messages: [{ role: "user", content: userPrompt }],
      }),
    });
    if (!res.ok) {
      throw new Error(`Anthropic API error: ${res.status} ${await res.text()}`);
    }
    const json = (await res.json()) as {
      content: Array<{ text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const rawText = json.content[0]?.text ?? "{}";
    const cleaned = rawText.replace(/^```json\s*|\s*```$/g, "").trim();
    return {
      data: JSON.parse(cleaned) as T,
      tokens: (json.usage?.input_tokens ?? 600) + (json.usage?.output_tokens ?? 600),
    };
  }

  async interpretResearch(
    input: ResearchInterpretInput
  ): Promise<ResearchInterpretOutput> {
    try {
      const { data, tokens } = await this.callJson<
        Omit<ResearchInterpretOutput, "tokens">
      >(
        `You are a careful CMO. Analyze ONLY the provided site pages and founder notes. Never invent ICP, offer, proof, pricing, or CTA. Return JSON: { "summary": string, "facts": string[], "questions": [{ "text": string, "category": "icp"|"offer"|"proof"|"cta"|"tone"|"general", "blocking": boolean, "suggestedAssumption": string|null }] }. Missing ICP, offer, proof, or CTA MUST be blocking: true.`,
        JSON.stringify(input)
      );
      return { ...data, tokens };
    } catch {
      return this.fallback.interpretResearch(input);
    }
  }

  async generateBrief(input: GenerateBriefInput): Promise<GenerateBriefOutput> {
    try {
      const { data, tokens } = await this.callJson<
        Omit<GenerateBriefOutput, "tokens">
      >(
        `You are a careful CMO. Write a grounded campaign brief using ONLY the supplied knowledge, founder notes, answers, and accepted assumptions. Keep thin proof visibly thin. Return JSON: { "icp": string, "pains": string, "offer": string, "proof": string, "tone": string, "cta": string, "channels": ["email"], "assumptions": string[] }.`,
        JSON.stringify(input)
      );
      return { ...data, channels: ["email"], tokens };
    } catch {
      return this.fallback.generateBrief(input);
    }
  }

  async draftOutboundEmail(
    input: DraftOutboundInput
  ): Promise<DraftEmailOutput> {
    try {
      const { data, tokens } = await this.callJson<
        Omit<DraftEmailOutput, "tokens">
      >(
        `Write a plain-text outbound email (90-130 words, subject under 60 characters). Ground ONLY in the brief, retrieved knowledge, and lead notes. NEVER invent customers, metrics, or pricing. NEVER claim "saw your post" or "mutual connection" unless explicitly in lead.notes. Return JSON: { "subject": string, "body": string }.`,
        JSON.stringify(input)
      );
      return {
        subject: data.subject.slice(0, 59),
        body: data.body,
        tokens,
      };
    } catch {
      return this.fallback.draftOutboundEmail(input);
    }
  }

  async draftReplyEmail(input: DraftReplyInput): Promise<DraftReplyOutput> {
    try {
      const { data, tokens } = await this.callJson<
        Omit<DraftReplyOutput, "tokens">
      >(
        `Summarize the inbound reply in 1-2 factual sentences and draft a grounded plain-text reply email (under 130 words, subject under 60 chars). Never invent facts. Return JSON: { "replySummary": string, "subject": string, "body": string }.`,
        JSON.stringify(input)
      );
      return {
        replySummary: data.replySummary,
        subject: data.subject.slice(0, 59),
        body: data.body,
        tokens,
      };
    } catch {
      return this.fallback.draftReplyEmail(input);
    }
  }
}
