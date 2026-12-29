const PETALS = Array.from({ length: 8 }, (_, index) => index * 45);

function Thekua({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 50})`}>
      <circle r="50" fill="#C98B3C" />
      <circle r="44" fill="#DBA255" />
      <circle r="38" fill="none" stroke="#A96C25" strokeWidth="2.200" strokeDasharray="1 6" strokeLinecap="round" />
      {PETALS.map((angle) => (
        <path key={angle} transform={`rotate(${angle})`} d="M0-7C8-15 8-25 0-32C-8-25-8-15 0-7Z" fill="none" stroke="#A96C25" strokeWidth="2.200" />
      ))}
      <circle r="4.500" fill="#A96C25" />
    </g>
  );
}

/** Three stamped thekua on a leaf, for the blog's header. */
export default function ThekuaArt() {
  return (
    <svg className="blog-hero-art" viewBox="0 0 250 130" aria-hidden="true">
      <path d="M6 92C50 22 168 2 244 34C214 112 92 146 6 92Z" fill="#4D9C72" />
      <path d="M6 92C82 84 168 62 244 34M70 84L92 40M112 75L138 27M154 63L182 22M84 82L122 114M126 72L166 100M168 58L204 78" fill="none" stroke="#123D2B" strokeOpacity=".35" strokeWidth="1.500" />
      <Thekua x={86} y={66} r={31} />
      <Thekua x={166} y={55} r={29} />
      <Thekua x={130} y={89} r={33} />
    </svg>
  );
}
