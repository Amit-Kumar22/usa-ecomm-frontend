import MarkdownRenderer from '../common/MarkdownRenderer';
import GarmentDiagram from './GarmentDiagram';
import InfoPageShell, { type InfoPageProps } from './InfoPageShell';
import { parseSections, parseSizeBlocks, type SizeTable } from '../../lib/infoPage';
import { getSupportedPageMeta } from '../../types/page.types';

function SizeChart({ table, label }: { table: SizeTable; label: string }) {
  return (
    <div className="size-table-scroll" role="region" aria-label={label} tabIndex={0}>
      <table className="size-table">
        <thead>
          <tr>
            {table.columns.map((column, index) => (
              <th key={index} scope="col">{column.label}{column.unit && <> <small>({column.unit})</small></>}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) => (column === 0
                ? <th key={column} scope="row"><span>{cell}</span></th>
                : <td key={column}>{cell || '–'}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One section per heading (Women, Men, How to measure…), with its charts as real tables. */
export default function SizeGuidePage({ body, ...page }: InfoPageProps) {
  const sections = parseSections(body).map((section) => ({ ...section, blocks: parseSizeBlocks(section.body) }));
  const titled = sections.filter((section) => section.title);
  return (
    <InfoPageShell variant="sizes" {...page} intro={<p>{getSupportedPageMeta(page.slug)?.description}</p>}>
      {titled.length > 2 && (
        <nav className="size-topics" aria-label="Size guide sections">
          {sections.map((section, index) => section.title && <a key={index} href={`#size-${index + 1}`}>{section.title}</a>)}
        </nav>
      )}
      {sections.map((section, index) => {
        const measuring = /measur/i.test(section.title);
        return (
          <section key={index} id={`size-${index + 1}`} className={`size-section${measuring ? ' is-measuring' : ''}`}>
            {section.title && <h2>{section.number && `${section.number}. `}{section.title}</h2>}
            {section.blocks.map((block, blockIndex) => (block.type === 'text'
              ? <MarkdownRenderer key={blockIndex} content={block.body} />
              : (
                <div key={blockIndex} className="size-chart">
                  <SizeChart table={block.table} label={section.title || page.title} />
                  <GarmentDiagram columns={block.table.columns.map((column) => column.label)} />
                </div>
              )))}
          </section>
        );
      })}
    </InfoPageShell>
  );
}
