import { changeTab, slideRoute, cancelRouteSlide, pop, moveFilter, revealRoute, stopRouteMotion } from './craft.js?v=motion-232';
import { openingActive, openingReady, openingFailed } from './intro.js?v=230';
import { mountOrderCarousel, showCarouselOrder } from './order-carousel.js';
import { motionEnabled as shopMotion } from './page-motion.js';
import { cardPhoto, describeProductOrigin, resolveProductOrigin, galleryPhotoElement, transitionProduct, cancelProductTransition, productTransitionRunning } from './product-transition.js?v=233';
import { loadCatalogue } from './catalogue-live.js?v=231';
import { escapeHtml, inventoryMedia } from './inventory-data.js';
import { applySiteContent, loadSiteContent } from './site-content.js?v=orders-222';
import { listCustomerOrders, listenForCustomerOrders, submitCustomerOrder } from './shop-data.js';
import { browsePaths, browseTab, framesFor, productPath, relatedProducts } from './catalogue.js?v=orders-222';
import { updateSeo } from './seo.js?v=orders-222';
import { galleryPhoto } from './gallery-media.js';
import { icon } from './icons.js';
import { animateOrderSuccess, orderSuccessPage, orderDisplayId } from './success.js';
import './hero.js?v=230';
import { checkoutAddressForm, checkoutPage, checkoutPricing, paymentPage, promoSummary } from './checkout.js';
import { cartPage, promoCode, isPromoCode } from './cart.js';
import { button, cartBadge, cartLabel, detail, hub, image, money, results, warmListing } from './views.js?v=235';

import { sandbox, live, codOnly } from './payment-mode.js';
import { mountPayment, pendingAttempt } from './cashfree.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#overlay');
const toast = document.querySelector('#toast');
const catalogueURL = new URL('../data/products.json', import.meta.url);
catalogueURL.search = new URL(import.meta.url).search;
const {products,changed:inventoryChanged,refresh:initialRefresh} = await (window.__orrionInitialCatalogue || Promise.resolve(null)).then(initial => initial || loadCatalogue({url:catalogueURL})).catch(error => {
  app.textContent = error.message;
  openingFailed();
  throw error;
});
const productsById = new Map(products.map(product => [product.id.toLowerCase(),product]));
const find = id => typeof id === 'string' ? productsById.get(id.toLowerCase()) : undefined;
const key = 'orrion-shop-v1';
const defaults = {
  started:false, favorites:[], orders:[], unread:true,
  cart:live ? [] : [{id:'moon',color:'Warm Amber',quantity:1},{id:'projector',color:'Sand',quantity:1}],
};
const cartKey = live ? 'orrion-live-cart-v1' : 'orrion-cart-v1';
function readStorage(storageKey) {
  try { return JSON.parse(localStorage.getItem(storageKey)); }
  catch { return null; }
}
const saved = readStorage(key);
function readSessionCart() {
  try { return JSON.parse(sessionStorage.getItem(cartKey)); }
  catch { return null; }
}
function storedCart() {
  return [readSessionCart(),readStorage(cartKey),live ? undefined : readStorage(key)?.cart].find(Array.isArray);
}
function readCart(fallback) {
  return (storedCart() ?? fallback).flatMap(item => {
    if (typeof item?.id !== 'string' || !Number.isSafeInteger(item.quantity) || item.quantity < 1) return [];
    const id = find(item.id)?.id ?? item.id;
    return [{...item,id,color:item.color ?? null}];
  });
}
const state = {
  ...defaults, ...saved, started:false,
  cart:readCart(defaults.cart),
  tab:browseTab(location.pathname) ?? 'Home', query:'', category:'', showSaved:false,
  color:0, frame:0, quantity:1, ordersLoading:true,
};
const addressFields = ['name','street','city','pin',...(live ? ['phone'] : [])];
const savedAddress = state.deliveryAddress;
if (!addressFields.filter(field=>field!=='phone').every(field => typeof savedAddress?.[field] === 'string' && savedAddress[field].trim())
  || !/^[1-9][0-9]{5}$/.test(savedAddress.pin)) state.deliveryAddress = {};
const persist = () => {
  const {started,favorites,orders,unread,deliveryAddress} = state;
  try { localStorage.setItem(key, JSON.stringify({started,favorites,orders:orders.filter(order=>!order.status),unread,deliveryAddress})); } catch {}
};
const persistCart = () => {
  const value = JSON.stringify(state.cart);
  try { localStorage.setItem(cartKey,value); }
  catch {
    try { sessionStorage.setItem(cartKey,value); } catch {}
    return;
  }
  try { sessionStorage.removeItem(cartKey); } catch {}
};
// Save an older cart before any general state update can replace its storage record.
if (!Array.isArray(readStorage(cartKey))) persistCart();

function refreshCart() {
  const cart = readCart(state.cart);
  if (JSON.stringify(cart) === JSON.stringify(state.cart)) return false;
  state.cart = cart;
  if (!visibleCart().length) activePromo = '';
  return true;
}
let deferredCartRestore = false;
function restoreCart() {
  if (productTransitionRunning()) { deferredCartRestore = true; return; }
  if (refreshCart()) render({preservePromo:true});
}
document.addEventListener('orrion-product-transition-end', () => {
  if (deferredCartRestore) { deferredCartRestore = false; restoreCart(); }
});
const visibleCart = () => state.cart.filter(item => find(item.id));
const cartCount = () => visibleCart().reduce((count,item) => count + item.quantity, 0);
const successRoute = () => location.hash.startsWith('#order-success/');
const completedOrder = () => state.orders.find(order => location.hash === '#order-success/' + order.number);
const inCatalogue = () => location.hash === '#catalogue';
const inSaved = () => location.hash === '#saved';
const inCart = () => location.hash === '#cart';
const inCheckout = () => location.hash === '#checkout';
const inPayment = () => location.hash === '#payment';
const checkoutDraft = {address:state.deliveryAddress,delivery:'standard',payment:codOnly?'cod':'card',paymentSelected:false,items:null,promo:''};
const orderItems = () => checkoutDraft.items ?? visibleCart();
const checkoutPromo = () => checkoutDraft.items === null ? activePromo : checkoutDraft.promo;
let activePromo = '';
let unmountPayment;
if ((sandbox || live) && inPayment()) {
  const saved = pendingAttempt()?.details;
  if ((!codOnly || pendingAttempt()?.created) && saved && Array.isArray(saved.items) && saved.items.every(item=>find(item?.id)) &&
      ['card','upi','wallet'].includes(saved.method)) {
    checkoutDraft.payment = saved.method;
    checkoutDraft.delivery = saved.delivery;
    if (saved.fromCart) activePromo = saved.promo;
    else {
      checkoutDraft.items = saved.items;
      checkoutDraft.promo = saved.promo;
    }
  }
}
const productFromRoute = () => {
  const match = location.hash.match(/^#product\/([a-z0-9-]+)$/i)
    ?? location.pathname.match(/^\/products\/([a-z0-9-]+)\/?$/i);
  return match ? find(match[1]) : undefined;
};

let toastTimer;
let homeScroll = 0;
let renderedEntry = null;
let entryCounter = 0;
const retainedBrowsePages = new Map();
function retainBrowse(entry) {
  const page = app.firstElementChild;
  if (!page?.matches('.hub') || state.showSaved || state.tab === 'Orders' || state.tab === 'Account') return;
  retainedBrowsePages.delete(entry);
  retainedBrowsePages.set(entry,page);
  while (retainedBrowsePages.size > 2) retainedBrowsePages.delete(retainedBrowsePages.keys().next().value);
}
function takeBrowse(entry) {
  const page = retainedBrowsePages.get(entry);
  retainedBrowsePages.delete(entry);
  return page;
}
const nextEntry = () => Date.now().toString(36) + '-' + (++entryCounter).toString(36);
function rememberEntry() {
  if (!history.state?.orrionEntry) {
    history.replaceState({...history.state,orrionEntry:nextEntry()}, '', location.href);
  }
  return history.state.orrionEntry;
}
function restoreInstantScroll(y) {
  window.scrollTo({top:Math.max(0, Number(y) || 0),left:0,behavior:'instant'});
}
function announce(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2200);
}

