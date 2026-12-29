import { normalizePageBody } from './pageBody';

/**
 * Reads the structure of the FAQ, Size Guide, Returns & Exchanges and Contact pages out of the text
 * an admin typed, so each can have its own layout. Display only, and nothing is ever dropped:
 * whatever is not recognised stays in a section's Markdown.
 */
export interface InfoSection {
  /** Empty for text before the first heading. */
  title: string;
  /** "4" for a heading typed as "4. Exchange Process". */
  number: string;
  /** Markdown. */
  body: string;
}

export interface FaqItem {
  question: string;
  /** Markdown; empty when no answer has been written. */
  answer: string;
}

export interface FaqGroup {
  title: string;
  /** Text under the category's heading, before its first question. */
  intro: string;
  items: FaqItem[];
}

export interface SizeTable {
  columns: { label: string; unit: string }[];
  rows: string[][];
}

export type SizeBlock = { type: 'text'; body: string } | { type: 'table'; table: SizeTable };

const FENCE = /^\s{0,3}(```|~~~)/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const BOLD_LINE = /^(\*\*|__)(.+?)\1:?$/;
const LIST_OR_BLOCK = /^(?:[-*+>|#[(`]|\d{1,3}[.)]\s)/;
const QUESTION_WORD = /^(?:who|what|when|where|why|which|how|can|could|do|does|did|is|are|am|will|would|should|may|have|has)\b/i;

