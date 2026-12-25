import { storefrontFooter } from './footer.js';
import {live,codOnly} from './payment-mode.js';
import { assetPath, countRatings, escapeHtml, inventoryMedia, listingPhoto } from './inventory-data.js';
import { browsePaths, categories, descriptionParagraphs, productPath } from './catalogue.js';
import { icon } from './icons.js';
import { detailCartMotion } from './motion.js';
import { hasUpgradedArtwork } from './storefront-artwork.js';
import { galleryPhoto } from './gallery-media.js';

const tabs = [['Home','home'],['Categories','grid'],['Products','bag'],['Orders','box'],['Account','user']];
export const money = (value) => '₹' + value.toLocaleString('en-IN');
export const image = name => escapeHtml(assetPath(name));
function storefrontSources(artwork, banner = false) {
  const source = width => image('storefront/' + artwork.split('/').at(-1) + '-' + width);
  const widths = banner ? [640,1280,1920] : [480,640,1280];
  const srcset = widths.map(width => `${source(width)} ${width}w`).join(', ');
  return {src:source(widths[0]), srcset};
}
const cardSizes = 'min(42vw, 245px)';
function storefrontImage(artwork,{sizes = cardSizes,banner = false, eager = false} = {}) {
  if (!artwork) return '';
  const attributes = `alt="" loading="${eager ? 'eager' : 'lazy'}" decoding="async"`;
  if (!hasUpgradedArtwork(artwork)) return `<img src="${image(artwork)}" ${attributes}>`;
  const {src,srcset} = storefrontSources(artwork,banner);
  // Reuse the gallery's tiny local preview for the first row on slow networks.
  const preview = eager && galleryPhoto(artwork.replace(/-cover$/,'')).preview;
  const backdrop = preview ? ` style="background:center/cover url(data:image/webp;base64,${preview})"` : '';
  return `<img src="${src}" srcset="${srcset}" sizes="${sizes}" ${attributes}${backdrop}>`;
}
export const button = (glyph, label, action, value = '', extra = '') =>
  `<button type="button" class="icon-button" aria-label="${label}" data-action="${action}" data-value="${value}" ${extra}>${icon(glyph)}</button>`;
function priceComparison(product) {
  if (product.original > product.price) {
    return {price:product.original, percent:Math.min(99,Math.round(100 * (1 - product.price / product.original)))};
  }
  if (product.priceAudit || product.inventoryRevision || product.media) return {};
  const seed = Math.imul(Number(product.id.slice(3)), 0x85ebca6b) >>> 0;
  const percent = 15 + seed % 25;
  return {price:Math.round(product.price / (1 - percent / 100)), percent, demo:true};
}

const discount = ({percent}) => percent ? `<span class="discount">${percent}% OFF</span>` : '';
const comparisonPrice = ({price, demo}) => price ? `<small class="comparison-price">
  <del aria-label="${demo ? 'Demo reference price' : 'Original price'} ${money(price)}">${money(price)}</del>
</small>` : '';
const heart = (product, state) => button('heart', `Save ${escapeHtml(product.name)}`, 'favorite', product.id, `aria-pressed="${state.favorites.includes(product.id)}"`);
const cartGlyphs = () => icon('cart-empty') + icon('cart-loaded');

export function checkoutProgress(current) {
  const steps = [['Review', 'bag'], ['Address', 'pin'], ['Payment', 'card']];
  const active = steps.findIndex(([label]) => label === current);
  return `<ol class="checkout-progress" aria-label="Checkout progress">
    ${steps.map(([label, glyph], index) => `<li ${index === active ? 'aria-current="step"' : ''}>
      <span class="checkout-step-icon${index <= active ? ' is-filled' : ''}" aria-hidden="true">${icon(glyph)}</span>
      <span>${label}</span>
    </li>`).join('')}
  </ol>`;
}

export function siteHeader(actions = '', first = button('back','Back','back'), homeLink = false) {
  return `<div class="site-header">${first}<${homeLink ? 'button data-action="tab" data-value="Home" aria-label="Orrion home"' : 'div'} class="checkout-brand"><span class="orrion-lockup" role="img" aria-label="ORRION"></span></${homeLink ? 'button' : 'div'}><div class="site-actions">${actions}</div></div>`;
}

export function onboarding() {
  return `<div id="orrion-opening" class="orrion-opening">
    <div class="opening-veil" aria-hidden="true"></div>
    <svg class="opening-frame" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
      <path class="opening-outline" d="M0 0 H0 V0 H0 V0" fill="none" stroke="#dfbe80" stroke-width="1" stroke-linecap="square" stroke-linejoin="miter" vector-effect="non-scaling-stroke"/>
    </svg>
    <div class="opening-bird" aria-hidden="true"></div>
    <div class="opening-word-window" aria-hidden="true"><div class="opening-word"></div></div>
    <button class="opening-skip" type="button" aria-label="Skip ORRION opening animation"></button>
  </div>`;
}

export function navigation(active) {
  const activeIndex = tabs.findIndex(([label]) => label === active);
  const indicator = activeIndex < 0 ? '' : `<span class="dock-indicator" style="--dock-index:${activeIndex}" aria-hidden="true"></span>`;
  return `<nav class="nav" aria-label="Main navigation">${indicator}${tabs.map(([label,glyph]) => {
    const path = label === 'Account' ? '/account/' : browsePaths[label];
    const current = active === label ? 'aria-current="page"' : '';
    const content = icon(glyph);
    return path
      ? `<a href="${path}" data-action="tab" data-value="${label}" aria-label="${label}" ${current}>${content}</a>`
      : `<button type="button" data-action="tab" data-value="${label}" aria-label="${label}" ${current}>${content}</button>`;
  }).join('')}</nav>`;
}

