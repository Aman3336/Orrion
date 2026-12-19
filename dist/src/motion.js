export const promoPerch = `<svg class="promo-perch" viewBox="0 0 74 38" aria-hidden="true">
  <g fill="none" stroke-linecap="round">
    <path d="M-4 39C6 32 17 26 24 22C37 16 46 17 57 12" stroke="#756343" stroke-width="2.9"/>
    <path d="M-4 38C6 31 17 25 24 21C37 15 46 16 57 12" stroke="#b6a17b" stroke-width=".8"/>
    <path d="M15 28Q11 25 7 17M22 23Q22 16 27 10M45 16Q50 21 56 19M52 14Q55 9 54 6" stroke="#8a7956" stroke-width="1.25"/>
  </g>
  <g fill="#b52b39">
    <path d="M9 21 3 20 4 17 0 14 4 15 3 9 7 13 10 8 10 14 14 12 12 17 14 19Z"/>
    <path d="M25 14 18 12 21 9 18 5 23 7 26 0 29 6 33 3 31 9 34 10Z"/>
    <path d="M53 19 56 13 59 16 64 13 62 18 68 20 62 22 63 25 58 23Z"/>
    <path d="M54 10 49 8 51 6 48 3 52 4 54 0 57 4 60 2 58 7Z" fill="#db7731"/>
  </g>
  <path d="M2 13l6 7M29 3l-4 10m29 6 7 .5" fill="none" stroke="#cba998" stroke-width=".55"/>
</svg>`;

