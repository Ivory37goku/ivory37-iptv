const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('extra.js','utf8');
const parse = vm.runInNewContext(source.slice(0,source.indexOf('const rawFetch='))+'\nparseVodPlaylist', { URL });
const base = 'https://example.org/lists/list.m3u';
test('Listas con BOM, comentarios, comas y rutas relativas', () => {
  const result = parse('\uFEFF#EXTM3U\r\n#EXTINF:-1 group-title="Cine, HD",Uno, dos\r\n\n#EXTVLCOPT:test\n../movie/a.mp4\n#EXTINF:-1 tvg-name="Capítulo",\n/series/b.ts', base);
  assert.equal(result.movies[0].name, 'Uno, dos');
  assert.equal(result.movies[0].url, 'https://example.org/movie/a.mp4');
  assert.equal(result.series[0].name, 'Capítulo');
});
test('Descarta protocolos no web, entradas incompletas y canales en directo', () => {
  const result = parse('#EXTINF:-1,Cine\nfile:///movie/a\nhttps://example.org/movie/b\n#EXTINF:-1,TV\nhttps://example.org/live/channel\n#EXTINF:-1,Sin URL',base);
  assert.equal(result.movies.length + result.series.length,0);
});
test('Las copias web incluyen el código y los estilos actuales', () => {
  for (const file of ['extra.js','style.css']) assert.equal(fs.readFileSync(file,'utf8'),fs.readFileSync('docs/'+file,'utf8'));
});
