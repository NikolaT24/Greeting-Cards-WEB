// Only the browser distributions and their licences belong in the web root.
import { copyFile, mkdir } from 'node:fs/promises';
import { basename } from 'node:path';

const bundles = {
  papaparse: 'papaparse.min.js',
  'dom-to-image-more': 'dist/dom-to-image-more.min.js',
  html2canvas: 'dist/html2canvas.min.js',
};

await mkdir('public/vendor', { recursive: true });
for (const [name, entry] of Object.entries(bundles)) {
  const pkg = 'node_modules/' + name;
  await copyFile(pkg + '/' + entry, 'public/vendor/' + basename(entry));
  await copyFile(pkg + '/LICENSE', 'public/vendor/' + name + '.LICENSE.txt');
}
console.log('Browser dependencies ready in public/vendor/');
