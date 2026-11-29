import { catalogForHash, bootstrapPath } from './bootstrap-request.js';
import { sguPath, usesTyai } from './portal.js';

if (usesTyai()) {
  const path = sguPath('/api' + bootstrapPath(catalogForHash(location.hash)));
  window.sguInitialBootstrap = { path, response: fetch(path).catch(() => null) };
}
