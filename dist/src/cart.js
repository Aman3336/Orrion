import { escapeHtml } from './inventory-data.js';
import { cartArtwork, cartArtworkFallback } from './catalogue.js';
import { pickupMotion } from './motion.js';
import { icon } from './icons.js';
import { siteHeader, button, image, money, navigation } from './views.js';

import { cartTotals } from './pricing.js';
export { cartTotals, promoCode, isPromoCode } from './pricing.js';

function cartItem(item, product, index, favorites) {
  const title = escapeHtml(product.name);
  const artwork = cartArtwork(product);
  const fallback = cartArtworkFallback(product);
  return `<article class="basket-item${artwork ? '' : ' basket-item-text'}">
    ${artwork ? `<button class="basket-photo" data-action="product" data-value="${product.id}" aria-label="View ${title}"><img src="${image(artwork)}"${fallback ? ` data-cart-fallback="${image(fallback)}"` : ''} alt="" decoding="async"></button>` : ''}
    <div class="basket-info">
      <button class="basket-name" data-action="product" data-value="${product.id}">${title}</button>
      ${item.color ? `<p>${escapeHtml(item.color)}</p>` : ''}

      <div class="basket-price"><strong>${money(product.price * item.quantity)}</strong>${product.original > product.price ? `<del>${money(product.original * item.quantity)}</del>` : ''}</div>
      <div class="basket-edit">
        <div class="quantity" role="group" aria-label="${title} quantity">
          <button data-action="decrease" data-value="${index}" aria-label="Decrease ${title} quantity" ${item.quantity === 1 ? 'disabled' : ''}>−</button>
          <output>${item.quantity}</output>
          <button data-action="increase" data-value="${index}" aria-label="Increase ${title} quantity">+</button>
        </div>
        ${button('trash',`Remove ${title}`,'remove-cart',index)}
      </div>
      <div class="basket-save">${button('heart',`Save ${title}`,'favorite',product.id,`aria-pressed="${favorites.includes(product.id)}"`)}</div>
    </div>
  </article>`;
}

export function cartPage(state, find, promo, count) {
  const {subtotal,savings,shipping,total} = cartTotals(state.cart,find,promo);
  const itemLabel = `${count} ${count === 1 ? 'item' : 'items'}`;
  return `<main class="checkout-page cart-review">
    <header class="checkout-toolbar">
      <img class="checkout-hero-art" src="./assets/checkout-magpie-extended.webp" alt="">
      ${siteHeader()}
      <h1>Your <em>cart</em></h1>
      ${count ? `<span class="cart-count">${itemLabel}</span>` : ''}
    </header>
    ${count ? `<div class="cart-delivery-note">
      ${icon('truck')}
      <div><p>${shipping ? `Add <strong>${money(1000-subtotal)}</strong> for free shipping` : '<strong>Free shipping</strong> unlocked'}</p>
      <progress aria-label="Free shipping progress" value="${Math.min(1000,subtotal)}" max="1000"></progress></div>
    </div>
    <section class="checkout-order" aria-label="Your items">${state.cart.map((item,index) => cartItem(item,find(item.id),index,state.favorites)).join('')}</section>
    <section class="cart-receipt" aria-labelledby="basket-summary-title">
      <h2 id="basket-summary-title">Order summary</h2>
      <dl class="checkout-breakdown">
        <div><dt>Subtotal</dt><dd>${money(subtotal)}</dd></div>
        <div><dt>Standard shipping</dt><dd>${shipping ? money(shipping) : 'Free'}</dd></div>
        <div><dt>Tax</dt><dd>Included</dd></div>
        ${savings ? `<div class="checkout-discount"><dt>Promo savings</dt><dd>−${money(savings)}</dd></div>` : ''}
        <div class="basket-total"><dt>Total</dt><dd>${money(total)}</dd></div>
      </dl>
    </section>
    <button class="cart-shop-more" data-action="tab" data-value="Home">Continue shopping ${icon('arrow')}</button>
    <div class="cart-bar">
      <div aria-live="polite">Total<strong>${money(total)}</strong></div>
      <button class="checkout-place cart-next" data-action="checkout"><b class="action-label">Checkout</b><span class="action-arrow" aria-hidden="true">${icon('arrow')}</span>${pickupMotion}</button>
    </div>`
    : `<section class="basket-empty">
      <div class="cart-illustration" aria-hidden="true">
        <svg viewBox="0 0 240 200" fill="none">
          <defs>
            <linearGradient id="wine" x2=".9" y2="1"><stop stop-color="#ad485d"/><stop offset=".5" stop-color="#821438"/><stop offset="1" stop-color="#40112d"/></linearGradient>
            <radialGradient id="shade"><stop stop-color="#72213a" stop-opacity=".25"/><stop offset="1" stop-color="#72213a" stop-opacity="0"/></radialGradient>
          </defs>
          <ellipse cx="120" cy="177" rx="94" ry="14" fill="url(#shade)"/>
          <g transform="rotate(-7 120 110)">
            <path d="M95 74V49a27 27 0 0 1 54 0v25" stroke="#631530" stroke-width="6"/>
            <path d="M61 62h116l13 105-23 7-116-8Z" fill="#420e23"/>
            <path d="M61 62l14 8h96l6-8" fill="#dc9861"/>
            <path d="M61 62l11 9-8 102-18-8Z" fill="#661332"/>
            <path d="M72 70h99l18 103H63Z" fill="url(#wine)"/>
            <path d="M73 71h97l17 100" stroke="#efb679" stroke-width="1.2"/>
            <path d="M96 83V60a26 26 0 0 1 52 0v23" stroke="#f6ca89" stroke-width="4" stroke-linecap="round"/>
            <image href="/assets/signin-gold-bird.svg" x="98" y="98" width="50" height="48"/>
          </g>
          <path fill="#d89a46" d="M38 45q1 14 12 15-11 2-12 15-2-13-12-15 10-1 12-15M198 15q1 19 16 20-15 2-16 20-2-18-16-20 14-1 16-20M215 89q1 10 9 11-8 1-9 11-1-10-9-11 8-1 9-11"/>
        </svg>
      </div>
      <h2>Your cart is empty</h2><p>Discover gadgets and gifts you’ll love.</p>
      <button class="basket-continue" data-action="tab" data-value="Home">Explore Viral Finds ${icon('arrow')}</button>
    </section>`}
    ${navigation()}
  </main>`;
}