function shownProducts() {
  let list = products;
  if (state.category === 'Under ₹1,000') list = list.filter(product => product.price < 1000);
  else if (state.category) list = list.filter(product => product.category === state.category);
  if (state.tab === 'Account') list = list.filter(product => state.favorites.includes(product.id));
  const query = state.query.toLowerCase().trim();
  if (query) list = list.filter(product => [product.id,product.name,product.description,product.category].join(' ').toLowerCase().includes(query));
  return list;
}

const idle = callback => window.requestIdleCallback
  ? window.requestIdleCallback(callback,{timeout:100})
  : setTimeout(callback,32);
const pendingGrids = new WeakMap();
function fillGrid(grid) {
  const next = pendingGrids.get(grid);
  if (!next || next.scheduled) return;
  next.scheduled = true;
  idle(() => {
    next.scheduled = false;
    if (!grid.isConnected) return; // Retained tabs resume on reattachment.
    const {html,done} = next();
    const fragment = document.createRange().createContextualFragment(html);
    if (state.cart.length) syncQuickCart(fragment);
    grid.append(fragment);
    if (done) {
      pendingGrids.delete(grid);
      grid.removeAttribute('aria-busy');
    } else fillGrid(grid);
  });
}

function renderResults(progressive = false) {
  const target = document.querySelector('#results');
  if (target) {
    const opened = state.tab === 'Orders' ? [...target.querySelectorAll('.history-card details[open]')].map(section => section.closest('article').id) : [];
    const activeOrder = target.querySelector('.cylinder-detail:not([hidden])')?.id;
    let next;
    target.innerHTML = results(state, shownProducts(), products, progressive ? batch => { next = batch; } : null);
    if (next) {
      const grid = target.querySelector('.showcase-grid');
      grid.setAttribute('aria-busy','true');
      pendingGrids.set(grid,next);
      requestAnimationFrame(() => fillGrid(grid));
    }
    mountOrderCarousel(target, activeOrder);
    for (const id of opened) {
      const details = document.getElementById(id)?.querySelector('details');
      if (details) details.open = true;
    }
    syncQuickCart();
    applyStoreContent();
    observeViralFinds();

  }
}

function applyStoreContent() {
  const product=productFromRoute();
  const page=completedOrder()?'order-success':product?'product-'+product.id.toLowerCase():inPayment()?'payment':inCheckout()?'checkout':inCart()?'cart':!state.started?'intro':state.showSaved?'saved-products':state.tab === 'Products'?'all-products':state.tab.toLowerCase();
  applySiteContent(page,app.firstElementChild);
  const track = product && app.querySelector('.track');
  if (track) syncFrame(track);
}

