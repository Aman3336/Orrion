import { revealRoute, stopRouteMotion } from './craft.js?v=motion-231';
import { watchAuthViewport } from './auth-viewport.js?v=1';
import { revealPageContent } from './page-motion.js';
import { applySiteContent, loadSiteContent } from './site-content.js';
import { beginWelcome } from './account-welcome.js?v=session-223';
import { orderListMarkup, profileIcon, profileMarkup, profileMenu, readProfileStore } from './account-dashboard.js?v=profile-233';
import { listCustomerOrders } from './shop-data.js';
import { avatarStyles, removeProfilePhoto, saveAvatarStyle, savedAvatarStyle, savedProfilePhoto, saveProfilePhoto, useAccountAvatar } from './account-photo.js?v=gallery';

const root = document.querySelector('#account-content');
const initialAccountShell = root.innerHTML;
const accountPage = root.closest('.account-page');
const route = new URL(location.href);
const redirectTo = new URL('/account/',location.origin).href;
const allowedModes = ['signin','signup','recovery'];
const accountMode = url => {
  const requested = url.searchParams.get('mode');
  return allowedModes.includes(requested) ? requested : 'signin';
};
let mode = accountMode(route);
let client, user, phoneToVerify;
let config = {};
let ready = false;
let connecting = false;
let busy = false;
let recovery = false;
let nonceRequired = false;
let feedback = '';
let feedbackIsError = false;
let identifier = '';
let profilePanel = '';
const addressFields = ['name','street','city','pin'];
const signupIntent = 'orrion-signup-pending';
const registration = {name:'', email:''};

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
})[char]);
const fieldIcons = {
  contact:'<path d="M4 6h16v12H4zM4 7l8 6 8-6"/>',
  address:'<path d="m3 10 9-7 9 7v10H3zm7 10v-6h4v6"/>',
  name:'<circle cx="12" cy="8" r="3.3"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/>',
  phone:'<path d="M7 3H4c-1 0-1 2-1 3 0 8 7 15 15 15 1 0 3 0 3-1v-3l-5-2-2 2c-3-1-6-4-7-7l2-2z"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.4"/>',
};
const fieldIcon = kind => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${fieldIcons[kind]}</svg>`;
const action = (label, name, enabled = true) =>
  `<button type="submit" class="primary account-submit" value="${name}" ${enabled ? '' : 'disabled'}>
    <span class="account-submit-label">${label} <span aria-hidden="true">→</span></span>
    <span class="account-submit-motion" aria-hidden="true">${name === 'signup' ? '<svg viewBox="0 0 42 28" aria-hidden="true"><path fill="currentColor" d="m30 10 4-5 1 3 5 4-3 3-5-1-4 7-9 1-3 5h-3l2-6-6-2-3 6H3l3-9 4-2 12 1 5-3z"/><circle cx="23" cy="5" r="2.4" fill="currentColor"/><path d="m18 14 4-6 5 3m-5 0 2 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>' : ''}</span>
  </button>`;
const input = (name,label,attributes,value = '',kind = 'contact') =>
  `<label class="account-field"><span>${label}</span><span class="account-field-control">${fieldIcon(kind)}
    <input name="${name}" ${attributes} placeholder="${label}" value="${escape(value)}" required>
  </span></label>`;
const emailField = (value = identifier, label = 'Email') => input('email',label,'type="email" autocomplete="email" maxlength="254"',value);
const mobileField = (value = '') => input('phone','Mobile number','type="tel" autocomplete="tel" maxlength="24"',value,'phone');
const passwordField = (label,autocomplete) => `<div class="account-password">
  ${input('password',label,`type="password" autocomplete="${autocomplete}" maxlength="128"${autocomplete === 'new-password' ? ' minlength="12"' : ''}`,'','lock')}
  <button type="button" data-password-toggle aria-label="Show password" aria-pressed="false">${fieldIcon('eye')}</button>
</div>`;
const form = (name, controls) => `<form method="post" data-account-form="${name}" class="account-form">${controls}</form>`;

// Sign-in keeps the reference's composition while native controls, icons and
// typography remain independent of the photorealistic artwork.
const signinBrand = `<div class="signin-reference-brand">
  <a class="signin-bird" href="/?shop=1" aria-label="ORRION — Back to shop"><img src="/assets/orrion-header-bird.svg" alt="">ORRION</a>
  <p class="maple-tagline">Viral finds • Trending gadgets &amp; gifts</p>
