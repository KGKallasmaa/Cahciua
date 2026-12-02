import type { WebSearchResult, WebSearcher } from './types';
import { HttpError } from '../../http';

// Docs: https://docs.keenable.ai
const KEENABLE_URL = 'https://api.keenable.ai/v1/search';
const KEENABLE_TIMEOUT_MS = 15_000;
const KEENABLE_MAX_RESULTS = 5;
const KEENABLE_SNIPPET_MAX_LENGTH = 1_000;

interface KeenableResponse {
  results?: { title?: unknown; url?: unknown; snippet?: unknown; description?: unknown; published_at?: unknown }[];
}

/**
 * Keenable `/v1/search`. `disable_cards` drops the answer cards so every
 * entry is a plain web result, and `snippet_max_length` keeps the snippets
 * close in size to the other providers' (Keenable's default is longer).
 */
export const createKeenableSearcher = (opts: { apiKey: string }): WebSearcher => ({
  search: async (query: string): Promise<WebSearchResult> => {
    const resp = await fetch(KEENABLE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-API-Key': opts.apiKey,
      },
      body: JSON.stringify({
        query,
        max_results: KEENABLE_MAX_RESULTS,
        snippet_max_length: KEENABLE_SNIPPET_MAX_LENGTH,
        disable_cards: true,
      }),
      signal: AbortSignal.timeout(KEENABLE_TIMEOUT_MS),
    });
    if (!resp.ok) throw new HttpError(resp.status, KEENABLE_URL);

    const data = await resp.json() as KeenableResponse;
    return {
      results: (data.results ?? []).flatMap(r => {
        if (typeof r.title !== 'string' || typeof r.url !== 'string') return [];
        const snippet = typeof r.snippet === 'string' && r.snippet
          ? r.snippet
          : typeof r.description === 'string' ? r.description : '';
        return [{
          title: r.title,
          url: r.url,
          snippet,
          ...(typeof r.published_at === 'string' && r.published_at ? { pageAge: r.published_at } : {}),
        }];
      }),
    };
  },
});