function setFrame(index, behavior = 'smooth') {
  const track = app.querySelector('.track');
  if (!track) return;
  const next = Math.max(0, Math.min(index, track.children.length - 1));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.scrollTo({left:next * track.clientWidth,behavior:reducedMotion ? 'instant' : behavior});
}
function syncFrame(track,onlyIfChanged = false) {
  const total = track.children.length;
  const index = track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0;
  const next = Math.min(total - 1, Math.max(0, index));
  if (onlyIfChanged && next === state.frame) return;
  state.frame = next;
  const frame = track.children[state.frame];
  const videoFrame = track.querySelector('.video-frame');
  const isVideo = frame === videoFrame;
  if (videoFrame) {
    videoFrame.inert = !isVideo;
    if (!isVideo) videoFrame.querySelector('video').pause();
  }
  const counter = app.querySelector('#frame-count');
  counter.textContent = `${state.frame + 1} / ${total}`;
  if (onlyIfChanged && shopMotion()) {
    window.gsap.fromTo(counter, { scale: .88, opacity: .65 }, {
      scale: 1, opacity: 1, duration: .27, ease: 'power2.out', overwrite: true,
      clearProps: 'transform,opacity',
    });
  }
  counter.setAttribute('aria-label', `${isVideo ? 'Video' : 'Image'} ${state.frame + 1} of ${total}. Show next slide`);
}
let pendingCheckoutArea;
function detectCheckoutArea() {
  if (!pendingCheckoutArea) {
    pendingCheckoutArea = (async () => {
      const {coords} = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:10000,maximumAge:60000});
      });
      if (!inCheckout()) return '';
      const query = new URLSearchParams({
        latitude: coords.latitude.toFixed(2), longitude: coords.longitude.toFixed(2), localityLanguage: 'en',
      });
      const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${query}`, {signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw new Error('Location lookup unavailable');
      const data = await response.json();
      const area = [...new Set([data.city || data.locality, data.principalSubdivision].filter(Boolean))].join(', ');
      if (!area) throw new Error('City unavailable');
      if (inCheckout() && !checkoutDraft.address.name) {
        checkoutDraft.location = area;
        const label = app.querySelector('.checkout-location-label');
        if (label) label.textContent = area;
        const city = dialog.querySelector('#checkout-address-form [name="city"]');
        if (dialog.open && city && !city.value.trim()) city.value = area;
      }
      return area;
    })().finally(() => { pendingCheckoutArea = null; });
  }
  return pendingCheckoutArea;
}

let lastScreen = '';
let resumePaymentAfterAddress = false;

function animateDialogEntrance(element) {
  if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.gsap.from(element, {opacity: .55, y: 5, duration: .23, ease: 'power2.out', clearProps: 'opacity,transform'});
  }
}

function animatePageEntrance(page, {back, previousIndicator}) {
  if (!page || openingActive()) return;
  const direction = back ? -1 : 1;
  // The real shared product image flight takes priority; this is only the
  // fallback for direct detail links or products without an image source.
  if (page.matches('.detail')) {
    revealRoute(page.querySelectorAll('.gallery,.product-intro'),{vertical:true});
    return;
  }
  if (page.matches('.checkout-page, .payment-page')) {
    revealRoute(page.querySelectorAll('.checkout-progress, .basket-empty, .basket-item, .cart-delivery-note, .checkout-address, .checkout-order, .payment-card, .cart-receipt'),{direction,vertical:true});
    return;
  }
  const indicator = page.querySelector('.dock-indicator');
  const tabDirection = previousIndicator && indicator
    ? Math.sign(Number(indicator.style.getPropertyValue('--dock-index')) - Number(previousIndicator.index))
    : 0;
  // Choose individual surfaces, never an entire feed or viewport replica.
  const selectors = page.classList.contains('home-page')
    ? '.hero:not(.search-hidden),.search:not([hidden]),.spring-categories,.title-viral,.showcase-card'
    : '.search:not([hidden]),.browse-heading,.category-directory>button,.feed-title,.history-heading,.history-filters,.history-list,.history-help,.showcase-card';
  revealRoute(page.querySelectorAll(selectors),{direction:tabDirection || direction});
}

const viralObserver = new IntersectionObserver(entries => {
  const visible = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
  for (const card of visible) viralObserver.unobserve(card);
  if (!visible.length || !shopMotion() || productTransitionRunning() || openingActive()) return;
  window.gsap.from(visible, {
    y: 12, opacity: .7, duration: .32, stagger: .025, ease: 'power2.out',
    clearProps: 'transform,opacity',
  });
}, {threshold: .2});

function observeViralFinds({skipVisible = false} = {}) {
  viralObserver.disconnect();
  if (!shopMotion() || productTransitionRunning() || openingActive()) return;
  for (const card of app.querySelectorAll('.showcase-cutouts > *')) {
    if (!skipVisible) { viralObserver.observe(card); continue; }
    const box = card.getBoundingClientRect();
    if (box.bottom <= 0 || box.top >= innerHeight) viralObserver.observe(card);
  }
}
document.addEventListener('orrion-product-transition-end', () => observeViralFinds({skipVisible:true}));
document.addEventListener('orrion-opening-end', () => observeViralFinds({skipVisible:true}));

let observedFooter;
const footerObserver = new IntersectionObserver(([entry]) => {
  if (entry.target === observedFooter) updateFooterVisibility();
}, {threshold: [0, 0.001]});

function updateFooterVisibility() {
  const bounds = observedFooter?.getBoundingClientRect();
  const visible = bounds && bounds.height > 0 && bounds.bottom > 0 && bounds.top < innerHeight;
  app.classList.toggle('footer-in-view', Boolean(visible));
}

function syncFooter() {
  const footer = app.querySelector('.detail .orrion-footer');
  if (footer !== observedFooter) {
    footerObserver.disconnect();
    observedFooter = footer;
    if (footer) footerObserver.observe(footer);
  }
  updateFooterVisibility();
}

function animateDock(previousIndicator) {
  const indicator = app.querySelector('.dock-indicator');
  indicator?.parentElement.classList.remove('dock-travel');
  if (!previousIndicator || !indicator || previousIndicator.element === indicator ||
      previousIndicator.index === indicator.style.getPropertyValue('--dock-index') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const distance = previousIndicator.left - indicator.getBoundingClientRect().left;
  const nav = indicator.parentElement;
  nav.style.setProperty('--dock-travel', distance + 'px');
  nav.classList.add('dock-travel');
  indicator.addEventListener('animationend', () => nav.classList.remove('dock-travel'), {once:true});
}

function render({progressive = false, restore = false, preservePromo = false, reuseInitialMarkup = false, sharedProduct = false, retainedPage = null} = {}) {
  stopRouteMotion();
  unmountPayment?.();
  unmountPayment = undefined;
  if (!sharedProduct) cancelProductTransition();
  const previousTotal = app.querySelector('.basket-total dd, .checkout-submit strong')?.textContent;
  const indicator = !sharedProduct && app.querySelector('.dock-indicator');
  const previousIndicator = indicator && {
    element: indicator,
    left: indicator.getBoundingClientRect().left,
    index: indicator.style.getPropertyValue('--dock-index'),
  };

  refreshCart();
  const product = productFromRoute();
  const order = completedOrder();
  updateSeo(product, inCart() || inCheckout() || inPayment() || successRoute(), browseTab(location.pathname));
  if (inPayment() && (!checkoutDraft.address.name || !orderItems().length || checkoutDraft.payment === 'cod')) {
    history.replaceState(null, '', `/${location.search}#checkout`);
  }
  if (order) {
    app.innerHTML = orderSuccessPage(order);
  } else if (inPayment()) {
    const {total} = checkoutPricing(orderItems(),find,checkoutPromo(),checkoutDraft.delivery);
    app.innerHTML = paymentPage(checkoutDraft.payment,total);
    if (sandbox || live) {
      const details = {
        items:orderItems().map(({id,quantity,color})=>({id,quantity,color:color ?? null})),
        method:checkoutDraft.payment, delivery:checkoutDraft.delivery, promo:checkoutPromo(),
        total, fromCart:checkoutDraft.items === null
      };
      unmountPayment = mountPayment(app.querySelector('.payment-card'), details, order => {
        if (!inPayment()) return;
        if (!state.orders.some(row => row.number === order.number)) state.orders.unshift(order);
        if (details.fromCart && !refreshCart()) {
          state.cart = state.cart.filter(item => !find(item.id));
          activePromo = '';
          persistCart();
        }
        showConfirmation(order.number);
      },checkoutDraft.address);
    }
  } else if (inCheckout()) {
    const ticket = preservePromo && app.querySelector('.checkout-ticket');
    app.innerHTML = checkoutPage(checkoutDraft,orderItems(),find,checkoutPromo());
    if (ticket) app.querySelector('.checkout-ticket')?.replaceWith(ticket);
    if (orderItems().length && !checkoutDraft.address.name && !checkoutDraft.locationRequested) {
      checkoutDraft.locationRequested = true;
      void detectCheckoutArea().catch(() => {});
    }
  } else if (inCart()) {
    app.innerHTML = cartPage({...state,cart:visibleCart()},find,activePromo,cartCount());
  } else if (product) {
    if (state.color >= product.colors.length) state.color = 0;
    if (!reuseInitialMarkup || app.firstElementChild?.dataset.productId !== product.id) {
      app.innerHTML = detail(product,state,framesFor(product),relatedProducts(products,product));
    }
    refreshCartBadge(false);
    syncQuickCart();
    app.querySelectorAll('[data-action="favorite"]').forEach(control => {
      control.setAttribute('aria-pressed', String(state.favorites.includes(control.dataset.value)));
    });
    const track = app.querySelector('.track');
    if (track) {
      if (state.frame || reuseInitialMarkup) setFrame(state.frame,'instant');
      track.addEventListener('scroll', () => syncFrame(track,true), {passive:true});
      track.addEventListener('keydown', event => {
        if (event.target !== track || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        setFrame(state.frame + (event.key === 'ArrowRight' ? 1 : -1));
      });
    }
  } else {
    if (retainedPage && retainedPage.dataset.tab === state.tab && !state.showSaved) {
      app.replaceChildren(retainedPage);
      fillGrid(retainedPage.querySelector('.showcase-grid'));
      refreshCartBadge();
      syncQuickCart();
      if (!state.unread) app.querySelector('.bell i')?.remove();
    } else if (reuseInitialMarkup && !state.showSaved && app.firstElementChild?.dataset.tab === state.tab) {
      refreshCartBadge();
      syncQuickCart();
      if (!state.unread) app.querySelector('.bell i')?.remove();
    } else {
      app.innerHTML = hub(state, cartCount());
      app.querySelector('#query').value = state.query;
      app.querySelector('.hero')?.classList.toggle('search-hidden', Boolean(state.query));
      renderResults(progressive);
    }
  }
  const screen = (order && "order-success") || product?.id || (inPayment() ? "payment" : inCheckout() ? "checkout" : inCart() ? "cart" : state.started ? state.tab : "intro");
  if (screen !== lastScreen) {
    if (order) animateOrderSuccess(app.firstElementChild);
    else if (!sharedProduct) animatePageEntrance(app.firstElementChild, {back: restore, previousIndicator});
  }
  syncFooter();
  if (!sharedProduct) animateDock(previousIndicator);
  if (screen !== lastScreen) observeViralFinds({skipVisible:document.documentElement.classList.contains('orrion-parallax-active')});
  const total = app.querySelector('.basket-total dd, .checkout-submit strong');
  if (shopMotion() && screen === lastScreen && total && previousTotal !== total.textContent) {
    window.gsap.from(total, {
      y: 5, opacity: .5, duration: .32, ease: 'power2.out', clearProps: 'transform,opacity',
    });
  }
  lastScreen = screen;
  renderedEntry = {url:location.href, history:history.state, product:product?.id};
  if (!product && !history.state?.orrionEntry) history.scrollRestoration = 'auto';
  applyStoreContent();
  if (restore && !order && !product && !inCart() && !inCheckout() && !inPayment()) window.scrollTo(0, homeScroll);
}

