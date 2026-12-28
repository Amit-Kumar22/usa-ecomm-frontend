// Maps an AI product draft (ProductDraftResponse) onto the Add Product form.
//
// Only the allow-listed fields below can ever reach the form. Prices, cost, stock and
// expiry are never mapped, even if a future response were to include them. Weights and
// box sizes are estimates that only pre-fill the variant form.

import {
  ALLERGEN_OPTIONS,
  APPAREL_GENDER_OPTIONS,
  STITCH_TYPE_OPTIONS,
  type Allergen,
  type NutritionFacts,
  type ProductType,
} from '../types/product.types';
import type { AdminCategory } from '../types/category.types';
import type {
  ProductDraftComplianceNote,
  ProductDraftProvider,
  ProductDraftResponse,
  ProductDraftSource,
  ProductDraftStatus,
  ProductDraftVariant,
  ProductRewriteField,
  ProductRewriteRequest,
} from '../types/product-ai-draft.types';
import { categoryPath, getCategoryProductType } from './product-categories';

export const NUTRITION_FIELDS = [
  { key: 'servingSize', label: 'Serving size', numeric: false },
  { key: 'servingsPerContainer', label: 'Servings per container', numeric: false },
  { key: 'caloriesKcal', label: 'Calories (kcal)', numeric: true },
  { key: 'totalFatMg', label: 'Total fat (mg)', numeric: true },
  { key: 'saturatedFatMg', label: 'Saturated fat (mg)', numeric: true },
  { key: 'transFatMg', label: 'Trans fat (mg)', numeric: true },
  { key: 'cholesterolMg', label: 'Cholesterol (mg)', numeric: true },
  { key: 'sodiumMg', label: 'Sodium (mg)', numeric: true },
  { key: 'totalCarbohydrateMg', label: 'Total carbohydrate (mg)', numeric: true },
  { key: 'dietaryFiberMg', label: 'Dietary fiber (mg)', numeric: true },
  { key: 'totalSugarsMg', label: 'Total sugars (mg)', numeric: true },
  { key: 'addedSugarsMg', label: 'Added sugars (mg)', numeric: true },
  { key: 'proteinMg', label: 'Protein (mg)', numeric: true },
] as const satisfies ReadonlyArray<{ key: keyof NutritionFacts; label: string; numeric: boolean }>;

export type NutritionKey = (typeof NUTRITION_FIELDS)[number]['key'];

/** Product form values the AI may fill. Same shapes as ProductForm's FormState. */
export interface AiDraftFormValues {
  productType?: ProductType;
  name?: string;
  categoryId?: string;
  brand?: string;
  shortDescription?: string;
  description?: string;
  tagsText?: string;
  originPlace?: string;
  hsCode?: string;
  fragile?: boolean;
  veg?: boolean;
  shelfLifeDays?: string;
  ingredients?: string;
  allergens?: Allergen[];
  storageInstructions?: string;
  seoTitle?: string;
  seoDescription?: string;
  fabric?: string;
  fabricComposition?: string;
  gender?: string;
  stitchType?: string;
  workType?: string;
  setContents?: string;
  careInstructions?: string;
  nutrition?: Partial<Record<NutritionKey, string>>;
}

/** The parts of the current form the review compares against (ProductForm's FormState fits). */
export interface AiDraftCurrentForm {
  productType: string;
  name: string;
  categoryId: string;
  brand: string;
  shortDescription: string;
  description: string;
  tagsText: string;
  originPlace: string;
  hsCode: string;
  fragile: boolean;
  veg: boolean;
  shelfLifeDays: string;
  ingredients: string;
  allergens: string[];
  storageInstructions: string;
  seoTitle: string;
  seoDescription: string;
  fabric: string;
  fabricComposition: string;
  gender: string;
  stitchType: string;
  workType: string;
  setContents: string;
  careInstructions: string;
  nutrition: Record<NutritionKey, string>;
}

type TopLevelKey = Exclude<keyof AiDraftFormValues, 'nutrition'>;
export type SuggestionKey = TopLevelKey | `nutrition.${NutritionKey}`;

export type SuggestionKind = 'text' | 'textarea' | 'integer' | 'boolean' | 'select' | 'allergens';
export type SuggestionGroup = 'Basic details' | 'Details' | 'Food' | 'Nutrition facts' | 'Clothing' | 'SEO';
export type SuggestionValue = string | boolean | string[];