function categoryList(state) {
  const home = state.tab === 'Home';
  const springOrder = ['Lighting','Decor','Tech','Collectibles'];
  const ordered = home ? [...springOrder.map(label => categories.find(c => c[0] === label)), ...categories.filter(c => !springOrder.includes(c[0])), ['Under ₹1,000', 'category-budget.png']] : categories;
  const springArt = {Lighting:'lighting',Decor:'decor',Tech:'tech',Collectibles:'collectibles'};
  return `<div class="categories${home ? ' spring-categories' : ' category-directory'}" role="group" aria-label="Product categories">
    ${ordered.map(([label, shortcutArt, directoryArt = shortcutArt], index) => {
      const art = home && springArt[label] ? 'spring-category-'+springArt[label]+'.webp' : home ? shortcutArt : directoryArt;
      return `<button type="button" data-action="category" data-value="${label}" aria-pressed="${state.category === label}">
        ${home ? '<span class="spring-category-art">' : ''}<img src="/assets/${art}" loading="${index < 4 ? 'eager' : 'lazy'}" decoding="async" alt="">${home ? '</span>' : ''}<span>${label}</span>
      </button>`;
    }).join('')}
  </div>`;
}

const heroScenes = [
  { art:'spring-hero', theme:'spring', heading:['Objects in','bloom.'], label:'SPRING COLLECTION', description:'Amber sculptural light in a crimson maple garden', href:'/products/' },
  { art:'spring-shadow', theme:'shadow', heading:['Shadows in','bloom.'], label:'COLLECTOR’S EDIT', description:'Shadow Monarch collectible on a moss-covered stone in the maple garden', id:'OR-101' },
  { art:'spring-reactor', theme:'reactor', heading:['Power in','bloom.'], label:'DESK TECH', description:'Levitating Arc Reactor in the maple garden', id:'OR-004' },
];

const mapleLeaf = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="m16 1 3 9 5-4-1 7 8-2-4 7 3 2-11 3-3 8-1-8-12-3 3-2-5-7 8 2-1-7 5 4z"/><path d="M16 25V8m0 11 8-4m-8 4-8-4" stroke="#fce1a9" fill="none" stroke-width=".8"/></svg>';

const canopyGusts = {
  spring: { canopy: 'spring-canopy-empty', leaves: [
    ['lower', 39.792, 38.854, 7.188], ['upper', 42.396, 35.104, 8.958],
    ['back', 23.333, 14.583, 7.292], ['rear', 18.021, 26.458, 6.146], ['crown', 8.229, 13.542, 6.875],
  ] },
  shadow: { canopy: 'spring-canopy-shadow-gust', leaves: [
    ['sun', 22.604, 23.021, 8.542], ['copper', 34.271, 32.917, 7.292],
    ['ember', 18.646, 18.021, 7.708], ['tail', 6.979, 36.979, 9.479],
  ] },
  reactor: { canopy: 'spring-canopy-reactor-gust', leaves: [
    ['flare', 31.458, 36.771, 8.125], ['brush', 21.667, 37.812, 8.854],
    ['scarlet', 13.125, 19.583, 8.958], ['twig', 7.396, 24.062, 9.583],
  ] },
};

function gustLayers() {
  return heroScenes.map(({theme}) => {
    const {canopy, leaves} = canopyGusts[theme];
    return `<div class="film-gust-layer" data-gust="${theme}" hidden>
      <img class="film-canopy" fetchpriority="low" decoding="async" src="/assets/${canopy}.webp" alt="">
      <div class="film-leaves" aria-hidden="true">
        ${leaves.map(([name,x,y,size]) => `<span class="film-leaf" data-x="${x}" data-y="${y}"
          style="--leaf-x:${x}%;--leaf-y:${y}%;--leaf-size:${size}%">
          <img fetchpriority="low" decoding="async" src="/assets/spring-detached-${name}.webp" alt="">
        </span>`).join('')}
      </div>
    </div>`;
  }).join('');
}

function forestBanner() {
  return `<orrion-hero class="hero forest-film featured-film spring-film" role="region" aria-label="Featured products. Swipe or use the arrow keys to change slides. Tap the image or press Space to pause or resume rotation." tabindex="0">
    <div class="film-composition">
      <img class="film-backdrop" srcset="/assets/spring-hero-640.webp 640w, /assets/spring-hero-960.webp 960w" sizes="(max-width: 580px) 100vw, 580px" src="/assets/spring-hero-960.webp" alt="" fetchpriority="high" decoding="async">
      <img class="film-canopy film-canopy-full" src="/assets/spring-canopy.webp" alt="" decoding="async" fetchpriority="high">
      ${gustLayers()}
      <div class="film-leaves" aria-hidden="true">
        <img class="film-canopy-sprig" src="/assets/spring-detached-crown.webp" alt="">
      </div>
      <div class="film-flash" aria-hidden="true"></div>
      ${heroScenes.map(({art, theme, heading, description, label, id, href}, index) => `<div class="film-scene film-${theme}" data-theme="${theme}" ${index ? 'hidden' : ''}>
        <img src="/assets/${art}-960.webp" srcset="/assets/${art}-640.webp 640w, /assets/${art}-960.webp 960w" sizes="(max-width: 580px) 100vw, 580px" alt="${description}" decoding="async" fetchpriority="${index ? 'low' : 'high'}">
        <div class="film-copy">
          <span class="film-kicker">${label}</span>
          <h2>${heading[0]} <em>${heading[1]}</em></h2>
          <span class="spring-flourish" aria-hidden="true"></span>
          <a class="spring-shop" href="${id ? productPath(id) : href}" data-action="${id ? 'product' : 'tab'}" data-value="${id || 'Products'}">Shop Now <span aria-hidden="true">›</span></a>
        </div>
      </div>`).join('')}
    </div>
  </orrion-hero>`;
}

