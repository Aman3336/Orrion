import { policyLinks } from './policy-links.js';
import { cartArtwork, cartArtworkFallback } from './catalogue.js';
import { promoBird, promoPerch, terminalMotion } from './motion.js';
import { icon } from './icons.js';
import { siteHeader, button, image, money, checkoutProgress } from './views.js';
import { checkoutPricing } from './pricing.js';
export { checkoutPricing };
import { sandbox, live, codOnly } from './payment-mode.js';

const paymentMethods = [
  ['card','card','Credit / Debit Card'],
  ['upi','spark','UPI'],
  ['cod','box','Cash on Delivery'],
  ['wallet','wallet','Wallet'],
];

export const paymentLabel = id => paymentMethods.find(([value]) => value === id)?.[2] ?? 'Demo payment';

const escape = text => String(text ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
}[char]));

export function promoSummary(promo, savings) {
  const copy = promo
    ? `<div class="promo-applied-copy">
         <span class="promo-tick">${icon('check')}</span>
         <h2 class="promo-code-text">${escape(promo)}</h2>
         <p><strong>${money(savings)} saved</strong> on this order</p>
       </div>`
    : '<div><h2 class="orrion-title">Have a promo code?</h2><p>Apply a discount to your order.</p></div>';
  return `${copy}
    <button type="button" class="promo-apply" data-action="checkout-promo" aria-expanded="false">${promo ? 'Edit ' + icon('edit') : 'Apply ' + icon('arrow')}</button>`;
}

export function checkoutAddressForm({name,street,city,pin,phone}) {
  return `<form id="checkout-address-form" class="checkout-address-form">
        <label>Full name<input name="name" autocomplete="name" maxlength="70" value="${escape(name)}" required></label>
        ${live ? `<label>Mobile number<input type="tel" name="phone" autocomplete="tel-national" inputmode="numeric" pattern="[6-9][0-9]{9}" placeholder="10-digit mobile number" maxlength="10" value="${escape(phone)}" required></label>` : ''}
        <label>Street address<input name="street" autocomplete="street-address" maxlength="140" value="${escape(street)}" required></label>
        <label>City / State<input name="city" autocomplete="address-level2" maxlength="100" value="${escape(city)}" required></label>
        <label>PIN code<input name="pin" autocomplete="postal-code" inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" value="${escape(pin)}" required></label>
        <div class="checkout-location-control">
          <button type="button" data-action="checkout-locate">${icon('pin')} Use approximate location</button>
          <small>Shares a rounded location with BigDataCloud to find your city.</small>
          <p class="checkout-location-status" role="status"></p>
        </div>
        <button class="primary" type="submit">Save address</button>
      </form>`;
}

