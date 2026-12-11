import { catalogForHash, bootstrapPath } from './bootstrap-request.js';
import { sguPath, usesTyai } from './portal.js';

if (usesTyai()) {
  const fontSheet = document.createElement("link");
  fontSheet.rel = "stylesheet";
  fontSheet.href = "/fonts/noto-serif-sc/index.css";
  document.head.append(fontSheet);
  const path = sguPath('/api' + bootstrapPath(catalogForHash(location.hash)));
  window.sguInitialBootstrap = { path, response: fetch(path).catch(() => null) };
}