export interface DraftSuggestion {
  key: SuggestionKey;
  label: string;
  group: SuggestionGroup;
  kind: SuggestionKind;
  value: SuggestionValue;
  options?: Array<{ value: string; label: string }>;
  source?: ProductDraftSource;
}

/** What the AI said about the values it filled, kept with the form until it is closed. */
export interface AiDraftContext {
  compliance: ProductDraftComplianceNote[];
  /** The value as the AI gave it: the marking goes away once the admin changes the field. */
  sources: Partial<Record<SuggestionKey, { source: ProductDraftSource; value: SuggestionValue }>>;
  variants: ProductDraftVariant[];
  weightsEstimated: boolean;
}

export interface BuiltDraft {
  compliance: ProductDraftComplianceNote[];
  weightsEstimated: boolean;
  productType: ProductType | null;
  suggestions: DraftSuggestion[];
  variants: ProductDraftVariant[];
  warnings: string[];
  generatedBy?: string;
}

const PRODUCT_TYPE_OPTIONS = [
  { value: 'FOOD', label: 'Food' },
  { value: 'APPAREL', label: 'Clothing' },
];

const BOOLEAN_DEFAULTS: Partial<Record<SuggestionKey, boolean>> = { veg: true, fragile: false };

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function nonNegativeInteger(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return String(Math.round(value));
}

function oneOf(value: unknown, options: ReadonlyArray<{ value: string }>): string | null {
  return typeof value === 'string' && options.some((o) => o.value === value) ? value : null;
}

const SEVERITIES = ['HIGH', 'MEDIUM', 'LOW'] as const;

function complianceNotes(raw: unknown): ProductDraftComplianceNote[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((note) => note && typeof note === 'object' && text(note.message))
    .map((note) => ({
      code: text(note.code) ?? '',
      message: note.message.trim(),
      severity: SEVERITIES.includes(note.severity) ? note.severity : 'LOW',
    }))
    .sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity));
}

/** The source the API gave for a form field; its keys are API field names, and nutrition is one entry. */
function sourceOf(sources: ProductDraftResponse['fieldSources'], key: SuggestionKey): ProductDraftSource | undefined {
  if (!sources || typeof sources !== 'object') return undefined;
  if (key.startsWith('nutrition.')) return sources[key] ?? sources.nutrition;
  if (key === 'tagsText') return sources.tags;
  if (key === 'categoryId') return sources.categoryId ?? sources.category;
  return sources[key] ?? sources[`apparel.${key}`];
}

function measure(value: unknown, max: number): number | undefined {
  const rounded = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 0;
  return rounded >= 1 && rounded <= max ? rounded : undefined;
}

/**
 * Turns the API response into validated suggestions for the selected product type.
 * Unknown enum values, non-numeric nutrition and categories that do not exist
 * (or belong to the other product type) are dropped with a warning.
 */
