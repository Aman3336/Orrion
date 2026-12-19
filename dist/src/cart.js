import { escapeHtml } from './inventory-data.js';
import { cartArtwork, cartArtworkFallback } from './catalogue.js';
import { pickupMotion } from './motion.js';
import { icon } from './icons.js';
import { siteHeader, button, image, money, navigation, checkoutProgress } from './views.js';

export const promoCode = 'ORION10';
export const isPromoCode = code => code === promoCode || code === 'ORRION10';

export function cartTotals(items, find, promo) {
  const subtotal = items.reduce((sum,item) => sum + find(item.id).price * item.quantity, 0);
  const savings = isPromoCode(promo) ? Math.round(subtotal / 10) : 0;
  const shipping = subtotal && subtotal <= 999 ? 49 : 0;
  return {subtotal, savings, shipping, total:subtotal - savings + shipping};
}

function cartItem(item, product, index, favorites) {
  const title = escapeHtml(product.name);
  const artwork = cartArtwork(product);
  const fallback = cartArtworkFallback(product);
  return `<article class="basket-item${artwork ? '' : ' basket-item-text'}">
    ${artwork ? `<button class="basket-photo" data-action="product" data-value="${product.id}" aria-label="View ${title}"><img src="${image(artwork)}"${fallback ? ` data-cart-fallback="${image(fallback)}"` : ''} alt="" decoding="async"></button>` : ''}
    <div class="basket-info">
      <button class="basket-name" data-action="product" data-value="${product.id}">${title}</button>
      <p>${escapeHtml(item.color ?? product.id)}</p>

      <div class="basket-price"><strong>${money(product.price * item.quantity)}</strong>${product.original > product.price ? `<del>${money(product.original * item.quantity)}</del>` : ''}</div>
      <div class="basket-edit">
        <div class="quantity" role="group" aria-label="${title} quantity">
          <button data-action="decrease" data-value="${index}" aria-label="Decrease ${title} quantity" ${item.quantity === 1 ? 'disabled' : ''}>−</button>
          <output>${item.quantity}</output>
          <button data-action="increase" data-value="${index}" aria-label="Increase ${title} quantity">+</button>
        </div>
        ${button('trash',`Remove ${title}`,'remove-cart',index)}
      </div>
    </div>
    <div class="basket-save">${button('heart',`Save ${title}`,'favorite',product.id,`aria-pressed="${favorites.includes(product.id)}"`)}</div>
  </article>`;
}

export function cartPage(state, find, promo, count) {
  const {subtotal,savings,shipping,total} = cartTotals(state.cart,find,promo);
  const shippingMessage = shipping ? `Add ${money(1000 - subtotal)} for free shipping` : 'Your bag qualifies for free shipping';
  const itemLabel = `${count} ${count === 1 ? 'item' : 'items'}`;
  return `<main class="checkout-page cart-review">
    <header class="checkout-toolbar">
      <img class="checkout-hero-art" src="./assets/checkout-magpie-extended.webp" alt="">
      ${siteHeader()}
      <h1 class="checkout-kicker">Cart</h1>
      ${count ? `<div class="checkout-hero-total"><span>Cart total</span><strong>${money(total)}</strong></div>` : ''}
    </header>
    ${count ? `${checkoutProgress('Review')}
    <section class="checkout-order"><h2 class="orrion-title">${icon('bag')} Your items <span class="checkout-count">${itemLabel}</span></h2>${state.cart.map((item,index) => cartItem(item,find(item.id),index,state.favorites)).join('')}</section>
    <div class="cart-delivery-note">${icon('truck')}<p>${shippingMessage}</p></div>
    <section class="cart-receipt" aria-labelledby="basket-summary-title">
      <div class="receipt-heading">
        <h2 class="orrion-title" id="basket-summary-title">Order summary</h2>
      </div>
      <dl class="checkout-breakdown">
        <div><dt>Subtotal</dt><dd>${money(subtotal)}</dd></div>
        <div><dt>Shipping</dt><dd>${shipping ? money(shipping) : 'Free'}</dd></div>
        <div><dt>Tax</dt><dd>Included</dd></div>
        ${savings ? `<div class="checkout-discount"><dt>Promo savings</dt><dd>−${money(savings)}</dd></div>` : ''}
        <div class="basket-total"><dt>Total</dt><dd>${money(total)}</dd></div>
      </dl>
      <button class="checkout-place cart-next" data-action="checkout"><b class="action-label">Continue to checkout</b><span class="action-arrow" aria-hidden="true">${icon('arrow')}</span>${pickupMotion}</button>
      <button class="cart-shop-more" data-action="tab" data-value="Home">Continue shopping ${icon('arrow')}</button>
    </section>`
    : `<section class="basket-empty">${icon('bag')}<h2 class="orrion-title">Your cart is empty</h2><p>Explore Viral Finds to find something you love.</p><button class="basket-continue" data-action="tab" data-value="Home">Explore Viral Finds</button></section>`}
    ${navigation()}
  </main>`;
}
