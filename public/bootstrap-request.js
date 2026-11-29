export function catalogForHash(hash) {
  const [page, target = ''] = hash.slice(1).split('/');
  if (!page || ['students', 'programs', 'ask'].includes(page)) return { view: 'selection' };
  if (page === 'school' || page === 'program') return { view: page, target: decodeURIComponent(target) };
  return { view: 'full' };
}

export function bootstrapPath(scope) {
  if (scope.view === 'full') return '/bootstrap';
  const query = new URLSearchParams(scope);
  if (scope.view === 'selection') query.set('documents', 'names');
  return '/bootstrap?' + query;
}