export function buildDraftSuggestions(
  response: ProductDraftResponse,
  requestedType: ProductType,
  categories: AdminCategory[],
): BuiltDraft {
  const warnings = Array.isArray(response.warnings)
    ? response.warnings.filter((w): w is string => typeof w === 'string' && w.trim() !== '').map((w) => w.trim())
    : [];
  const suggestedType = oneOf(response.productType, PRODUCT_TYPE_OPTIONS) as ProductType | null;
  const productType = suggestedType ?? requestedType;
  const suggestions: DraftSuggestion[] = [];

  const add = (s: DraftSuggestion | null) => { if (s) suggestions.push(s); };
  const addText = (key: TopLevelKey, label: string, group: SuggestionGroup, raw: unknown, kind: 'text' | 'textarea' = 'text') => {
    const value = text(raw);
    add(value ? { key, label, group, kind, value } : null);
  };

  // Basic details
  // Always included so the form's type (and category list) matches the draft.
  add({ key: 'productType', label: 'Product type', group: 'Basic details', kind: 'select', value: productType, options: PRODUCT_TYPE_OPTIONS });
  addText('name', 'Product name', 'Basic details', response.name);
  addText('brand', 'Brand', 'Basic details', response.brand);

  const categoryOptions = categories
    .filter((c) => c.active !== false)
    .filter((c) => {
      const type = getCategoryProductType(c, categories);
      return !type || type === productType;
    })
    .map((c) => ({ value: c.publicId, label: categoryPath(c, categories) }));
  const categoryId = text(response.categoryId);
  if (categoryId) {
    if (categoryOptions.some((o) => o.value === categoryId)) {
      add({ key: 'categoryId', label: 'Category', group: 'Basic details', kind: 'select', value: categoryId, options: categoryOptions });
    } else {
      warnings.push('The suggested category is not an active category for this product type, so it was left out. Choose one manually.');
    }
  }

  addText('shortDescription', 'Short description', 'Basic details', response.shortDescription, 'textarea');
  addText('description', 'Full description', 'Basic details', response.description, 'textarea');
  if (Array.isArray(response.tags)) {
    const tags = Array.from(new Set(response.tags.map(text).filter((t): t is string => Boolean(t))));
    if (tags.length) add({ key: 'tagsText', label: 'Tags (comma separated)', group: 'Basic details', kind: 'text', value: tags.join(', ') });
  }

  // Details
  addText('originPlace', 'Origin place', 'Details', response.originPlace);
  addText('hsCode', 'HS code (confirm before publishing)', 'Details', response.hsCode);
  if (typeof response.fragile === 'boolean') {
    add({ key: 'fragile', label: 'Fragile', group: 'Details', kind: 'boolean', value: response.fragile });
  }

  if (productType === 'FOOD') {
    if (typeof response.veg === 'boolean') {
      add({ key: 'veg', label: 'Vegetarian', group: 'Food', kind: 'boolean', value: response.veg });
    }
    const shelfLife = nonNegativeInteger(response.shelfLifeDays);
    if (shelfLife && shelfLife !== '0') add({ key: 'shelfLifeDays', label: 'Shelf life (days)', group: 'Food', kind: 'integer', value: shelfLife });
    addText('ingredients', 'Ingredients', 'Food', response.ingredients, 'textarea');
    if (Array.isArray(response.allergens)) {
      const allergens = Array.from(new Set(response.allergens.filter((a) => oneOf(a, ALLERGEN_OPTIONS))));
      if (allergens.length) add({ key: 'allergens', label: 'Allergens', group: 'Food', kind: 'allergens', value: allergens });
    }
    addText('storageInstructions', 'Storage instructions', 'Food', response.storageInstructions, 'textarea');

    const nutrition = response.nutrition && typeof response.nutrition === 'object' ? response.nutrition : null;
    if (nutrition) {
      for (const field of NUTRITION_FIELDS) {
        const raw = nutrition[field.key];
        const value = field.numeric ? nonNegativeInteger(raw) : text(raw);
        if (value !== null) {
          add({ key: `nutrition.${field.key}`, label: field.label, group: 'Nutrition facts', kind: field.numeric ? 'integer' : 'text', value });
        }
      }
    }
  } else {
    const apparel = response.apparel && typeof response.apparel === 'object' ? response.apparel : null;
    if (apparel) {
      addText('fabric', 'Fabric', 'Clothing', apparel.fabric);
      addText('fabricComposition', 'Fabric composition', 'Clothing', apparel.fabricComposition);
      const gender = oneOf(apparel.gender, APPAREL_GENDER_OPTIONS);
      if (gender) add({ key: 'gender', label: 'Gender', group: 'Clothing', kind: 'select', value: gender, options: [...APPAREL_GENDER_OPTIONS] });
      const stitch = oneOf(apparel.stitchType, STITCH_TYPE_OPTIONS);
      if (stitch) add({ key: 'stitchType', label: 'Stitch type', group: 'Clothing', kind: 'select', value: stitch, options: [...STITCH_TYPE_OPTIONS] });
      addText('workType', 'Work type', 'Clothing', apparel.workType);
      addText('setContents', 'Set contents', 'Clothing', apparel.setContents);
      addText('careInstructions', 'Care instructions', 'Clothing', apparel.careInstructions, 'textarea');
    }
  }

  // SEO
  addText('seoTitle', 'SEO title', 'SEO', response.seoTitle);
  addText('seoDescription', 'SEO description', 'SEO', response.seoDescription, 'textarea');

  const variants = Array.isArray(response.variants)
    ? response.variants
        .filter((v): v is ProductDraftVariant => Boolean(v) && typeof v === 'object')
        .map((v) => ({
          name: text(v.name) ?? undefined,
          size: productType === 'APPAREL' ? text(v.size) ?? undefined : undefined,
          colour: productType === 'APPAREL' ? text(v.colour) ?? undefined : undefined,
          colourHex: productType === 'APPAREL' && typeof v.colourHex === 'string' && /^#[0-9a-f]{6}$/i.test(v.colourHex)
            ? v.colourHex
            : undefined,
          netWeightG: measure(v.netWeightG, 100000),
          shippingWeightG: measure(v.shippingWeightG, 100000),
          lengthMm: measure(v.lengthMm, 2000),
          widthMm: measure(v.widthMm, 2000),
          heightMm: measure(v.heightMm, 2000),
        }))
        .filter((v) => v.name || v.size || v.colour || v.netWeightG || v.shippingWeightG)
    : [];

  return {
    productType,
    compliance: complianceNotes(response.compliance),
    weightsEstimated: response.fieldSources?.weights === 'ESTIMATE',
    suggestions: suggestions.map((s) => ({ ...s, source: s.key === 'productType' ? undefined : sourceOf(response.fieldSources, s.key) })),
    variants,
    warnings,
    generatedBy: text(response.generatedBy) ?? undefined,
  };
}

