import { sguPath } from './portal.js';

// Admissions rules can cite a stored document or the university's HTTPS original.
export function documentUrl(id) {
  if (id === 'aohb27') return sguPath('/sources/aohb27.pdf');
  if (typeof id === 'string' && id.startsWith('https://')) {
    try {
      const url = new URL(id);
      if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    } catch {}
  }
  return sguPath('/uploads/' + encodeURIComponent(id || ''));
}

export function sourceUrl(source) {
  const url = documentUrl(source?.sourceId);
  const page = parseInt(source?.page, 10);
  return Number.isInteger(page) && page > 0 ? url.split('#')[0] + '#page=' + page : url;
}
