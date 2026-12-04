export interface CsvRowError {
  row?: number;
  sku?: string;
  productSlug?: string;
  messages: string[];
}

export interface CsvImportReport {
  applied: boolean;
  dryRun: boolean;
  errors: CsvRowError[];
  productsCreated: number;
  productsUpdated: number;
  rowsWithErrors: number;
  totalRows: number;
  variantsCreated: number;
  variantsUpdated: number;
}

export type CsvImportMode = 'validate' | 'import';