export const cartLabel = count => `Cart, ${count} ${count === 1 ? 'item' : 'items'}`;
export const cartBadge = count => count > 99 ? '99+' : String(count);

// The contrasting edge keeps the basket legible over both photos and text.
const basket = '<path d="M28 5h-4l-4 16H8L4 10h18M9 16h11"/><circle cx="10" cy="26" r="1.6"/><circle cx="19" cy="26" r="1.6"/>';
const cartMark = `<svg class="cart-mark" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <g stroke="#fffaf5" stroke-width="5.8">${basket}</g>
  <g stroke="currentColor" stroke-width="2.7">${basket}</g>
</svg>`;

function cartControl(count = 0, floating = false) {
  return `<div class="${floating ? 'floating-cart' : 'cart-head'}" data-cart-control>
    <button type="button" class="icon-button" aria-label="${cartLabel(count)}" data-action="cart">
      ${floating ? cartMark : icon('cart')}
    </button>
    <span aria-hidden="true"${count ? '' : ' hidden'}>${cartBadge(count)}</span>
  </div>`;
}

function springHeader(notifications, cartCount) {
  return `<div class="site-header">
    ${notifications}
    <button data-action="tab" data-value="Home" class="checkout-brand" aria-label="Orrion home">
      <span class="orrion-lockup" role="img" aria-label="ORRION"></span>
    </button>
    <div class="site-actions"><div class="toolbar-actions">${cartControl(cartCount)}</div></div>
  </div>`;
}

export function hub(state, cartCount) {
  const home = state.tab === 'Home';
  const orders = state.tab === 'Orders';
  const notifications = `<div class="bell">${button('bell','Notifications','notifications')}${state.unread ? '<i></i>' : ''}</div>`;
  return `<main class="hub ${home ? 'home-page' : ''}" data-tab="${state.tab}">
    <div class="hub-top${home ? ' spring-top' : ''}">
      <header class="hub-brand-row">${home || orders ? springHeader(orders ? button('search','Search orders','search-orders','','aria-expanded="false" aria-controls="order-search"') : notifications,cartCount) : siteHeader(`<div class="toolbar-actions">${notifications}
      ${cartControl(cartCount)}</div>`, button('back','Back','back'), true)}</header>
      ${home ? forestBanner() : ''}
      ${orders ? '<div id="order-search" class="search" hidden><input type="search" id="query" aria-label="Search orders" placeholder="Search by order ID or product"></div>' : `<div class="search">${icon('search')}<input type="search" id="query" placeholder="${home ? 'Search Products' : 'Search viral products...'}" aria-label="Search viral products" autocomplete="off">${home ? `<button type="button" class="icon-button search-maple" aria-label="Find by product code" data-action="scan">${mapleLeaf}</button>` : button('scan','Find by product code','scan')}</div>`}
      ${home ? categoryList(state) : ''}
    </div>
    <div class="feed">
      ${state.tab === 'Categories' ? '<h1 class="browse-heading orrion-title">Shop by Category</h1>' : ''}
      ${state.tab === 'Categories' ? categoryList(state) : ''}
      <section id="results" aria-live="polite"></section>
    </div>
    ${storefrontFooter()}
    ${cartControl(cartCount,true)}
    ${navigation(state.tab)}
  </main>`;
}

function cinemaBanner(artwork, productName, headline) {
  return `<div class="cinema-banner">
    ${storefrontImage(artwork,{banner:true,sizes:'min(92vw, 532px)'})}
    <div class="cinema-banner-copy">
      <p>${productName}</p>
      <h3>${headline}</h3>
    </div>
  </div>`;
}

function titleText(title) {
  const text = escapeHtml(title);
  return `<span>${text.replace(/i/, '<span class="title-leaf">i</span>')}</span>`;
}

function homeSectionTitle(title, subtitle, artwork) {
  return `<header class="showcase-featured title-${artwork}${artwork === 'cinema' ? '' : ' matching-section-title'}">
    <h2${artwork === 'cinema' ? '' : ' class="orrion-title"'}>${artwork === 'cinema' ? title : titleText(title)}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}
  </header>`;
}

function homeCinema(products) {
  const moon = products.find(p => p.id === 'moon');
  const projector = products.find(p => p.id === 'projector');
  return `<div class="home-collections cinema-first">${moon || projector ? `<section class="home-cinema">
      ${homeSectionTitle('Home cinema', 'Movie nights', 'cinema')}
      <div class="cinema-banners">
        ${moon ? cinemaBanner('moon-feature', moon.name, 'A softer evening glow') : ''}
        ${projector ? cinemaBanner('cinema-feature', projector.name, 'Big-screen nights at home') : ''}
      </div>
    </section>` : ''}</div>`;
}

