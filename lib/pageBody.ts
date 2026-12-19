const NUMBERED_LINE = /^\s{0,3}\d{1,2}[.)]\s+\S/;
const SECTION_TITLE = /^\s{0,3}\d{1,2}[.)]\s+\S.{0,78}$/;
const ENDS_LIKE_A_SENTENCE = /[.,;:!]\s*$/;
const CODE_FENCE = /^\s{0,3}(```|~~~)/;

/**
 * "2. Eligibility for Returns" typed on its own line is a section title, but
 * Markdown reads it as a one-item numbered list. Promote it to a heading.
 * Real numbered lists (neighbouring numbered lines) are left as lists.
 */
function promoteSectionTitles(body: string): string {
  const lines = body.split('\n');
  const isBlank = (index: number) => !lines[index]?.trim();
  const nearestText = (from: number, step: 1 | -1) => {
    let index = from + step;
    while (index >= 0 && index < lines.length && isBlank(index)) index += step;
    return lines[index];
  };

  let inCodeBlock = false;
  return lines
    .map((line, index) => {
      if (CODE_FENCE.test(line)) inCodeBlock = !inCodeBlock;
      if (inCodeBlock || !SECTION_TITLE.test(line) || ENDS_LIKE_A_SENTENCE.test(line)) return line;
      if (!isBlank(index - 1) || !isBlank(index + 1)) return line;

      const previous = nearestText(index, -1);
      const next = nearestText(index, 1);
      const opensSection = next !== undefined && !NUMBERED_LINE.test(next);
      const followsListItem = previous !== undefined && NUMBERED_LINE.test(previous);
      return opensSection && !followsListItem ? `## ${line.trim()}` : line;
    })
    .join('\n');
}

/**
 * Prepares a stored page body for MarkdownRenderer, so plain-text content gets
 * the same headings and lists on every page. Display only: never saved back.
 */
export function normalizePageBody(body?: string | null): string {
  const withLists = (body ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]*\n?[ \t]*•\s*/g, '\n- ')
    .replace(/^\n+/, '');
  return promoteSectionTitles(withLists);
}
