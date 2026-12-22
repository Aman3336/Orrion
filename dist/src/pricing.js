export const promoCode = 'ORION10';
export const isPromoCode = code => code === promoCode || code === 'ORRION10';

export function cartTotals(items, find, promo) {
  const subtotal = items.reduce((sum,item) => sum + find(item.id).price * item.quantity, 0);
  const savings = isPromoCode(promo) ? Math.round(subtotal / 10) : 0;
  const shipping = subtotal && subtotal <= 999 ? 49 : 0;
  return {subtotal, savings, shipping, total:subtotal - savings + shipping};
}

export function checkoutPricing(items, find, promo, delivery) {
  const base = cartTotals(items,find,promo);
  const shipping = delivery === 'express' && items.length ? 99 : base.shipping;
  return {...base,shipping,total:base.subtotal - base.savings + shipping};
}
