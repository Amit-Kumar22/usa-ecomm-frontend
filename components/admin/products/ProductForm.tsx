'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Edit3,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { adminProductService } from '../../../services/admin/admin-product.service';
import { toAdminError, type AdminErrorInfo } from '../../../lib/admin-api-errors';
import type { AdminCategory } from '../../../types/category.types';
import {
  ALLERGEN_OPTIONS,
  APPAREL_GENDER_OPTIONS,
  STITCH_TYPE_OPTIONS,
  type AdminProduct,
  type Allergen,
  type NutritionFacts,
  type ProductRequest,
  type ProductStatus,
  type ProductType,
  type SizeChart,
  type SizeChartRow,
} from '../../../types/product.types';
import ProductStatusBadge from './ProductStatusBadge';
import HsCodeField from './HsCodeField';
import ProductVariants from './ProductVariants';
import ProductImages from './ProductImages';
import ProductDetailsView from './ProductDetailsView';
import AdminErrorAlert from './AdminErrorAlert';
import { categoryPath, getCategoryProductType } from '../../../lib/product-categories';
import AiProductDraftDialog from './AiProductDraftDialog';
import aiStyles from './AiProductDraft.module.css';
import AiComplianceBox from './AiComplianceBox';
import AiRewriteDialog from './AiRewriteDialog';
import AiSourceBadge from './AiSourceBadge';
import {
  REWRITE_FIELDS,
  buildRewriteRequest,
  draftProviders,
  markedSource,
  type AiDraftContext,
  type AiDraftFormValues,
  type RewriteFieldKey,
  type SuggestionKey,
} from '../../../lib/product-ai-draft';
import type { ProductDraftStatus } from '../../../types/product-ai-draft.types';

export type ProductModalTab =
  | 'basic'
  | 'details'
  | 'ingredients'
  | 'nutrition'
  | 'storage'
  | 'apparel'
  | 'seo'
  | 'variants'
  | 'images';

interface ProductFormProps {
  open: boolean;
  mode: 'create' | 'edit' | 'view';
  initialTab?: ProductModalTab;
  productId?: string | null;
  categories: AdminCategory[];
  categoriesLoading?: boolean;
  categoriesError?: string;
  token: string | null;
  /** From GET /admin/catalog/products/ai-draft; when enabled, shows "Fill with AI" (new products) and the rewrite buttons. */
  aiDraftStatus?: ProductDraftStatus | null;
  onClose: () => void;
  /** `message` is passed only when a new item was created. */
  onSaved: (message?: string) => void;
}

interface FormState {
  name: string;
  slug: string;
  productType: ProductType | '';
  brand: string;
  categoryId: string;
  shortDescription: string;
  description: string;
  tagsText: string;
  countryOfOrigin: string;
  originPlace: string;
  originStory: string;
  veg: boolean;
  fragile: boolean;
  shelfLifeDays: string;
  hsCode: string;
  ingredients: string;
  allergens: Allergen[];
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
  sizeChart: {
    unit: 'IN' | 'CM';
    columns: string[];
    rows: Array<{ size: string; values: string[] }>;
  };
  nutrition: {
    servingSize: string;
    servingsPerContainer: string;
    caloriesKcal: string;
    totalFatMg: string;
    saturatedFatMg: string;
    transFatMg: string;
    cholesterolMg: string;
    sodiumMg: string;
    totalCarbohydrateMg: string;
    dietaryFiberMg: string;
    totalSugarsMg: string;
    addedSugarsMg: string;
    proteinMg: string;
  };
}

const emptySizeChart = {
  unit: 'CM' as const,
  columns: [] as string[],
  rows: [] as Array<{ size: string; values: string[] }>,
};

const emptyNutrition = {
  servingSize: '',
  servingsPerContainer: '',
  caloriesKcal: '',
  totalFatMg: '',
  saturatedFatMg: '',
  transFatMg: '',
  cholesterolMg: '',
  sodiumMg: '',
  totalCarbohydrateMg: '',
  dietaryFiberMg: '',
  totalSugarsMg: '',
  addedSugarsMg: '',
  proteinMg: '',
};

const emptyState: FormState = {
  name: '',
  slug: '',
  productType: '',
  brand: '',
  categoryId: '',
  shortDescription: '',
  description: '',
  tagsText: '',
  countryOfOrigin: 'IN',
  originPlace: '',
  originStory: '',
  veg: true,
  fragile: false,
  shelfLifeDays: '',
  hsCode: '',
  ingredients: '',
  allergens: [],
  storageInstructions: '',
  seoTitle: '',
  seoDescription: '',
  fabric: '',
  fabricComposition: '',
  gender: '',
  stitchType: '',
  workType: '',
  setContents: '',
  careInstructions: '',
  sizeChart: { ...emptySizeChart },
  nutrition: { ...emptyNutrition },
};

function strNum(v?: number | null): string {
  return v === null || v === undefined ? '' : String(v);
}

