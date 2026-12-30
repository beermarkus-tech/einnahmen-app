// Baut den Ordner docs/, den GitHub Pages ausliefert: node build.mjs
import { createHash } from 'node:crypto'; import fs from 'node:fs';
const F = ['index.html', 'app.css', 'app.js', 'theme.js', 'engine.js', 'store.js', 'drive.js', 'manifest.webmanifest', ...['fonts', 'icons'].flatMap(d => fs.readdirSync(d).filter(f => /\.(woff2|png)$/.test(f)).map(f => d + '/' + f))];
const src = Object.fromEntries(F.map(f => [f, fs.readFileSync(f)])), h = b => createHash('sha256').update(b).digest('hex');
const sw = fs.readFileSync('sw.template.js', 'utf8'), V = h(F.map(f => h(src[f])).join() + sw).slice(0, 8);
src['index.html'] = Buffer.from(src['index.html'].toString().replace('__VERSION__', V));
fs.rmSync('docs', { recursive: true, force: true });
for (const f of F) { fs.mkdirSync('docs/' + (f.includes('/') ? f.split('/')[0] : ''), { recursive: true }); fs.writeFileSync('docs/' + f, src[f]); }
fs.writeFileSync('docs/sw.js', sw.replace('__VERSION__', V).replace('__FILES__', JSON.stringify(Object.fromEntries(F.map(f => [f, h(src[f])]))))); fs.writeFileSync('docs/.nojekyll', ''); fs.copyFileSync('fonts/LICENSE', 'docs/fonts/LICENSE');
console.log('Version', V);
