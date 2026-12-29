const LINES = [
  { match: /chest|bust/i, d: 'M71 92H169', x: 120, y: 86 },
  { match: /shoulder/i, d: 'M78 32H162', x: 120, y: 26 },
  { match: /^(?:length|top length|shirt length)/i, d: 'M216 34V212', x: 223, y: 150, side: true },
];

/** Where the chart's own columns are on a top. Null unless at least two of them can be shown. */
export default function GarmentDiagram({ columns }: { columns: string[] }) {
  const shown = LINES.flatMap((line) => {
    const label = columns.find((column) => line.match.test(column));
    return label ? [{ ...line, label }] : [];
  });
  if (shown.length < 2) return null;
  return (
    <svg className="size-diagram" viewBox="0 0 276 226" role="img" aria-label={`Where each measurement is on a top: ${shown.map((line) => line.label).join(', ')}`}>
      <path d="M98 32C104 46 136 46 142 32L162 36L206 74L184 98L169 86V212H71V86L56 98L34 74L78 36Z" fill="#E4F0E8" stroke="#4D9C72" strokeWidth="2" strokeLinejoin="round" />
      <path d="M98 32C102 54 138 54 142 32" fill="none" stroke="#4D9C72" strokeWidth="1.500" />
      {shown.map((line) => (
        <g key={line.label}>
          <path d={line.d} stroke="#123D2B" strokeWidth="1.700" strokeDasharray="5 4" />
          <text x={line.x} y={line.y} textAnchor={line.side ? 'start' : 'middle'}>{line.label}</text>
        </g>
      ))}
    </svg>
  );
}