function toFormState(p: AdminProduct): FormState {
  const apparelSizeChart = p.apparel?.sizeChart ?? p.sizeChart;
  return {
    name: p.name ?? '',
    slug: p.slug ?? '',
    productType: p.productType ?? '',
    brand: p.brand ?? '',
    categoryId: p.categoryId ?? '',
    shortDescription: p.shortDescription ?? '',
    description: p.description ?? '',
    tagsText: Array.isArray(p.tags) ? p.tags.join(', ') : '',
    countryOfOrigin: p.countryOfOrigin ?? 'IN',
    originPlace: p.originPlace ?? '',
    originStory: p.originStory ?? '',
    veg: p.veg ?? true,
    fragile: p.fragile ?? false,
    shelfLifeDays: strNum(p.shelfLifeDays),
    hsCode: p.hsCode ?? '',
    ingredients: p.ingredients ?? '',
    allergens: Array.isArray(p.allergens) ? p.allergens : [],
    storageInstructions: p.storageInstructions ?? '',
    seoTitle: p.seoTitle ?? '',
    seoDescription: p.seoDescription ?? '',
    fabric: p.apparel?.fabric ?? p.fabric ?? '',
    fabricComposition: p.apparel?.fabricComposition ?? p.fabricComposition ?? '',
    gender: p.apparel?.gender ?? p.gender ?? '',
    stitchType: p.apparel?.stitchType ?? p.stitchType ?? '',
    workType: p.apparel?.workType ?? p.workType ?? '',
    setContents: p.apparel?.setContents ?? p.setContents ?? '',
    careInstructions: p.apparel?.careInstructions ?? p.careInstructions ?? '',
    sizeChart: apparelSizeChart
      ? {
          unit: apparelSizeChart.unit,
          columns: Array.isArray(apparelSizeChart.columns)
            ? apparelSizeChart.columns
            : [],
          rows: Array.isArray(apparelSizeChart.rows)
            ? apparelSizeChart.rows.map((r) => ({
                size: r.size ?? '',
                values: Array.isArray(r.values) ? r.values : [],
              }))
            : [],
        }
      : { ...emptySizeChart },
    nutrition: {
      servingSize: p.nutrition?.servingSize ?? '',
      servingsPerContainer: p.nutrition?.servingsPerContainer ?? '',
      caloriesKcal: strNum(p.nutrition?.caloriesKcal),
      totalFatMg: strNum(p.nutrition?.totalFatMg),
      saturatedFatMg: strNum(p.nutrition?.saturatedFatMg),
      transFatMg: strNum(p.nutrition?.transFatMg),
      cholesterolMg: strNum(p.nutrition?.cholesterolMg),
      sodiumMg: strNum(p.nutrition?.sodiumMg),
      totalCarbohydrateMg: strNum(p.nutrition?.totalCarbohydrateMg),
      dietaryFiberMg: strNum(p.nutrition?.dietaryFiberMg),
      totalSugarsMg: strNum(p.nutrition?.totalSugarsMg),
      addedSugarsMg: strNum(p.nutrition?.addedSugarsMg),
      proteinMg: strNum(p.nutrition?.proteinMg),
    },
  };
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function getPublishChecklistErrors(
  product: AdminProduct | null,
  categories: AdminCategory[],
): string[] {
  if (!product) return ['Product must be saved first.'];
  const missing: string[] = [];

  const cat = categories.find((c) => c.publicId === product.categoryId);
  const categoryType = cat ? getCategoryProductType(cat, categories) : null;
  if (!product.categoryId) {
    missing.push('Category is required.');
  } else if (cat && cat.active === false) {
    missing.push(`Category "${cat.name}" is inactive; select an active category.`);
  } else if (categoryType && categoryType !== product.productType) {
    missing.push(`Category "${cat?.name ?? product.categoryId}" is not mapped to ${product.productType}.`);
  }

  const activeVariants = (product.variants || []).filter((v) => v.active);
  if (activeVariants.length === 0) {
    missing.push('At least one active variant (pack size) is required.');
  }

  if (!product.images || product.images.length === 0) {
    missing.push('At least one product image is required.');
  }

  if (!product.hsCode?.trim()) {
    missing.push('HS Code is required.');
  }

  if (product.productType === 'FOOD' && !product.ingredients?.trim()) {
    missing.push('Ingredients are required.');
  }

  if (product.productType === 'FOOD' && (!product.shelfLifeDays || product.shelfLifeDays <= 0)) {
    missing.push('Shelf life (days) is required.');
  }

  if (product.productType === 'APPAREL' && !(product.apparel?.fabricComposition ?? product.fabricComposition)?.trim()) {
    missing.push('Fabric composition is required for clothing labels and customs.');
  }

  if (product.productType === 'APPAREL' && !(product.apparel?.careInstructions ?? product.careInstructions)?.trim()) {
    missing.push('Care instructions are required for clothing.');
  }

  if (product.productType === 'FOOD') {
    const requiredNutritionKeys: Array<[keyof NutritionFacts, string]> = [
      ['servingSize', 'Serving Size'],
      ['servingsPerContainer', 'Servings Per Container'],
      ['caloriesKcal', 'Calories'],
      ['totalFatMg', 'Total Fat'],
      ['saturatedFatMg', 'Saturated Fat'],
      ['transFatMg', 'Trans Fat'],
      ['cholesterolMg', 'Cholesterol'],
      ['sodiumMg', 'Sodium'],
      ['totalCarbohydrateMg', 'Total Carbohydrates'],
      ['dietaryFiberMg', 'Dietary Fiber'],
      ['totalSugarsMg', 'Total Sugars'],
      ['addedSugarsMg', 'Added Sugars'],
      ['proteinMg', 'Protein'],
    ];

    const missingNutrition = requiredNutritionKeys
      .filter(([key]) => {
        const val = product.nutrition?.[key];
        return val === null || val === undefined || val === '';
      })
      .map(([, label]) => label);

    if (missingNutrition.length > 0) {
      missing.push(`Complete Nutrition Facts required (missing: ${missingNutrition.join(', ')}).`);
    }
  }

  return missing;
}

export default function ProductForm({
  open,
  mode: initialMode,
  initialTab = 'basic',
  productId,
  categories,
  categoriesLoading = false,
  categoriesError = '',
  token,
  aiDraftStatus = null,
  onClose,
  onSaved,
}: ProductFormProps) {
  const [mode, setMode] = useState<'create' | 'edit' | 'view'>(initialMode);
  const [tab, setTab] = useState<ProductModalTab>(initialTab);
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [form, setForm] = useState<FormState>(emptyState);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishBlocked, setPublishBlocked] = useState(false);
  const [error, setErrorInfo] = useState<AdminErrorInfo | null>(null);
  const [success, setSuccess] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<ProductStatus | null>(null);
  const [aiDraftOpen, setAiDraftOpen] = useState(false);
  const aiDraftEnabled = aiDraftStatus?.enabled === true;
  const [aiContext, setAiContext] = useState<AiDraftContext | null>(null);
  /** Per created product, so its variant estimates are still there when it is opened again from this page. */
  const aiContexts = useRef(new Map<string, AiDraftContext>());
  const [rewriting, setRewriting] = useState<RewriteFieldKey | null>(null);
  const busyRef = useRef(false);
  /** Plain-text error (client-side validation). API errors go through setErrorInfo(toAdminError(...)). */
  const setError = (message: string) => setErrorInfo(message ? { message, details: [] } : null);
  const categoryOptions = useMemo(
    () => categories.filter((category) => {
      if (!form.productType) return false;
      const categoryType = getCategoryProductType(category, categories);
      if (categoryType) return categoryType === form.productType;
      return true;
    }),
    [categories, form.productType],
  );

  const loadProduct = async (id: string, { quiet = false }: { quiet?: boolean } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const data = await adminProductService.get(id, token);
      setProduct(data);
      setForm(toFormState(data));
      setLoadFailed(false);
    } catch (err: unknown) {
      setErrorInfo(toAdminError(err, 'Failed to load product details.', 'Product'));
      if (!quiet) setLoadFailed(true);
    } finally {
      if (!quiet) setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setTab(initialTab);
    setError('');
    setSuccess('');
    setPublishBlocked(false);
    setPendingStatus(null);
    setLoadFailed(false);
    setAiDraftOpen(false);
    setRewriting(null);
    setAiContext(initialMode !== 'create' && productId ? aiContexts.current.get(productId) ?? null : null);
    setSlugTouched(initialMode !== 'create');

    if (initialMode === 'create') {
      setProduct(null);
      setForm({ ...emptyState });
    } else if (productId) {
      setProduct(null);
      setForm({ ...emptyState });
      loadProduct(productId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, initialTab, productId]);

  const publishErrors = useMemo(
    () => getPublishChecklistErrors(product, categories),
    [product, categories],
  );

  if (!open) return null;

  const isReadOnly = mode === 'view';

  const updateAiContext = (next: AiDraftContext) => {
    setAiContext(next);
    if (product?.publicId) aiContexts.current.set(product.publicId, next);
  };

  /** Yellow border while the field still holds the AI's guess. */
  const aiMark = (key: SuggestionKey) => (!isReadOnly && markedSource(aiContext, form, key) === 'ESTIMATE' ? aiStyles.estimate : '');
  const aiField = (key: SuggestionKey) => `field ${aiMark(key)}`.trim();

  /** Under a field: where the AI got the value, and "write it again" where the API can. */
  const aiTools = (key: SuggestionKey) => {
    if (isReadOnly) return null;
    const source = markedSource(aiContext, form, key);
    const canRewrite = aiDraftEnabled && key in REWRITE_FIELDS;
    if (!source && !canRewrite) return null;
    return (
      <span className={aiStyles.tools}>
        <AiSourceBadge
          source={source}
          onConfirm={() => {
            if (!aiContext) return;
            const { [key]: _confirmed, ...sources } = aiContext.sources;
            updateAiContext({ ...aiContext, sources });
          }}
        />
        {canRewrite && (
          <button type="button" className={aiStyles.rewrite} onClick={() => setRewriting(key as RewriteFieldKey)} disabled={saving} aria-label={`AI se dobara likho: ${REWRITE_FIELDS[key as RewriteFieldKey].label}`}>
            ✨ AI se dobara likho
          </button>
        )}
      </span>
    );
  };

  const setName = (value: string) => setForm((prev) => ({
    ...prev,
    name: value,
    slug: !slugTouched && mode === 'create' ? slugify(value) : prev.slug,
  }));

  const applyRewrite = (key: RewriteFieldKey, value: string) => {
    if (key === 'name') setName(value);
    else setForm((prev) => ({ ...prev, [key]: value }));
    setRewriting(null);
  };

  const toggleAllergen = (a: Allergen) => {
    if (isReadOnly) return;
    setForm((prev) => ({
      ...prev,
      allergens: prev.allergens.includes(a)
        ? prev.allergens.filter((x) => x !== a)
        : [...prev.allergens, a],
    }));
  };

  /** Switches type, keeping the category only if it fits and clearing the other type's details. */
  const withProductType = (previous: FormState, productType: ProductType): FormState => {
      if (previous.productType === productType) return previous;
      const currentCategory = categories.find((category) => category.publicId === previous.categoryId);
      const currentCategoryType = currentCategory
        ? getCategoryProductType(currentCategory, categories)
        : null;
      const categoryId = currentCategory
        && (currentCategoryType === productType || !currentCategoryType)
        ? previous.categoryId
        : '';
      return {
        ...previous,
        productType,
        categoryId,
        ...(productType === 'APPAREL'
          ? {
              ingredients: '',
              allergens: [],
              shelfLifeDays: '',
              storageInstructions: '',
              nutrition: { ...emptyNutrition },
              veg: true,
            }
          : {
              fabric: '',
              fabricComposition: '',
              gender: '',
              stitchType: '',
              workType: '',
              setContents: '',
              careInstructions: '',
              sizeChart: { ...emptySizeChart },
            }),
      };
  };

  const changeProductType = (productType: ProductType) => {
    if (isReadOnly) return;
    setForm((previous) => withProductType(previous, productType));
    setError('');
  };

  /** Merges reviewed AI suggestions into the form. Nothing is saved until the admin clicks Save. */
  const applyAiDraft = (values: AiDraftFormValues, appliedCount: number, context: AiDraftContext) => {
    if (isReadOnly) return;
    // An earlier draft's marks stay on fields this one did not fill.
    setAiContext((previous) => ({ ...context, sources: { ...previous?.sources, ...context.sources } }));
    setForm((previous) => {
      const { productType, nutrition, ...fields } = values;
      let next = productType ? withProductType(previous, productType) : previous;
      next = { ...next, ...fields };
      if (nutrition) next = { ...next, nutrition: { ...next.nutrition, ...nutrition } };
      if (fields.name && mode === 'create' && !slugTouched) next = { ...next, slug: slugify(fields.name) };
      return next;
    });
    setAiDraftOpen(false);
    setTab('basic');
    setError('');
    setSuccess(
      `AI suggestions applied to ${appliedCount} field${appliedCount === 1 ? '' : 's'}. Review every tab, then click Save changes. `
      + 'Price, cost, stock and expiry are added by you in Variants after saving.',
    );
  };

  const buildPayload = (): ProductRequest => {
    if (form.productType !== 'FOOD' && form.productType !== 'APPAREL') {
      throw new Error('Select FOOD or CLOTHING before saving the product.');
    }
    const n = form.nutrition;
    const nutritionObj: NutritionFacts = {};
    if (n.servingSize.trim()) nutritionObj.servingSize = n.servingSize.trim();
    if (n.servingsPerContainer.trim()) nutritionObj.servingsPerContainer = n.servingsPerContainer.trim();
    if (n.caloriesKcal !== '') nutritionObj.caloriesKcal = Number(n.caloriesKcal);
    if (n.totalFatMg !== '') nutritionObj.totalFatMg = Number(n.totalFatMg);
    if (n.saturatedFatMg !== '') nutritionObj.saturatedFatMg = Number(n.saturatedFatMg);
    if (n.transFatMg !== '') nutritionObj.transFatMg = Number(n.transFatMg);
    if (n.cholesterolMg !== '') nutritionObj.cholesterolMg = Number(n.cholesterolMg);
    if (n.sodiumMg !== '') nutritionObj.sodiumMg = Number(n.sodiumMg);
    if (n.totalCarbohydrateMg !== '') nutritionObj.totalCarbohydrateMg = Number(n.totalCarbohydrateMg);
    if (n.dietaryFiberMg !== '') nutritionObj.dietaryFiberMg = Number(n.dietaryFiberMg);
    if (n.totalSugarsMg !== '') nutritionObj.totalSugarsMg = Number(n.totalSugarsMg);
    if (n.addedSugarsMg !== '') nutritionObj.addedSugarsMg = Number(n.addedSugarsMg);
    if (n.proteinMg !== '') nutritionObj.proteinMg = Number(n.proteinMg);

    const tags = Array.from(
      new Set(
        form.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    );

    const payload: ProductRequest = {
      name: form.name.trim(),
      productType: form.productType,
      categoryId: form.categoryId,
      tags,
      fragile: form.fragile,
    };

    if (form.slug.trim()) payload.slug = form.slug.trim();
    if (form.brand.trim()) payload.brand = form.brand.trim();
    if (form.shortDescription.trim()) payload.shortDescription = form.shortDescription.trim();
    if (form.description.trim()) payload.description = form.description.trim();
    if (form.originPlace.trim()) payload.originPlace = form.originPlace.trim();
    if (form.originStory.trim()) payload.originStory = form.originStory.trim();
    if (form.hsCode.trim()) payload.hsCode = form.hsCode.trim();
    if (form.seoTitle.trim()) payload.seoTitle = form.seoTitle.trim();
    if (form.seoDescription.trim()) payload.seoDescription = form.seoDescription.trim();
    if (form.productType === 'FOOD') {
      payload.allergens = form.allergens;
      payload.veg = form.veg;
      if (form.ingredients.trim()) payload.ingredients = form.ingredients.trim();
      if (form.shelfLifeDays !== '') payload.shelfLifeDays = Number(form.shelfLifeDays);
      if (form.storageInstructions.trim()) payload.storageInstructions = form.storageInstructions.trim();
      if (Object.keys(nutritionObj).length > 0) payload.nutrition = nutritionObj;
    } else {
      const apparel: NonNullable<ProductRequest['apparel']> = {};
      if (form.fabric.trim()) apparel.fabric = form.fabric.trim();
      if (form.fabricComposition.trim()) apparel.fabricComposition = form.fabricComposition.trim();
      if (form.gender.trim()) apparel.gender = form.gender.trim();
      if (form.stitchType.trim()) apparel.stitchType = form.stitchType.trim();
      if (form.workType.trim()) apparel.workType = form.workType.trim();
      if (form.setContents.trim()) apparel.setContents = form.setContents.trim();
      if (form.careInstructions.trim()) apparel.careInstructions = form.careInstructions.trim();
      if (form.sizeChart.columns.length > 0 && form.sizeChart.rows.length > 0) {
        apparel.sizeChart = {
          unit: form.sizeChart.unit,
          columns: form.sizeChart.columns.map((c) => c.trim()),
          rows: form.sizeChart.rows.map((r) => ({
            size: r.size.trim(),
            values: form.sizeChart.columns.map((_, i) => (r.values[i] ?? '').trim()),
          })),
        };
      }
      if (Object.keys(apparel).length > 0) payload.apparel = apparel;
    }

    return payload;
  };

  const sizeChartProblem = (): string | null => {
    const chart = form.sizeChart;
    if (form.productType !== 'APPAREL' || (chart.columns.length === 0 && chart.rows.length === 0)) return null;
    if (chart.columns.some((c) => !c.trim())) return 'Size chart: every column needs a label (e.g. Chest, Length).';
    if (chart.rows.length === 0) return 'Size chart: add at least one size row, or remove the columns.';
    if (chart.columns.length === 0) return 'Size chart: add at least one measurement column, or remove the rows.';
    const sizes = chart.rows.map((r) => r.size.trim());
    if (sizes.some((sz) => !sz)) return 'Size chart: every row needs a size (e.g. S, M, L).';
    if (sizes.some((sz) => sz.length > 20)) return 'Size chart: sizes can be at most 20 characters.';
    if (new Set(sizes.map((sz) => sz.toUpperCase())).size !== sizes.length) return 'Size chart: each size can appear only once.';
    return null;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || busyRef.current) return;
    if (mode !== 'create' && !product) {
      // Never fall back to "create" when the product we were editing failed to load.
      setError('This product could not be loaded, so changes cannot be saved. Close and reopen it to try again.');
      return;
    }
    setPublishBlocked(false);
    if (!form.productType) {
      setError('Select FOOD or CLOTHING before saving the product.');
      setTab('basic');
      return;
    }
    if (!form.name.trim()) {
      setError('Product Name is required.');
      setTab('basic');
      return;
    }
    if (!form.categoryId) {
      setError('Category is required.');
      setTab('basic');
      return;
    }
    const selectedCategory = categories.find((category) => category.publicId === form.categoryId);
    const categoryType = selectedCategory
      ? getCategoryProductType(selectedCategory, categories)
      : null;
    const preservesExistingCategory = mode !== 'create'
      && product?.categoryId === form.categoryId
      && product.productType === form.productType;
    const categoryTypeIsValid = categoryType === form.productType
      || !categoryType
      || preservesExistingCategory;
    if (!selectedCategory || !categoryTypeIsValid) {
      setError(`Select a category available for ${form.productType}.`);
      setTab('basic');
      return;
    }
    if (form.hsCode.trim() && !/^\d{4}\.?\d{2}(\.?\d{2}){0,2}$/.test(form.hsCode.trim())) {
      setError('HS Code must be 6–10 digits, dots allowed (e.g. 1905.90).');
      setTab('details');
      return;
    }
    const chartProblem = sizeChartProblem();
    if (chartProblem) {
      setError(chartProblem);
      setTab('apparel');
      return;
    }

    busyRef.current = true;
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = buildPayload();
      let saved: AdminProduct;
      if (product?.publicId) {
        saved = await adminProductService.update(product.publicId, payload, token);
        setSuccess('Product updated successfully.');
      } else {
        const created = await adminProductService.create(payload, token);
        onSaved(`"${payload.name}" created as a draft. Use Edit to add variants and images.`);
        if (aiContext && aiContext.variants.length > 0 && created?.publicId) {
          // The AI also suggested variants with weights: go straight to adding them.
          aiContexts.current.set(created.publicId, aiContext);
          setProduct(created);
          setForm(toFormState(created));
          setMode('edit');
          setSlugTouched(true);
          setTab('variants');
          setSuccess('Product created as a draft. Now add its variants: the AI’s names, weights and box sizes are filled in for you.');
          return;
        }
        onClose();
        return;
      }
      setProduct(saved);
      setForm(toFormState(saved));
      onSaved();
    } catch (err: unknown) {
      setErrorInfo(toAdminError(err, 'Failed to save product.', 'Product'));
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  };

  const isDirty = Boolean(product) && JSON.stringify(form) !== JSON.stringify(toFormState(product as AdminProduct));

  /** First click asks for confirmation (except publish); the confirm button calls this with confirmed=true. */
  const handleStatusChange = async (newStatus: ProductStatus, confirmed = false) => {
    if (!product?.publicId || busyRef.current) return;
    setError('');
    setSuccess('');
    setPublishBlocked(false);

    if (newStatus === 'ACTIVE') {
      if (isDirty && !isReadOnly) {
        setError('You have unsaved changes. Save them before publishing so the checks use the latest details.');
        return;
      }
      if (publishErrors.length > 0) {
        setPublishBlocked(true);
        return;
      }
    } else if (!confirmed) {
      setPendingStatus(newStatus);
      return;
    }

    setPendingStatus(null);
    busyRef.current = true;
    setPublishing(true);
    try {
      const updated = await adminProductService.updateStatus(product.publicId, newStatus, token);
      setProduct(updated);
      if (isReadOnly || !isDirty) setForm(toFormState(updated));
      setSuccess(
        newStatus === 'ACTIVE'
          ? 'Product published. It is now live on the storefront.'
          : newStatus === 'ARCHIVED'
            ? 'Product archived. It is hidden from the storefront.'
            : 'Product moved back to Draft. It is hidden from the storefront.',
      );
      onSaved();
    } catch (err: unknown) {
      setErrorInfo(toAdminError(err, 'Failed to change product status.', 'Product'));
      // The server is the source of truth for publish rules: refresh so the checklist matches it.
      void loadProduct(product.publicId, { quiet: true });
    } finally {
      busyRef.current = false;
      setPublishing(false);
    }
  };

  const isFood = form.productType === 'FOOD';
  const isApparel = form.productType === 'APPAREL';

  const tabs: Array<{ id: ProductModalTab; label: string }> = [
    { id: 'basic', label: 'Basic Info' },
    { id: 'details', label: 'Details' },
    ...(isFood
      ? [
          { id: 'ingredients' as ProductModalTab, label: 'Ingredients & Allergens' },
          { id: 'nutrition' as ProductModalTab, label: 'Nutrition Facts' },
          { id: 'storage' as ProductModalTab, label: 'Storage' },
        ]
      : isApparel
        ? [{ id: 'apparel' as ProductModalTab, label: 'Apparel' }]
        : []),
    { id: 'seo', label: 'SEO' },
    { id: 'variants', label: `Variants (${product?.variants?.length ?? 0})` },
    { id: 'images', label: `Images (${product?.images?.length ?? 0})` },
  ];

  return (
    <div className="modal-backdrop product-edit-modal-backdrop" onClick={() => !saving && !publishing && onClose()}>
      <div
        className="modal product-edit-modal"
        style={{ maxWidth: 880, width: '100%', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="product-edit-header"
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid var(--line)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            background: '#fff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {mode !== 'create' && (
              <span className="product-edit-breadcrumb">Catalog / Products /</span>
            )}
            <h3 style={{ margin: 0 }}>
              {mode === 'create'
                ? 'Add New Product'
                : mode === 'view'
                  ? product?.name || 'Product Details'
                  : `Edit: ${product?.name || 'Product'}`}
            </h3>
            {product?.status && <ProductStatusBadge status={product.status} />}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {!isReadOnly && !loadFailed && tab !== 'variants' && tab !== 'images' && (
              <button
                type="submit"
                form="product-crud-form"
                className="btn primary small"
                disabled={saving || loading}
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            )}
            {mode === 'view' && product && (
              <button type="button" className="btn ghost small" onClick={() => setMode('edit')}>
                <Edit3 size={14} /> Edit
              </button>
            )}
            <button data-modal-close
              type="button"
              className="icon-btn"
              onClick={onClose}
              disabled={saving || publishing}
              aria-label="Close modal"
              style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {!isReadOnly && !loadFailed && (
        <div
          className="product-edit-type-selector"
          role="group"
          aria-label="Product type"
          style={{
            padding: '12px 24px',
            borderBottom: '1px solid var(--line)',
            background: '#fffdf8',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Product type *</div>
            {mode === 'create' && aiDraftEnabled && (
              <button
                type="button"
                className={aiStyles.trigger}
                onClick={() => setAiDraftOpen(true)}
                disabled={loading || saving}
                title="Upload photos and notes; AI suggests details for you to review"
              >
                <Sparkles size={14} aria-hidden="true" />
                Fill with AI
              </button>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {([
              { value: 'FOOD' as const, label: 'FOOD', description: 'Food and grocery products' },
              { value: 'APPAREL' as const, label: 'CLOTHING', description: 'Clothing and apparel products' },
            ]).map((option) => {
              const selected = form.productType === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  disabled={isReadOnly || loading || saving}
                  onClick={() => changeProductType(option.value)}
                  style={{
                    minWidth: 0,
                    minHeight: 64,
                    padding: '10px 14px',
                    border: `1px solid ${selected ? 'var(--green)' : 'var(--line)'}`,
                    borderLeft: `4px solid ${selected ? 'var(--green)' : 'transparent'}`,
                    borderRadius: 10,
                    background: selected ? '#e8f5ee' : '#fff',
                    color: 'var(--ink)',
                    textAlign: 'left',
                    cursor: isReadOnly || loading || saving ? 'default' : 'pointer',
                    opacity: isReadOnly || loading || saving ? 0.8 : 1,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: 14 }}>{option.label}</strong>
                    {selected && <CheckCircle2 size={16} color="var(--green-dark)" aria-hidden="true" />}
                  </span>
                  <span className="muted" style={{ display: 'block', marginTop: 3, fontSize: 12 }}>
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
          {!form.productType && (
            <small className="field-hint">Choose FOOD or CLOTHING before saving.</small>
          )}
          {mode !== 'create' && product && form.productType !== product.productType && (
            <small className="field-hint" role="status">
              Changing the type clears the {product.productType === 'FOOD' ? 'food' : 'clothing'} details when you save.
            </small>
          )}
        </div>
        )}

        {/* Tabs */}
        {!isReadOnly && !loadFailed && (
        <div
          className="product-edit-tabs"
          style={{
            display: 'flex',
            gap: 4,
            padding: '10px 24px',
            borderBottom: '1px solid var(--line)',
            background: '#fdfbf6',
            overflowX: 'auto',
          }}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              style={{
                border: 'none',
                borderRadius: 8,
                padding: '7px 12px',
                fontSize: 13,
                fontWeight: tab === t.id ? 600 : 500,
                background: tab === t.id ? 'var(--green-dark)' : 'transparent',
                color: tab === t.id ? '#fff' : 'var(--ink)',
                whiteSpace: 'nowrap',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        )}

        {/* Body */}
        <div className="product-edit-body" style={{ padding: 24, overflowY: 'auto' }}>
          {loading ? (
            <div className="muted" style={{ padding: 40, textAlign: 'center' }}>
              Loading product details...
            </div>
          ) : (
            <>
              <AdminErrorAlert error={error} />
              {categoriesError && (
                <div className="auth-error" role="alert" style={{ marginBottom: 14 }}>
                  Unable to load categories: {categoriesError}
                </div>
              )}
              {success && (
                <div className="auth-success" style={{ marginBottom: 14 }}>
                  {success}
                </div>
              )}

              {!isReadOnly && !loadFailed && aiContext && (
                <AiComplianceBox notes={aiContext.compliance} onDismiss={() => updateAiContext({ ...aiContext, compliance: [] })} />
              )}

              {!loadFailed && product && product.status !== 'ACTIVE' && (
                <div
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: 12,
                    padding: '12px 14px',
                    marginBottom: 16,
                    background: publishErrors.length === 0 ? '#eef7f1' : '#fffaf0',
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                    {publishErrors.length === 0 ? (
                      <>
                        <CheckCircle2 size={16} color="var(--green)" />
                        <span>Ready to publish! All backend requirements are met.</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle size={16} color="#9a6210" />
                        <span>Publish Checklist ({publishErrors.length} remaining):</span>
                      </>
                    )}
                  </div>
                  {publishErrors.length > 0 && (
                    <ul style={{ margin: '6px 0 0 22px', padding: 0, color: '#7a4b0b' }}>
                      {publishErrors.map((msg) => (
                        <li key={msg}>{msg}</li>
                      ))}
                    </ul>
                  )}
                  {publishBlocked && publishErrors.length > 0 && (
                    <p role="status" style={{ margin: '8px 0 0', color: '#7a4b0b' }}>
                      Not published yet. Complete the items above, save, then click Publish again.
                    </p>
                  )}
                </div>
              )}

              {loadFailed ? null : isReadOnly ? (
                product && <ProductDetailsView product={product} categories={categories} token={token} />
              ) : (
              <>
              <form id="product-crud-form" onSubmit={handleSave}>
                {tab === 'basic' && (
                  <div className="product-edit-layout">
                    <div className="product-edit-main">
                      <section className="product-edit-card">
                        <h4>Basic details</h4>
                        <div className="modal-grid product-basic-grid">
                          <label className={aiField('name')}>
                            Name *
                            <input
                              value={form.name}
                              disabled={isReadOnly}
                              onChange={(e) => {
                                setName(e.target.value);
                              }}
                              required
                            />
                            {aiTools('name')}
                          </label>
                          <label className="field">
                            URL slug
                            <input
                              value={form.slug}
                              disabled={isReadOnly}
                              onChange={(e) => {
                                setSlugTouched(true);
                                setForm({ ...form, slug: e.target.value });
                              }}
                            />
                          </label>
                          <label className={aiField('brand')}>
                            Brand
                            <input
                              value={form.brand}
                              disabled={isReadOnly}
                              onChange={(e) => setForm({ ...form, brand: e.target.value })}
                            />
                            {aiTools('brand')}
                          </label>
                          <label className={aiField('categoryId')}>
                            Category *
                            <select
                              value={form.categoryId}
                              disabled={isReadOnly || !form.productType || categoriesLoading || Boolean(categoriesError)}
                              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                              required
                            >
                              <option value="">
                                {categoriesLoading
                                  ? 'Loading categories...'
                                  : categoriesError
                                    ? 'Categories unavailable'
                                    : form.productType
                                      ? 'Select category...'
                                      : 'Select a product type first'}
                              </option>
                              {categoryOptions.map((c) => (
                                <option key={c.publicId} value={c.publicId}>
                                  {categoryPath(c, categories)} {c.active === false ? '(Inactive)' : ''}
                                </option>
                              ))}
                            </select>
                            {form.productType && !categoriesLoading && !categoriesError && categoryOptions.length === 0 && (
                              <small className="muted" role="status">
                                {categories.length === 0
                                  ? 'No categories were returned by the category API.'
                                  : 'No categories are available for this product type.'}
                              </small>
                            )}
                            {aiTools('categoryId')}
                          </label>
                          <label className={aiField('tagsText')} style={{ gridColumn: '1 / -1' }}>
                            Tags (comma-separated)
                            <input
                              value={form.tagsText}
                              disabled={isReadOnly}
                              onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
                              placeholder="organic, handmade, gift"
                            />
                            {aiTools('tagsText')}
                          </label>
                          <label className={aiField('shortDescription')} style={{ gridColumn: '1 / -1' }}>
                            Short description
                            <input
                              value={form.shortDescription}
                              disabled={isReadOnly}
                              onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                              maxLength={500}
                            />
                            {aiTools('shortDescription')}
                          </label>
                          <label className={aiField('description')} style={{ gridColumn: '1 / -1' }}>
                            Description
                            <textarea
                              rows={3}
                              value={form.description}
                              disabled={isReadOnly}
                              onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />
                            {aiTools('description')}
                          </label>
                        </div>
                      </section>

                      {product?.publicId && (
                        <section className="product-edit-card product-edit-variants">
                          <div className="panel-head">
                            <h4>Variants</h4>
                            <button type="button" className="btn ghost small" onClick={() => setTab('variants')}>
                              Manage variants
                            </button>
                          </div>
                          <div className="table-wrap">
                            <table className="data-table">
                              <thead>
                                <tr>
                                  <th>Variant</th>
                                  <th>SKU</th>
                                  <th>Price (USD)</th>
                                  <th>Net / Ship (g)</th>
                                  <th>Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {(product.variants || []).map((variant) => (
                                  <tr key={variant.publicId}>
                                    <td>{variant.name || variant.size || '—'}</td>
                                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{variant.sku}</td>
                                    <td>${Number(variant.price?.amount ?? 0).toFixed(2)}</td>
                                    <td>{variant.netWeightG} / {variant.shippingWeightG}</td>
                                    <td>
                                      <span className={`badge ${variant.active ? 'green' : 'red'}`}>
                                        {variant.active ? 'Active' : 'Inactive'}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                                {(product.variants || []).length === 0 && (
                                  <tr><td colSpan={5} className="muted" style={{ textAlign: 'center' }}>No variants added yet.</td></tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </section>
                      )}
                    </div>

                    <aside className="product-edit-side">
                      {product?.publicId && (
                        <section className="product-edit-card">
                          <h4>Photos</h4>
                          <div className="product-photo-grid">
                            {(product.images || []).slice(0, 3).map((image) => (
                              <button
                                key={image.publicId}
                                type="button"
                                className="product-photo-thumb"
                                onClick={() => setTab('images')}
                                title="Manage photos"
                              >
                                <img src={image.url} alt={image.altText || product.name} />
                              </button>
                            ))}
                            {Array.from({ length: Math.max(0, 3 - (product.images?.length || 0)) }).map((_, index) => (
                              <button
                                key={`empty-${index}`}
                                type="button"
                                className="product-photo-thumb product-photo-empty"
                                onClick={() => setTab('images')}
                                title="Add photo"
                              >
                                +
                              </button>
                            ))}
                          </div>
                          <small className="muted">Click a photo to upload or manage images (JPG, PNG, WebP).</small>
                        </section>
                      )}
                      <section className="product-edit-card product-stock-card">
                        <h4>Publishing essentials</h4>
                        {isFood && (
                          <label className={aiField('shelfLifeDays')}>
                            Shelf life (days)
                            <input
                              type="number"
                              min="1"
                              value={form.shelfLifeDays}
                              disabled={isReadOnly}
                              onChange={(e) => setForm({ ...form, shelfLifeDays: e.target.value })}
                            />
                            {aiTools('shelfLifeDays')}
                          </label>
                        )}
                        <HsCodeField
                          label="HS code classification"
                          value={form.hsCode}
                          disabled={isReadOnly}
                          token={token}
                          productType={form.productType}
                          onChange={(hsCode) => setForm((current) => ({ ...current, hsCode }))}
                          className={aiMark('hsCode')}
                          note={aiTools('hsCode')}
                        />
                        {isFood && (
                          <label className={aiField('veg')}>
                            Dietary type
                            <select
                              value={form.veg ? 'true' : 'false'}
                              disabled={isReadOnly}
                              onChange={(e) => setForm({ ...form, veg: e.target.value === 'true' })}
                            >
                              <option value="true">Vegetarian</option>
                              <option value="false">Non-vegetarian</option>
                            </select>
                            {aiTools('veg')}
                          </label>
                        )}
                      </section>
                    </aside>
                  </div>
                )}

                {tab === 'details' && (
                  <div className="modal-grid">
                    <label className="field">
                      Country of Origin
                      <input
                        value={mode === 'create' ? '' : form.countryOfOrigin}
                        placeholder="Set by the backend"
                        disabled
                        title="Read-only: the product API does not accept this field"
                      />
                    </label>

                    <label className={aiField('originPlace')}>
                      Origin Place
                      <input
                        value={form.originPlace}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, originPlace: e.target.value })}
                        placeholder="Gaya, Bihar"
                      />
                      {aiTools('originPlace')}
                    </label>

                    <label className="field" style={{ gridColumn: '1 / -1' }}>
                      Origin Story
                      <textarea
                        rows={3}
                        value={form.originStory}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, originStory: e.target.value })}
                        placeholder="Handmade in Gaya by a women's self-help group..."
                      />
                    </label>

                    {isFood && (
                      <label className={aiField('shelfLifeDays')}>
                        Shelf Life (Days)
                        <input
                          type="number"
                          min="1"
                          max="3650"
                          value={form.shelfLifeDays}
                          disabled={isReadOnly}
                          onChange={(e) => setForm({ ...form, shelfLifeDays: e.target.value })}
                          placeholder="60"
                        />
                        {aiTools('shelfLifeDays')}
                      </label>
                    )}

                    <HsCodeField
                      label="HS Code Classification (Required to publish)"
                      value={form.hsCode}
                      disabled={isReadOnly}
                      token={token}
                      productType={form.productType}
                      onChange={(hsCode) => setForm((current) => ({ ...current, hsCode }))}
                      className={aiMark('hsCode')}
                      note={aiTools('hsCode')}
                    />

                    {isFood && (
                      <label className={aiField('veg')}>
                        Dietary Type
                        <select
                          value={form.veg ? 'true' : 'false'}
                          disabled={isReadOnly}
                          onChange={(e) => setForm({ ...form, veg: e.target.value === 'true' })}
                        >
                          <option value="true">Vegetarian (Veg)</option>
                          <option value="false">Non-Vegetarian (Non-Veg)</option>
                        </select>
                        {aiTools('veg')}
                      </label>
                    )}

                    <label
                      className={aiField('fragile')}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'end', paddingBottom: 10 }}
                    >
                      <input
                        type="checkbox"
                        checked={form.fragile}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, fragile: e.target.checked })}
                      />
                      Fragile (requires extra protective packaging)
                      {aiTools('fragile')}
                    </label>
                  </div>
                )}

                {tab === 'ingredients' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <label className={aiField('ingredients')}>
                      Ingredients (Required to publish)
                      <textarea
                        rows={4}
                        value={form.ingredients}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, ingredients: e.target.value })}
                        placeholder="Whole wheat flour, jaggery, ghee (milk), coconut, fennel, cardamom"
                      />
                      {aiTools('ingredients')}
                    </label>

                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                        FDA Major Allergens Contained
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {ALLERGEN_OPTIONS.map((opt) => {
                          const checked = form.allergens.includes(opt.value);
                          return (
                            <label
                              key={opt.value}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                padding: '7px 12px',
                                borderRadius: 999,
                                border: `1px solid ${checked ? 'var(--green)' : 'var(--line)'}`,
                                background: checked ? '#e8f5ee' : '#fff',
                                color: checked ? 'var(--green-dark)' : 'var(--ink)',
                                fontSize: 13,
                                cursor: isReadOnly ? 'default' : 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={isReadOnly}
                                onChange={() => toggleAllergen(opt.value)}
                              />
                              {opt.label}
                            </label>
                          );
                        })}
                      </div>
                      {aiTools('allergens')}
                    </div>
                  </div>
                )}

                {tab === 'nutrition' && (
                  <div>
                    <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
                      Per serving, as on the US FDA Nutrition Facts panel. Masses are in milligrams (e.g. 1.5 g = 1500 mg). All fields are required before publishing.
                    </p>
                    <div className="modal-grid">
                      <label className={aiField('nutrition.servingSize')}>
                        Serving Size (servingSize)
                        <input
                          value={form.nutrition.servingSize}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, servingSize: e.target.value },
                            })
                          }
                          placeholder="2 pieces (30 g)"
                        />
                        {aiTools('nutrition.servingSize')}
                      </label>
                      <label className={aiField('nutrition.servingsPerContainer')}>
                        Servings Per Container (servingsPerContainer)
                        <input
                          value={form.nutrition.servingsPerContainer}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, servingsPerContainer: e.target.value },
                            })
                          }
                          placeholder="About 8"
                        />
                        {aiTools('nutrition.servingsPerContainer')}
                      </label>
                      <label className={aiField('nutrition.caloriesKcal')}>
                        Calories (caloriesKcal, kcal)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.caloriesKcal}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, caloriesKcal: e.target.value },
                            })
                          }
                          placeholder="140"
                        />
                        {aiTools('nutrition.caloriesKcal')}
                      </label>
                      <label className={aiField('nutrition.totalFatMg')}>
                        Total Fat (totalFatMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.totalFatMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, totalFatMg: e.target.value },
                            })
                          }
                          placeholder="6000"
                        />
                        {aiTools('nutrition.totalFatMg')}
                      </label>
                      <label className={aiField('nutrition.saturatedFatMg')}>
                        Saturated Fat (saturatedFatMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.saturatedFatMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, saturatedFatMg: e.target.value },
                            })
                          }
                          placeholder="3500"
                        />
                        {aiTools('nutrition.saturatedFatMg')}
                      </label>
                      <label className={aiField('nutrition.transFatMg')}>
                        Trans Fat (transFatMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.transFatMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, transFatMg: e.target.value },
                            })
                          }
                          placeholder="0"
                        />
                        {aiTools('nutrition.transFatMg')}
                      </label>
                      <label className={aiField('nutrition.cholesterolMg')}>
                        Cholesterol (cholesterolMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.cholesterolMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, cholesterolMg: e.target.value },
                            })
                          }
                          placeholder="10"
                        />
                        {aiTools('nutrition.cholesterolMg')}
                      </label>
                      <label className={aiField('nutrition.sodiumMg')}>
                        Sodium (sodiumMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.sodiumMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, sodiumMg: e.target.value },
                            })
                          }
                          placeholder="45"
                        />
                        {aiTools('nutrition.sodiumMg')}
                      </label>
                      <label className={aiField('nutrition.totalCarbohydrateMg')}>
                        Total Carbohydrates (totalCarbohydrateMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.totalCarbohydrateMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, totalCarbohydrateMg: e.target.value },
                            })
                          }
                          placeholder="20000"
                        />
                        {aiTools('nutrition.totalCarbohydrateMg')}
                      </label>
                      <label className={aiField('nutrition.dietaryFiberMg')}>
                        Dietary Fiber (dietaryFiberMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.dietaryFiberMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, dietaryFiberMg: e.target.value },
                            })
                          }
                          placeholder="1000"
                        />
                        {aiTools('nutrition.dietaryFiberMg')}
                      </label>
                      <label className={aiField('nutrition.totalSugarsMg')}>
                        Total Sugars (totalSugarsMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.totalSugarsMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, totalSugarsMg: e.target.value },
                            })
                          }
                          placeholder="9000"
                        />
                        {aiTools('nutrition.totalSugarsMg')}
                      </label>
                      <label className={aiField('nutrition.addedSugarsMg')}>
                        Added Sugars (addedSugarsMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.addedSugarsMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, addedSugarsMg: e.target.value },
                            })
                          }
                          placeholder="8000"
                        />
                        {aiTools('nutrition.addedSugarsMg')}
                      </label>
                      <label className={aiField('nutrition.proteinMg')}>
                        Protein (proteinMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.proteinMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, proteinMg: e.target.value },
                            })
                          }
                          placeholder="2000"
                        />
                        {aiTools('nutrition.proteinMg')}
                      </label>
                    </div>
                  </div>
                )}

                {tab === 'storage' && (
                  <label className={aiField('storageInstructions')}>
                    Storage Instructions
                    <textarea
                      rows={4}
                      value={form.storageInstructions}
                      disabled={isReadOnly}
                      onChange={(e) => setForm({ ...form, storageInstructions: e.target.value })}
                      placeholder="Store in a cool, dry place. Keep airtight after opening."
                    />
                    {aiTools('storageInstructions')}
                  </label>
                )}

                {tab === 'apparel' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="modal-grid">
                      <label className={aiField('fabric')}>
                        Fabric
                        <input
                          value={form.fabric}
                          maxLength={80}
                          disabled={isReadOnly}
                          onChange={(e) => setForm({ ...form, fabric: e.target.value })}
                          placeholder="e.g. Cotton, Silk, Khadi"
                        />
                        {aiTools('fabric')}
                      </label>
                      <label className={aiField('fabricComposition')}>
                        Fabric Composition *
                        <input
                          value={form.fabricComposition}
                          disabled={isReadOnly}
                          onChange={(e) => setForm({ ...form, fabricComposition: e.target.value })}
                          maxLength={200}
                          placeholder="e.g. 100% Cotton"
                        />
                        {aiTools('fabricComposition')}
                      </label>
                      <label className={aiField('gender')}>
                        Gender
                        <select
                          value={form.gender}
                          disabled={isReadOnly}
                          onChange={(e) => setForm({ ...form, gender: e.target.value })}
                        >
                          <option value="">Not specified</option>
                          {APPAREL_GENDER_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                        {aiTools('gender')}
                      </label>
                      <label className={aiField('stitchType')}>
                        Stitch Type
                        <select
                          value={form.stitchType}
                          disabled={isReadOnly}
                          onChange={(e) => setForm({ ...form, stitchType: e.target.value })}
                        >
                          <option value="">Not specified</option>
                          {STITCH_TYPE_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                        {aiTools('stitchType')}
                      </label>
                      <label className={aiField('workType')}>
                        Work Type
                        <input
                          value={form.workType}
                          disabled={isReadOnly}
                          onChange={(e) => setForm({ ...form, workType: e.target.value })}
                          placeholder="e.g. Embroidery, Print, Plain"
                        />
                        {aiTools('workType')}
                      </label>
                      <label className={aiField('setContents')} style={{ gridColumn: '1 / -1' }}>
                        Set Contents
                        <input
                          value={form.setContents}
                          disabled={isReadOnly}
                          onChange={(e) => setForm({ ...form, setContents: e.target.value })}
                          placeholder="e.g. 1 Kurta + 1 Pant"
                        />
                        {aiTools('setContents')}
                      </label>
                      <label className={aiField('careInstructions')} style={{ gridColumn: '1 / -1' }}>
                        Care Instructions *
                        <textarea
                          rows={3}
                          value={form.careInstructions}
                          disabled={isReadOnly}
                          onChange={(e) => setForm({ ...form, careInstructions: e.target.value })}
                          placeholder="e.g. Machine wash cold, do not bleach"
                        />
                        <small className="muted">Required before publishing this clothing product.</small>
                        {aiTools('careInstructions')}
                      </label>
                    </div>

                    <div style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 14, background: '#fdfbf6' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
                        <h4 style={{ margin: 0, fontSize: 14 }}>Size Chart</h4>
                        <span className="muted" style={{ fontSize: 12 }}>(Unit: {form.sizeChart.unit === 'IN' ? 'Inches' : 'Centimeters'})</span>
                      </div>
                      <div className="modal-grid">
                        <label className="field">
                          Unit
                          <select
                            value={form.sizeChart.unit}
                            disabled={isReadOnly}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                sizeChart: { ...form.sizeChart, unit: e.target.value as 'IN' | 'CM' },
                              })
                            }
                          >
                            <option value="CM">Centimeters (CM)</option>
                            <option value="IN">Inches (IN)</option>
                          </select>
                        </label>