function openProduct(product, control) {
  if (!product) return;
  cancelRouteSlide();
  stopRouteMotion();
  cancelProductTransition();
  const source = cardPhoto(control);
  const returnTo = {
    entry: rememberEntry(), url: location.href,
    scroll: window.scrollY,
    origin: describeProductOrigin(control, app),
    tab: state.tab, query: state.query, category: state.category,
    showSaved: state.showSaved, frame: state.frame, color: state.color, quantity: state.quantity,
  };
  if (!productFromRoute() && !inCart()) {
    homeScroll = returnTo.scroll;
    retainBrowse(returnTo.entry);
  }
  // Browser restoration must not move the outgoing product before its shared
  // photo is captured. We restore the exact saved list position ourselves.
  history.scrollRestoration = 'manual';
  state.color = state.frame = 0;
  state.quantity = 1;
  history.pushState({fromHub:true,orrionEntry:nextEntry(),productReturn:returnTo}, '', `${productPath(product.id)}${location.search}`);
  transitionProduct({
    source,
    update(sharedProduct) {
      render({sharedProduct});
      restoreInstantScroll(0);
    },
    target: () => galleryPhotoElement(app),
  });
}

function openDialog(title, content, kind = '') {
  dialog.className = kind;
  dialog.innerHTML = `<header class="dialog-header"><h2 id="dialog-title">${title}</h2>${button('close','Close','close')}</header>${content}`;
  if (!dialog.open) { dialog.showModal(); animateDialogEntrance(dialog); }
}

let cartFlight;
function cancelCartFlight() {
  cartFlight?.cancel();
}
window.addEventListener('pagehide',cancelCartFlight);
window.addEventListener('popstate',cancelCartFlight);

async function openCart(_,button) {
  if (inCart() || cartFlight) return;
  cancelRouteSlide();
  cancelProductTransition();
  const entry = location.href;
  const source = button?.closest('[data-cart-control]');
  const mark = app.querySelector('.floating-cart .cart-mark');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (source && mark && !reduced.matches && !document.hidden && Element.prototype.animate) {
    const rect = button.getBoundingClientRect();
    const runner = document.createElement('div');
    runner.className = 'cart-runner';
    runner.setAttribute('aria-hidden','true');
    runner.append(mark.cloneNode(true));
    Object.assign(runner.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
    document.body.append(runner);
    source.style.visibility = 'hidden';
    const flight = cartFlight = runner.animate([
      {transform:'translateX(0)',easing:'ease-out'},
      {transform:'translateX(5px) rotate(5deg)',offset:.16,easing:'cubic-bezier(.43,0,.72,.55)'},
      {transform:`translateX(-${rect.right + 2}px) rotate(-3deg)`}
    ],{duration:380,fill:'both'});
    const finish = () => flight.finish();
    reduced.addEventListener('change',finish);
    try {
      await flight.finished;
    } catch {
      return;
    } finally {
      reduced.removeEventListener('change',finish);
      runner.remove();
      source.style.removeProperty('visibility');
      cartFlight = null;
    }
    if (entry !== location.href || !source.isConnected) return;
  }
  if (!productFromRoute()) homeScroll = window.scrollY;
  history.pushState({fromHub:true}, '', `/${location.search}#cart`);
  window.scrollTo({top:0,behavior:'instant'});
  render();
}
async function openCheckout(items = null) {
  const entry = location.href;
  while (inventoryPending) await inventoryPending;
  if (entry !== location.href || !(items ?? visibleCart()).length ||
      items?.some(item => !find(item.id))) return;
  resumePaymentAfterAddress = false;
  checkoutDraft.items = items;
  checkoutDraft.promo = '';
  checkoutDraft.delivery = 'standard';
  checkoutDraft.payment = codOnly ? 'cod' : 'card';
  checkoutDraft.paymentSelected = false;
  slideRoute(()=>{
    history.pushState({fromHub:true}, '', `/${location.search}#checkout`);
    window.scrollTo({top:0,behavior:'instant'});
    render();
  });
}
function selectDelivery(value) {
  if (!inCheckout() || app.querySelector('.checkout-place.is-in-motion')) return;
  checkoutDraft.delivery = value;
  render({preservePromo:true});
  app.querySelector('[data-action="checkout-delivery"][aria-pressed="true"]')?.focus({preventScroll:true});
}

function runButtonMotion(control, duration, onDone = () => {}) {
  if (!control || control.classList.contains('is-in-motion')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    onDone();
    return;
  }
  control.classList.add('is-in-motion');
  control.setAttribute('aria-disabled','true');
  const finish = () => {
    if (!control.isConnected) return;
    control.classList.remove('is-in-motion');
    control.removeAttribute('aria-disabled');
    onDone();
  };
  const animations = control.getAnimations?.({subtree:true});
  if (animations?.length) {
    // Keep the original choreography, but don't block navigation for 1.5s.
    for (const animation of animations) {
      const end = animation.effect?.getComputedTiming().endTime;
      if (Number.isFinite(end) && end > 460) animation.playbackRate = end / 460;
    }
    Promise.allSettled(animations.map(animation => animation.finished)).then(finish);
  } else {
    setTimeout(finish, Math.min(duration, 460));
  }
}

function continueCheckout(control) {
  if (!inCheckout() || !orderItems().length || app.querySelector('.checkout-place.is-in-motion')) return;
  if (!checkoutDraft.address.name || (live && !/^[6-9]\d{9}$/.test(checkoutDraft.address.phone))) {
    resumePaymentAfterAddress = true;
    actions['edit-address']();
    return;
  }
  const next = () => {
    if (codOnly) checkoutDraft.payment='cod';
    if (checkoutDraft.payment === 'cod') {
      completeOrder();
      return;
    }
    history.pushState({fromCheckout:true}, '', `/${location.search}#payment`);
    render();
    window.scrollTo(0,0);
    app.querySelector('h1')?.focus({preventScroll:true});
  };
  if (control) runButtonMotion(control, 1120, next);
  else next();
}

function updateCheckoutItem(index, quantity) {
  const selected = orderItems()[index];
  if (!inCheckout() || !selected || app.querySelector('.checkout-place.is-in-motion')) return;
  if (checkoutDraft.items === null && refreshCart()) {
    render({preservePromo:true});
    return;
  }
  const items = checkoutDraft.items ?? state.cart;
  const cartIndex = items.indexOf(selected);
  const action = document.activeElement?.dataset.action;
  const listScroll = app.querySelector('.checkout-items')?.scrollTop ?? 0;
  if (quantity > 0) selected.quantity = quantity;
  else items.splice(cartIndex,1);
  if (checkoutDraft.items === null) {
    if (!visibleCart().length) activePromo = '';
    persistCart();
  }
  render();
  const list = app.querySelector('.checkout-items');
  if (list) list.scrollTop = listScroll;
  const next = Math.min(index,orderItems().length - 1);
  const row = list?.children[next];
  const focus = row?.querySelector(`[data-action="${action}"]:not(:disabled)`)
    || row?.querySelector('[data-checkout-quantity]')
    || app.querySelector('.checkout-empty button');
  focus?.focus({preventScroll:true});
}
function chooseTab(value) {
  if (value === 'Account') {
    cancelRouteSlide();
    location.assign('/account/');
    return;
  }
  const current = app.firstElementChild;
  if (current?.matches('.hub') && !state.query && !state.category && !state.showSaved) {
    if (state.tab === value && !location.hash && value !== 'Orders') {
      restoreInstantScroll(0);
      return;
    }
    // Keep only pristine browse tabs. Product return entries use distinct keys.
    retainBrowse('tab:' + state.tab);
  }
  state.started = true;
  state.tab = value;
  state.category = state.query = '';
  state.showSaved = false;
  if (value === 'Orders') {
    state.orderFilter = 'all';
    void loadOrdersPage();
  }
  const path = browsePaths[value] ?? '/';
  const url = path + location.search;
  if (location.hash || productFromRoute() || location.pathname === path) history.replaceState({tab:value}, '', url);
  else history.pushState({tab:value}, '', url);
  persist();
  restoreInstantScroll(0);
  render({progressive:true,retainedPage:takeBrowse('tab:' + value)});
}

function rowFor(product) {
  return {id:product.id,color:product.colors[state.color] ?? product.colors[0] ?? null,quantity:state.quantity};
}
function updateQuery(value) {
  state.query = value;
  app.querySelector('.hero')?.classList.toggle('search-hidden', Boolean(value));
  renderResults();
}

function toggleDetailCartItem(id, control) {
  if (control.classList.contains('is-in-motion')) return;
  const product = find(id);
  if (!product) return;
  refreshCart();
  const item = rowFor(product);
  const matches = row => row.id === product.id && row.color === item.color;
  const removing = state.cart.some(matches);
  const index = state.cart.findIndex(matches);
  if (removing) {
    state.cart.splice(index,1);
    if (!state.cart.length) activePromo = '';
  } else {
    state.cart.push(item);
  }
  updateCartBadge(removing ? 'Removed from your cart' : 'Added to your cart');
  syncQuickCart();
  control.dataset.motion = removing ? 'unpack' : 'pack';
  runButtonMotion(control, removing ? 740 : 1340);
}

function updateCartBadge(message) {
  persistCart();
  announce(message);
  refreshCartBadge();
}

function refreshCartBadge(animate = true) {
  const count = cartCount();
  const text = cartBadge(count);
  for (const control of app.querySelectorAll('[data-cart-control]')) {
    const badge = control.querySelector('span');
    badge.hidden = count === 0;
    control.querySelector('button').setAttribute('aria-label',cartLabel(count));
    if (badge.textContent === text) continue;
    badge.textContent = text;
    if (animate && count) pop(badge);
  }
}

function syncQuickCart(root = app) {
  root.querySelectorAll('.quick-cart[data-action="quick-add"]').forEach(control => {
    const product = find(control.dataset.value);
    if (!product) return;
    const added = state.cart.some(row => row.id === product.id && (row.color ?? null) === (product.colors[0] ?? null) && row.quickAdded);
    control.setAttribute('aria-pressed', String(added));
    control.setAttribute('aria-label', added ? `Remove ${product.name} from cart` : `Add ${product.name} to cart`);
  });
  const detailCart = root.querySelector('.detail-add');
  if (detailCart) {
    const product = find(detailCart.dataset.value);
    if (!product) return;
    const color = product.colors[state.color] ?? null;
    const added = state.cart.some(item => item.id === product.id && (item.color ?? null) === color);
    detailCart.setAttribute('aria-pressed', String(added));
    detailCart.setAttribute('aria-label', added ? 'Remove from cart' : 'Add to cart');
  }
}

function playCartRace(control) {
  control.classList.remove('is-racing');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    void control.offsetWidth;
    control.classList.add('is-racing');
  }
}

