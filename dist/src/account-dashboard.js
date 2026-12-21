import { icon } from './icons.js';
import { savedAvatarStyle, savedProfilePhoto, useAccountAvatar } from './account-photo.js';

const paths = {
  camera:'<path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
  orders:'<path d="m12 3 9 5v9l-9 5-9-5V8zm-9 5 9 5 9-5M12 13v9M7.5 5.5l9 5"/><path d="m16 15 2-1"/>',
  password:'<path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5l8-3Z"/><circle cx="12" cy="10" r="1.5" fill="currentColor"/><path d="M12 11.5v3.5"/>',
  returns:'<path d="M19 7V3H3v17l2-2 2 2 2-2 2 2M6 7h9m-9 4h6m-6 4h3m7-4-3 3 3 3m-3-3h6a3 3 0 0 1 0 6h-4"/>',
  settings:'<path d="M2 5h9m4 0h7M2 12h4m4 0h12M2 19h13m4 0h3"/><circle cx="13" cy="5" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="17" cy="19" r="2"/>',
  track:'<path d="M3 6h12v12H6m9-9h4l3 4v5h-3M1 10h6m-7 4h5"/><circle cx="8" cy="18" r="2" fill="#fff"/><circle cx="18" cy="18" r="2" fill="#fff"/>',
  support:'<path d="M5 3h14l3 3v11l-3 3H9l-5 3v-4l-2-2V6l3-3Zm2 10v-2a5 5 0 0 1 10 0v3l-2 2h-3"/><path d="M7 13v1m10-2v2" stroke-width="2.7"/>',
  gear:'<path d="m9 3 1-2h4l1 2 3 2 2 0 2 3-1 2v4l1 2-2 3h-2l-3 2-1 2h-4l-1-2-3-2H4l-2-3 1-2v-4L2 8l2-3h2l3-2Z"/><circle cx="12" cy="12" r="3"/>',
};

export const profileIcon = name => paths[name]
  ? `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`
  : icon(name);

export const profileMenu = [
  ['orders','Orders','orders'],
  ['wishlist','Wishlist','heart','/?shop=1#saved'],
  ['password','Change Password','password'],
  ['returns','Returns','returns'],
  ['settings','Account settings','settings'],
  ['notifications','Notifications','bell'],
  ['track','Track order','track'],
  ['support','Help & support','support'],
];

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
})[char]);

export function readProfileStore() {
  try {
    const data = JSON.parse(localStorage.getItem('orrion-shop-v1'));
    return data && typeof data === 'object' ? data : {};
  } catch { return {}; }
}

export const profileName = user => user.user_metadata?.display_name?.trim?.()
  || user.user_metadata?.full_name?.trim?.() || 'Your account';

function avatarIllustration(style) {
  const hair = {
    neutral:'M24 49V40c0-14 8-23 19-23s19 8 19 21v10l-5-7c-8 0-17-5-22-10l-8 11z',
    man:'M24 49V36c0-10 7-18 16-18h10l8-5c3 5 4 12 4 21v15l-6-10c-7 1-16-2-21-6l-8 9z',
    woman:'M18 70l3-32c1-15 10-23 22-23s21 9 22 23l4 32-16-4-2-12H35l-2 13z',
  }[style];
  return `<svg aria-hidden="true" viewBox="0 0 86 86">
    <path fill="#633d37" d="${hair}"/><path fill="#a88471" d="M7 86c2-15 12-22 27-24h18c15 2 25 9 27 24z"/>
    <path fill="#cb9f77" d="M35 54h16v12l-8 7-8-7z"/><path fill="#dfb58a" d="M27 36q11-1 16-11 5 10 16 11v12c0 9-7 16-16 16s-16-7-16-16z"/>
    <path fill="#633d37" d="M23 34q4-16 20-18 17 0 21 20-11 1-21-8-8 8-20 12z"/>
    <path fill="none" stroke="#52332d" stroke-width="1.5" stroke-linecap="round" d="M34 44h2m14 0h2m-13 9q4 3 8 0"/>
  </svg>`;
}

export function profileMarkup(user, signOut) {
  const name = profileName(user);
  const avatar = user.user_metadata?.avatar_url;
  const accountAvatar = useAccountAvatar(user.id) && typeof avatar === 'string' && /^https:\/\//i.test(avatar) ? avatar : '';
  const avatarUrl = savedProfilePhoto(user.id) || accountAvatar;
  const address = readProfileStore().deliveryAddress;
  const addressLine = value => typeof value === 'string' ? value.trim() : '';
  const locality = [addressLine(address?.city), addressLine(address?.pin)].filter(Boolean).join(' – ');
  const fullAddress = [addressLine(address?.name), addressLine(address?.street), locality].filter(Boolean);
  return `<div class="profile-identity">
    <div class="profile-avatar-wrap">
      <div class="profile-avatar" aria-hidden="true">
        ${avatarIllustration(savedAvatarStyle(user.id))}
        ${avatarUrl ? `<img src="${escape(avatarUrl)}" alt="" referrerpolicy="no-referrer">` : ''}
      </div>
      <button class="profile-photo-button" type="button" data-profile-panel="photo" aria-label="Change profile photo">${profileIcon('camera')}</button>
    </div>
    <div class="profile-person">
      <p class="profile-name">${escape(name)}</p>
      <p class="profile-contact">${escape(user.email || user.phone)}</p>
      <button class="profile-edit-shortcut" type="button" data-profile-panel="settings">${icon('edit')}<span>Edit profile</span></button>
    </div>
  </div>
  <div class="profile-tools">
    <img class="profile-branch" src="/assets/cart-tree.svg" alt="">
    <nav class="profile-menu" aria-label="Account options">
      ${profileMenu.map(([id,label,glyph,href]) => {
        const content = `<span class="profile-option-icon">${profileIcon(glyph)}</span><span class="profile-option-label">${label}</span>`;
        return href
          ? `<a class="profile-option" href="${href}">${content}</a>`
          : `<button class="profile-option" type="button" data-profile-panel="${id}">${content}</button>`;
      }).join('')}
    </nav>
  </div>
  <button class="profile-address" type="button" data-profile-panel="address" aria-label="Edit address" aria-describedby="profile-address-saved">
    <span class="profile-address-copy"><strong>Address ${icon('edit')}</strong><span class="profile-address-lines" id="profile-address-saved">${fullAddress.length
      ? fullAddress.map(line => `<span>${escape(line)}</span>`).join('') : 'Add a delivery address'}</span></span>
    <span class="profile-address-pin">${icon('pin')}</span>
  </button>
  ${signOut}`;
}

export function orderListMarkup(orders) {
  if (!orders.length) return '<p>No orders yet.</p>';
  const currency = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
  return `<ul class="profile-orders">${orders.map(order => `<li>
    <strong>Order ${escape(order.number)}</strong><span>${escape(order.status || 'Order placed')}</span>
    <small>${escape((order.items || []).map(item => `${item.quantity} × ${item.name}`).join(' · '))}</small>
    ${Number.isFinite(order.total) ? `<b>${currency.format(order.total)}</b>` : ''}
  </li>`).join('')}</ul>`;
}