</div>`;
const cardHeading = joining => `<div class="maple-heading">
    <svg class="maple-arch" viewBox="0 0 92 178" fill="none" stroke-width="1.6" aria-hidden="true">
      <defs><linearGradient id="maple-gold-${joining ? 1 : 0}" x2="0" y2="1"><stop stop-color="#ef3611"/><stop offset=".58" stop-color="#f2a938"/><stop offset="1" stop-color="#f2a938" stop-opacity="0"/></linearGradient></defs>
      <path pathLength="1" stroke-dasharray="1" stroke="url(#maple-gold-${joining ? 1 : 0})" d="M2 177V81Q3 16 74 3V65M10 177V96Q10 26 88 24V65"/>
    </svg>
    <h1 class="signin-semantic-title">Sign <em>${joining ? 'Up' : 'In'}</em></h1>
    <p>${joining ? 'Create your account' : 'Access your account'}</p>
  </div>`;
const signinIcons = {
  key:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" aria-hidden="true"><path d="M21.5 7.5a5.5 5.5 0 0 1-7.3 5.2l-2.3 2.4H9.5v2.6H7v2.5L5 22H2v-4l9-9a5.5 5.5 0 1 1 10.5-1.5Z"/><circle cx="17" cy="6.7" r=".9"/></svg>',
  arrow:'<svg viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12h23M16 3l9 9-9 9"/></svg>',
  signup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="6" r="3.1"/><path d="M2 20v-1.2a7 7 0 0 1 14 0V20m4-11v8m-4-4h8"/></svg>',
  enter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5M3 12h13m-5-5 5 5-5 5"/></svg>',
};
function referenceAccess(joining) {
  const kind = joining ? 'signup' : 'signin';
  const nameField = joining ? `<label class="signin-reference-field">
      <span class="signin-visually-hidden">Full name</span>
      <span class="signin-field-icon">${fieldIcon('name')}</span>
      <input name="name" type="text" autocomplete="name" maxlength="80" placeholder="Full Name" value="${escape(registration.name)}" required>
    </label>` : '';
  return `<div class="maple-card" data-face="${kind}">
  ${cardHeading(joining)}
  <form method="post" data-account-form="${kind}" class="account-form signin-reference-form">
    <span class="signin-visually-hidden" data-credential-status role="status" aria-live="polite"></span>
    ${nameField}
    <label class="signin-reference-field signin-reference-email">
      <span class="signin-visually-hidden">Email address${!joining && config.phone ? ' or phone number' : ''}</span>
      <span class="signin-field-icon">${fieldIcon('contact')}</span>
      <input name="${joining ? 'email' : 'identifier'}" type="${joining ? 'email' : 'text'}" autocomplete="${joining ? 'email' : 'username'}" inputmode="${!joining && config.phone ? 'text' : 'email'}"
        autocapitalize="none" spellcheck="false" maxlength="254" placeholder="Email Address" value="${escape(joining ? registration.email : identifier)}" required>
    </label>
    <div class="signin-reference-password">
      <label class="signin-reference-field">
        <span class="signin-visually-hidden">Password</span>
        <span class="signin-field-icon">${fieldIcon('lock')}</span>
        <input name="password" type="password" autocomplete="${joining ? 'new-password' : 'current-password'}" ${joining ? 'minlength="12"' : ''} maxlength="128" placeholder="Password" required>
      </label>
      <button class="signin-reference-eye" type="button" data-password-toggle aria-label="Show password" aria-pressed="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.4"/><path class="signin-eye-slash" d="M3 3l18 18"/></svg>
      </button>
    </div>
    <div class="signin-reference-actions">
      <button type="submit" class="signin-reference-submit" aria-label="${joining ? 'Sign up' : 'Sign in'}" ${client && ready ? '' : 'disabled'}>
        <span class="signin-reference-submit-label">${joining ? 'Sign Up' : 'Sign In'}</span>${signinIcons.arrow}<span class="signin-reference-working" aria-hidden="true">${joining ? 'Signing up…' : 'Signing in…'}</span>
      </button>
    </div>
  </form>
  </div>
  <nav class="maple-links" data-face="${kind}" aria-label="Account options">
    ${joining ? `<span>Already have an account?</span>
      <a data-account-switch href="/account/">${signinIcons.enter}Sign in</a>` :
      `<a data-account-switch href="/account/?mode=recovery">${signinIcons.key}Forgot password</a>
      <a data-account-switch href="/account/?mode=signup">${signinIcons.signup}Sign up</a>`}
  </nav>
  ${client && config.google ? `<div class="signin-reference-provider">${form('google','<button class="account-google" type="submit">Continue with Google</button>')}</div>` : ''}`;
}

function accessForm() {
  const linked = Boolean(client);
  const joining = mode === 'signup';
  if (mode === 'recovery') return `<p class="account-lead">Enter your email to request a reset link.</p>
    ${form('reset', emailField(identifier.includes('@') ? identifier : '') + action('Send reset link','reset',linked))}
    <a class="account-text-link" href="/account/">Back to sign in</a>`;
  const fields = joining
    ? input('name','Full name','type="text" autocomplete="name" maxlength="80"',registration.name,'name')
      + emailField(registration.email,'Email address') + passwordField('Password','new-password')
    : input('identifier',config.phone ? 'Email / Number' : 'Email address','type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="254"',identifier)
      + passwordField('Password','current-password');
  const secondary = joining
    ? '<a class="account-text-link" data-account-switch href="/account/">Sign in</a>'
    : '<a class="account-text-link account-forgot" href="/account/?mode=recovery">Forgot password?</a>';
  const submit = action(joining ? 'Create account' : 'Sign in', joining ? 'signup' : 'signin', linked);
  return `${form(joining ? 'signup' : 'signin',fields + `<div class="account-actions">${submit}${secondary}</div>`)}
    ${linked && config.google ? `<div class="account-provider"><span>or continue with</span>
      ${form('google','<button class="account-google" type="submit">Continue with Google</button>')}</div>` : ''}
    ${joining ? '' : '<p class="account-switch">New to ORRION? <a data-account-switch href="/account/?mode=signup">Create an account</a></p>'}`;
}

function profileSettings() {
  return `<div class="account-identity">
      ${user.email ? `<div><span>Email${user.email_confirmed_at ? ' · verified' : ''}</span><strong>${escape(user.email)}</strong></div>` : ''}
      ${user.phone ? `<div><span>Mobile${user.phone_confirmed_at ? ' · verified' : ''}</span><strong>${escape(user.phone)}</strong></div>` : ''}
    </div>
    ${form('profile', input('displayName','Display name','type="text" autocomplete="name" maxlength="80"',user.user_metadata?.display_name ?? user.user_metadata?.full_name)
      + action('Save profile','profile'))}
    ${config.phone && !user.phone_confirmed_at ? `<details ${phoneToVerify ? 'open' : ''}><summary>Verify a mobile number</summary>
      ${phoneToVerify ? form('verify-mobile',
        '<p>Enter the code sent to ' + escape(phoneToVerify) + '.</p>'
        + input('code','Verification code','type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6"')
        + action('Verify number','verify-mobile'))
        : form('link-mobile',mobileField(user.user_metadata?.contact_phone ?? '') + action('Send code','link-mobile'))}
    </details>` : ''}`;
}

function profilePanelContent(name) {
  if (name === 'photo') {
    const hasPhoto = savedProfilePhoto(user.id) || (useAccountAvatar(user.id) && user.user_metadata?.avatar_url);
    const current = savedAvatarStyle(user.id);
    return `<p class="profile-photo-note">Your photo and illustration choice are saved on this device.</p>
      ${form('photo', '<label class="profile-photo-file">Choose from gallery<input type="file" name="photo" accept="image/*" required></label>')}
      ${hasPhoto ? form('remove-photo','<button class="profile-dialog-link" type="submit">Remove photo</button>') : ''}
      ${form('avatar-style', `<label class="profile-avatar-choice">Default illustration
        <select name="style">${avatarStyles.map(style => `<option value="${style}" ${style === current ? 'selected' : ''}>${{neutral:'Neutral',man:'Man',woman:'Woman'}[style]}</option>`).join('')}</select>
      </label>` + action('Save illustration','avatar-style'))}`;
  }
  if (name === 'settings') return profileSettings();
  if (name === 'password') return form('password', passwordField('New password','new-password')
    + (nonceRequired ? input('nonce','Verification code','type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="10"') : '')
    + action('Update password','password'));
  if (name === 'address') {
    const address = readProfileStore().deliveryAddress ?? {};
    return form('address', [
      input('name','Full name','autocomplete="name" maxlength="70"',address.name ?? user.user_metadata?.display_name,'name'),
      input('street','Street address','autocomplete="street-address" maxlength="140"',address.street,'address'),
      input('city','City / State','autocomplete="address-level2" maxlength="100"',address.city,'address'),
      input('pin','PIN code','autocomplete="postal-code" inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6"',address.pin,'address'),
    ].join('') + action('Save address','address'));
  }
  if (name === 'notifications') return '<p>Today’s Viral Picks are ready to explore.</p><a href="/?shop=1">Explore Viral Finds</a>';
  if (name === 'returns') return '<p>Find your order number, then read our <a href="/refund-and-replacement/">refund and replacement policy</a> and <a href="mailto:weorrion@proton.me?subject=Return">email ORRION</a>.</p><button class="profile-dialog-link" type="button" data-profile-panel="orders">View orders</button>';
  if (name === 'support') return '<p>For order questions or complaints, email <a href="mailto:weorrion@proton.me">weorrion@proton.me</a> with your order number.</p><button class="profile-dialog-link" type="button" data-profile-panel="track">Track an order</button>';
  return '<div class="profile-order-results" aria-live="polite"><p>Loading orders…</p></div>';
}

function openProfilePanel(name, trigger) {
  const title = {address:'Address',photo:'Profile photo'}[name] || profileMenu.find(([id]) => id === name)?.[1];
  const dialog = root.querySelector('.profile-dialog');
  if (!title || !dialog) return;
  profilePanel = name;
  dialog.innerHTML = `<header><h2 class="orrion-title" id="profile-dialog-title">${title}</h2>
    <button type="button" data-profile-close aria-label="Close">${profileIcon('close')}</button></header>
    ${profilePanelContent(name)}
    <p class="account-feedback${feedbackIsError ? ' is-error' : ''}" role="status">${escape(feedback)}</p>`;
  dialog.onclose = () => {
    if (!dialog.isConnected) return;
    profilePanel = '';
    (trigger?.isConnected ? trigger : document.querySelector(`[data-profile-panel="${name}"]`))?.focus({preventScroll:true});
  };
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector('[data-profile-close]').focus();
  if (name === 'orders' || name === 'track') {
    const orders = dialog.querySelector('.profile-order-results');
    void listCustomerOrders(client).then(rows => { orders.innerHTML = orderListMarkup(rows); })
      .catch(() => { orders.textContent = 'Orders couldn’t be loaded. Close this panel and try again.'; });
  }
}

let previousAccountMode;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let accessEffects = [];
let outgoingCard, outgoingLinks;
function stopAccessEntrance() {
  for (const effect of accessEffects) effect.cancel();
  accessEffects = [];
  outgoingCard?.remove();
  outgoingLinks?.remove();
  outgoingCard = outgoingLinks = undefined;
}

function revealAccessPage(previous) {
  if (reduceMotion.matches || !Element.prototype.animate) return;
  const card = root.querySelector('.maple-card');
  const links = root.querySelector('.maple-links');
  const play = (node,frames,timing) => {
    const effect = node.animate(frames,{fill:'backwards',...timing});
    accessEffects.push(effect);
    return effect;
  };
  let last;
  if (previous) {
    // Both sides pivot around the same axis. Keep the brand and scenery still.
    previous.inert = true;
    previous.setAttribute('aria-hidden','true');
    previous.classList.add('maple-outgoing');
    previous.querySelectorAll('input').forEach(input => {
      input.value = '';
      input.removeAttribute('value');
      input.removeAttribute('name');
    });
    previous.querySelector('form').removeAttribute('data-account-form');
    outgoingCard = previous;
    root.append(previous);
    const direction = card.dataset.face === 'signup' ? -1 : 1;
    const turn = {duration:560, easing:'cubic-bezier(.45,0,.22,1)',fill:'both'};
    const pose = (angle,lift) => ({
      transform:`perspective(1400px) translateY(${lift}%) rotateY(${angle*direction}deg) scale(${lift ? .96 : 1})`
    });
    play(previous,[pose(0,0),pose(90,-3),pose(180,0)],turn);
    play(card,[pose(-180,0),pose(-90,-3),pose(0,0)],turn);
    if (outgoingLinks) {
      root.append(outgoingLinks);
      play(outgoingLinks,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-6px)'}],
        {duration:165,easing:'ease-in',fill:'both'});
    }
    play(links,[{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],
      {duration:285,delay:215,easing:'ease-out'});
    last=play(card.querySelector('.maple-arch path'),
      [{strokeDashoffset:1},{strokeDashoffset:0}],
      {duration:340,delay:235,easing:'ease-out'});
  } else {
    last=play(card,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],
      {duration:290,easing:'cubic-bezier(.2,.72,.3,1)'});
  }
  last.onfinish = () => { if (accessEffects.includes(last)) stopAccessEntrance(); };
}
accountPage.addEventListener('pointerdown',stopAccessEntrance,{capture:true});
accountPage.addEventListener('focusin',event=>{
  if (event.target.matches('input, button, a')) stopAccessEntrance();
});
reduceMotion.addEventListener('change',stopAccessEntrance);

function render() {
  if (!ready) return;
  const pageMode = user ? 'profile' : mode;
  const dashboard = Boolean(user && !recovery);
  const title = {profile:'My account', signup:'Sign up', recovery:'Reset password', signin:'Sign in'}[pageMode];
  const page = root.closest('.account-page');
  const priorMode = previousAccountMode;
  const modeChanged = previousAccountMode !== pageMode;
  stopAccessEntrance();
  stopRouteMotion();
  const isAccessSwitch = modeChanged && ['signin','signup'].includes(priorMode) && ['signin','signup'].includes(pageMode);
  const previousCard = isAccessSwitch && !reduceMotion.matches && Element.prototype.animate
    ? root.querySelector('.maple-card') : null;
  if (previousCard) {
    outgoingLinks = root.querySelector('.maple-links');
    const top = outgoingLinks.offsetTop;
    outgoingLinks.inert = true;
    outgoingLinks.setAttribute('aria-hidden','true');
    Object.assign(outgoingLinks.style,{position:'absolute',inset:top+'px 0 auto',margin:0,pointerEvents:'none'});
  }
  previousAccountMode = pageMode;
  page.dataset.accountMode = pageMode;
  page.classList.remove('account-pending');
  page.classList.toggle('account-access', pageMode === 'signin' || pageMode === 'signup');
  page.classList.toggle('account-dashboard', dashboard);
  document.title = `${title} | ORRION`;
  if (dashboard) {
    page.querySelector('.profile-gear').innerHTML = profileIcon('gear');
    const signOut = form('signout','<button class="account-signout" type="submit"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H5v16h6m3-12 4 4-4 4m-5-4h11"/></svg>Sign out</button>');
    root.innerHTML = `<h1 class="profile-page-title">${title}</h1>${profileMarkup(user,signOut)}
      <dialog class="profile-dialog" aria-labelledby="profile-dialog-title"></dialog>
      <p class="account-feedback${feedbackIsError ? ' is-error' : ''}" role="status">${profilePanel ? '' : escape(feedback)}</p>`;
    root.querySelector('.profile-avatar img')?.addEventListener('error', event => event.currentTarget.remove(), {once:true});
    if (profilePanel) openProfilePanel(profilePanel);
    applySiteContent('profile',page);
    if (modeChanged) revealRoute(root.querySelectorAll('h1,.profile-identity,.profile-option,.profile-address,.account-signout'),{direction:1});
    return;
  }
  if (pageMode === 'signin' || pageMode === 'signup') {
    const joining = pageMode === 'signup';
    root.innerHTML = `${signinBrand}
      ${referenceAccess(joining)}
      <div class="signin-reference-notice">
        ${!ready ? '<p class="signin-loading" role="status">Loading account access…</p>' : client ? '' : '<p class="signin-reference-setup" role="status">Account sign-in is temporarily unavailable. Please try again later.</p>'}
        <p class="account-feedback${feedbackIsError ? ' is-error' : ''}" role="status">${escape(feedback)}</p>
      </div>`;
    if (modeChanged) revealAccessPage(previousCard);
    return;
  }
  root.innerHTML = `<h1 class="orrion-title">${title}</h1>
    ${!ready ? '<p role="status">Loading account access…</p>' : client ? '' : '<p class="account-setup" role="status">Account sign-in is awaiting connection to ORRION’s authentication provider.</p>'}
    ${ready ? (user ? '<h2 class="orrion-title">Choose a new password</h2>' + form('password', passwordField('New password','new-password') + action('Save password','password')) : accessForm()) : ''}
    <p class="account-feedback${feedbackIsError ? ' is-error' : ''}" role="status">${escape(feedback)}</p>`;
  applySiteContent(user ? 'profile' : mode, page);
  if (modeChanged) revealPageContent(root.querySelectorAll('h1'));
}

function setFeedback(message, error = false) {
  feedback = message;
  feedbackIsError = error;
}

function showCredentialRejection(form) {
  // Keep the live password input, rather than putting credentials into new HTML.
  const password = form.elements.namedItem('password');
  password.classList.add('is-invalid-password');
  password.setAttribute('aria-invalid', 'true');
  form.querySelector('[data-credential-status]').textContent = 'Sign-in failed. Check your email and password.';
  setFeedback('');
  const notice = root.querySelector('.signin-reference-notice .account-feedback');
  if (notice) { notice.textContent = ''; notice.classList.remove('is-error'); }
  form.classList.remove('is-working');
  root.querySelectorAll('button').forEach(button => { button.disabled = false; });
}

function resetPasswordFeedback(form) {
  const password = form.elements.namedItem('password');
  password?.classList.remove('is-invalid-password');
  password?.removeAttribute('aria-invalid');
  const status = form.querySelector('[data-credential-status]');
  if (status) status.textContent = '';
}

function switchAccountMode(next, href) {
  if (next === mode || busy) return;
  if (href) history.pushState(null,'',href);
  mode = next;
  setFeedback('');
  render();
  const heading = root.querySelector('h1');
  heading.tabIndex = -1;
  heading.focus({preventScroll:true});
  window.scrollTo({top:0, behavior:'instant'});

}

window.addEventListener('popstate', () => switchAccountMode(accountMode(new URL(location.href))));

const isPhone = value => /^\+[1-9]\d{7,14}$/.test(value);

function normalizedPhone(value) {
  const compact = value.trim().replace(/[\s()-]/g,'');
  return /^\d{10}$/.test(compact) ? '+91' + compact : compact;
}

async function perform(name, data) {
  const password = data.get('password');
  if (password && data.has('password')) data.delete('password');
  switch (name) {
    case 'signin': {
      identifier = String(data.get('identifier')).trim();
      if (identifier.includes('@')) return client.auth.signInWithPassword({email:identifier.toLowerCase(),password});
      if (!config.phone) throw new Error('invalid_email');
      const phone = normalizedPhone(identifier);
      if (!isPhone(phone)) throw new Error('invalid_phone');
      if (!config.phone) throw new Error('phone_unavailable');
      return client.auth.signInWithPassword({phone,password});
    }
    case 'signup': {
      registration.name = String(data.get('name')).trim();
      registration.email = String(data.get('email')).trim().toLowerCase();
      if (!registration.name) throw new Error('invalid_name');
      const response = await client.auth.signUp({
        email:registration.email, password,
        options:{emailRedirectTo:redirectTo, data:{display_name:registration.name}},
      });
      if (!response.error && !response.data.session) {
        try { sessionStorage.setItem(signupIntent,registration.email); } catch {}
        setFeedback('If this address can be registered, a confirmation link will arrive by email. Open it in this browser to finish signing up.');
      }
      return response;
    }
    case 'google':
      return client.auth.signInWithOAuth({provider:'google',options:{redirectTo}});
    case 'reset': {
      identifier = String(data.get('email')).trim().toLowerCase();
      const response = await client.auth.resetPasswordForEmail(identifier,{redirectTo});
      if (!response.error) setFeedback('If an account exists, you’ll receive a link. Open it in this browser to reset your password.');
      return response;
    }
    case 'profile': {
      const displayName = String(data.get('displayName')).trim();
      if (!displayName) throw new Error('invalid_name');
      const response = await client.auth.updateUser({data:{display_name:displayName}});
      if (!response.error) setFeedback('Profile updated.');
      return response;
    }
    case 'photo':
      await saveProfilePhoto(user.id,data.get('photo'));
      setFeedback('Profile photo saved.');
      return {};
    case 'remove-photo':
      removeProfilePhoto(user.id);
      setFeedback('Profile photo removed.');
      return {};
    case 'avatar-style':
      saveAvatarStyle(user.id,data.get('style'));
      setFeedback('Default illustration saved.');
      return {};
    case 'address': {
      const address = Object.fromEntries(addressFields.map(field => [field,String(data.get(field) ?? '').trim()]));
      if (Object.values(address).some(value => !value) || !/^[1-9][0-9]{5}$/.test(address.pin)) throw new Error('invalid_address');
      localStorage.setItem('orrion-shop-v1',JSON.stringify({...readProfileStore(),deliveryAddress:address}));
      setFeedback('Delivery address saved on this device.');
      return {};
    }
    case 'link-mobile': {
      if (!user || !config.phone) return {};
      const phone = normalizedPhone(String(data.get('phone')));
      if (!isPhone(phone)) throw new Error('invalid_phone');
      const response = await client.auth.updateUser({phone});
      if (!response.error) {
        if (response.data.user?.phone_confirmed_at) setFeedback('Mobile number updated.');
        else phoneToVerify = phone;
      }
      return response;
    }
    case 'verify-mobile': {
      if (!user || !config.phone || !phoneToVerify) return {};
      const response = await client.auth.verifyOtp({phone:phoneToVerify,token:String(data.get('code')),type:'phone_change'});
      if (!response.error) {
        phoneToVerify = undefined;
        setFeedback('Mobile number verified.');
      }
      return response;
    }
    case 'password': {
      const nonce = data.get('nonce');
      const response = await client.auth.updateUser({password,...(nonce ? {nonce:String(nonce)} : {})});
      if (response.error?.code === 'reauthentication_needed' && !nonceRequired) {
        const challenge = await client.auth.reauthenticate();
        if (challenge.error) return challenge;
        nonceRequired = true;
        setFeedback('A verification code was sent. Re-enter your new password and the code.');
        return {};
      }
      if (!response.error) {
        recovery = nonceRequired = false;
        setFeedback('Password updated.');
      }
      return response;
    }
    case 'signout': {
      const response = await client.auth.signOut({scope:'local'});
      if (!response.error) {
        user = phoneToVerify = undefined;
        profilePanel = '';
        identifier = '';
        mode = 'signin';
        history.replaceState(null,'','/account/');
        setFeedback('You’re signed out.');
      }
      return response;
    }
  }
}

// Supabase deliberately uses a generic credential rejection for both an
// incorrect password and an unknown email. Do not reveal account existence.
function isCredentialRejection(error) {
  return error?.code === 'invalid_credentials' ||
    (error?.status === 400 && /^invalid login credentials[.!]?$/i.test(error?.message ?? ''));
}

function errorMessage(error, name) {
  if (error.message === 'invalid_email') return 'Enter a valid email address.';
  if (error.message === 'invalid_phone') return 'Enter a mobile number with its country code, or a 10-digit Indian mobile number.';
  if (error.message === 'invalid_name') return 'Enter a display name.';
  if (error.message === 'invalid_address') return 'Complete all address fields and enter a valid PIN code.';
  if (error.message === 'invalid_photo') return 'Choose a photo your browser can open, such as JPG, PNG, or WebP, up to 25 MB.';
  if (error.status === 429) return 'Too many attempts. Wait a moment and try again.';
  if (error.message === 'phone_unavailable') return 'Please sign in with your email for now.';
  if (error.code === 'email_address_not_authorized') return 'Verification emails can’t reach this address yet. Please try again later.';
  if (name === 'signin') return config.phone ? 'Sign-in failed. Check your email or verified phone number and password.' : 'Sign-in failed. Check your email address and password.';
  if (error.code === 'weak_password' || error.code === 'same_password') return 'Use a different, stronger password.';
  return 'This request couldn’t be completed. Check your details and try again.';
}

document.querySelector('.account-page').addEventListener('click', event => {
  const profileButton = event.target.closest('[data-profile-panel]');
  if (profileButton && user) {
    if (!busy) {
      if (['orders','track'].includes(profileButton.dataset.profilePanel)) { location.assign('/orders/'); return; }
      setFeedback('');
      openProfilePanel(profileButton.dataset.profilePanel,profileButton);
      if (profileButton.dataset.profilePanel === 'photo') {
        const picker = root.querySelector('[name="photo"]');
        try { picker?.showPicker(); } catch { picker?.focus(); }
      }
    }
    return;
  }
  if (event.target.closest('[data-profile-close]')) {
    root.querySelector('.profile-dialog')?.close();
    return;
  }
  const modeLink = event.target.closest('[data-account-switch]');
  if (modeLink && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    if (!busy) {
      const destination = new URL(modeLink.href);
      switchAccountMode(accountMode(destination),destination.href);
    }
    return;
  }
  const toggle = event.target.closest('[data-password-toggle]');
  if (!toggle) return;
  const password = toggle.parentElement.querySelector('input');
  const showing = password.type === 'password';
  password.type = showing ? 'text' : 'password';
  toggle.setAttribute('aria-pressed',String(showing));
  toggle.setAttribute('aria-label',showing ? 'Hide password' : 'Show password');
});

root.addEventListener('input', event => {
  if (event.target.matches('[data-account-form="signin"] input[name="password"]')) resetPasswordFeedback(event.target.form);
});

root.addEventListener('change', event => {
  const picker = event.target;
  if (picker.matches('[data-account-form="photo"] input[type="file"]') && picker.files.length && !busy) {
    picker.form.requestSubmit();
  }
});

root.addEventListener('submit', async event => {
  const name = event.target.dataset.accountForm;
  if (!name) return;
  event.preventDefault();
  if (!client || busy || (name === 'google' && !config.google)) return;
  const data = new FormData(event.target);
  busy = true;
  let navigating = false;
  let credentialRejected = false;
  if (name === 'signin') resetPasswordFeedback(event.target);
  const welcome = name === 'signin' || name === 'signup';
  if (welcome) event.target.classList.add('is-working');
  root.querySelectorAll('button').forEach(button => { button.disabled = true; });
  setFeedback('');
  try {
    const response = await perform(name,data);
    if (response?.error) throw response.error;
    if (welcome && response?.data?.session) {
      navigating = true;
      if (name === 'signin' && route.searchParams.get('next') === 'admin') location.assign('/admin/');
      else beginWelcome(name);
    }
  } catch (error) {
    credentialRejected = name === 'signin' && isCredentialRejection(error);
    if (credentialRejected && event.target.isConnected) showCredentialRejection(event.target);
    else setFeedback(errorMessage(error,name),true);
  } finally {
    if (!navigating) {
      busy = false;
      if (credentialRejected && event.target.isConnected) return;
      render();
      if (nonceRequired) root.querySelector('[data-account-form="password"]')?.closest('details')?.setAttribute('open','');
      if (feedback) {
        const status = root.querySelector('.profile-dialog[open] .account-feedback, .account-panel > .account-feedback, .signin-reference-notice .account-feedback');
        status.tabIndex = -1;
        status.focus({preventScroll:true});
      } else root.querySelector('input')?.focus();
    }
  }
});

// Authentication must settle before switching from the neutral account
// shell to either signed-in profile or signed-out access. INITIAL_SESSION
// can arrive after initialize(), so read the SDK's resolved session too.
async function connect() {
  if (connecting) return;
  connecting = true;
  try {
    const response = await (window.__orrionAccountConfigRequest || fetch('/data/account-config.json',{cache:'no-store'}));
    if (!response?.ok) return;
    config = await response.json();
    if (!config.publishableKey?.startsWith('sb_publishable_') || new URL(config.url).protocol !== 'https:') return;
    const {createClient} = await import('../vendor/supabase-auth.js');
    client = createClient(config.url,config.publishableKey,{auth:{flowType:'pkce',storageKey:'orrion-auth'}});
    client.auth.onAuthStateChange((event,session) => {
      const priorUser = user?.id;
      const priorRecovery = recovery;
      user = session?.user;
      if (event === 'PASSWORD_RECOVERY') recovery = Boolean(user);
      if (event === 'SIGNED_OUT') recovery = nonceRequired = false;
      if (!busy && ready && (priorUser !== user?.id || priorRecovery !== recovery || event === 'USER_UPDATED')) render();
    });
    const {error:initializationError} = await client.auth.initialize();
    const {data:sessionData,error:sessionError} = await client.auth.getSession();
    user = sessionData?.session?.user;
    const error = initializationError || sessionError;
    if (!error && user && !recovery && route.searchParams.has('code')) {
      try {
        if (sessionStorage.getItem(signupIntent) === user.email) {
          sessionStorage.removeItem(signupIntent);
          beginWelcome('signup');
        }
      } catch {}
    }
    if (error || route.searchParams.has('error')) setFeedback('This sign-in or reset link couldn’t be completed. Start again from the same browser.',true);
  } catch {
    client = undefined;
    user = undefined;
  } finally {
    connecting = false;
    ready = true;
    render();
  }
}

// A browser can restore an account document from its back/forward cache.
// Retire the previous form before that snapshot is frozen and re-check
// the real session before displaying personal content again.
function parkAccount() {
  stopAccessEntrance();
  ready = false;
  busy = false;
  previousAccountMode = undefined;
  profilePanel = '';
  setFeedback('');
  accountPage.inert = false;
  document.querySelector('.account-welcome')?.remove();
  accountPage.dataset.accountMode = window.orrionPendingMode();
  accountPage.classList.remove('account-access','account-dashboard');
  accountPage.classList.add('account-pending');
  root.innerHTML = initialAccountShell;
}
window.addEventListener('pagehide',event=>{
  if (event.persisted && ready) parkAccount();
});
window.addEventListener('pageshow',async event=>{
  if (!event.persisted || ready || connecting) return;
  mode = accountMode(new URL(location.href));
  if (!client) {
    // The preloaded Response has already been consumed; fetch fresh config.
    window.__orrionAccountConfigRequest = undefined;
    await connect();
    return;
  }
  try {
    const {data,error} = await client.auth.getSession();
    user = error ? undefined : data?.session?.user;
    if (!user) recovery = false;
  } catch {
    user = undefined;
    recovery = false;
    setFeedback('Account access is temporarily unavailable. Please try again.',true);
  } finally {
    ready = true;
    render();
  }
});
watchAuthViewport(accountPage);
void connect();
void loadSiteContent().then(()=>applySiteContent(user ? 'profile' : mode, document.querySelector('.account-page')));