function toggleQuickCart(id, control) {
  const product = find(id);
  if (!product) return;
  refreshCart();
  const index = state.cart.findIndex(row => row.id === product.id && (row.color ?? null) === (product.colors[0] ?? null));
  const row = state.cart[index];
  const removing = Boolean(row?.quickAdded);
  if (removing) {
    row.quickAdded = false;
    row.quantity -= 1;
    if (!row.quantity) state.cart.splice(index, 1);
    if (!state.cart.length) activePromo = '';
  } else if (row) {
    row.quantity += 1;
    row.quickAdded = true;
  } else {
    state.cart.push({id:product.id, color:product.colors[0] ?? null, quantity:1, quickAdded:true});
  }
  updateCartBadge(removing ? 'Removed from your cart' : 'Added to your cart');
  syncQuickCart();
  playCartRace(control);
}

function setPromoEditing(form, editing) {
  form.classList.toggle('is-editing', editing);
  form.classList.remove('is-returning','is-landing');
  form.elements.promo.tabIndex = editing ? 0 : -1;
  form.querySelector('.promo-bird-submit').disabled = !editing;
  form.querySelector('.promo-apply').setAttribute('aria-expanded', String(editing));
}

function openPromoEditor(form) {
  setPromoEditing(form, true);
  form.querySelector('.promo-apply').blur();
}

function cancelPromoEditor(form) {
  const input = form.elements.promo;
  if (document.activeElement === input) input.blur();
  input.value = checkoutPromo();
  input.removeAttribute('aria-invalid');
  form.querySelector('#promo-feedback').textContent = '';
  form.classList.remove('is-invalid');
  setPromoEditing(form, false);
  form.classList.add('is-landing');
}

function dismissPromoOutside(event) {
  const editing = app.querySelector('.checkout-ticket.is-editing');
  if (editing && !editing.contains(event.target)) cancelPromoEditor(editing);
}

