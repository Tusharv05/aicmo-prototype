export interface RetrievableItem {
  id: string;
  type: string;
  title: string;
  text: string;
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "have", "are",
  "was", "were", "will", "can", "our", "you", "they", "them", "their", "about",
  "into", "over", "more", "than", "also", "just", "like", "what", "when", "where",
]);

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  return new Set(words);
}

/**
 * Simple keyword-overlap retrieval (no vector DB required for v1 prototype).
 * Prioritizes founder answers, manual context, and reply summaries when overlap ties.
 */
export function retrieveRelevantKnowledge(
  items: RetrievableItem[],
  query: string,
  limit = 4
): RetrievableItem[] {
  const queryTokens = tokenize(query);

  const scored = items.map((item) => {
    const itemTokens = tokenize(`${item.title} ${item.text}`);
    let overlap = 0;
    for (const token of queryTokens) {
      if (itemTokens.has(token)) overlap++;
    }
    const typeBoost =
      item.type === "reply_summary"
        ? 0.4
        : item.type === "founder_answer"
          ? 0.3
          : item.type === "manual_context"
            ? 0.25
            : 0.1;

    return { item, score: overlap + typeBoost };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.item);
}
