// Links every css/js file with a fingerprint of its content, so a cached old
// file never meets a new page. Run after editing css/ or js/: node tests/tools/stamp.mjs
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../../', import.meta.url);
const print = (data) => createHash('sha256').update(data).digest('hex').slice(0, 10);

// Pictures share one fingerprint per folder, written into the script that loads them
for (const [folder, script] of [['assets/cosmos/', 'js/cosmos.js'], ['assets/room/', 'js/room.js']]) {
  const dir = new URL(folder, root), user = new URL(script, root);
  if (!fs.existsSync(dir)) continue;
  const v = print(Buffer.concat(fs.readdirSync(dir).sort().map((f) => fs.readFileSync(new URL(f, dir)))));
  fs.writeFileSync(user, fs.readFileSync(user, 'utf8').replace(/ V = '\w+'/, ` V = '${v}'`));
}

for (const page of ['index.html', 'en/index.html', '404.html']) {
  const url = new URL(page, root);
  const html = fs.readFileSync(url, 'utf8');
  fs.writeFileSync(url, html.replace(/"\/((?:css|js)\/[\w-]+\.(?:css|js))(?:\?v=\w+)?"/g, (_, f) =>
    `"/${f}?v=${print(fs.readFileSync(new URL(f, root)))}"`));
}