const actions = {
  'back-to-top': () => {
    app.querySelector('.site-header :is(button,a)')?.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'});
  },
  tab: value => value === 'Account' ? chooseTab(value) : changeTab(state.tab, value, () => chooseTab(value)),
  category: (value, control) => {
    const offset = control.parentElement.scrollLeft;
    state.category = state.category === value ? '' : value;
    render();
    const options = app.querySelector('.categories');
    options.scrollLeft = offset;
    [...options.children].find(option => option.dataset.value === value)?.focus({preventScroll:true});
  },
  'clear-category': () => { state.category = ''; render(); },
  saved: () => { state.showSaved = true; renderResults(); },
  product: (value, control) => openProduct(find(value), control),
  back: () => {
    if (history.state?.fromHub) history.back();
    else chooseTab('Home');
  },
  'next-frame': () => {
    const count = app.querySelector('.track').children.length;
    const next = (state.frame + 1) % count;
    setFrame(next, next === 0 ? 'instant' : 'smooth');
  },
  color: value => {
    if (app.querySelector('.detail-add.is-in-motion')) return;
    state.color = Number(value);
    app.querySelectorAll('.swatch').forEach((item,index) => item.setAttribute('aria-pressed', index === state.color));
    app.querySelector('#color-name').textContent = productFromRoute().colors[state.color];
    syncQuickCart();
  },
  'product-quantity': value => {
    state.quantity = Math.max(1, Math.min(10, state.quantity + Number(value)));
    app.querySelector('#product-quantity').value = String(state.quantity);
    app.querySelector('#buy-total').textContent = money(productFromRoute().price * state.quantity);
    app.querySelector('[data-action="product-quantity"][data-value="-1"]').disabled = state.quantity === 1;
    app.querySelector('[data-action="product-quantity"][data-value="1"]').disabled = state.quantity === 10;
  },
  favorite: (value, control) => {
    pop(control?.querySelector("svg"));
    const isSaved = state.favorites.includes(value);
    state.favorites = isSaved ? state.favorites.filter(id => id !== value) : [...state.favorites,value];
    persist();
    if (state.tab === 'Account' && state.showSaved && !productFromRoute() && !inCart()) renderResults();
    else app.querySelectorAll(`[data-action="favorite"][data-value="${value}"]`).forEach(item => item.setAttribute('aria-pressed', !isSaved));
    announce(isSaved ? 'Removed from saved products' : 'Saved to your favorites');
  },
  notifications: () => {
    state.unread = false;
    persist();
    app.querySelector('.bell i')?.remove();
    openDialog('Notifications','<p class="notice">Today’s Viral Picks are ready to explore.</p>');
  },
  scan: () => openDialog('Find by product code', '<form id="code-form"><label>Product code<input name="code" placeholder="e.g. headphones" required></label><button class="primary">Find product</button></form>'),
  cart: openCart,
  close: () => dialog.close(),
  'quick-add': toggleQuickCart,
  add: toggleDetailCartItem,

  increase: value => changeQuantity(value,1),
  decrease: value => changeQuantity(value,-1),
  'remove-cart': value => editCart(value, item => -item.quantity),
  checkout: (_value, control) => { if (visibleCart().length) runButtonMotion(control, 1500, () => openCheckout()); },
  buy: value => { const product = find(value); if (product) openCheckout([rowFor(product)]); },
  'edit-address': () => {
    openDialog('Delivery address', checkoutAddressForm({city:checkoutDraft.location,...checkoutDraft.address}));
  },
  'checkout-locate': async () => {
    const form = dialog.querySelector('#checkout-address-form');
    if (!form) return;
    const control = form.querySelector('[data-action="checkout-locate"]');
    const status = form.querySelector('[role="status"]');
    control.disabled = true;
    status.textContent = 'Finding your area…';
    try {
      const area = await detectCheckoutArea();
      if (!area || !form.isConnected || !dialog.open) return;
      if (!form.elements.city.value.trim()) form.elements.city.value = area;
      status.textContent = 'Area found. Confirm your full delivery address.';
    } catch {
      status.textContent = 'Could not detect your area. You can enter your city.';
    } finally {
      control.disabled = false;
    }
  },
  'checkout-remove': index => updateCheckoutItem(Number(index),0),
  'checkout-delivery': selectDelivery,
  'checkout-payment': (value, control) => {
    if (!inCheckout() || app.querySelector('.checkout-place.is-in-motion')) return;
    checkoutDraft.payment = value;
    checkoutDraft.paymentSelected = true;
    control.parentElement.querySelectorAll('button').forEach(option => {
      option.setAttribute('aria-pressed', String(option === control));
    });
    const progress = app.querySelector('.checkout-progress');
    progress?.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const step = progress?.lastElementChild;
    step?.setAttribute('aria-current','step');
    step?.querySelector('.checkout-step-icon').classList.add('is-filled');
    if (value !== 'cod') continueCheckout();
  },
  'checkout-place': (_value, control) => continueCheckout(control),
  'payment-back': () => {
    if (history.state?.fromCheckout) history.back();
    else {
      history.replaceState(null, '', `/${location.search}#checkout`);
      render();
    }
  },
  'confirm-payment': () => { if (!sandbox && !live && inPayment()) completeOrder(); },
  'checkout-promo': (_value, control) => openPromoEditor(control.form),
  'copy-order': async value => {
    const id = orderDisplayId(value);
    try {
      await navigator.clipboard.writeText(id);
      announce('Order ID copied');
    } catch {
      announce('Order ID: ' + id);
    }
  },
  'filter-orders': value => {
    const old = app.querySelector('.history-filters [aria-pressed=true]')?.getBoundingClientRect();
    state.orderFilter = value;
    renderResults();
    const next = app.querySelector('.history-filters [aria-pressed=true]');
    next?.focus({preventScroll:true});
    moveFilter(old,next);
  },
  'search-orders': (_value, control) => {
    const search = app.querySelector('#order-search');
    search.hidden = !search.hidden;
    control.setAttribute('aria-expanded', String(!search.hidden));
    if (search.hidden) {
      search.querySelector('input').value = '';
      updateQuery('');
    } else search.querySelector('input').focus();
  },
  'track-order': value => {
    chooseTab('Orders');
    const order = showCarouselOrder(app, 'order-' + value);
    if (order) { order.querySelector('details').open = true; order.focus(); }
  },
  'gallery-preview': (_value, control) => {
    const frame = control.closest('.video-frame');
    const video = frame.querySelector('video');
    video.controls = true;
    video.play().then(() => {
      control.parentElement.hidden = true;
      if (video.isConnected && !frame.inert) video.focus({preventScroll:true});
    }).catch(() => {
      video.controls = false;
      if (video.isConnected && !frame.inert) announce('The video could not play. Tap to try again.');
    });
  },
  preview: value => {
    const product = find(value);
    if (product.media && !product.video) return;
    const clip = inventoryMedia(product.video) || `./assets/${product.image}.mp4`;
    openDialog('Product preview', `<video src="${escapeHtml(clip)}" poster="${image(product.cover || product.media?.[0] || product.image)}" autoplay muted loop playsinline controls aria-label="${escapeHtml(product.name)} product preview"></video><p class="demo-note">${escapeHtml(product.name)} · Animated product still</p>`, 'preview-dialog');
  },
  share: async value => {
    const url = new URL(productPath(value), location.origin);
    try {
      if (navigator.share) await navigator.share({title:find(value).name,url:url.href});
      else if (navigator.clipboard) { await navigator.clipboard.writeText(url.href); announce('Product link copied'); }
      else throw new Error('Clipboard unavailable');
    } catch (error) {
      if (error.name !== 'AbortError') {
        openDialog('Share product', '<label>Product link<input id="share-link" readonly></label>');
        const field = dialog.querySelector('#share-link');
        field.value = url.href;
        field.select();
      }
    }
  },
};


let submittingOrder=false;
let checkoutRequest;
let ordersRequest;
function refreshOrders() {
  if (ordersRequest) return ordersRequest;
  ordersRequest = (async () => {
    try {
      const rows = await listCustomerOrders();
      const orders = [...rows,...state.orders.filter(order=>!order.status)];
      const changed = JSON.stringify(orders) !== JSON.stringify(state.orders);
      const wasLoading = state.ordersLoading;
      state.ordersLoading = false;
      state.orders = orders;
      if ((changed || wasLoading) && state.tab === 'Orders' && app.querySelector('.hub[data-tab="Orders"] #results')) renderResults();
    } catch {
      state.ordersLoading = false;
      if (state.tab === 'Orders' && app.querySelector('.hub[data-tab="Orders"] #results')) renderResults();
    }
  })().finally(()=>{ ordersRequest = undefined; });
  return ordersRequest;
}
function loadOrdersPage() {
  void listenForCustomerOrders(refreshOrders).catch(()=>{});
  return refreshOrders();
}
setInterval(()=>{ if(state.tab==='Orders' && !document.hidden) void refreshOrders(); },6000);

async function completeOrder() {
  const items = orderItems();
  if (live && checkoutDraft.payment !== 'cod') return;
  if (submittingOrder || !items.length || !checkoutDraft.address.name) return;
  if (checkoutDraft.payment === 'cod' ? !inCheckout() : !inPayment()) return;
  submittingOrder=true;
  const payload={order_items:items.map(({id,quantity,color})=>({id,quantity,variant:color ?? null})),delivery_address:{...checkoutDraft.address},
    payment_type:checkoutDraft.payment,delivery_type:checkoutDraft.delivery,promo_code:checkoutPromo()};
  const signature=JSON.stringify(payload);
  if(checkoutRequest?.signature!==signature) checkoutRequest={signature,id:crypto.randomUUID()};
  let remote;
  try { if (!sandbox) remote=await submitCustomerOrder({...payload,request_key:checkoutRequest.id}); }
  catch(error) { announce(error.message); render(); return; }
  finally { submittingOrder=false; }
  if (live && !remote) {
    announce('Sign in before placing an order.');
    render();
    return;
  }
  checkoutRequest=undefined;
  const number=remote?.number ?? String(1001 + state.orders.filter(order=>!order.status).length);
  state.orders.unshift(remote ?? {
    number, payment: checkoutDraft.payment, sandbox,
    total: checkoutPricing(items,find,checkoutPromo(),checkoutDraft.delivery).total,
    createdAt: new Date().toISOString(),
    items: items.map(item => ({id:item.id,name:find(item.id).name,quantity:item.quantity})),
  });
  if (live && checkoutDraft.items === null && !refreshCart()) {
    state.cart = state.cart.filter(item=>!find(item.id));
    activePromo='';
    persistCart();
  }
  showConfirmation(number);
}
function showConfirmation(number) {
  checkoutDraft.items = null;
  dialog.close();
  persist();
  history.replaceState({fromHub:true}, '', `/${location.search}#order-success/${number}`);
  render();
  window.scrollTo(0,0);
  app.querySelector('h1')?.focus({preventScroll:true});
}

