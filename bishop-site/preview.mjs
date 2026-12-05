// Bundles the built site into one self-contained file, preview.html, for easy sharing and review.
// Run after build.mjs: node preview.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
const css = readFileSync('dist/assets/site.css', 'utf8');
const js = readFileSync('dist/assets/site.js', 'utf8');
const dataUri = (f) => `data:image/${f.endsWith('.svg') ? 'svg+xml' : f.endsWith('.webp') ? 'webp' : 'jpeg'};base64,${readFileSync('dist/' + f).toString('base64')}`;
const files = readdirSync('dist').filter((f) => f.endsWith('.html') && f !== '404.html');
const first = readFileSync('dist/index.html', 'utf8');
const shell = (re) => (first.match(re) || [''])[0];
const fix = (h) => h
  .replace(/href="([\w-]+)\.html(#[\w-]+)?"/g, 'href="#$1"')
  .replace(/src="(assets\/img\/[^"]+)"/g, (_, f) => `src="${dataUri(f)}"`)
  .replace(/href="(assets\/img\/[^"]+)" download/g, (_, f) => `href="${dataUri(f)}" download="portrait.jpg"`)
  .replace(/ aria-current="page"/g, '');
const pages = files.map((f) => {
  const main = readFileSync('dist/' + f, 'utf8').match(/<main id="main">([\s\S]*?)<\/main>/)[1];
  return `<div class="pv-page" id="${f.replace('.html', '')}" hidden>${fix(main)}</div>`;
}).join('\n');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bishop N.A. Tackie-Yarboi (site preview)</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet">
<style>${css}</style></head><body class="home">
${fix(shell(/<p class="draft-bar">[\s\S]*?<\/p>/))}
${fix(shell(/<header class="site-header">[\s\S]*?<\/header>/))}
<main id="main">${pages}</main>
${fix(shell(/<footer class="site-footer">[\s\S]*?<\/footer>/))}
<script>
function show(){var id=(location.hash||'#index').slice(1);var el=document.getElementById(id);if(!el||!el.classList.contains('pv-page')){id='index';el=document.getElementById(id);}
document.querySelectorAll('.pv-page').forEach(function(p){p.hidden=p!==el;});
document.body.classList.toggle('home',id==='index');
var nav=id.indexOf('book-')===0?'books':id;
document.querySelectorAll('.site-header nav a').forEach(function(a){if(a.getAttribute('href')==='#'+nav)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
window.scrollTo(0,0);}
addEventListener('hashchange',show);show();
</script><script>${js}
addEventListener('hashchange',function(){if(window.revealScan)window.revealScan();});
</script></body></html>`;
writeFileSync('preview.html', html);
// Hosted preview pages cannot load remote images, so video thumbnails are dropped there.
mkdirSync('hosted-preview', { recursive: true });
writeFileSync('hosted-preview/index.html', html.replace(/<img src="https:\/\/i\.ytimg\.com[^>]*>/g, ''));
console.log('preview.html', Math.round(html.length / 1024) + ' KB');
