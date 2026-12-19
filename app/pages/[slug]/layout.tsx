import { brandFontVariables } from '../../../lib/brandFonts';

/** Supplies the policy-page fonts to the page and its loading/error states. */
export default function PolicyPagesLayout({ children }: { children: React.ReactNode }) {
  return <div className={brandFontVariables}>{children}</div>;
}