function changeQuantity(value, delta) {
  editCart(value, item => Math.max(1, item.quantity + delta) - item.quantity);
}
function editCart(value, quantityDelta) {
  const index = Number(value);
  const item = visibleCart()[index];
  if (!inCart() || !item) return;
  if (refreshCart()) {
    render();
    return;
  }
  const action = document.activeElement?.dataset.action;
  item.quantity += quantityDelta(item);
  if (item.quantity === 0) state.cart.splice(state.cart.indexOf(item),1);
  if (!state.cart.length) activePromo = '';
  persistCart();
  render();
  const next = Math.min(index,visibleCart().length - 1);
  const focus = action && app.querySelector(`[data-action="${action}"][data-value="${next}"]:not(:disabled)`);
  (focus || app.querySelector(`[data-action="increase"][data-value="${next}"]`) || app.querySelector('.basket-continue'))?.focus({preventScroll:true});
}

app.addEventListener('error', event => {
  const photo = event.target;
  if (!photo.matches?.('img[data-cart-fallback]')) return;
  const fallback = photo.dataset.cartFallback;
  photo.removeAttribute('data-cart-fallback');
  photo.src = fallback;
},true);

document.addEventListener('pointerdown', dismissPromoOutside);
app.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || navigator.connection?.saveData) return;
  const control = event.target.closest('[data-action="product"]');
  const thumbnail = cardPhoto(control);
  if (thumbnail) { thumbnail.loading = 'eager'; thumbnail.fetchPriority = 'high'; }
  const product = control && find(control.dataset.value);
  const asset = product && framesFor(product)[0]?.[0];
  if (!asset) return;
  const {src,srcset,sizes} = galleryPhoto(asset);
  const photo = new Image();
  photo.fetchPriority = 'high';
  if (srcset) {
    photo.sizes = sizes;
    photo.srcset = srcset;
  }
  photo.src = src;
  photo.decode?.().catch(()=>{});
},{passive:true});

document.addEventListener('focusin', dismissPromoOutside);
document.addEventListener('keydown', event => {
  const editing = app.querySelector('.checkout-ticket.is-editing');
  if (event.key !== 'Escape' || !editing) return;
  cancelPromoEditor(editing);
  editing.querySelector('.promo-apply').focus({preventScroll:true});
});
document.addEventListener('click', event => {
  const target = event.target.closest('button[data-action], a[data-action]');
  if (cartFlight && target?.dataset.action !== 'cart') cancelCartFlight();
  if (target?.matches('a')) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
  }
  if (target) actions[target.dataset.action]?.(target.dataset.value,target);
  else if (event.target === dialog) dialog.close();
  else {
    const ticket = event.target.closest('.checkout-ticket');
    if (ticket && !ticket.classList.contains('is-editing')) openPromoEditor(ticket);
  }
});
document.addEventListener('animationend', event => {
  if (event.animationName === 'cart-race-in') event.target.closest('.quick-cart')?.classList.remove('is-racing');
});
document.addEventListener('input', event => {
  if (event.target.id === 'query') updateQuery(event.target.value);
  if (event.target.name === 'promo' && event.target.form?.id === 'checkout-promo-form') {
    const form = event.target.form;
    event.target.removeAttribute('aria-invalid');
    form.classList.remove('is-invalid');
    form.querySelector('#promo-feedback').textContent = '';
  }
  if (event.target.id === 'delivery-pin') {
    event.target.removeAttribute('aria-invalid');
    event.target.form.querySelector('#delivery-result').textContent = '';
  }
});
document.addEventListener('change', event => {
  const {checkoutQuantity} = event.target.dataset;
  if (!inCheckout() || checkoutQuantity === undefined) return;
  updateCheckoutItem(Number(checkoutQuantity),Number(event.target.value));
});
document.addEventListener('submit', event => {
  if (event.target.id === 'checkout-address-form') {
    event.preventDefault();
    const fields = new FormData(event.target);
    const address = Object.fromEntries(addressFields.map(key => [key,fields.get(key).trim()]));
    if (Object.values(address).some(value => !value)) {
      announce('Complete all address fields');
      return;
    }
    checkoutDraft.address = state.deliveryAddress = address;
    persist();
    dialog.close();
    render({preservePromo:true});
    if (resumePaymentAfterAddress) {
      resumePaymentAfterAddress = false;
      continueCheckout(app.querySelector('.checkout-place'));
    } else {
      app.querySelector('[data-action="edit-address"]')?.focus({preventScroll:true});
    }
    return;
  }
  if (event.target.id === 'checkout-promo-form') {
    event.preventDefault();
    const form = event.target;
    if (!form.classList.contains('is-editing')) return;
    const input = form.elements.promo;
    const code = input.value.trim().toUpperCase();
    if (code && !isPromoCode(code)) {
      form.classList.add('is-invalid');
      input.setAttribute('aria-invalid', 'true');
      form.querySelector('#promo-feedback').textContent = `Try ${promoCode}.`;
      input.focus({preventScroll:true});
      return;
    }
    if (checkoutDraft.items === null) activePromo = code;
    else checkoutDraft.promo = code;
    setPromoEditing(form, false);
    input.value = code;
    render({preservePromo:true});
    form.classList.add('is-returning');
    const summary = form.querySelector('.promo-summary');
    const savings = checkoutPricing(orderItems(),find,checkoutPromo(),checkoutDraft.delivery).savings;
    summary.innerHTML = promoSummary(code,savings);
    summary.querySelector('.promo-apply').focus({preventScroll:true});
    if (code) announce('Promo code applied');
    return;
  }
  if (event.target.id === 'delivery-form') {
    event.preventDefault();
    const pin = event.target.elements.pin;
    const message = event.target.querySelector('#delivery-result');
    const valid = /^[1-9][0-9]{5}$/.test(pin.value.trim());
    pin.setAttribute('aria-invalid', String(!valid));
    message.textContent = valid
      ? live ? 'PIN format valid. Contact weorrion@proton.me to confirm delivery coverage.' : 'Standard delivery takes an estimated 3–5 business days after dispatch.'
      : 'Enter a valid 6-digit Indian PIN code.';
    if (!valid) pin.focus();
    else if (shopMotion()) message.animate([{opacity:0,translate:'0 3px'},{opacity:1,translate:'none'}],{duration:220,easing:'ease-out'});
    return;
  }
  if (event.target.id !== 'code-form') return;
  event.preventDefault();
  const code = new FormData(event.target).get('code').trim();
  const product = find(code.toLowerCase());
  dialog.close();
  if (product) openProduct(product);
  else { app.querySelector('#query').value = code; updateQuery(code); }
});
dialog.addEventListener('close', () => {
  resumePaymentAfterAddress = false;
  dialog.innerHTML = '';
});
window.addEventListener('storage', event => {
  if (event.key === cartKey) restoreCart();
});
window.addEventListener('pageshow', () => {
  restoreCart();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) restoreCart();
});
window.addEventListener('popstate', () => {
  cancelRouteSlide(false);
  // The old DOM still belongs to renderedEntry, even though popstate has
  // already moved the browser URL to the history destination.
  const outgoing = renderedEntry;
  const returnTo = outgoing?.product && outgoing.history?.productReturn;
  const returning = returnTo && returnTo.entry === history.state?.orrionEntry &&
    returnTo.url === location.href;
  const source = returning ? galleryPhotoElement(app, state.frame) : null;
  cancelProductTransition();
  if (returning) {
    stopRouteMotion();
    Object.assign(state, {
      tab:returnTo.tab, query:returnTo.query, category:returnTo.category,
      showSaved:returnTo.showSaved, frame:returnTo.frame, color:returnTo.color, quantity:returnTo.quantity,
    });
    transitionProduct({
      source,
      reverse:true,
      update(sharedProduct) {
        render({sharedProduct, retainedPage:takeBrowse(returnTo.entry)});
        restoreInstantScroll(returnTo.scroll);
        const card = resolveProductOrigin(app,returnTo.origin);
        if (card && returnTo.origin?.width === innerWidth && Number.isFinite(returnTo.origin.top)) {
          // When a retained grid reconnects, offscreen rows use estimates
          // until the browser lays out the newly visible cards.
          let lastScroll = window.scrollY;
          const alignCard = framesLeft => {
            if (!card.isConnected || returnTo.url !== location.href) return;
            if (!productTransitionRunning() && Math.abs(window.scrollY - lastScroll) > 1) return;
            const delta = card.getBoundingClientRect().top - returnTo.origin.top;
            if (Math.abs(delta) > 1) restoreInstantScroll(window.scrollY + delta);
            lastScroll = window.scrollY;
            if (framesLeft) {
              requestAnimationFrame(() => alignCard(framesLeft - 1));
            }
          };
          alignCard(5);
        }
      },
      target: () => resolveProductOrigin(app, returnTo.origin),
    });
    return;
  }
  const previousTab = state.tab;
  if (!productFromRoute() && !inCart() && !inCheckout() && !inPayment() && !successRoute()) {
    const tab = inSaved() ? 'Account' : browseTab(location.pathname) ?? history.state?.tab ?? 'Home';
    if (tab !== state.tab) {
      state.tab = tab;
      state.category = state.query = '';
      if (tab === 'Orders') void loadOrdersPage();
    }
    state.showSaved = inSaved();
  }
  state.frame = state.color = 0;
  state.quantity = 1;
  // Product history stays on its independent shared-image path.
  const redraw = () => {
    render({restore:true});
    if (productFromRoute() && history.state?.productReturn) restoreInstantScroll(0);
  };
  if (productFromRoute()) redraw();
  else changeTab(previousTab, state.tab, redraw, {back:true,force:true});
});