export function checkoutPage(draft, items, find, promo) {
  const count = items.reduce((sum,item) => sum + item.quantity,0);
  const total = checkoutPricing(items,find,promo,draft.delivery);
  const standard = checkoutPricing(items,find,promo,'standard').shipping;
  const {name,street,city,pin} = draft.address;
  return `<main class="checkout-page">
    <header class="checkout-toolbar">
      <img class="checkout-hero-art" src="./assets/checkout-magpie-extended.webp" alt="">
      ${siteHeader()}
      <h1 class="checkout-kicker">Checkout</h1>
      ${items.length ? `<div class="checkout-hero-total"><span>Order total</span><strong>${money(total.total)}</strong></div>` : ''}
    </header>
    ${items.length ? `
      ${checkoutProgress(draft.paymentSelected ? 'Payment' : 'Address')}
      <section class="checkout-address checkout-card" aria-label="Delivery address">
        <div class="checkout-address-heading"><h2 class="orrion-title"><span class="checkout-address-pin">${icon('pin')}</span> Delivery Address</h2>
          <button type="button" class="checkout-edit" aria-label="Edit delivery address" data-action="edit-address">${icon('edit')}</button>
        </div>
        <div class="checkout-address-details">
          <div class="checkout-address-copy">
          ${name ? `<strong>${escape(name)}</strong><p>${escape(street)}<br>${escape(city)} – ${escape(pin)}</p><span class="checkout-home">${icon('home')} Home</span>` : `<p class="checkout-location-label" aria-live="polite">${escape(draft.location || 'Location not set')}</p>`}
          </div>
          <img class="checkout-house" src="./assets/checkout-address-house.webp" alt="">
        </div>
      </section>
      <section class="checkout-order" aria-labelledby="checkout-items-title">
        <h2 class="orrion-title" id="checkout-items-title">${icon('bag')} Order items <span class="checkout-count">${count} ${count === 1 ? 'item' : 'items'}</span></h2>
        <div class="checkout-items" tabindex="0" role="region" aria-label="Items in your order">${items.map((item,index) => {
          const product = find(item.id);
          const artwork = cartArtwork(product);
          const fallback = cartArtworkFallback(product);
          const discount = product.original > product.price ? Math.round((1 - product.price / product.original) * 100) : 0;
          return `<article class="checkout-item${artwork ? '' : ' checkout-item-text'}">
            ${artwork ? `<img src="${image(artwork)}"${fallback ? ` data-cart-fallback="${image(fallback)}"` : ''} alt="" decoding="async">` : ''}
            <div class="checkout-item-copy">
              <strong>${escape(product.name)}</strong>
              <small>${escape(item.color ?? product.id)}</small>
              <div class="checkout-item-meta">
              <label class="checkout-quantity">Qty:
                <select data-checkout-quantity="${index}" aria-label="${escape(product.name)} quantity">
                  ${Array.from({length:10},(_,i)=>`<option value="${i+1}" ${item.quantity === i+1 ? 'selected' : ''}>${i+1}</option>`).join('')}
                  ${item.quantity > 10 ? `<option value="${item.quantity}" selected>${item.quantity}</option>` : ''}
                </select>
              </label>
              <div class="checkout-item-price">
                <b>${money(product.price * item.quantity)}</b>
                ${discount ? `<del>${money(product.original * item.quantity)}</del><span class="checkout-pill">${discount}% OFF</span>` : ''}
              </div>
              </div>
            </div>
            ${button('trash',`Remove ${escape(product.name)}`,'checkout-remove',index)}
          </article>`;
        }).join('')}</div>
      </section>
      <form id="checkout-promo-form" class="checkout-ticket" aria-label="Promo code">
        ${promoPerch}
        <button type="submit" class="promo-bird-submit" aria-label="Submit promo code" disabled>${promoBird}</button>
        <div class="promo-summary">
          ${promoSummary(promo,total.savings)}
        </div>
        <div class="promo-entry">
          <input name="promo" aria-label="Enter promo code" aria-describedby="promo-feedback" autocomplete="off" autocapitalize="none" enterkeyhint="done" spellcheck="false" maxlength="24" value="${escape(promo)}" placeholder="Promo code" tabindex="-1">
          <p id="promo-feedback" role="status"></p>
        </div>
      </form>
      <section class="checkout-panel" aria-labelledby="checkout-delivery-title">
        <h2 class="orrion-title" id="checkout-delivery-title">${icon('truck')} Delivery Options</h2>
        <div class="checkout-delivery" ${live ? 'style="grid-template-columns:1fr"' : ''} role="group" aria-labelledby="checkout-delivery-title">
          ${[['standard','Standard Delivery','3–5',standard],['express','Express Delivery','1–2',99]].filter(([id])=>!live || id==='standard').map(([id,label,days,fee]) =>
            `<button type="button" data-action="checkout-delivery" data-value="${id}" aria-pressed="${draft.delivery === id}">
              <span class="checkout-radio" aria-hidden="true"></span>
              <span class="checkout-option-copy"><strong>${label}</strong><small>${live ? 'Subject to stock and PIN confirmation. Delivery details may be shared with our fulfilment and courier partners.' : days+' business days'}</small></span>
              ${fee ? `<b>${money(fee)}</b>` : '<b class="checkout-free">Free</b>'}
            </button>`).join('')}
        </div>
      </section>
      <section class="checkout-panel" aria-labelledby="checkout-payment-title">
        <div class="checkout-payment-heading">
          <h2 class="orrion-title" id="checkout-payment-title">${icon('card')} Payment Method</h2>
        </div>
        ${sandbox ? '<p class="payment-demo">Test checkout only. No charges or deliveries.</p>' : ''}
        ${codOnly ? '<p class="payment-demo">Online payments are temporarily unavailable. Sign in to order and pay on delivery.</p>' : ''}
        <div class="checkout-payments" role="group" aria-labelledby="checkout-payment-title">
          ${paymentMethods.filter(([id])=>!codOnly || id==='cod').map(([id,glyph,label]) =>
            `<button type="button" data-action="checkout-payment" data-value="${id}" aria-pressed="${codOnly || draft.payment === id}">${id === 'upi' ? '<i class="checkout-upi" aria-hidden="true"></i>' : icon(glyph)}<span>${id === 'cod' && !codOnly ? 'COD' : label}</span></button>`).join('')}
        </div>
      </section>
      ${policyLinks()}
      <div class="checkout-summary-panel">
        <footer class="checkout-footer" aria-labelledby="checkout-summary">
          <h2 class="orrion-title" id="checkout-summary">Order summary</h2>
          <dl class="checkout-breakdown">
            <div><dt>Subtotal</dt><dd>${money(total.subtotal)}</dd></div>
            <div><dt>Delivery</dt><dd>${total.shipping ? money(total.shipping) : 'Free'}</dd></div>
            ${total.savings ? `<div class="checkout-discount"><dt>Promo discount</dt><dd>−${money(total.savings)}</dd></div>` : ''}
          </dl>
        </footer>
        <div class="checkout-submit">
            <div><small>Total amount</small><strong>${money(total.total)}</strong></div>
            <button class="checkout-place" data-action="checkout-place"><b class="action-label">Place order ${icon('arrow')}</b>${terminalMotion}</button>
        </div>
      </div>` : `
      <section class="checkout-card checkout-empty">
        <h2 class="orrion-title">Your cart is empty</h2>
        <button class="primary" data-action="tab" data-value="Home">Continue shopping</button>
      </section>`}
  </main>`;
}

