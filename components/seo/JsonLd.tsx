/**
 * A schema.org block for search engines, rendered on the server. `json` is JSON text; only "<" is
 * written as its JSON escape, so nothing in it can close the script tag and the data stays the same.
 */
export default function JsonLd({ json }: { json: string | null }) {
  if (!json) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json.replace(/</g, '\\u003c') }}
    />
  );
}
