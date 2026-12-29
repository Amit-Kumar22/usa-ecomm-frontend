import MarkdownRenderer from '../common/MarkdownRenderer';
import InfoPageShell, { type InfoPageProps } from './InfoPageShell';
import { normalizePageBody } from '../../lib/pageBody';

/** Shipping, refund, privacy, terms and any other page without a layout of its own. */
export default function PolicyPage({ body, ...page }: InfoPageProps) {
  const content = normalizePageBody(body);
  return (
    <InfoPageShell variant="policy" {...page}>
      {content.trim() && <MarkdownRenderer content={content} />}
    </InfoPageShell>
  );
}