export const promoBird = `<svg class="promo-flight" viewBox="0 0 76 60" aria-hidden="true">
  <defs>
    <linearGradient id="promo-plumage" x2="28%" y2="100%" gradientUnits="objectBoundingBox">
      <stop stop-color="#171e23"/>
      <stop offset=".42" stop-color="currentColor"/>
      <stop class="promo-plumage-light" offset="1" stop-color="#39464d"/>
    </linearGradient>
    <linearGradient id="promo-wing-shade" x2="27%" y2="100%" gradientUnits="objectBoundingBox">
      <stop stop-color="#64727a"/>
      <stop offset=".56" stop-color="currentColor"/>
      <stop offset="1" stop-color="#172129"/>
    </linearGradient>
  </defs>
  <g class="promo-feathers" fill="currentColor">
    <g class="promo-air-wings promo-far-wing" opacity=".8">
      <path d="M44 31C34 28 28 23 25 16c8 0 15 4 21 11l3 5Z" fill="url(#promo-wing-shade)"/>
      <g class="promo-far-tips">
        <path d="M29 20C20 17 10 9 7 5c7 1 17 7 24 13Z" fill="#25333c"/>
        <path d="M28 21C22 19 14 13 12 8c6 3 13 7 18 11Z" fill="#485861"/>
      </g>
    </g>
    <g class="promo-tail">
      <path d="M33 34C25 36 14 43 6 49c8-2 13-4 18-6-4 3-7 5-11 8 9-1 19-6 28-13Z" fill="#1b252c"/>
      <path d="M14 47c8-4 13-7 19-9m-8 7 11-7" fill="none" stroke="#667780" stroke-width=".6" opacity=".8"/>
    </g>
    <path class="promo-feet" d="M42 40l-.7 7.5q1.5 1 4.7.3m3-7-1 5.6q1.7.9 4.3.4" stroke="#7e6d4f" stroke-width="1.25" fill="none" stroke-linecap="round"/>
    <path d="M51 20C52 15 57 13 62 14c4 .8 6 3.3 7 5.8l6 2.3-6.3 1.6c-1.7 3.9-5.1 5-7 9.1-3 6.4-8.7 10.9-17.8 11-8.1 0-16-3.5-21.5-6.7 7.9-2.1 12.9-5.2 17.3-9.6 4.2-4.2 7-5.9 11.3-7.5Z" fill="url(#promo-plumage)"/>
    <path d="M68.7 19.8 75 22.1l-6.6 1.1-1.6-.5Z" fill="#293338"/>
    <path d="M66.8 24.4c-3.1 1.7-4.1 3.3-5.7 7.1-2.7 6.5-9.7 10.6-17.7 10 6.2-2 8.8-5.7 11.6-9.8 3.3-4.9 8.5-6.8 11.8-7.3Z" fill="#f8f6ef" opacity=".8"/>
    <path d="M60 17.8c1.5-.7 3.3-.4 4.6.7" fill="none" stroke="#7b8a92" stroke-width=".6" stroke-linecap="round" opacity=".85"/>
    <circle cx="63" cy="20.4" r="1.9" fill="#6e7377"/>
    <circle cx="63.1" cy="20.4" r="1.38" fill="#14191d"/>
    <circle cx="63.55" cy="19.92" r=".48" fill="#fff8e7"/>
    <g class="promo-folded-wing">
      <path d="M53 29c-1-4.3-7.4-5.2-12.4-2.2-5.9 3.4-10.1 7.4-17.4 11.3 10.1 1.6 22.2.2 28.6-6.2Z" fill="url(#promo-wing-shade)"/>
      <path d="M29 37c6-2.3 11.5-5 15.2-8M34 37c5.7-2 10.5-4.3 14-7m-8 6.2 9.7-4.5" fill="none" stroke="#73848b" stroke-width=".65" stroke-linecap="round" opacity=".72"/>
    </g>
    <g class="promo-air-wings promo-wing">
      <path d="M48 31C45 23 36 18 26 16c1.2 8 7.2 15 14.9 18.4 4.2 1.8 7.1-.3 7.1-3.4Z" fill="url(#promo-wing-shade)"/>
      <g class="promo-wing-tips">
        <path d="M34 20C25 16 16 8 6 4c2.3 6.6 8.9 14 20 20Z" fill="#18232b"/>
        <path d="M33 21C24 18 17 12 10 8c2.9 6.6 8.7 13.5 17 18Z" fill="#34464f"/>
        <path d="M34 23C26 20 20 16 14 12c3 5.8 7.2 11.6 15.4 16Z" fill="#4b5d68"/>
        <path d="M35 25c-7-3-12-6-16-9 1.9 4.5 6.3 10 12.5 13.5Z" fill="#687982"/>
      </g>
      <path d="M26 18c4.9 3.2 10.8 8 14 12m-10-9.6 9 6.6m-5.5-6 8.3 5.8" stroke="#bac4c6" stroke-width=".68" stroke-linecap="round" opacity=".72" fill="none"/>
    </g>
  </g>
</svg>`;

export const detailCartMotion = `<span class="detail-cart-stage" aria-hidden="true">
  <span class="detail-pack-cart">
    <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 9h4l5 15h14l4-12H9"/>
      <g class="detail-pack-boxes" fill="#dbc68c" stroke="#665534" stroke-width=".78">
        <g class="detail-pack-box"><rect x="12.5" y="13" width="7.5" height="8" rx=".8"/><path d="M16.2 13v2.3" stroke-width=".9"/></g>
        <g class="detail-pack-box"><rect x="21" y="10.5" width="7.2" height="10.5" rx=".8"/><path d="M24.6 10.5V14" stroke-width=".9"/></g>
      </g>
      <path d="M11.5 19h17l-1.5 5H13zM16 19l.8 5m3.4-5v5m3.4-5-.7 5"/>
      <g class="detail-pack-wheel"><circle cx="15" cy="28" r="2.2"/><path d="M14 28h2" stroke-width=".7"/></g>
      <g class="detail-pack-wheel"><circle cx="26" cy="28" r="2.2"/><path d="M25 28h2" stroke-width=".7"/></g>
    </svg>
  </span>
  <svg class="detail-pack-burst" viewBox="0 0 54 42" fill="none" stroke-linecap="round">
    <circle cx="27" cy="21" r="13" stroke="#b89381" stroke-width="1"/>
    <path d="M27 3v3m0 30v3M9 21h4m28 0h4M14 8l3 3m20 20 3 3M14 34l3-3m20-20 3-3" stroke="#c4a360" stroke-width="1.4"/>
  </svg>
  <svg class="detail-pack-confirm" viewBox="0 0 32 32" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="16" cy="16" r="14" fill="#613830"/>
    <circle cx="16" cy="16" r="11.5" stroke="#ecc8b0" stroke-width=".85"/>
    <path d="m10.25 16.1 3.8 3.55 7.75-7.8" stroke="#fcf6f2" stroke-width="2.5"/>
  </svg>
  <svg class="detail-pack-smoke" viewBox="0 0 48 38">
    <g fill="currentColor"><circle cx="17" cy="19" r="6"/><circle cx="22" cy="12" r="5"/><circle cx="29" cy="13" r="5"/><circle cx="32" cy="22" r="6"/><circle cx="23" cy="25" r="6"/></g>
    <path d="M9 18H4m11-8-3-4m26 13 6-1m-9-8 3-4m-6 24 3 4m-20-4-3 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  </svg>
</span>`;

