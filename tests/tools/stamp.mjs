// Links every css/js file with a fingerprint of its content, so a cached old
// file never meets a new page. Run after editing css/ or js/: node tests/tools/stamp.mjs
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../../', import.meta.url);
for (const page of ['index.html', 'en/index.html', '404.html']) {
  const url = new URL(page, root);
  const html = fs.readFileSync(url, 'utf8');
  fs.writeFileSync(url, html.replace(/"\/((?:css|js)\/[\w-]+\.(?:css|js))(?:\?v=\w+)?"/g, (_, f) =>
    `"/${f}?v=${createHash('sha256').update(fs.readFileSync(new URL(f, root))).digest('hex').slice(0, 10)}"`));
}
