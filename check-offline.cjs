const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const worker = fs.readFileSync('sw.js', 'utf8');
assert.equal(fs.readFileSync('docs/sw.js', 'utf8'), worker);
const scope = 'https://example.org/tv/';
const context = { URL, self: { registration: { scope } } };
vm.runInNewContext(worker, context);
const assets = vm.runInNewContext('urls', context);
for (const url of assets) {
  assert.ok(url.startsWith(scope));
  assert.ok(fs.statSync('docs/' + (url.slice(scope.length) || 'index.html')).isFile(), url);
}
const html = fs.readFileSync('docs/index.html', 'utf8');
for (const [image] of html.matchAll(/characters\/[\w-]+\.webp/g)) {
  assert.ok(assets.includes(scope + image), image);
}
console.log(assets.length, 'recursos disponibles sin conexión');
