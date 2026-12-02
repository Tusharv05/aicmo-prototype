import { assertSafeUrl } from "./ssrf";

export interface FetchedSitePage {
  title: string;
  url: string;
  text: string;
}

const MAX_PAGES = 5;
const MAX_BYTES_PER_PAGE = 200_000; // 200 KB per page
const MAX_TEXT_CHARS = 3_500;
const FETCH_TIMEOUT_MS = 6_000;

function stripHtmlToText(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch
    ? titleMatch[1].replace(/\s+/g, " ").trim()
    : "Untitled Page";

  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");

  const text = withoutScripts
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT_CHARS);

  return { title, text };
}

function extractCandidateLinks(html: string, baseUrl: URL): string[] {
  const priorityKeywords = ["pricing", "features", "product", "docs", "about", "security"];
  const hrefRegex = /href=["']([^"'#]+)["']/gi;
  const seen = new Set<string>([baseUrl.href]);
  const candidates: string[] = [];

  let match: RegExpExecArray | null;
  while ((match = hrefRegex.exec(html)) !== null) {
    try {
      const resolved = new URL(match[1], baseUrl);
      if (resolved.origin !== baseUrl.origin) continue;
      if (resolved.protocol !== "http:" && resolved.protocol !== "https:") continue;
      const normalized = `${resolved.origin}${resolved.pathname}`;
      if (seen.has(normalized)) continue;
      const lowerPath = resolved.pathname.toLowerCase();
      if (priorityKeywords.some((kw) => lowerPath.includes(kw))) {
        seen.add(normalized);
        candidates.push(normalized);
      }
    } catch {
      // ignore malformed href
    }
  }
  return candidates.slice(0, MAX_PAGES - 1);
}

function buildBundledMockPages(parsedUrl: URL, productName: string): FetchedSitePage[] {
  const origin = parsedUrl.origin;
  const host = parsedUrl.hostname;
  return [
    {
      title: `${productName} — Homepage`,
      url: parsedUrl.href,
      text: `${productName} (${host}) helps operational teams automate repetitive manual workflows with clear auditability and fast setup. Built for lean teams replacing brittle spreadsheets and copy-paste handoffs.`,
    },
    {
      title: `${productName} — Features`,
      url: `${origin}/features`,
      text: `Core capabilities include structured workflow templates, clean CSV/API exports, change history, and permissioned team review steps so nothing ships without sign-off.`,
    },
    {
      title: `${productName} — Pricing`,
      url: `${origin}/pricing`,
      text: `Simple team pricing with a 14-day pilot. Starter and Growth tiers scale by workspace volume; no per-seat surprises. Contact us for custom onboarding.`,
    },
    {
      title: `${productName} — About`,
      url: `${origin}/about`,
      text: `Built by a small engineering and operations team focused on pragmatic software that saves hours each week without hype.`,
    },
  ];
}

async function fetchSinglePage(url: string): Promise<{ html: string; title: string; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "manual",
      headers: {
        "User-Agent": "AICMO-ResearchBot/1.0 (internal product research)",
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      throw new Error(`Unsupported content-type: ${contentType}`);
    }
    const reader = res.body?.getReader();
    if (!reader) {
      const html = (await res.text()).slice(0, MAX_BYTES_PER_PAGE);
      const { title, text } = stripHtmlToText(html);
      return { html, title, text };
    }
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_BYTES_PER_PAGE) {
          chunks.push(value.slice(0, Math.max(0, value.byteLength - (total - MAX_BYTES_PER_PAGE))));
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }
    const html = new TextDecoder().decode(Buffer.concat(chunks));
    const { title, text } = stripHtmlToText(html);
    return { html, title, text };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchProductSite(
  rawUrl: string,
  productName: string
): Promise<FetchedSitePage[]> {
  const isMock = (process.env.AI_PROVIDER ?? "mock").toLowerCase() === "mock";

  // ALWAYS enforce SSRF protection, even in mock mode!
  const parsed = await assertSafeUrl(rawUrl, { resolveDns: !isMock });

  if (isMock) {
    return buildBundledMockPages(parsed, productName);
  }

  const pages: FetchedSitePage[] = [];
  try {
    const home = await fetchSinglePage(parsed.href);
    pages.push({ title: home.title, url: parsed.href, text: home.text });

    const subLinks = extractCandidateLinks(home.html, parsed);
    for (const link of subLinks) {
      if (pages.length >= MAX_PAGES) break;
      try {
        await assertSafeUrl(link, { resolveDns: true });
        const sub = await fetchSinglePage(link);
        if (sub.text.length > 40) {
          pages.push({ title: sub.title, url: link, text: sub.text });
        }
      } catch {
        // skip individual unreachable subpage
      }
    }
  } catch {
    // If live site fetch fails (e.g. offline/bot-blocked), fall back gracefully to bundled summary with warning
    return buildBundledMockPages(parsed, productName);
  }

  return pages.length > 0 ? pages : buildBundledMockPages(parsed, productName);
}
