import { policies } from '../dist/src/policy-links.js';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
const target = new URL('client/', dist);
await rm(target, {recursive:true,force:true});
await mkdir(target, {recursive:true});
for (const name of [
  ...policies.map(([path])=>path),
  'index.html', 'robots.txt', 'sitemap.xml', 'account', 'admin', 'assets', 'categories', 'orders', 'data', 'products', 'src', 'vendor',
]) {
  await cp(new URL(name, dist), new URL(name, target), {recursive:true});
}
const sandbox = process.env.VERCEL_ENV === 'preview';
const live = process.env.VERCEL_ENV === 'production' && process.env.CASHFREE_ENV === 'production';
const codOnly=live && process.env.CASHFREE_LINKS_ENABLED !== 'true';
if (live && !codOnly && (!process.env.CASHFREE_APP_ID || !process.env.CASHFREE_SECRET_KEY ||
    /^(TEST|cfsk_ma_test_)/i.test(process.env.CASHFREE_SECRET_KEY) ||
    !/^[a-f0-9]{64}$/.test(process.env.ORRION_PAYMENT_TOKEN))) {
  throw Error('Live payment configuration is incomplete');
}
await writeFile(new URL('src/payment-mode.js',target),
  `export const sandbox = ${sandbox};\nexport const live = ${live};\nexport const codOnly = ${codOnly};\n`);
if (live && !codOnly) await import('./verify-live-payments.mjs');
