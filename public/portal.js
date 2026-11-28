export function usesTyai(pathname = globalThis.location?.pathname || '') {
  return pathname === '/sgu' || pathname.startsWith('/sgu/');
}

export function sguPath(path) {
  return (usesTyai() ? '/sgu' : '') + path;
}

export function openTyaiLogin() {
  const { pathname, search, hash } = window.location;
  window.location.replace('/?next=' + encodeURIComponent(pathname + search + hash));
}

export async function logoutTyai() {
  const response = await fetch('/api/logout', {
    method: 'POST',
    headers: { 'X-TYAI-Request': '1', 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!response.ok && response.status !== 401) throw new Error('退出失败，请重试');
  window.location.replace('/');
}
