// Pending attempts stay in this tab. Only the server can confirm a sandbox payment.
const storageKey = 'orrion-payment-attempt-v1';
const errors = {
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

export function mountPayment(card, details, onPaid) {
  const message = card.querySelector('[role="status"]');
  const action = card.querySelector('button');
  const link = card.querySelector('a');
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
    if (mode === 'create') message.textContent = 'Preparing your Cashfree test payment…';
    action.textContent = mode === 'create' ? 'Preparing…' : 'Checking…';
    try {
      const response = await fetch('/api/cashfree/', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...details,attempt:attempt.id,action:mode}),
        signal:lifetime.signal, cache:'no-store'
      });
      const data = await response.json();
      if (!card.isConnected || lifetime.signal.aborted) return;
      if (!response.ok) {
        message.textContent = errors[data.error] || errors.unavailable;
        if (['missing_keys','test_keys_required','credentials','cart'].includes(data.error)) forget();
        return;
      }
      if (data.status === 'paid' && data.order?.sandbox && data.order.total === details.total) {
        forget();
        onPaid(data.order);
        return;
      }
      if (data.status === 'closed') {
        forget();
        message.textContent = 'The link expired or was cancelled. Create a new test payment.';
        return;
      }
      if (data.status !== 'pending' || new URL(data.url).origin !== 'https://payments-test.cashfree.com')
        throw Error('Unexpected provider response');
      attempt.created = true;
      saveAttempt();
      link.href = data.url;
      link.hidden = false;
      message.textContent = 'Awaiting test payment. Open Cashfree in a new tab, then return here to verify.';
      timer = setTimeout(resume,10000);
    } catch {
      if (!lifetime.signal.aborted) message.textContent = errors.unavailable;
    } finally {
      busy = action.disabled = false;
      action.textContent = attempt?.created ? 'Check payment' : 'Create test link';
    }
  }
  function resume() {
    if (!document.hidden && attempt?.created) void check();
  }
  action.addEventListener('click',check,{signal:lifetime.signal});
  window.addEventListener('focus',resume,{signal:lifetime.signal});
  document.addEventListener('visibilitychange',resume,{signal:lifetime.signal});
  if (attempt) void check();
  return () => { clearTimeout(timer); lifetime.abort(); };
}
