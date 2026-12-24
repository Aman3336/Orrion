import { icon } from './icons.js';
import { button, money } from './views.js';

export const orderDisplayId = number => '#ORR' + number;

export function orderSuccessPage(order) {
  const test = order.sandbox === true;
  const cod = order.payment === 'cod';
  const paid = order.payment === 'cashfree';
  const itemCount = order.items.reduce((total, item) => total + item.quantity, 0);
  return `<main class="order-success">
    <div class="success-scene">
      <picture class="success-art">
        <source media="(min-width: 760px) and (min-aspect-ratio: 1/1)" srcset="./assets/order-confirmation.webp">
        <img src="./assets/order-confirmation-full.webp" alt="" fetchpriority="high">
      </picture>
      <span class="success-box-check" aria-hidden="true">
        <span class="success-check-ripple"></span>
        <svg viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="22"/>
          <path d="m13 24 7 7 15-15" pathLength="1"/>
        </svg>
      </span>
    </div>
    <section class="success-content">
      <a href="/?shop=1" class="success-brand" aria-label="ORRION home"><span class="orrion-lockup"></span></a>
      <span class="success-mark">${icon('check')} ${test ? (cod ? 'Test checkout' : 'Cashfree sandbox') : 'Order confirmed'}</span>
      <div class="success-heading">
        <h1 class="orrion-title" tabindex="-1">${test ? (cod ? 'Test order placed' : 'Test payment verified') : 'Order placed'}</h1>
        <p>${test ? 'No money was charged. This test order will not ship.' : cod ? 'Payment is due on delivery.' : paid ? 'Cashfree confirmed your payment.' : 'Your demo payment has been confirmed.'}</p>
      </div>
      <dl class="success-details">
        <div>${icon('bag')}<dt>Order ID</dt><dd>${orderDisplayId(order.number)}</dd>${button('copy','Copy order ID','copy-order',order.number)}</div>
        ${test ? '' : `<div>${icon('truck')}<dt>Estimated delivery</dt><dd><a href="/payment-and-delivery/" style="color:inherit">Delivery times</a></dd></div>`}
        <div>${icon('card')}<dt>Payment status</dt><dd>${test ? (cod ? 'Test COD · No payment due' : 'Test payment confirmed') : cod ? 'Pay on delivery' : paid ? 'Paid via Cashfree' : 'Demo payment confirmed'}</dd></div>
      </dl>
    </section>
    <footer class="success-footer">
      <div class="success-footer-inner">
        <div class="success-total">
          <span>${itemCount} ${itemCount === 1 ? 'item' : 'items'}</span>
          <div><small>Order total</small><strong>${money(order.total)}</strong></div>
        </div>
        <button type="button" class="success-track" data-action="track-order" data-value="${order.number}">${test ? 'View test order' : 'Track order'} ${icon('arrow')}</button>
        <button type="button" class="success-shop" data-action="tab" data-value="Home">Continue shopping</button>
      </div>
    </footer>
  </main>`;
}

export function animateOrderSuccess(page) {
  if (!window.gsap || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const check = page.querySelector('.success-box-check');
  const entrance = window.gsap.timeline({defaults:{ease:'power3.out',clearProps:'opacity,transform'}});
  entrance
    .from(page.querySelector('.success-art img'), {opacity:.72, duration:.65}, 0)
    .from(check.querySelector('svg'), {
      scale:.04, opacity:.16, duration:.52, ease:'back.out(1.45)',
    }, .1)
    .fromTo(check.querySelector('path'), {strokeDashoffset:1}, {
      strokeDashoffset:0, duration:.33, ease:'power2.inOut', clearProps:'strokeDashoffset',
    }, .36)
    .fromTo(check.querySelector('.success-check-ripple'), {scale:.84, opacity:.7}, {
      scale:1.55, opacity:0, duration:.57, ease:'power2.out',
    }, .61)
    .from(page.querySelector('.success-mark'), {scale:.88, y:10, opacity:0, duration:.42}, .08)
    .from(page.querySelector('.success-heading'), {opacity:0, y:14, duration:.47}, .16)
    .from(page.querySelector('.success-details'), {opacity:0, y:18, duration:.54}, .23)
    .from(page.querySelectorAll('.success-footer-inner > *'), {opacity:0, y:12, stagger:.055, duration:.48}, .32);
}
