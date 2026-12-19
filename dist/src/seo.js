import { assetPath } from './inventory-data.js';
import { browsePaths, productPath } from './catalogue.js';

export const storefront = 'https://orrion-viral-finds.timelesshawk2.chatgpt.site';
const homeTitle = 'ORRION | Viral Finds, Trending Gadgets & Gifts';
const homeDescription = 'Explore ORRION’s curated catalogue of trending gadgets, collectible figures, ambient lighting and gift ideas. Browse product photos, details and prices in rupees.';
const browseMetadata = {
  Orders: {title:"My Orders | ORRION", description:"Track and review your ORRION orders."},
  Categories: {title:'Shop by Category | ORRION', description:'Find ORRION products by category, from lighting and decor to kitchen gadgets, collectibles and everyday essentials.'},
  Products: {title:'All Products | ORRION', description:'Browse the full ORRION catalogue. See prices, photos and details for gadgets, collectibles, home essentials and more.'},
};
const brand = { '@type':'Brand', name:'ORRION' };

export function pageMetadata(product, transient = false, tab) {
  transient ||= tab === 'Orders';
  const listing = browseMetadata[tab];
  const canonical = new URL(product ? productPath(product.id) : browsePaths[tab] ?? '/', storefront).href;
  const title = product ? `${product.name} | ORRION` : listing?.title ?? homeTitle;
  const words = product?.description.match(/^.{1,151}(?=\s|$)/u)?.[0];
  const description = !product ? listing?.description ?? homeDescription : words && words.length < product.description.length
    ? words.replace(/[.,;:]$/u,'') + '…'
    : product.description;
  const media = product?.media ?? product?.gallery ?? (product?.image ? [product.image] : []);
  const pictures = media.map(asset => new URL(assetPath(asset), storefront).href);
  const socialImage = pictures[0] ?? new URL('/assets/hero.webp', storefront).href;
  const schema = product ? {
    '@context':'https://schema.org',
    '@type':'Product',
    name:product.name,
    description:product.description,
    sku:product.id,
    category:product.category,
    url:canonical,
    ...(pictures.length ? { image:pictures } : {}),
  } : {
    '@context':'https://schema.org',
    '@type':listing ? 'CollectionPage' : 'WebSite',
    name:listing ? title : brand.name,
    url:canonical,
    description,
  };
  return {canonical,title,description,socialImage,schema:transient ? null : schema,robots:transient ? 'noindex, follow' : 'index, follow, max-image-preview:large'};
}

export function metadataTags(metadata) {
  return [
    ['name','description',metadata.description], ['name','robots',metadata.robots],
    ['property','og:type','website'], ['property','og:site_name',brand.name],
    ['property','og:title',metadata.title], ['property','og:description',metadata.description],
    ['property','og:url',metadata.canonical], ['property','og:image',metadata.socialImage],
    ['name','twitter:card','summary_large_image'], ['name','twitter:title',metadata.title],
    ['name','twitter:description',metadata.description], ['name','twitter:image',metadata.socialImage],
  ];
}

export function updateSeo(product, transient, tab) {
  const metadata = pageMetadata(product, transient, tab);
  document.title = metadata.title;
  document.querySelector('link[rel="canonical"]').href = metadata.canonical;
  for (const [attribute,key,value] of metadataTags(metadata)) {
    document.querySelector(`meta[${attribute}="${key}"]`).content = value;
  }
  document.querySelector('#storefront-structured-data').textContent = JSON.stringify(metadata.schema);
}