const plain = (text: string) => text.replace(/(\*\*|__)(.+?)\1/g, '$2').replace(/\\([\\`*_[\]()#+.!-])/g, '$1').trim();

/** The lines, each with whether it sits inside a code block. */
function readLines(body: string): { text: string; code: boolean }[] {
  let code = false;
  return body.split('\n').map((text) => {
    const fence = FENCE.test(text);
    if (fence) code = !code;
    return { text, code: code || fence };
  });
}

/** A short line standing alone between blank lines, typed as a title without Markdown marks. */
function isBareTitle(lines: { text: string }[], index: number): boolean {
  const text = lines[index].text.trim();
  if (!text || text.length > 70 || /[\t|]/.test(text) || LIST_OR_BLOCK.test(text)) return false;
  if (/[.!?:;,]$/.test(text) || lines[index - 1]?.text.trim() || lines[index + 1]?.text.trim()) return false;
  return lines.slice(index + 1).some((line) => line.text.trim());
}

function headingAt(lines: { text: string; code: boolean }[], index: number): { level: number; title: string } | null {
  if (lines[index].code) return null;
  const heading = HEADING.exec(lines[index].text);
  if (heading) return { level: heading[1].length, title: plain(heading[2]) };
  const text = lines[index].text.trim();
  const bold = BOLD_LINE.exec(text);
  if (bold && text.length <= 90 && !lines[index - 1]?.text.trim()) return { level: 2, title: plain(text) };
  // "7. How to Start a Return" directly before a list that begins again at 1.
  if (/^(?!1[.)])\d{1,2}[.)]\s+\S.{0,78}$/.test(text) && !/[.,;:!]$/.test(text) && !lines[index - 1]?.text.trim() && !lines[index + 1]?.text.trim()) {
    const next = lines.slice(index + 1).find((line) => line.text.trim());
    if (next && /^\s{0,3}1[.)]\s/.test(next.text)) return { level: 2, title: plain(text) };
  }
  return isBareTitle(lines, index) ? { level: 2, title: plain(text) } : null;
}

/** Splits a page at its headings (levels 1 and 2; deeper ones stay in the section's text). */
export function parseSections(rawBody?: string | null): InfoSection[] {
  const lines = readLines(normalizePageBody(rawBody));
  const sections: InfoSection[] = [{ title: '', number: '', body: '' }];
  lines.forEach((line, index) => {
    const heading = headingAt(lines, index);
    if (heading && heading.level <= 2) {
      const numbered = /^(\d{1,2})[.)]\s+(.+)$/.exec(heading.title);
      sections.push({ title: numbered?.[2] ?? heading.title, number: numbered?.[1] ?? '', body: '' });
    } else {
      sections[sections.length - 1].body += `${line.text}\n`;
    }
  });
  return sections
    .map((section) => ({ ...section, body: section.body.replace(/^\s*\n/, '').trimEnd() }))
    .filter((section) => section.title || section.body.trim());
}

/** The opening title and text of a page, and the sections after them. */
export function splitLead(sections: InfoSection[]): { lead: InfoSection | null; rest: InfoSection[] } {
  const [first, ...rest] = sections;
  return first && !first.number && rest.length > 0 && !/^\s*(?:[-*+]|\d+[.)])\s/m.test(first.body)
    ? { lead: first, rest }
    : { lead: null, rest: sections };
}

/** Questions grouped under their headings. Null when the text holds no questions. */
export function parseFaq(rawBody?: string | null): FaqGroup[] | null {
  const lines = readLines(normalizePageBody(rawBody));
  const groups: FaqGroup[] = [{ title: '', intro: '', items: [] }];
  let item: FaqItem | null = null;

  lines.forEach((line, index) => {
    const text = line.text.trim();
    const group = groups[groups.length - 1];
    if (!line.code && text) {
      const mark = /^(?:\*\*)?Q(?:uestion)?\s*\d*\s*[.:)-]\s*(?:\*\*)?\s*(.+)$/i.exec(text);
      const heading = HEADING.exec(line.text);
      const candidate = plain(mark?.[1] ?? heading?.[2] ?? text).replace(/\*\*$/, '').replace(/^\d{1,3}[.)]\s+/, '');
      const startsBlock = !lines[index - 1]?.text.trim() || Boolean(heading);
      // "Where is my order" without its question mark still counts when it is a line of its own.
      const alone = startsBlock && !lines[index + 1]?.text.trim();
      const asks = candidate.length <= 200 && !/^(?:[-*+]\s|[>|[])/.test(text)
        && (candidate.endsWith('?') ? startsBlock : (alone || Boolean(heading)) && QUESTION_WORD.test(candidate) && !/[.!:;,]$/.test(candidate));
      if (mark || asks) {
        item = { question: candidate, answer: '' };
        group.items.push(item);
        return;
      }
      const title = headingAt(lines, index);
      if (title) {
        // A heading below a question's own level belongs to its answer.
        if (item && heading && title.level > 3) { item.answer += `${line.text}\n`; return; }
        item = null;
        groups.push({ title: title.title, intro: '', items: [] });
        return;
      }
    }
    const content = item && !item.answer.trim() ? line.text.replace(/^\s*(?:\*\*)?A(?:nswer)?\s*[.:]\s*(?:\*\*)?\s*/i, '') : line.text;
    if (item) item.answer += `${content}\n`;
    else group.intro += `${content}\n`;
  });

  const filled = groups
    .map((group) => ({ ...group, intro: group.intro.trim(), items: group.items.map((entry) => ({ ...entry, answer: entry.answer.trim() })) }))
    .filter((group) => group.title || group.intro || group.items.length > 0);
  return filled.some((group) => group.items.length > 0) ? filled : null;
}

/** Cells of a line pasted from a spreadsheet (tabs) or typed as a Markdown table (pipes). */
function cells(line: string): string[] | null {
  if (line.includes('\t')) return line.replace(/\t+$/, '').split('\t').map((cell) => cell.trim());
  const text = line.trim();
  if (!text.startsWith('|') || text.length < 3) return null;
  return text.replace(/^\||\|$/g, '').split('|').map(plain);
}

const isRule = (row: string[]) => row.every((cell) => /^:?-{2,}:?$/.test(cell));

/** Separates the size tables in a section from the text around them. */
export function parseSizeBlocks(body: string): SizeBlock[] {
  const blocks: SizeBlock[] = [];
  const lines = body.split('\n');
  let text: string[] = [];
  const flushText = () => {
    if (text.join('').trim()) blocks.push({ type: 'text', body: text.join('\n') });
    text = [];
  };
  for (let index = 0; index < lines.length;) {
    let end = index;
    while (end < lines.length && cells(lines[end])) end += 1;
    const [head, ...rows] = lines.slice(index, end).map((line) => cells(line) as string[]).filter((row) => !isRule(row));
    // Rows that do not match the heading are left as text, so no value lands under a wrong column.
    if (head && head.length > 1 && rows.length > 0 && rows.every((row) => row.length <= head.length)) {
      flushText();
      blocks.push({
        type: 'table',
        table: {
          columns: head.map((cell) => {
            const unit = /^(.+?)\s*\(\s*(in|inch|inches|cm|cms|mm)\.?\s*\)$/i.exec(cell);
            return { label: unit?.[1] ?? cell, unit: unit?.[2] ?? '' };
          }),
          rows: rows.map((row) => head.map((_, column) => row[column] ?? '')),
        },
      });
      index = end;
    } else {
      const next = Math.max(end, index + 1);
      text.push(...lines.slice(index, next));
      index = next;
    }
  }
  flushText();
  return blocks;
}

/** A list whose every line reads "Label: value"; null for anything else. */
export function parseDetails(body: string): { label: string; value: string }[] | null {
  const lines = body.split('\n').filter((line) => line.trim());
  const details = lines.map((line) => {
    const match = /^\s{0,3}[-*+]\s+(?:\*\*)?([^:*]{2,40}?)(?:\*\*)?:(?:\*\*)?\s+(\S.*)$/.exec(line);
    return match ? { label: match[1].trim(), value: match[2].trim() } : null;
  });
  return details.length > 0 && details.every(Boolean) ? details as { label: string; value: string }[] : null;
}