export const pickupMotion = `<i class="action-motion pickup-motion" aria-hidden="true">
  <svg viewBox="0 0 146 50" fill="none">
    <path class="pickup-trails" d="M3 21h34M10 29h22M1 37h34" stroke="#edc4aa" stroke-width="1.8" stroke-linecap="round"/>
    <g fill="#e8cb92" stroke="#8c6f3e" stroke-width="1.2">
      <path class="pickup-parcel parcel-one" d="M51 13h12v13H51zM57 13v4"/>
      <path class="pickup-parcel parcel-two" d="M64 16h11v10H64zM69.5 16v3"/>
      <path class="pickup-parcel parcel-three" d="M76 11h11v15H76zM81 11v4"/>
    </g>
    <path d="M43 24h45l9-13h23l13 13 9 3v11H43z" fill="#f1dbcd" stroke="#a76a5f" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="m98 15-6 9h34l-9-9Z" fill="#5b3832"/>
    <path d="M109 15v21m-20-12v11M46 30h41m44 0h11" stroke="#a96d62" stroke-width="1.4"/>
    <path d="M41 36h102v4H41z" fill="#b89a8b"/>
    <path d="M135 28h7v4h-7z" fill="#fff9dc"/>
    <g fill="#463330" stroke="#f3e3d9" stroke-width="1.8">
      <circle cx="61" cy="39" r="7"/><circle cx="122" cy="39" r="7"/>
    </g>
    <g fill="none" stroke="#cab4a9" stroke-width="1.6">
      <path class="pickup-wheel" d="M61 35v8m-4-4h8"/><path class="pickup-wheel" d="M122 35v8m-4-4h8"/>
    </g>
  </svg>
</i>`;

export const terminalMotion = `<i class="action-motion terminal-motion" aria-hidden="true">
  <svg viewBox="0 0 110 50" fill="none">
    <g class="terminal-card">
      <rect x="59" y="17" width="32" height="20" rx="4" fill="#deb9a7" stroke="#88544b"/>
      <path d="M60 23h30" stroke="#945b51" stroke-width="3"/>
      <path d="M80 32h5" stroke="#71463e" stroke-width="2" stroke-linecap="round"/>
    </g>
    <g class="terminal-machine">
      <rect x="24" y="4" width="36" height="42" rx="7" fill="#f3e6de" stroke="#b59687"/>
      <rect x="30" y="10" width="24" height="15" rx="3" fill="#54342e"/>
      <path d="M32 32h3m5 0h3m5 0h3M32 38h3m5 0h3m5 0h3" stroke="#a96d62" stroke-width="2" stroke-linecap="round"/>
      <path class="terminal-tick" d="m36 17 4 4 8-8" stroke="#e0b29c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  </svg>
</i>`;
