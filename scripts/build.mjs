// Assemble le jeu : une page, un script, la police embarquee (l'appli marche sans reseau).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist/fonts', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'safari16', legalComments: 'none', outfile: 'dist/app.js' });
const F = 'node_modules/@fontsource-variable/archivo/files', f = readdirSync(F).filter(n => /^archivo-latin(-ext)?-standard-normal\.woff2$/.test(n)); if (f.length !== 2) throw new Error('police introuvable : ' + readdirSync(F).join(' '));
for (const n of f) copyFileSync(`${F}/${n}`, `dist/fonts/${n}`);
const css = `@font-face{font-family:Archivo;font-style:normal;font-weight:100 900;font-stretch:62% 125%;font-display:block;src:url(fonts/archivo-latin-ext-standard-normal.woff2) format('woff2')}@font-face{font-family:Archivo;font-style:normal;font-weight:100 900;font-stretch:62% 125%;font-display:block;src:url(fonts/archivo-latin-standard-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC}`;
let h = readFileSync('page.html', 'utf8'); const n0 = h.length; h = h.replace(/<link rel="preconnect"[^>]*><link rel="stylesheet"[^>]*>/, ''); if (h.length === n0) throw new Error('lien de police non trouve');
h = h.replace('<style>', '<style>' + css).replace('<script type="module">/*JS*/</script>', '<script type="module" src="app.js"></script>'); if (!h.includes('src="app.js"')) throw new Error('script non branche'); writeFileSync('dist/index.html', h); console.log('dist pret');