const campaign = new URLSearchParams(location.search);
const campaignLanding = ['utm_source','utm_medium','utm_campaign','gclid','gbraid','wbraid','fbclid']
  .some(field => campaign.has(field));
const landingProduct = productFromRoute();
if (landingProduct && location.hash.startsWith('#product/')) {
  history.replaceState(history.state,'',productPath(landingProduct.id) + location.search);
}
if (inSaved()) {
  state.tab = 'Account';
  state.showSaved = true;
}
if (state.tab === 'Home' || landingProduct || browsePaths[state.tab] || campaignLanding || campaign.has('shop') || inCatalogue() || inSaved() || inCart() || inCheckout() || inPayment() || successRoute()) {
  state.started = true;
  persist();
}
// Fit only headings that exceed their available width, including dynamic panels.
let fitFrame;
function scheduleHeadingFit() {
  if (productTransitionRunning()) return;
  cancelAnimationFrame(fitFrame);
  fitFrame = requestAnimationFrame(() => {
    const titles = [...app.querySelectorAll('.orrion-title')];
    for (const title of titles) { title.style.removeProperty('font-size'); title.style.removeProperty('white-space'); }
    for (const title of titles) {
      if (!title.clientWidth) continue;
      if (title.scrollWidth <= title.clientWidth) continue;
      // Estimate once before fine tuning to avoid repeated forced layouts.
      const initial = parseFloat(getComputedStyle(title).fontSize);
      let size = Math.max(12, Math.ceil(2 * initial * title.clientWidth / title.scrollWidth) / 2);
      title.style.fontSize = size + 'px';
      while (title.scrollWidth > title.clientWidth && size > 12) {
        size = Math.max(12, size - .5);
        title.style.fontSize = size + 'px';
      }
      if (title.scrollWidth > title.clientWidth) title.style.whiteSpace = 'normal';
      else title.style.removeProperty('white-space');
    }
  });
}
new MutationObserver(records => {
  if (records.some(record => [...record.addedNodes].some(node =>
    node.nodeType === 1 && (node.matches('.orrion-title') || node.querySelector('.orrion-title')))))
    scheduleHeadingFit();
}).observe(app, {childList:true, subtree:true});
window.addEventListener('resize', scheduleHeadingFit);
document.addEventListener('orrion-product-transition-end',scheduleHeadingFit);
document.fonts.ready.then(scheduleHeadingFit);
render({reuseInitialMarkup:!inventoryChanged});
scheduleHeadingFit();
const initialContent = loadSiteContent().then(applyStoreContent);
// Give published hero content a brief opportunity to settle, without
// blocking the opening indefinitely on a remote content service.
if (openingActive()) void openingReady();
// Apply live inventory in place so a late response cannot erase a search,
// reset scroll, or interrupt a product transition.
let inventoryPending;
let inventoryVersion = 0;
let queuedProducts;
function applyInventory() {
  if (!queuedProducts || dialog.open || inCheckout() || inPayment() || productTransitionRunning()) return;
  const next = queuedProducts;
  queuedProducts = null;
  const detail = productFromRoute();
  retainedBrowsePages.clear();
  products.splice(0,products.length,...next);
  productsById.clear();
  for (const product of products) productsById.set(product.id.toLowerCase(),product);
  if (detail && !productFromRoute()) {
    history.replaceState({}, '', '/products/' + location.search);
    state.tab = 'Products';
    render();
    announce('This product is no longer available.');
  } else if (app.firstElementChild?.matches('.hub')) {
    refreshCartBadge();
    renderResults();
  } else if (inCart() || (detail && detail !== productFromRoute())) {
    render({preservePromo:true});
  }
}
function trackInventory(request) {
  const version = ++inventoryVersion;
  inventoryPending = request.then(next => {
    if (version !== inventoryVersion || !next) return;
    queuedProducts = next;
    applyInventory();
  }).finally(() => {
    if (version === inventoryVersion) inventoryPending = null;
  });
}
if (initialRefresh) trackInventory(initialRefresh);
if ('BroadcastChannel' in window) {
  const catalogueUpdates = new BroadcastChannel('orrion-inventory');
  catalogueUpdates.onmessage = () => trackInventory(
    loadCatalogue({url:catalogueURL,requireLive:true}).then(next => next.products).catch(() => null)
  );
}
document.addEventListener('orrion-product-transition-end',applyInventory);
window.addEventListener('hashchange',applyInventory);
window.addEventListener('popstate',applyInventory);
dialog.addEventListener('close',applyInventory);

// Warm only the first two rows during quiet time on fast connections.
if (app.querySelector('.home-page') && !navigator.connection?.saveData &&
    !/2g|3g/.test(navigator.connection?.effectiveType)) {
  const warmProducts = () => idle(async () => {
    for (let i = 0; i < 4; i += 2) {
      if (document.hidden || !app.querySelector('.home-page')) return;
      await Promise.all(products.slice(i,i+2).map(warmListing));
    }
  });
  if (document.readyState === 'complete') warmProducts();
  else window.addEventListener('load',warmProducts,{once:true});
}

// Warm the signed-out backdrop once the visible page has finished loading.
if (!navigator.connection?.saveData && !readStorage('orrion-auth')) {
  const warmAccount = () => {
    const photo = new Image();
    photo.fetchPriority = 'low';
    photo.src = '/assets/maple-access.webp';
  };
  if (document.readyState === 'complete') warmAccount();
  else window.addEventListener('load',warmAccount,{once:true});
}
if (state.tab === 'Orders') {
  renderResults();
  void loadOrdersPage();
}
if (successRoute()) void refreshOrders().then(()=>{ if(successRoute()&&completedOrder()) render(); });
if (inCatalogue()) document.querySelector('#catalogue')?.scrollIntoView({behavior:'instant'});
window.__orrionCartReady?.();