export function paymentPage(method, total) {
  const [,glyph,label] = paymentMethods.find(([id]) => id === method);
  return `<main class="payment-page">
    ${siteHeader('',button('back','Back to checkout','payment-back'))}
    <div class="payment-content">
      ${checkoutProgress('Payment')}
      <section class="payment-card">
        <span class="payment-glyph">${icon(glyph)}</span>
        <h1 class="orrion-title" tabindex="-1">Pay with ${label}</h1>
        <p class="payment-amount"><span>Order total</span><strong>${money(total)}</strong></p>
        ${sandbox || live ? `<p class="payment-demo" role="status">${live ? 'Pay securely on Cashfree. Return here to check your payment.' : 'Cashfree sandbox · Use test payment details only. No money will be charged.'}</p>
        ${live ? '<a class="success-track payment-signin" href="/account/" hidden>Sign in to continue</a>' : ''}
        <a class="success-track cashfree-link" target="_blank" rel="noopener noreferrer" hidden>Open Cashfree ${icon('arrow')}</a>
        <button type="button" class="success-track">${live ? 'Continue to Cashfree' : 'Create test link'} ${icon('arrow')}</button>` : `
        <p class="payment-demo">Demo payment. No money will be charged and no payment details are needed.</p>
        <button type="button" class="success-track" data-action="confirm-payment">Confirm demo payment ${icon('arrow')}</button>`}
      </section>
      <button type="button" class="payment-change" data-action="payment-back">Change payment method</button>
    </div>
  </main>`;
}