export function currentValueOf(form: AiDraftCurrentForm, key: SuggestionKey): SuggestionValue {
  if (key.startsWith('nutrition.')) return form.nutrition[key.slice('nutrition.'.length) as NutritionKey] ?? '';
  return form[key as TopLevelKey] as SuggestionValue;
}

function normalized(value: SuggestionValue): string {
  if (Array.isArray(value)) return [...value].sort().join(',');
  if (typeof value === 'boolean') return String(value);
  return value.trim().replace(/\s+/g, ' ');
}

/** True when the admin already has a value here that the suggestion would replace. */
export function wouldOverwrite(form: AiDraftCurrentForm, suggestion: DraftSuggestion): boolean {
  const current = currentValueOf(form, suggestion.key);
  if (typeof current === 'boolean') {
    // Checkboxes always have a value; only treat a non-default choice as entered by the admin.
    const fallback = BOOLEAN_DEFAULTS[suggestion.key];
    return current !== fallback && current !== suggestion.value;
  }
  if (Array.isArray(current) ? current.length === 0 : !String(current ?? '').trim()) return false;
  return normalized(current) !== normalized(suggestion.value);
}

export function sameValue(a: SuggestionValue, b: SuggestionValue): boolean {
  return normalized(a) === normalized(b);
}

/** How a form field should be marked: only while it still holds the AI's own value. */
export function markedSource(context: AiDraftContext | null, form: AiDraftCurrentForm, key: SuggestionKey): 'ESTIMATE' | 'LABEL' | null {
  const entry = context?.sources[key];
  if (!entry || (entry.source !== 'ESTIMATE' && entry.source !== 'LABEL')) return null;
  return sameValue(currentValueOf(form, key), entry.value) ? entry.source : null;
}

export function isEmptySuggestionValue(value: SuggestionValue): boolean {
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'boolean') return false;
  return !value.trim();
}

/** Converts accepted suggestions into form values. */
export function suggestionsToFormValues(suggestions: DraftSuggestion[]): AiDraftFormValues {
  const values: AiDraftFormValues = {};
  const target = values as Record<string, unknown>;
  for (const s of suggestions) {
    if (isEmptySuggestionValue(s.value)) continue;
    const value = typeof s.value === 'string' ? s.value.trim() : s.value;
    if (s.key.startsWith('nutrition.')) {
      values.nutrition = { ...values.nutrition, [s.key.slice('nutrition.'.length)]: value as string };
    } else {
      target[s.key] = value;
    }
  }
  return values;
}

export function displayValue(suggestion: Pick<DraftSuggestion, 'kind' | 'options'>, value: SuggestionValue): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    return value.map((v) => ALLERGEN_OPTIONS.find((o) => o.value === v)?.label ?? v).join(', ') || 'None';
  }
  if (suggestion.options) return suggestion.options.find((o) => o.value === value)?.label ?? value;
  return value;
}

/** Providers offered in the "Fill with AI" popup; `value` is sent to the API as-is. */
export const PRODUCT_DRAFT_PROVIDERS: ReadonlyArray<{ value: ProductDraftProvider; label: string }> = [
  { value: 'GEMINI', label: 'Gemini' },
  { value: 'CLAUDE', label: 'Claude' },
];

export const DEFAULT_PRODUCT_DRAFT_PROVIDER: ProductDraftProvider = 'GEMINI';

