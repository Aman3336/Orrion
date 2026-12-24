import { policies, policyPage } from './policies.mjs';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browsePaths, framesFor, productPath, relatedProducts } from '../dist/src/catalogue.js';
import { metadataTags, pageMetadata, storefront } from '../dist/src/seo.js';
import { detail, hub, results, onboarding } from '../dist/src/views.js';
import { galleryPhoto } from '../dist/src/gallery-media.js';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const template = await readFile(new URL('./storefront.html', import.meta.url), 'utf8');
const catalogue = await readFile(join(dist,'data/products.json'),'utf8');
const products = JSON.parse(catalogue);
const revisionHash = createHash('sha256').update(catalogue);
const modules = (await readdir(join(dist,'src'))).filter(name => name.endsWith('.js')).sort();
for (const name of modules) revisionHash.update(await readFile(join(dist,'src',name)));
const revision = revisionHash.digest('hex').slice(0,12);
const state = { tab:'Home', query:'', category:'', favorites:[], frame:0, color:0, quantity:1, unread:true };
const escape = text => text.replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);

function renderDocument(body, product, tab) {
  const metadata = pageMetadata(product, false, tab);
  const hero = product && framesFor(product)[0]?.[0];
  const photo = hero && galleryPhoto(hero);
  const preload = photo?.srcset ? ` imagesrcset="${escape(photo.srcset)}" imagesizes="${escape(photo.sizes)}"` : '';
  const header = [
    `<title>${escape(metadata.title)}</title>`,
    ...(photo ? [`<link rel="preload" as="image" href="${escape(photo.src)}"${preload} fetchpriority="high">`] : []),
    `<link rel="canonical" href="${escape(metadata.canonical)}">`,
    ...metadataTags(metadata).map(([attr,key,value]) => `<meta ${attr}="${key}" content="${escape(value)}">`),
    `<script id="storefront-structured-data" type="application/ld+json">${JSON.stringify(metadata.schema).replace(/</g,'\\u003c')}</script>`,
  ].join('\n');
  // Keep the full homepage in the initial document under the independent
  // curtain so hero artwork and the catalogue can start loading immediately.
  const opening = tab === 'Home' && !product;
  const visitGate = `<script>(function(){
    var seen=false,internal=false,nav;
    try{seen=sessionStorage.getItem('orrion-visit-started-v1')==='1';sessionStorage.setItem('orrion-visit-started-v1','1')}catch(e){}
    try{internal=!!document.referrer&&new URL(document.referrer).origin===location.origin}catch(e){}
    try{nav=performance.getEntriesByType('navigation')[0].type}catch(e){}
    window.__orrionShouldOpen=${opening}&&!seen&&!internal&&nav!=='back_forward'&&nav!=='reload'&&(location.pathname==='/'||location.pathname==='/index.html')&&location.hash.length<=1&&!new URLSearchParams(location.search).has('shop');
  })()</script>`;
  const openingHead = opening ? `<link rel="preload" as="image" href="/assets/spring-hero-960.webp" imagesrcset="/assets/spring-hero-640.webp 640w, /assets/spring-hero-960.webp 960w" imagesizes="(max-width: 580px) 100vw, 580px" fetchpriority="high">
<link rel="preload" as="image" href="/assets/spring-canopy.webp" fetchpriority="high">
<link rel="preload" as="image" href="/assets/orrion-header-bird.svg">
<link rel="preload" as="image" href="/assets/orrion-header-wordmark.svg">
<style>html.orrion-opening-active{background:#000;overflow:hidden;scrollbar-gutter:stable}#orrion-opening{display:none}html.orrion-opening-active #app .home-page .site-header .orrion-lockup{visibility:hidden!important}html.orrion-opening-active #orrion-opening{display:block;position:fixed;inset:0;z-index:100000;overflow:hidden;color:#dfbe80}html.orrion-opening-active #orrion-opening .opening-veil{position:absolute;inset:0;background:#000}.opening-bird{position:absolute;left:50%;top:50%;width:min(4.75%,20.52px);aspect-ratio:283/252;transform:translate(-50%,-50%);background:currentColor;mask:url(/assets/orrion-header-bird.svg) center/contain no-repeat;-webkit-mask:url(/assets/orrion-header-bird.svg) center/contain no-repeat}.opening-word-window,.opening-frame{opacity:0}</style>
<script>(function(){if(!window.__orrionShouldOpen)return;document.documentElement.classList.add('orrion-opening-active');function dismiss(){clearTimeout(window.__orrionOpeningFailsafe);document.documentElement.classList.remove('orrion-opening-active');document.getElementById('orrion-opening')?.remove();document.getElementById('app')?.removeAttribute('inert');document.dispatchEvent(new Event('orrion-opening-end'))}window.__orrionOpeningFailsafe=setTimeout(dismiss,10000);window.addEventListener('pagehide',function(){if(document.documentElement.classList.contains('orrion-opening-active'))dismiss()});window.addEventListener('pageshow',function(event){if(event.persisted&&document.documentElement.classList.contains('orrion-opening-active'))dismiss()})})()</script>` : '';
  return template.replace('<!-- OPENING_HEAD -->', () => visitGate + openingHead).replace('<!-- OPENING -->', () => opening ? onboarding() : '').replaceAll('<!-- REVISION -->',revision).replace('<!-- SEO -->', () => header).replace('<!-- STOREFRONT -->', () => body).replace(/[ \t]+$/gm, '');
}

const productsDir = join(dist,'products');
await mkdir(productsDir,{recursive:true});
const activeSlugs = new Set(products.map(product => product.id.toLowerCase()));
for (const entry of await readdir(productsDir,{withFileTypes:true})) {
  if (entry.isDirectory() && !activeSlugs.has(entry.name)) {
    await rm(join(productsDir,entry.name),{recursive:true});
  }
}

for (const [tab,path] of Object.entries({Home:'/', ...browsePaths})) {
  const listing = {...state, tab, orders:[], ordersLoading:tab === 'Orders'};
  const body = hub(listing,0).replace(
    '<section id="results" aria-live="polite"></section>',
    () => '<section id="results" aria-live="polite">' + results(listing,products) + '</section>',
  );
  const directory = join(dist,path);
  await mkdir(directory,{recursive:true});
  await writeFile(join(directory,'index.html'),renderDocument(body,undefined,tab));
}
await Promise.all(products.map(async product => {
  const directory = join(dist,productPath(product.id));
  const body = detail(product,state,framesFor(product),relatedProducts(products,product));
  await mkdir(directory,{recursive:true});
  await writeFile(join(directory,'index.html'),renderDocument(body,product));
}));

for (const policy of policies) {
  const directory = join(dist,policy[0]);
  await mkdir(directory,{recursive:true});
  await writeFile(join(directory,'index.html'),policyPage(policy,storefront));
}
const locations = ['/', ...policies.map(([slug])=>`/${slug}/`), ...Object.entries(browsePaths).filter(([tab])=>tab !== 'Orders').map(([,path])=>path), ...products.map(product => productPath(product.id))];
const entries = locations.map(path => `  <url><loc>${escape(new URL(path,storefront).href)}</loc></url>`).join('\n');
await writeFile(join(dist,'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`);
await writeFile(join(dist,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${storefront}/sitemap.xml\n`);
console.log(`Built the homepage, category directory, all-products page and ${products.length} product landing pages.`);
