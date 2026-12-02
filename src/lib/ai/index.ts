import type { AIProvider } from "./types";
import { MockAIProvider } from "./mock";
import { LiveAIProvider } from "./live";

export * from "./types";

export function getAIProvider(): AIProvider {
  const mode = (process.env.AI_PROVIDER ?? "mock").toLowerCase();

  if (mode === "live" || mode === "anthropic") {
    if (process.env.ANTHROPIC_API_KEY) {
      return new LiveAIProvider({
        vendor: "anthropic",
        apiKey: process.env.ANTHROPIC_API_KEY,
        model: process.env.ANTHROPIC_MODEL ?? "claude-3-5-sonnet-latest",
      });
    }
  }

  if (mode === "live" || mode === "openai") {
    if (process.env.OPENAI_API_KEY) {
      return new LiveAIProvider({
        vendor: "openai",
        apiKey: process.env.OPENAI_API_KEY,
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      });
    }
  }

  return new MockAIProvider();
}
