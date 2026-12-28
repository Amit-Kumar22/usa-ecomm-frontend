import { apiFetch } from '../../lib/api';
import type {
  ProductDraftRequest,
  ProductDraftResponse,
  ProductDraftStatus,
  ProductRewriteRequest,
  ProductRewriteResponse,
} from '../../types/product-ai-draft.types';

const aiDraftPath = '/api/v1/admin/catalog/products/ai-draft';

export const adminProductAiDraftService = {
  /** Whether the "Fill with AI" button should be shown. */
  status: (token?: string | null, signal?: AbortSignal) =>
    apiFetch<ProductDraftStatus>(aiDraftPath, { cache: 'no-store', signal }, token ?? undefined),

  /** Suggests product form values from READY photos and notes. Saves nothing; usually 10-40 seconds, up to about 90. */
  generate: (data: ProductDraftRequest, token?: string | null, signal?: AbortSignal) =>
    apiFetch<ProductDraftResponse>(
      aiDraftPath,
      { method: 'POST', body: JSON.stringify(data), signal },
      token ?? undefined,
    ),

  /** New versions of one form field. Saves nothing; counts towards the daily AI limit. */
  rewrite: (data: ProductRewriteRequest, token?: string | null, signal?: AbortSignal) =>
    apiFetch<ProductRewriteResponse>(
      `${aiDraftPath}/rewrite`,
      { method: 'POST', body: JSON.stringify(data), signal },
      token ?? undefined,
    ),
};