function homeCollections(products) {
  const everyday = products.filter(p => ['mist', 'bag'].includes(p.id));
  const budget = products.filter(p => p.price < 1000).sort((a, b) => a.price - b.price);
  const rated = products.filter(p=>listingRatings(p).score && !listingRatings(p).demoCounts).sort((a,b)=>Number(listingRatings(b).score)-Number(listingRatings(a).score)).slice(0,3);
  const previews = products.filter(p => ['headphones', 'moon', 'projector'].includes(p.id) && (!p.media || p.video));

  return `<div class="home-collections">
    <section class="everyday-edit">
      ${homeSectionTitle('Everyday essentials', 'Daily picks', 'essentials')}
      <div class="collection-pair">${everyday.map(p => `<button type="button" data-action="product" data-value="${p.id}">
        ${storefrontImage(listingPhoto(p))}
        <span class="collection-product"><strong>${escapeHtml(p.name)}</strong><span>${money(p.price)}</span></span>
        ${icon('arrow')}
      </button>`).join('')}</div>
    </section>
    ${budget.length ? `<section class="showcase budget-edit">
      ${homeSectionTitle('UNDER 1000', 'Budget picks', 'budget')}
      ${showcaseGrid(budget)}
    </section>` : ''}
    <section class="watch-edit">
      ${homeSectionTitle('Product previews', 'Watch in action', 'previews')}
      <div class="collection-previews">${previews.map(p => `<button type="button" data-action="preview" data-value="${p.id}" aria-label="Play preview of ${escapeHtml(p.name)}">
        <span class="collection-preview-art">${storefrontImage(listingPhoto(p),{sizes:'min(28vw, 160px)'})}<span>${icon('play')}</span></span>
        <strong>${escapeHtml(p.name)}</strong>
      </button>`).join('')}</div>
    </section>
    <section class="rated-edit">
      ${homeSectionTitle('Top-rated finds', 'Customer favourites', 'rated')}
      <div class="collection-list">${rated.map(p => `<button type="button" data-action="product" data-value="${p.id}">
        ${storefrontImage(listingPhoto(p),{sizes:'80px'})}
        <span class="collection-product"><strong>${escapeHtml(p.name)}</strong><small>${ratingFormValues(p).total.toLocaleString('en-IN')} ratings</small></span>
        <span class="collection-rating" aria-label="Rated ${listingRatings(p).score} out of 5">★ ${listingRatings(p).score}</span>
      </button>`).join('')}</div>
    </section>
  </div>`;
}

function quickCartButton(product) {
  return `<button type="button" class="icon-button quick-cart" data-action="quick-add" data-value="${product.id}" aria-label="Add ${escapeHtml(product.name)} to cart" aria-pressed="false">${cartGlyphs()}</button>`;
}

function demoRatingCounts(product) {
  if (product.demoRatingCounts) return product.demoRatingCounts;
  const seed = [...product.id].reduce((value, char) => Math.imul(value ^ char.charCodeAt(0), 16777619), 0x811c9dc5) >>> 0;
  const pointsBelowFive = 20 + (seed % 12) * 10;
  const three = Math.round(pointsBelowFive * .14);
  const two = Math.round(pointsBelowFive * .07);
  const one = Math.round(pointsBelowFive * .04);
  const four = pointsBelowFive - 2 * three - 3 * two - 4 * one;
  return [100 - four - three - two - one, four, three, two, one];
}

const demoRatingTotals = Array.from({length:131}, (_, index) => index + 50);
let ratingSeed = 0x7f4a7c15;
for (let index = demoRatingTotals.length - 1; index > 0; index--) {
  ratingSeed = (Math.imul(ratingSeed, 1664525) + 1013904223) >>> 0;
  const swap = ratingSeed % (index + 1);
  [demoRatingTotals[index], demoRatingTotals[swap]] = [demoRatingTotals[swap], demoRatingTotals[index]];
}

function listingRatings(product) {
  if (product.starCounts) {
    const {total,average} = countRatings(product.starCounts);
    return {score:average, counts:product.starCounts, total, demo:product.ratingsDemo};
  }
  if (product.rating && product.ratingBreakdown) return {score:product.rating};
  const weights = demoRatingCounts(product);
  const weightTotal = weights.reduce((sum, count) => sum + count, 0);
  const sku = Number(product.id.slice(3)) || 0;
  const total = demoRatingTotals[sku % demoRatingTotals.length];
  const scaled = weights.map(count => count * total / weightTotal);
  const counts = scaled.map(Math.floor);
  const remaining = total - counts.reduce((sum, count) => sum + count, 0);
  const byRemainder = scaled.map((value, index) => ({index, remainder:value - counts[index]}))
    .sort((a,b) => b.remainder - a.remainder);
  for (const {index} of byRemainder.slice(0, remaining)) counts[index]++;
  const score = (counts.reduce((sum, count, i) => sum + (5 - i) * count, 0) / total).toFixed(1);
  return {score, demoCounts:counts, demoTotal:total};
}

export function ratingFormValues(product) {
  const {counts,demoCounts,demoTotal,total,demo} = listingRatings(product);
  if (counts || demoCounts) return {counts:counts ?? demoCounts,total:total ?? demoTotal,demo:Boolean(demo || demoCounts)};
  const size = Math.round(Number.parseFloat(product.reviews) * (product.reviews.endsWith('K') ? 1000 : 1));
  const estimates = product.ratingBreakdown.map(percent=>Math.floor(size*percent/100));
  const left = size - estimates.reduce((sum,count)=>sum+count,0);
  const fractions = product.ratingBreakdown.map((percent,index)=>({index,fraction:(size*percent)%100})).sort((a,b)=>b.fraction-a.fraction);
  for (const {index} of fractions.slice(0,left)) estimates[index]++;
  return {counts:estimates,total:size,demo:true};
}

function listingArt(product) {
  return !product.media && ['moon','projector','headphones','bag'].includes(product.id) ? 'trending-' + product.id : listingPhoto(product);
}

export function warmListing(product) {
  const art = listingArt(product);
  if (!hasUpgradedArtwork(art)) return;
  // Use the exact same responsive candidates as the eventual card.
  const {src,srcset} = storefrontSources(art);
  const img = new Image();
  img.fetchPriority = 'low';
  img.sizes = cardSizes;
  img.srcset = srcset;
  img.src = src;
  return img.decode().catch(()=>{});
}