<div className="field" style={{ gridColumn: '1 / -1' }}>
                          Measurement columns
                          <div className="size-chart-columns">
                            {form.sizeChart.columns.map((col, ci) => (
                              <span key={ci} className="size-chart-column">
                                <input
                                  value={col}
                                  disabled={isReadOnly}
                                  aria-label={`Column ${ci + 1} label`}
                                  placeholder="e.g. Chest"
                                  onChange={(e) => {
                                    const columns = [...form.sizeChart.columns];
                                    columns[ci] = e.target.value;
                                    setForm({ ...form, sizeChart: { ...form.sizeChart, columns } });
                                  }}
                                />
                                {!isReadOnly && (
                                  <button
                                    type="button"
                                    className="icon-btn danger"
                                    aria-label={`Remove column ${col || ci + 1}`}
                                    title="Remove column"
                                    onClick={() => {
                                      const columns = form.sizeChart.columns.filter((_, i) => i !== ci);
                                      const rows = form.sizeChart.rows.map((r) => ({ ...r, values: r.values.filter((_, i) => i !== ci) }));
                                      setForm({ ...form, sizeChart: { ...form.sizeChart, columns, rows } });
                                    }}
                                  >
                                    <X size={12} />
                                  </button>
                                )}
                              </span>
                            ))}
                            {form.sizeChart.columns.length === 0 && (
                              <span className="muted" style={{ fontSize: 12 }}>No columns yet — add e.g. Chest, Waist, Length.</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div style={{ marginTop: 10 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Rows (one per size)</div>
                        <div style={{ border: '1px solid var(--line)', borderRadius: 8, overflowX: 'auto', background: '#fff' }}>
                          <table className="size-chart-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                            <thead>
                              <tr style={{ background: '#f5f3ea' }}>
                                <th style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid var(--line)' }}>Size</th>
                                {form.sizeChart.columns.map((col, i) => (
                                  <th key={i} style={{ textAlign: 'center', padding: 8, borderBottom: '1px solid var(--line)' }}>
                                    {col}
                                  </th>
                                ))}
                                {!isReadOnly && <th style={{ padding: 8, borderBottom: '1px solid var(--line)' }}>&nbsp;</th>}
                              </tr>
                            </thead>
                            <tbody>
                              {form.sizeChart.rows.map((row, ri) => (
                                <tr key={ri}>
                                  <td style={{ padding: 8, borderBottom: '1px solid var(--line)', fontWeight: 500 }}>
                                    <input
                                      value={row.size}
                                      disabled={isReadOnly}
                                      onChange={(e) => {
                                        const rows = [...form.sizeChart.rows];
                                        rows[ri] = { ...rows[ri], size: e.target.value };
                                        setForm({ ...form, sizeChart: { ...form.sizeChart, rows } });
                                      }}
                                      placeholder="M"
                                      maxLength={20}
                                      aria-label={`Row ${ri + 1} size`}
                                    />
                                  </td>
                                  {form.sizeChart.columns.map((_, vi) => (
                                    <td key={vi} style={{ padding: 8, borderBottom: '1px solid var(--line)', textAlign: 'center' }}>
                                      <input
                                        value={row.values[vi] ?? ''}
                                        aria-label={`${row.size || 'Row ' + (ri + 1)} ${form.sizeChart.columns[vi] || 'value'}`}
                                        disabled={isReadOnly}
                                        onChange={(e) => {
                                          const rows = [...form.sizeChart.rows];
                                          const values = form.sizeChart.columns.map((__, i) => rows[ri].values[i] ?? '');
                                          values[vi] = e.target.value;
                                          rows[ri] = { ...rows[ri], values };
                                          setForm({ ...form, sizeChart: { ...form.sizeChart, rows } });
                                        }}
                                        placeholder="0"
                                      />
                                    </td>
                                  ))}
                                  {!isReadOnly && (
                                    <td style={{ padding: 8, borderBottom: '1px solid var(--line)' }}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const rows = [...form.sizeChart.rows];
                                          rows.splice(ri, 1);
                                          setForm({ ...form, sizeChart: { ...form.sizeChart, rows } });
                                        }}
                                        className="icon-btn danger"
                                        style={{ padding: 2 }}
                                        title="Remove row"
                                      >
                                        ✕
                                      </button>
                                    </td>
                                  )}
                                </tr>
                              ))}
                              {form.sizeChart.rows.length === 0 && (
                                <tr>
                                  <td colSpan={form.sizeChart.columns.length + (isReadOnly ? 1 : 2)} className="muted" style={{ textAlign: 'center', padding: 12 }}>
                                    No size rows added yet.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                        {!isReadOnly && (
                          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                            <button
                              type="button"
                              className="btn ghost small"
                              onClick={() => {
                                const cols = form.sizeChart.columns;
                                const rows = [...form.sizeChart.rows, { size: '', values: cols.map(() => '') }];
                                setForm({ ...form, sizeChart: { ...form.sizeChart, rows } });
                              }}
                              disabled={form.sizeChart.columns.length === 0}
                            >
                              + Add Row
                            </button>
                            <button
                              type="button"
                              className="btn ghost small"
                              onClick={() => {
                                const columns = [...form.sizeChart.columns, ''];
                                const rows = form.sizeChart.rows.map((r) => ({ ...r, values: [...r.values, ''] }));
                                setForm({
                                  ...form,
                                  sizeChart: { unit: form.sizeChart.unit, columns, rows },
                                });
                              }}
                            >
                              + Add Column
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'seo' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <label className={aiField('seoTitle')}>
                      SEO Title
                      <input
                        value={form.seoTitle}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                        placeholder="Gaya Thekua - Authentic Bihari Sweet | SanskarVirasat"
                        maxLength={160}
                      />
                      {aiTools('seoTitle')}
                    </label>
                    <label className={aiField('seoDescription')}>
                      SEO Description
                      <textarea
                        rows={3}
                        value={form.seoDescription}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                        placeholder="Buy authentic Gaya Thekua made with whole wheat and jaggery..."
                        maxLength={320}
                      />
                      {aiTools('seoDescription')}
                    </label>
                  </div>
                )}
              </form>

              {tab === 'variants' && (
                product?.publicId ? (
                  <ProductVariants
                    productId={product.publicId}
                    productType={product.productType}
                    variants={product.variants || []}
                    token={token}
                    readOnly={isReadOnly}
                    onUpdated={async () => {
                      await loadProduct(product.publicId, { quiet: true });
                      onSaved();
                    }}
                    onNotify={setSuccess}
                    suggestions={aiContext?.variants}
                    weightsEstimated={aiContext?.weightsEstimated}
                  />
                ) : (
                  <div className="empty-state">
                    Save the product first (as Draft) to add pack-size variants.
                  </div>
                )
              )}

              {tab === 'images' && (
                product?.publicId ? (
                  <ProductImages
                    productId={product.publicId}
                    productName={product.name}
                    productStatus={product.status}
                    images={product.images || []}
                    variants={product.variants || []}
                    token={token}
                    readOnly={isReadOnly}
                    onUpdated={async () => {
                      await loadProduct(product.publicId, { quiet: true });
                      onSaved();
                    }}
                    onNotify={setSuccess}
                  />
                ) : (
                  <div className="empty-state">
                    Save the product first (as Draft) to upload and attach images.
                  </div>
                )
              )}
              </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          className="product-edit-footer"
          style={{
            padding: '14px 24px',
            borderTop: '1px solid var(--line)',
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          {pendingStatus && product ? (
            <div className="product-status-confirm" role="alertdialog" aria-live="polite">
              <span>
                {pendingStatus === 'ARCHIVED'
                  ? `Archive "${product.name}"? It will be hidden from the storefront.`
                  : `Move "${product.name}" back to Draft?${product.status === 'ACTIVE' ? ' It will be hidden from the storefront.' : ''}`}
              </span>
              <button data-modal-close type="button" className="btn ghost small" onClick={() => setPendingStatus(null)} disabled={publishing}>
                Cancel
              </button>
              <button type="button" className="btn dark small" onClick={() => handleStatusChange(pendingStatus, true)} disabled={publishing}>
                {publishing ? 'Updating...' : pendingStatus === 'ARCHIVED' ? 'Archive' : 'Move to Draft'}
              </button>
            </div>
          ) : (
            <div className="product-status-actions">
              {product?.publicId && !loadFailed && (
                <>
                  {product.status !== 'ACTIVE' && (
                    <button
                      type="button"
                      className="btn dark small"
                      disabled={publishing || saving}
                      onClick={() => handleStatusChange('ACTIVE')}
                      title={publishErrors.length ? 'Complete the publish checklist first' : 'Make this product live'}
                    >
                      {publishing ? <><Loader2 size={14} className="spin" /> Publishing...</> : <><CheckCircle2 size={14} /> Publish</>}
                    </button>
                  )}
                  {product.status !== 'DRAFT' && (
                    <button
                      type="button"
                      className="btn ghost small"
                      disabled={publishing || saving}
                      onClick={() => handleStatusChange('DRAFT')}
                    >
                      <RotateCcw size={14} /> Move to Draft
                    </button>
                  )}
                  {product.status !== 'ARCHIVED' && (
                    <button
                      type="button"
                      className="btn ghost small"
                      disabled={publishing || saving}
                      onClick={() => handleStatusChange('ARCHIVED')}
                    >
                      <Archive size={14} /> Archive
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button data-modal-close
              type="button"
              className="btn ghost"
              onClick={onClose}
              disabled={saving || publishing}
            >
              Close
            </button>
            {!isReadOnly && !loadFailed && tab !== 'variants' && tab !== 'images' && (
              <button
                type="submit"
                form="product-crud-form"
                className="btn primary"
                disabled={saving || loading}
              >
                {saving
                  ? 'Saving...'
                  : product?.publicId
                    ? 'Save Changes'
                    : 'Create Draft Product'}
              </button>
            )}
          </div>
        </div>
      </div>

      {mode === 'create' && aiDraftEnabled && !isReadOnly && (
        <AiProductDraftDialog
          open={aiDraftOpen}
          token={token}
          categories={categories}
          initialProductType={form.productType}
          currentForm={form}
          status={aiDraftStatus}
          onApply={applyAiDraft}
          onClose={() => setAiDraftOpen(false)}
        />
      )}
      {rewriting && aiDraftEnabled && !isReadOnly && (
        <AiRewriteDialog
          fieldKey={rewriting}
          request={buildRewriteRequest(rewriting, form, categories.find((c) => c.publicId === form.categoryId)?.name ?? '', draftProviders(aiDraftStatus).initial)}
          token={token}
          onUse={(value) => applyRewrite(rewriting, value)}
          onClose={() => setRewriting(null)}
        />
      )}
    </div>
  );
}
