/**
 * Turn the backend's citation labels into interactive references.
 *
 * Answers cite evidence as `[Source N]` or `[Source N, p. P]` (see
 * app/services/answer_contract.py). Only labels whose index matches a returned
 * source become links; escaped labels (quoted evidence text) stay literal.
 * The rewritten Markdown is still rendered by react-markdown without raw HTML.
 */
const LABEL = /(?:\[|【)\s*Source\s+(\d{1,9})(?:,\s*p\.\s*(\d{1,9}))?\s*(?:\]|】)/gi;

export const CITATION_HREF_PREFIX = "#cite-";

export interface CitationLink {
  index: number;
  page: number | null;
}

export function linkCitations(answer: string, sourceCount: number): { markdown: string; cited: number[] } {
  const cited = new Set<number>();
  const markdown = answer.replace(LABEL, (match: string, indexText: string, pageText: string | undefined, offset: number) => {
    const prefix = answer.slice(0, offset);
    const backslashes = prefix.length - prefix.replace(/\\+$/, "").length;
    if (backslashes % 2 === 1) return match;
    const index = Number(indexText);
    if (!Number.isInteger(index) || index < 1 || index > sourceCount) return match;
    cited.add(index);
    const page = pageText ? `-p${Number(pageText)}` : "";
    return `[${index}](${CITATION_HREF_PREFIX}${index}${page})`;
  });
  return { markdown, cited: [...cited].sort((a, b) => a - b) };
}

export function parseCitationHref(href: string | undefined): CitationLink | null {
  if (!href?.startsWith(CITATION_HREF_PREFIX)) return null;
  const match = /^#cite-(\d+)(?:-p(\d+))?$/.exec(href);
  if (!match) return null;
  return { index: Number(match[1]), page: match[2] ? Number(match[2]) : null };
}

/** The exact refusal sentence returned when evidence is insufficient. */
export const REFUSAL_TEXT = "I could not find enough reliable course content to answer this confidently.";

export function isRefusal(answer: string | undefined | null, sourceCount: number): boolean {
  if (!answer?.trim()) return sourceCount === 0;
  return answer.trim() === REFUSAL_TEXT;
}
