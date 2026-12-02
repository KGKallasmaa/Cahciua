import { afterEach, describe, expect, it, vi } from 'vitest';

import { createKeenableSearcher } from './keenable';

const mockFetch = (status: number, body: unknown) => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('createKeenableSearcher', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the query with the key header and maps results', async () => {
    const fetchMock = mockFetch(200, {
      query: 'q',
      results: [
        { title: 'A', url: 'https://a.test', snippet: 'snippet a', description: '', published_at: '2026-11-02T00:00:00Z' },
        { title: 'B', url: 'https://b.test', snippet: '', description: 'desc b' },
        { title: 42, url: 'https://bad.test', snippet: 'dropped' },
      ],
    });

    const result = await createKeenableSearcher({ apiKey: 'k-123' }).search('q');

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.keenable.ai/v1/search');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['X-API-Key']).toBe('k-123');
    expect(JSON.parse(init.body as string)).toEqual({
      query: 'q',
      max_results: 5,
      snippet_max_length: 1000,
      disable_cards: true,
    });
    expect(result.results).toEqual([
      { title: 'A', url: 'https://a.test', snippet: 'snippet a', pageAge: '2026-11-02T00:00:00Z' },
      { title: 'B', url: 'https://b.test', snippet: 'desc b' },
    ]);
  });

  it('throws an HttpError without leaking the key', async () => {
    mockFetch(401, { error: 'unauthorized' });
    await expect(createKeenableSearcher({ apiKey: 'k-123' }).search('q')).rejects.toThrow('HTTP 401');
  });

  it('treats a missing results array as no results', async () => {
    mockFetch(200, {});
    await expect(createKeenableSearcher({ apiKey: 'k' }).search('q')).resolves.toEqual({ results: [] });
  });
});