function showcaseCard(product, featured, eager) {
  const rating = listingRatings(product);
  const comparison = priceComparison(product);
  const art = listingArt(product);
  return `<article class="showcase-card">
    <div class="showcase-photo"><a href="${productPath(product.id)}" data-action="product" data-value="${product.id}" aria-label="View ${escapeHtml(product.name)}">
      ${featured ? storefrontImage("viral-cutouts/" + product.id.toLowerCase()) : art ? storefrontImage(art,{eager})
        : '<span class="showcase-media-status">Photo pending</span>'}
    </a>
      ${discount(comparison)}
      ${quickCartButton(product)}
    </div>
    <a class="showcase-name" href="${productPath(product.id)}" data-action="product" data-value="${product.id}">${escapeHtml(product.name)}</a>
    <div class="showcase-prices"><strong>${money(product.price)}</strong>
      ${comparisonPrice(comparison)}
      ${rating.score ? `<span class="showcase-rating" aria-label="${rating.demoCounts || rating.demo ? 'Demo rating' : 'Rating'}: ${rating.score} out of 5"><b aria-hidden="true">★</b> ${rating.score}${rating.demo ? ' · Demo' : ''}</span>` : ''}
    </div>
  </article>`;
}

function showcaseGrid(products, featured = false, visible = false) {
  return `<div class="showcase-grid${featured ? " showcase-cutouts" : ""}">${products.map((product,i) => showcaseCard(product, featured, visible && i < 4)).join('')}</div>`;
}

const viralPicks = [
  'OR-025', // Vinyl-Style Bluetooth Speaker
  'OR-081', // Smoke Waterfall
  'OR-006', // Rain Cloud Humidifier
  'OR-107', // Anime Motion Frame
  'OR-001', // Super Mario Question Block Lamp
  'OR-049', // Magnetic Shape-Shifting Cube
];

const orderStages = ['Ordered', 'Shipped', 'Delivered'];
const orderFilters = [['all','All Orders'], ['processing','Processing'], ['shipped','Shipped'], ['delivered','Delivered'], ['cancelled','Cancelled']];
const orderStatuses = {
  'order placed': ['Processing', 'processing', 0, 'box'],
  'order shipped': ['Shipped', 'shipped', 1, 'truck'],
  'order on the way': ['Out for Delivery', 'shipped', 1, 'truck'],
  'order delivered': ['Delivered', 'delivered', 2, 'check'],
  'order cancelled': ['Cancelled', 'cancelled', -1, 'close'],
};
const orderStatus = order => orderStatuses[String(order.status ?? 'order placed').toLowerCase()] ??
  [String(order.status), 'unknown', -1, 'box'];
const formatOrderDate = new Intl.DateTimeFormat('en-IN', {day:'numeric',month:'short',timeZone:'Asia/Kolkata'});

function firstOrderPhoto(order, catalogue) {
  const first = order.items?.[0];
  const product = first && catalogue.find(product => first.id ? product.id === first.id : product.name === first.name);
  const photo = (product && listingPhoto(product)) || first?.image;
  return photo ? storefrontImage(photo,{sizes:'min(69vw, 390px)'}) : icon('box');
}

function orderPaymentLabel(order, group) {
  if (order.sandbox) return order.payment === 'cod' ? 'Test COD · No payment due' : 'Cashfree · Test payment verified';
  if (order.payment === 'cashfree') return 'Paid via Cashfree';
  if (!order.payment) return 'Not recorded';
  if (order.payment === 'cod') {
    if (group === 'delivered') return 'Cash on delivery · Payment unverified';
    return group === 'cancelled' ? 'Cash on delivery · Cancelled' : 'Cash on delivery · Not paid';
  }
  const method = {card:'Card', upi:'UPI', wallet:'Wallet'}[order.payment];
  return method ? `${method} · Demo payment confirmed` : 'Payment not recorded';
}

function orderCard(order, active) {
  const [label, group, stage, glyph] = orderStatus(order);
  const items = Array.isArray(order.items) ? order.items : [];
  const quantity = items.reduce((count,item) => count + (Number(item.quantity) || 0), 0);
  const timestamp = Date.parse(order.createdAt);
  const date = Number.isFinite(timestamp) ? formatOrderDate.format(timestamp) : '';
  const number = escapeHtml(String(order.number));
  return `<article class="history-card cylinder-detail" id="order-${number}" tabindex="-1"${active ? '' : ' hidden'}>
    <header class="cylinder-order-heading">
      <div><h2>${escapeHtml(items[0]?.name ?? 'Order details')}</h2><p>${quantity} ${quantity === 1 ? 'item' : 'items'}${date ? ` · ${date}` : ''}</p></div>
      ${group === 'cancelled' ? '' : `<span class="history-status status-${group}">${icon(glyph)}${escapeHtml(label)}</span>`}
    </header>
    <dl class="cylinder-order-facts">
      <div><dt>Order ID</dt><dd>#ORR${number}</dd></div>
      <div><dt>Order total</dt><dd>${order.total == null ? 'Not recorded' : money(order.total)}</dd></div>
      <div><dt>Payment</dt><dd>${orderPaymentLabel(order,group)}</dd></div>
    </dl>
    ${group === 'cancelled' ? `<div class="cylinder-cancelled"><div class="cylinder-status-rail" aria-hidden="true"><i></i><i></i><i></i></div><p>Cancelled</p></div>` :
    `<ol class="cylinder-progress" aria-label="Order progress">${orderStages.map((title,index) =>
      `<li class="${index <= stage ? 'is-reached' : ''}"${index === stage ? ' aria-current="step"' : ''}><i aria-hidden="true"></i><span>${title}</span></li>`).join('')}</ol>`}
    <details class="cylinder-items">
      <summary>View order items</summary>
      <div class="history-detail">
        <ul>${items.map(item => `<li>${escapeHtml(String(item.name ?? 'Item'))}<span>× ${escapeHtml(String(item.quantity ?? 0))}</span></li>`).join('')}</ul>
        ${button('copy','Copy order ID','copy-order',number)}
      </div>
    </details>
  </article>`;
}

