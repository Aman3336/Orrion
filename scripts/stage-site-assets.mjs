import { cp, mkdir, rm, writeFile } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
const target = new URL('client/', dist);
await rm(target, {recursive:true,force:true});
await mkdir(target, {recursive:true});
for (const name of [
  'index.html', 'robots.txt', 'sitemap.xml', 'account', 'admin', 'assets', 'categories', 'orders', 'data', 'products', 'src', 'vendor',
]) {
  await cp(new URL(name, dist), new URL(name, target), {recursive:true});
}
if (process.env.VERCEL_ENV === 'preview') {
  await writeFile(new URL('src/payment-mode.js', target), 'export const sandbox = true;\n');
}
