const cartMesh = (loaded = false) => `
  ${loaded ? '<path d="m9 6 4-2 5 2v6H9Z" fill="#c6aea2" stroke-width="1.1"/><path d="M9 6h9m-5-2v5" stroke="#682a25" stroke-width=".85"/>' : ''}
  <path d="M2 4h3l3 12h10l3-8H6"/>
  <path d="M7 12h12m-9-4 1 8m2-8v8m3-8-1 8" stroke-width=".85"/>
  <g class="cart-wheel"><circle cx="9" cy="20" r="1.6"/><path d="M8 20h2" stroke-width=".85"/></g>
  <g class="cart-wheel"><circle cx="18" cy="20" r="1.6"/><path d="M17 20h2" stroke-width=".85"/></g>`;

const paths = {
  notes:'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6m-6 4h6m-6 4h4"/>',
  star:'<path d="m12 3 2.7 5.7 6.3.9-4.5 4.5 1 6.3-5.5-3-5.5 3 1-6.3L3 9.6l6.3-.9z"/>',
  chat:'<path d="M20 11.5a8 8 0 0 1-8 8H5l1.5-3A8 8 0 1 1 20 11.5Z"/><path d="M9 11.5h6"/>',
  check:'<path d="m5 12 4 4 10-9"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  'cart-empty': cartMesh(),
  'cart-loaded': cartMesh(true),
  edit:'<path d="m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4"/>',
  pin:'<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M12 1a8 8 0 0 0-8 8c0 5.4 8 14 8 14s8-8.6 8-14a8 8 0 0 0-8-8zm0 11a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8z"/>',
  card:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-5 5h2"/>',
  bank:'<path d="M3 8l9-5 9 5H3zm1 13h16M6 11v7m4-7v7m4-7v7m4-7v7"/>',
  wallet:'<path d="M20 9V6a2 2 0 0 0-2-2L5 7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-3m-2 0a3 3 0 0 1 0-6h3v6z"/>',
  truck:'<path d="M3 5h12v12H3zm12 4h4l3 4v4h-7"/><circle cx="7" cy="18" r="2" fill="#fcf9f8"/><circle cx="18" cy="18" r="2" fill="#fcf9f8"/>',

  trash:'<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  scan:'<path d="M8 4H5a1 1 0 0 0-1 1v3m12-4h3a1 1 0 0 1 1 1v3m0 8v3a1 1 0 0 1-1 1h-3m-8 0H5a1 1 0 0 1-1-1v-3m3-4h10"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12c1 2 3 2 4 0"/>',
  cart:'<path d="M2 3h3l3 12h10l3-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>', back:'<path d="M20 12H5m6-6-6 6 6 6"/>',
  heart:'<path d="M20.8 5.9a5.4 5.4 0 0 0-8.8 1 5.4 5.4 0 0 0-8.8-1c-5 5 3.3 11 8.8 15 5.5-4 13.8-10 8.8-15Z"/>',
  play:'<path fill="currentColor" stroke="none" d="m8 5 12 7-12 7z"/>',
  home:'<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  tag:'<path d="M21 3v8L10 22l-8-8L13 3z"/><circle cx="16.5" cy="7.5" r="1.2"/>',
  deals:'<circle cx="12" cy="12" r="9"/><path d="m8 16 8-8m-7 1h.01m6 6h.01"/>',
  box:'<path d="m12 3 9 5v9l-9 5-9-5V8zm-9 5 9 5 9-5m-9 5v9M7.5 5.5l9 5"/>',
  user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 5 0 0 1 16 0v2"/>',
  share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-3m-6 7 6 3"/>',
  battery:'<rect x="7" y="5" width="10" height="16" rx="2"/><path d="M10 2h4m-2 7v7m-2-4h4"/>',
  shield:'<path d="M12 3l8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="M12 8v7m-3.5-3.5h7"/>',
  volume:'<path d="M4 10v4m4-7v10m4-14v18m4-14v10m4-7v4"/>',
  bulb:'<path d="M9 19h6m-5 3h4m2-6c0-2 3-3 3-7a7 7 0 0 0-14 0c0 4 3 5 3 7z"/>',
  spark:'<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  bag:'<path d="M5 7h14l2 14H3zm4 0V5a3 3 0 0 1 6 0v2"/>',
  fitness:'<path d="M3 8v8m4-11v14m10-14v14m4-11v8M7 12h10"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>'
};
export const icon = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">${paths[name]}</svg>`;
