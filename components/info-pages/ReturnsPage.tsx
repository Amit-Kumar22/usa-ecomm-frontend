import MarkdownRenderer from '../common/MarkdownRenderer';
import InfoPageShell, { type InfoPageProps } from './InfoPageShell';
import { parseSections, splitLead, type InfoSection } from '../../lib/infoPage';

/** How a section looks; its words and its place in the policy never change. */
function sectionStyle({ title, body }: InfoSection): string {
  if (/^\s*1[.)]\s[\s\S]*^\s*2[.)]\s/m.test(body)) return ' is-steps';
  if (/non[- ]?(?:returnable|refundable|exchangeable)|cannot|not eligible/i.test(title)) return ' is-excluded';
  if (/eligib|condition/i.test(title)) return ' is-eligible';
  if (/window|time|period|deadline|damage|defect|incorrect|wrong/i.test(title)) return ' is-key';
  return '';
}

export default function ReturnsPage({ body, ...page }: InfoPageProps) {
  const { lead, rest } = splitLead(parseSections(body));
  const titled = rest.filter((section) => section.title);
  return (
    <InfoPageShell
      variant="returns"
      {...page}
      intro={lead && (
        <>
          {lead.title && <h2>{lead.title}</h2>}
          {lead.body.trim() && <MarkdownRenderer content={lead.body} />}
        </>
      )}
    >
      <div className={`returns-layout${titled.length > 2 ? ' has-toc' : ''}`}>
        {titled.length > 2 && (
          <nav className="info-toc" aria-label="On this page">
            {rest.map((section, index) => section.title && (
              <a key={index} href={`#policy-${index + 1}`}>{section.number && <b>{section.number}</b>}{section.title}</a>
            ))}
          </nav>
        )}
        <div className="returns-sections">
          {rest.map((section, index) => (
            <section key={index} id={`policy-${index + 1}`} className={`returns-section${sectionStyle(section)}`}>
              {section.title && <h2>{section.number && <span className="returns-number">{section.number}</span>}{section.title}</h2>}
              {section.body.trim() && <MarkdownRenderer content={section.body} />}
            </section>
          ))}
        </div>
      </div>
    </InfoPageShell>
  );
}