/** The AIs set up on the server and the one to start with. The default is used only if it is set up. */
export function draftProviders(status: ProductDraftStatus | null): {
  options: ReadonlyArray<{ value: ProductDraftProvider; label: string }>;
  initial: ProductDraftProvider;
} {
  const listed = (Array.isArray(status?.providers) ? status.providers : [])
    .filter((p) => p && PRODUCT_DRAFT_PROVIDERS.some((known) => known.value === p.id))
    .map((p) => ({ value: p.id, label: p.name?.trim() || p.id }));
  const options = listed.length ? listed : PRODUCT_DRAFT_PROVIDERS;
  const wanted = status?.defaultProvider ?? DEFAULT_PRODUCT_DRAFT_PROVIDER;
  return { options, initial: options.some((o) => o.value === wanted) ? wanted : options[0].value };
}

/* ---------- Rewriting one field ---------- */

export type RewriteFieldKey = 'name' | 'shortDescription' | 'description' | 'seoTitle' | 'seoDescription' | 'tagsText';

/** `max` is the product API's limit for the field. */
export const REWRITE_FIELDS: Record<RewriteFieldKey, { field: ProductRewriteField; label: string; max: number }> = {
  name: { field: 'NAME', label: 'Name', max: 160 },
  shortDescription: { field: 'SHORT_DESCRIPTION', label: 'Short description', max: 500 },
  description: { field: 'DESCRIPTION', label: 'Description', max: 20000 },
  seoTitle: { field: 'SEO_TITLE', label: 'SEO title', max: 160 },
  seoDescription: { field: 'SEO_DESCRIPTION', label: 'SEO description', max: 320 },
  tagsText: { field: 'TAGS', label: 'Tags', max: 0 },
};

export const REWRITE_INSTRUCTION_MAX = 300;
const DETAILS_MAX = 5000;

/** The rewrite request for a field: the AI uses only these facts, so the rest of the form goes along. */
export function buildRewriteRequest(
  key: RewriteFieldKey,
  form: AiDraftCurrentForm,
  categoryName: string,
  provider: ProductDraftProvider,
): Omit<ProductRewriteRequest, 'instruction'> {
  const food = form.productType === 'FOOD';
  const facts: Array<[string, string]> = [
    ['Brand', form.brand],
    ['Category', categoryName],
    ['Origin', form.originPlace],
    ...(food ? [
      ['Ingredients', form.ingredients],
      ['Allergens', form.allergens.join(', ')],
      ['Shelf life', form.shelfLifeDays ? `${form.shelfLifeDays} days` : ''],
      ['Storage', form.storageInstructions],
    ] as Array<[string, string]> : [
      ['Fabric', form.fabric],
      ['Fabric composition', form.fabricComposition],
      ['Work', form.workType],
      ['Set contents', form.setContents],
      ['Care', form.careInstructions],
    ] as Array<[string, string]>),
    ...(key === 'shortDescription' ? [] : [['Short description', form.shortDescription] as [string, string]]),
    // Last: it is the longest, so it is what the limit cuts.
    ...(key === 'description' ? [] : [['Description', form.description] as [string, string]]),
  ];
  const details = facts.filter(([, value]) => value.trim()).map(([label, value]) => `${label}: ${value.trim()}`).join('\n').slice(0, DETAILS_MAX);
  const currentValue = form[key].trim().slice(0, 20000);
  const productName = form.name.trim().slice(0, 160);
  return {
    field: REWRITE_FIELDS[key].field,
    provider,
    ...(currentValue ? { currentValue } : {}),
    ...(details ? { details } : {}),
    ...(productName ? { productName } : {}),
    ...(form.productType === 'FOOD' || form.productType === 'APPAREL' ? { productType: form.productType } : {}),
  };
}

/** Tags the product API accepts: up to 20, each up to 40 characters. The form splits on commas. */
export function usableTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const tags = raw.map((tag) => (text(tag) ?? '').replace(/,/g, ' ').trim()).filter((tag) => tag && tag.length <= 40);
  return Array.from(new Set(tags)).slice(0, 20);
}

export function rewriteErrorMessage(error: unknown): string {
  const { status, data } = (error ?? {}) as { status?: number; data?: { detail?: unknown } | null };
  const detail = text(data?.detail);
  switch (status) {
    case 401: return 'Your session has expired. Please sign in again to continue.';
    case 403: return 'AI drafting requires an ADMIN or SUPER_ADMIN account.';
    case 429: return 'Aaj ki AI limit khatam / AI busy hai, thodi der baad try karein';
    case 503: return 'AI abhi available nahi hai. Thodi der baad try karein.';
    case 400: return detail ?? 'AI yeh text nahi likh paya. Instruction badal kar try karein.';
    default: return error instanceof TypeError
      ? 'Could not reach the server. Check your connection and try again.'
      : 'AI se jawab nahi mila. Dobara try karein.';
  }
}
