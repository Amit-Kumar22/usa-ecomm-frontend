import { ChevronDown } from 'lucide-react';
import MarkdownRenderer from '../common/MarkdownRenderer';
import InfoPageShell, { type InfoPageProps } from './InfoPageShell';
import { normalizePageBody } from '../../lib/pageBody';
import { parseFaq } from '../../lib/infoPage';
import { getSupportedPageMeta } from '../../types/page.types';

/** Categories come from the page's headings; each question opens on its own, without JavaScript. */
export default function FaqPage({ body, ...page }: InfoPageProps) {
  const groups = parseFaq(body);
  const titled = groups?.filter((group) => group.title && group.items.length > 0) ?? [];
  return (
    <InfoPageShell variant="faq" {...page} intro={<p>{getSupportedPageMeta(page.slug)?.description}</p>}>
      {!groups ? (body.trim() && <MarkdownRenderer content={normalizePageBody(body)} />) : (
        <div className={`faq-layout${titled.length > 1 ? ' has-topics' : ''}`}>
          {titled.length > 1 && (
            <nav className="info-toc" aria-label="Question categories">
              {groups.map((group, index) => group.title && group.items.length > 0 && (
                <a key={index} href={`#faq-${index + 1}`}>{group.title}</a>
              ))}
            </nav>
          )}
          <div className="faq-groups">
            {groups.map((group, index) => (
              <section key={index} id={`faq-${index + 1}`} className="faq-group">
                {group.title && <h2>{group.title}</h2>}
                {group.intro && <MarkdownRenderer content={group.intro} />}
                {group.items.length > 0 && (
                  <div className="faq-list">
                    {group.items.map((item, itemIndex) => (item.answer ? (
                      <details key={itemIndex} className="faq-item">
                        <summary><span>{item.question}</span><ChevronDown size={19} aria-hidden="true" /></summary>
                        <div className="faq-answer"><MarkdownRenderer content={item.answer} /></div>
                      </details>
                    ) : (
                      // Nothing to open until an answer is written.
                      <div key={itemIndex} className="faq-item is-unanswered"><span>{item.question}</span></div>
                    )))}
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
      )}
    </InfoPageShell>
  );
}
