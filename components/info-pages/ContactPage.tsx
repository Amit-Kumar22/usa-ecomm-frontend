import { Briefcase, Clock, Info, Mail, MapPin, MessageCircle, PackageSearch, Phone, RotateCcw } from 'lucide-react';
import MarkdownRenderer from '../common/MarkdownRenderer';
import InfoPageShell, { type InfoPageProps } from './InfoPageShell';
import { parseDetails, parseSections, splitLead, type InfoSection } from '../../lib/infoPage';

const ICONS = [
  { match: /e-?mail/i, Icon: Mail },
  { match: /whats\s?app|chat/i, Icon: MessageCircle },
  { match: /phone|call|mobile/i, Icon: Phone },
  { match: /hour|timing|open/i, Icon: Clock },
  { match: /address|office|location|visit/i, Icon: MapPin },
  { match: /business|bulk|wholesale|press/i, Icon: Briefcase },
  { match: /return|exchange|refund/i, Icon: RotateCcw },
  { match: /order|track|shipping|delivery/i, Icon: PackageSearch },
];
const iconFor = (label: string) => ICONS.find(({ match }) => match.test(label))?.Icon ?? Info;

/** Addresses are typed one part per line; two trailing spaces keep each line in Markdown. */
const keepLines = (body: string) => body.replace(/([^\s])[ \t]*\n(?=[^\s\-*+>#|\d])/g, '$1  \n');

function Details({ section }: { section: InfoSection }) {
  const details = parseDetails(section.body);
  if (!details) return section.body.trim() ? <MarkdownRenderer content={keepLines(section.body)} /> : null;
  return (
    <dl className="contact-details">
      {details.map(({ label, value }, index) => {
        const Icon = iconFor(label);
        return (
          <div key={index}>
            <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
            <dt>{label}:</dt>
            <dd><MarkdownRenderer content={value} /></dd>
          </div>
        );
      })}
    </dl>
  );
}

export default function ContactPage({ body, title, ...page }: InfoPageProps) {
  const { lead, rest } = splitLead(parseSections(body));
  // "Contact" followed by "Contact Us": one heading, the fuller of the two.
  const sameTitle = Boolean(lead?.title.toLowerCase().startsWith(title.trim().toLowerCase()));
  // The section with the email or phone leads the page; the others follow in their own order.
  const main = rest.findIndex((section) => parseDetails(section.body)?.some(({ label }) => /mail|phone|whats/i.test(label)));
  const others = rest.filter((_, index) => index !== main);
  return (
    <InfoPageShell
      variant="contact"
      {...page}
      title={sameTitle && lead ? lead.title : title}
      intro={lead && (
        <>
          {lead.title && !sameTitle && <h2>{lead.title}</h2>}
          {lead.body.trim() && <MarkdownRenderer content={keepLines(lead.body)} />}
        </>
      )}
    >
      <div className="contact-layout">
        {main >= 0 && (
          <section className="contact-main">
            {rest[main].title && <h2>{rest[main].title}</h2>}
            <Details section={rest[main]} />
          </section>
        )}
        {others.length > 0 && (
          <div className="contact-more">
            {others.map((section, index) => {
              const Icon = iconFor(section.title);
              return (
                <section key={index}>
                  {section.title && <h2><Icon size={19} strokeWidth={1.8} aria-hidden="true" />{section.title}</h2>}
                  <Details section={section} />
                </section>
              );
            })}
          </div>
        )}
      </div>
    </InfoPageShell>
  );
}