function orderCarousel(orders, catalogue) {
  return `<section class="order-cylinder" aria-label="Order carousel" aria-roledescription="carousel">
    <div class="cylinder-viewport" aria-hidden="true">
      ${orders.map((order,index) => `<figure class="cylinder-slide" data-position="${orders.length > 2 && index === orders.length - 1 ? -1 : Math.min(2,index)}">${firstOrderPhoto(order,catalogue)}</figure>`).join('')}
    </div>
    ${orders.length > 1 ? `<div class="cylinder-navigation">
      <button type="button" data-cylinder-direction="-1" aria-label="Previous order"${orders.length === 2 ? ' disabled' : ''}>${icon('back')}</button>
      <span class="cylinder-count" aria-live="polite">1 / ${orders.length}</span>
      <button type="button" data-cylinder-direction="1" aria-label="Next order">${icon('arrow')}</button>
    </div>` : ''}
    <div class="cylinder-panels">${orders.map((order,index) => orderCard(order,index === 0)).join('')}</div>
  </section>`;
}

function ordersView(state, catalogue) {
  const filter = state.orderFilter ?? 'all';
  const query = state.query.trim().toLowerCase();
  const orders = state.orders ?? [];
  const matches = orders.filter(order =>
    (filter === 'all' || orderStatus(order)[1] === filter) &&
    (!query || ['#ORR' + order.number, ...(order.items ?? []).map(item => item.name)].some(text => String(text).toLowerCase().includes(query))));
  return `<div class="history-heading"><div class="history-title"><h1>My Orders</h1><p>Track and manage your purchases.</p></div><span class="history-title-icon" aria-hidden="true">${icon('box')}</span></div>
    <div class="history-filters" role="group" aria-label="Filter orders">${orderFilters.map(([id,label]) =>
      `<button type="button" data-action="filter-orders" data-value="${id}" aria-pressed="${id === filter}">${label}</button>`).join('')}</div>
    <div class="history-list">${state.ordersLoading && !orders.length ? '<div class="history-empty history-loading" role="status"><span class="history-spinner" aria-hidden="true"></span><h2>Loading your orders…</h2></div>' : matches.length ? orderCarousel(matches,catalogue) :
      `<div class="history-empty">${icon('box')}<h2>${orders.length ? 'No matching orders' : 'No orders yet'}</h2>
      <p>${orders.length ? 'Try another status or search.' : 'Your purchases and tracking updates will appear here.'}</p>
      ${orders.length ? '' : '<a href="/products/" data-action="tab" data-value="Products">Explore products →</a>'}</div>`}</div>
    <details class="history-help"><summary><img src="/assets/maple-pair.svg" alt=""><span>Need help with an order?</span><b>Order help</b></summary>
      <p>Open your order to review its status and copy the order ID. Visit <a href="/account/">your account</a> for help and returns information.</p></details>`;
}

export function results(state, products, catalogue = products, deferGrid = null) {
  if (state.tab === 'Orders') return ordersView(state, catalogue);
  if (state.tab === 'Account' && !state.query && !state.showSaved) {
    return '<h2 class="orrion-title">Account</h2><button class="panel-button" data-action="saved">Saved products <span>→</span></button>';
  }
  const header = state.category || (state.query ? 'Search results' :
    state.tab === 'Account' ? 'Saved products' : state.tab === 'Home' ? 'Viral Finds' : 'All products');
  if (state.tab === 'Home') {
    const featured = !state.query && !state.category;
    const catalogue = featured ? products.filter(product => !product.image) : [];
    const featuredProducts = featured ? viralPicks.map(id => products.find(product => product.id === id)).filter(Boolean) : products;
    return `<section class="showcase">${featured ? `<header class="title-viral">
      <h2 aria-label="Viral Finds" aria-description="Little finds, big delight.">
        <img src="/assets/viral-finds-title.webp" width="843" height="190" alt="" decoding="async">
      </h2>
    </header>` :
      `<header><h2 class="orrion-title">${titleText(header)}</h2>${state.category ? button('close','Clear category','clear-category') : ''}</header>`}
      ${featuredProducts.length ? showcaseGrid(featuredProducts,false,true) : '<p class="empty">No products found.</p>'}</section>
      ${featured ? homeCinema(products) : ''}
      ${catalogue.length ? `<section class="showcase catalogue-edit" id="catalogue">
        ${homeSectionTitle('Asthetic Finds', `${catalogue.length} products`, 'essentials')}
        ${showcaseGrid(catalogue)}
      </section>` : ''}
      ${featured ? homeCollections(products.filter(product => product.image)) : ''}`;
  }
  // Keep static pages and history restores complete. Fresh tab visits can
  // fill the rest of a long list in small chunks after the first paint.
  let first = products;
  if (deferGrid && products.length > 24) {
    first = products.slice(0,12);
    let start = first.length;
    deferGrid(() => {
      const batch = products.slice(start,start + 16);
      start += batch.length;
      return {html:batch.map(p=>showcaseCard(p,false,false)).join(''), done:start >= products.length};
    });
  }
  const heading = state.tab === 'Products' ? 'h1' : 'h2';
  const count = state.tab === 'Categories' && (state.category || state.query)
    ? `<span class="browse-count">${products.length} ${products.length === 1 ? 'product' : 'products'}</span>` : '';
  return `<div class="feed-title"><${heading} class="orrion-title">${titleText(header)}</${heading}>${count}${state.category ? button('close','Clear category','clear-category') : ''}</div>
    ${products.length ? showcaseGrid(first,false,true) : '<p class="empty">No products found.</p>'}`;
}

const swatches = {
  'Olive Green':'#646b43', Black:'#232522', White:'#e9e8e1', Sand:'#bfb09a',
  'Warm Amber':'#ecaa53', 'Soft White':'#f4e9cd', Peach:'#e2b49b',
};

