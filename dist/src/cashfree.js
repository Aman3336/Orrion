import { live } from './payment-mode.js';
import { getShopClient } from './shop-data.js';
// Store only cart details and the attempt ID. The server owns the payment record.
const storageKey = live ? 'orrion-live-payment-v1' : 'orrion-payment-attempt-v1';
const errors = {
  signin:'Sign in before paying for your order.',
  changed:'This checkout has changed. Review your order before paying.',
  limit:'Too many attempts. Check your orders before trying again in 10 minutes.',
  disabled:'Online payments are temporarily unavailable.',
  missing_keys:'Cashfree test credentials are missing in Preview.',
  test_keys_required:'This preview requires Cashfree test credentials.',
  credentials:'Cashfree declined the test credentials. Check the sandbox settings.',
  cart:'The items or price changed. Please review your cart.',
  mismatch:'The payment details do not match this order.',
  unverified:'We could not verify the full payment. No order was confirmed.',
  unavailable:'Cashfree is unavailable. Retry to check the same payment.',
};

export function pendingAttempt() {
  try { return JSON.parse(sessionStorage.getItem(storageKey)); }
  catch { return null; }
}

export function mountPayment(card, details, onPaid, address) {
  const message = card.querySelector('[role="status"]');
  const action = card.querySelector('button');
  const link = card.querySelector('.cashfree-link');
  const signin = card.querySelector('.payment-signin');
  const signature = JSON.stringify(details);
  const saved = pendingAttempt();
  let attempt = saved?.signature === signature ? saved : null;
  let timer, busy = false;
  const lifetime = new AbortController();

  function forget() {
    if (pendingAttempt()?.id === attempt.id) sessionStorage.removeItem(storageKey);
    attempt = null;
    link.hidden = true;
    link.removeAttribute('href');
  }
  function saveAttempt() {
    try { sessionStorage.setItem(storageKey,JSON.stringify(attempt)); }
    catch { /* Keep the in-memory attempt on storage-restricted browsers. */ }
  }
  async function check() {
    if (busy || !card.isConnected || lifetime.signal.aborted) return;
    clearTimeout(timer);
    busy = action.disabled = true;
    if (!attempt) {
      attempt = {signature, id:crypto.randomUUID(), created:false, details};
      saveAttempt();
    }
    const mode = attempt.created ? 'status' : 'create';
    if (mode === 'create') message.textContent = live ? 'Preparing your secure payment…' : 'Preparing your Cashfree test payment…';
    action.textContent = mode === 'create' ? 'Preparing…' : 'Checking…';
    try {
      const headers = {'Content-Type':'application/json'};
      if (live) {
        const client=await getShopClient();
        const session=(await client?.auth.getSession())?.data?.session;
        if (!session || session.user.is_anonymous) {
          message.textContent=errors.signin;
          signin.hidden=false;
          action.hidden=true;
          link.hidden=true;
          return;
        }
        headers.Authorization='Bearer '+session.access_token;
      }
      const request={attempt:attempt.id,action:mode};
      if (!live || mode==='create') Object.assign(request,details);
      if (live && mode==='create') request.address=address;
      const response = await fetch(live ? '/api/checkout/' : '/api/cashfree/', {
        method:'POST', headers,
        body:JSON.stringify(request),
        signal:lifetime.signal, cache:'no-store'
      });
      const data = await response.json();
      if (!card.isConnected || lifetime.signal.aborted) return;
      if (live && response.status===401) {
        message.textContent=errors.signin;
        signin.hidden=false;
        link.hidden=action.hidden=true;
        return;
      }
      if (!response.ok) {
        message.textContent = errors[data.error] || errors.unavailable;
        if (['missing_keys','test_keys_required','credentials','cart','changed','missing','limit'].includes(data.error)) forget();
        return;
      }
      if (data.status === 'paid' && (live ? data.order?.payment==='cashfree' && data.order.status : data.order?.sandbox) && data.order.total === details.total) {
        forget();
        onPaid(data.order);
        return;
      }
      if (data.status === 'closed') {
        forget();
        message.textContent = 'The link expired or was cancelled. You can create a new link.';
        return;
      }
      if (data.status !== 'pending' || new URL(data.url).origin !== (live ? 'https://payments.cashfree.com' : 'https://payments-test.cashfree.com'))
        throw Error('Unexpected provider response');
      attempt.created = true;
      saveAttempt();
      link.href = data.url;
      link.hidden = false;
      message.textContent = live ? 'Open Cashfree to pay. If you already paid, check payment before trying again.' : 'Awaiting test payment. Open Cashfree in a new tab, then return here to verify.';
      timer = setTimeout(resume,10000);
    } catch {
      if (!lifetime.signal.aborted) message.textContent = errors.unavailable;
    } finally {
      busy = action.disabled = false;
      action.textContent = attempt?.created ? 'Check payment' : live ? 'Continue to Cashfree' : 'Create test link';
    }
  }
  function resume() {
    if (!document.hidden && attempt?.created) void check();
  }
  action.addEventListener('click',check,{signal:lifetime.signal});
  window.addEventListener('focus',resume,{signal:lifetime.signal});
  document.addEventListener('visibilitychange',resume,{signal:lifetime.signal});
  if (attempt && (!live || attempt.created)) void check();
  return () => { clearTimeout(timer); lifetime.abort(); };
}
