// Local development defaults to demo checkout.
export const sandbox = false;
// Select the same copy for statically rendered product pages during a live build.
export const live = typeof process !== 'undefined' &&
  process.env?.VERCEL_ENV === 'production' && process.env?.CASHFREE_ENV === 'production';
export const codOnly = live && process.env.CASHFREE_LINKS_ENABLED !== 'true';