const deliveryNotes = [
  ['box','Dispatch in 24h'], ['back','7-day returns'], ['shield','Secure packaging'],
];
const productQuestions = [
  ['Is Cash on Delivery available?', codOnly ? 'Yes. Sign in to order and pay on delivery.' : live ? 'Choose COD at checkout, or pay online through Cashfree.' : 'Cash on Delivery is shown as a payment option in the demo checkout.'],
  ['How long does delivery take?', live ? 'Email weorrion@proton.me with your PIN code to confirm coverage and timing before ordering.' : 'Allow 3–5 business days for standard delivery or 1–2 for express after dispatch, subject to your location.'],
  ['Can I return it?', live ? 'Email weorrion@proton.me within 7 days of delivery to request a return. See our refund policy for details.' : 'The demo store shows a 7-day return window after delivery.'],
  ['Can I cancel my order?', live ? 'Contact support with your order ID to request cancellation before dispatch.' : 'A real order can be cancelled before dispatch if the store supports it. Orders placed here are demos.'],
];
const productFacts = rows => `<dl class="product-facts">${rows.map(([label,value,markup]) => `<div><dt>${escapeHtml(label)}</dt><dd>${markup ? value : escapeHtml(value)}</dd></div>`).join('')}</dl>`;
const escapeText = text => text.replace(/[&<>]/g, character => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'})[character]);
function productRatings(product) {
  const {score, counts, total:storedTotal, demo, demoCounts, demoTotal} = listingRatings(product);
  if (storedTotal === 0) return '<p class="ratings-note">No ratings yet.</p>';
  const exactCounts = counts ?? demoCounts;
  const total = storedTotal ?? demoTotal ?? Number.parseFloat(product.reviews) * (product.reviews.endsWith('K') ? 1000 : 1);
  const percentages = exactCounts?.map(count => Math.round(count * 100 / total)) ?? product.ratingBreakdown;
  return `<div class="product-ratings">
    <div class="rating-average">
      <strong aria-label="${score} out of 5">${score}</strong><span aria-hidden="true">★★★★★</span>
      <small${demoCounts ? ' title="Generated demo ratings"' : ''}>${storedTotal ?? demoTotal ?? product.reviews} ratings${demo ? ' · Demo' : ''}</small>
    </div>
    <ol class="rating-breakdown" aria-label="${demo || demoCounts ? 'Demo' : 'Customer'} ratings by star level">
      ${percentages.map((percent, index) => {
        const stars = 5 - index;
        const count = (exactCounts?.[index] ?? Math.round(total * percent / 100)).toLocaleString('en-IN');
        const prefix = exactCounts || count === '0' ? '' : '≈';
        return `<li><span aria-label="${stars} stars">${stars}</span>
          <progress max="100" value="${percent}" aria-label="${stars}-star share"></progress>
          <span>${percent}%</span><span class="rating-count" aria-label="${demo || demoCounts ? 'Demo count' : exactCounts ? 'Count' : 'Estimated count'} ${count}">${prefix}${count}</span>
        </li>`;
      }).join('')}
    </ol>
  </div>
  ${exactCounts ? '' : '<p class="ratings-note">Counts are estimated from the displayed totals and percentages.</p>'}`;
}

const sectionHeading = title => `<h2 class="orrion-title">${titleText(title)}</h2>`;

function productSections(product,related) {
  const highlights = product.features?.map(([glyph,title,caption]) => [glyph, `${title} ${caption}`])
    ?? product.highlights.map(text => ['check',text]);
  const specifications = [
    ['Category',product.category],
    ...(product.specifications ?? []),
    ...(product.colors.length ? [['Colours',product.colors.join(', ')]] : []),
    ...(product.image ? [['Availability','In stock']] : []),
    ['Payment',live && !codOnly ? 'Cashfree or COD' : 'Cash on Delivery'],
  ];
  const description = product.overview ? [product.description] : descriptionParagraphs(product.description);
  const questions = [...(product.questions ?? []), ...productQuestions];
  return `<div class="product-sections">
    <section class="product-panel product-highlights-panel">
      ${sectionHeading('Key highlights')}
      <ul class="product-highlights">${highlights.map(([glyph,text]) => `<li>${icon(glyph)}<span>${escapeHtml(text)}</span></li>`).join('')}</ul>
    </section>
    <section class="product-panel product-description-panel">
      ${sectionHeading('Description')}
      <div class="detail-description"${product.overview ? '' : ' data-split-description'}>
        ${description.map(paragraph => `<p>${escapeText(paragraph)}</p>`).join('')}
      </div>
      ${product.overview ? `<p class="product-overview">${escapeText(product.overview)}</p>` : ''}
    </section>
    <section class="product-panel product-specifications-panel">
      ${sectionHeading('Specifications')}
      ${productFacts(specifications)}
    </section>
    <section class="product-panel product-delivery-panel">
      ${sectionHeading('Delivery & returns')}
      <form id="delivery-form" class="delivery-form" novalidate>
        <label for="delivery-pin">Delivery PIN code</label>
        <div><input id="delivery-pin" name="pin" inputmode="numeric" maxlength="6" pattern="[1-9][0-9]{5}" placeholder="6-digit PIN" aria-describedby="delivery-result" required><button class="primary" type="submit">Check</button></div>
        <p id="delivery-result" role="status" aria-live="polite"></p>
      </form>
      <div class="delivery-policies"><a href="/payment-and-delivery/">Payment & delivery</a><a href="/refund-and-replacement/">Refunds & replacements</a></div>
      <ul class="delivery-notes">${deliveryNotes.map(([glyph,label]) => `<li>${icon(glyph)}<span>${label}</span></li>`).join('')}</ul>
    </section>
    <section class="product-panel product-ratings-panel">
      ${sectionHeading('Ratings')}
      ${productRatings(product)}
    </section>
    <section class="product-panel product-questions-panel">
      ${sectionHeading('Questions & answers')}
      <div class="product-questions">${questions.map(([question,answer],index) =>
        `<details name="product-questions" ${index === 0 ? 'open' : ''}><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join('')}</div>
    </section>
    ${related.length ? `<section class="product-related">${sectionHeading('You may also like')}${showcaseGrid(related)}</section>` : ''}
  </div>`;
}

function galleryStill(product,asset,mode,index) {
  const {src,srcset,sizes,width,height,preview} = galleryPhoto(asset);
  const attributes = srcset ? ` srcset="${srcset}" sizes="${sizes}"` : '';
  const dimensions = width && height ? ` width="${width}" height="${height}"` : '';
  const priority = index ? 'loading="lazy" fetchpriority="low"' : 'fetchpriority="high"';
  const placeholder = !index && preview ? ` style="background:url(data:image/webp;base64,${preview}) center / cover no-repeat"` : '';
  return `<figure class="${mode}"><img src="${escapeHtml(src)}"${attributes}${dimensions}${placeholder}
            alt="${escapeHtml(product.name)}, view ${index + 1}" decoding="async" ${priority}></figure>`;
}

export function detail(product,state,frames,related = []) {
  const comparison = priceComparison(product);
  return `<main class="detail" data-product-id="${product.id}"${product.inventoryRevision ? ' data-inventory-product' : ''}>
    <header class="product-header">
      ${siteHeader(`<div class="product-header-actions">
        ${button('share','Share product','share',product.id)}
        ${cartControl()}
      </div>`, '<a class="icon-button" href="/" data-action="back" aria-label="Back">' + icon('back') + '</a>', true)}
    </header>
    <section class="gallery" aria-label="${escapeHtml(product.name)} gallery">
      ${frames.length ? `<div class="track" tabindex="0" aria-label="Swipe or use arrow keys to change media">
        ${frames.map(([asset, mode], index) => mode === 'video'
          ? `<figure class="video-frame" inert>
              <video src="${escapeHtml(inventoryMedia(asset) || `./assets/${asset}.mp4`)}" poster="${escapeHtml(galleryPhoto(product.media?.[0] || product.cover || asset).poster)}" preload="none" playsinline loop aria-label="${escapeHtml(product.name)} product video"></video>
              <div class="gallery-play">${button('play','Play product video','gallery-preview')}<span>Video</span></div>
            </figure>`
          : galleryStill(product,asset,mode,index)).join('')}
      </div>
      <button id="frame-count" type="button" data-action="next-frame" aria-label="Image ${state.frame + 1} of ${frames.length}. Show next slide">
        ${state.frame + 1} / ${frames.length}
      </button>
      ` : '<div class="gallery-media-status">Product photos pending</div>'}
    </section>
    ${product.photoCredit ? '<p class="product-photo-credit">Product reference photos · Styles may vary.</p>' : ''}
    ${product.galleryNote && product.galleryNote !== 'Catalogue renderings'
      ? `<p class="product-photo-credit">${escapeText(product.galleryNote)}</p>` : ''}
    <section class="detail-sheet">
      <div class="product-intro">
        <span class="product-category">${mapleLeaf}${escapeHtml(product.category)}</span>
        <h1 class="product-name">${escapeHtml(product.name)}</h1>
        <div class="product-price">
          <div class="product-price-values">
            <strong>${money(product.price)}</strong>
            ${comparisonPrice(comparison)}
          </div>
          ${discount(comparison)}
        </div>
      </div>
      <div class="overview-facts">${productFacts([
        ...(product.image ? [
          ['Rating',`<span class="overview-star">★</span> ${product.rating} · ${product.reviews} ratings`,true],
          ['Status','<span class="stock-label">In stock</span>',true],
        ] : [['Category',product.category]]),
        ['Shipping','Free on orders over ₹999'], ['Payment',live && !codOnly ? 'Cashfree or COD' : 'Cash on Delivery'], ['Returns','7-day returns']
      ])}</div>
      <div class="variants">
        ${product.colors.length ? `<div class="finish-control">
          <span class="option-label">Colour <strong id="color-name">${escapeHtml(product.colors[state.color])}</strong></span>
          <div class="finish-swatches" role="group" aria-label="Product color">${product.colors.map((color,index) =>
            `<button class="swatch" style="--swatch:${swatches[color] ?? '#80836d'}" aria-label="${escapeHtml(color)}" aria-pressed="${index === state.color}" data-action="color" data-value="${index}"></button>`).join('')}</div>
        </div>` : ''}
        <div class="product-quantity">
          <span class="option-label" id="product-quantity-label">Quantity</span>
          <div class="quantity" role="group" aria-labelledby="product-quantity-label">
            <button type="button" aria-label="Decrease product quantity" data-action="product-quantity" data-value="-1" ${(state.quantity ?? 1) === 1 ? 'disabled' : ''}>−</button>
            <output id="product-quantity" aria-live="polite">${state.quantity ?? 1}</output>
            <button type="button" aria-label="Increase product quantity" data-action="product-quantity" data-value="1" ${state.quantity === 10 ? 'disabled' : ''}>+</button>
          </div>
        </div>
      </div>
    </section>
    ${productSections(product,related)}
    ${storefrontFooter()}
    ${cartControl(0,true)}
    <div class="detail-actions">
      ${heart(product,state)}
      <button class="detail-add" type="button" aria-label="Add to cart" aria-pressed="false" data-action="add" data-value="${product.id}">${detailCartMotion}</button>
      <button class="primary" data-action="buy" data-value="${product.id}">Buy Now <span id="buy-total">${money(product.price * (state.quantity ?? 1))}</span></button>
    </div>
  </main>`;
}
