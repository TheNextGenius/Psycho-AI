// Only the caller's explicitly approved search string goes to Wikipedia.
export async function lookupWikipedia(query, signal) {
  if (!query.trim() || query.length > 300) throw Error('Enter a search of 1–300 characters.');
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', origin: '*',
    generator: 'search', gsrnamespace: '0', gsrlimit: '3', gsrsearch: query,
    prop: 'extracts', exintro: '1', explaintext: '1', exchars: '700', exlimit: '3'
  });
  const failure = 'Wikipedia is unavailable. Check your connection or try again later.';
  let data;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store'
    });
    if (!response.ok) throw Error(failure);
    data = await response.json();
  } catch {
    signal.throwIfAborted();
    throw Error(failure);
  }
  if (data?.error || !data || typeof data !== 'object') throw Error(failure);
  const pages = data.query?.pages ?? [];
  if (!Array.isArray(pages)) throw Error(failure);
  return pages.filter(page => Number.isSafeInteger(page?.pageid) && page.pageid > 0 &&
    typeof page.title === 'string' && page.title.trim() &&
    typeof page.extract === 'string' && page.extract.trim())
    .sort((a, b) => a.index - b.index).slice(0, 3)
    .map(page => ({
      id: page.pageid, title: page.title.slice(0, 280),
      text: page.extract.trim().slice(0, 800)
    }));
}
