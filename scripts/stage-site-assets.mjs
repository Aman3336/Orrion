import { cp, mkdir, rm } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
const target = new URL('client/', dist);
await rm(target, {recursive:true,force:true});
await mkdir(target, {recursive:true});
for (const name of [
  'index.html', 'robots.txt', 'sitemap.xml', 'account', 'admin', 'assets', 'categories', 'orders', 'data', 'products', 'src', 'vendor',
]) {
  await cp(new URL(name, dist), new URL(name, target), {recursive:true});
}
