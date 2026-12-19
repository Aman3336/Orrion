const usher = (className) => `<g class="${className}" fill="#56352f" stroke="#56352f" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="0" cy="-38" r="6" stroke="none"/>
  <path d="M-7-30Q0-33 7-29L9-9Q0-4-9-9Z" stroke="none"/>
  <path d="m-5-10-4 19m14-19 4 19m-16-35-7 15" fill="none" stroke-width="5"/>
  <g class="welcome-arm"><path d="m5-26 12-1 5-12" fill="none" stroke-width="4"/><circle cx="22" cy="-40" r="2" stroke="none"/></g>
</g>`;

const leg = (className,x,y,front) => `<g transform="translate(${x} ${y})"><g class="horse-leg ${className}">
  <path d="${front ? 'M0 0Q-1 9 0 14' : 'M0 0Q5 4-2 15'}" stroke-width="5.8"/>
  <g class="horse-shin" transform="translate(${front ? '0 14' : '-2 15'})">
    <g class="horse-cannon">
      <path d="${front ? 'M0 0Q1 6 4 13' : 'M0 0Q-4 6 0 14'}" stroke-width="3.1"/>
      <path d="${front ? 'M4 13l4 1m-4 0h4' : 'M0 14l4 1m-4 0h4'}" stroke="#281f19" stroke-width="3.2"/>
    </g>
  </g>
</g></g>`;

const gate = `<svg class="gate-camera" viewBox="0 0 320 210" aria-hidden="true">
  <path d="M87 184 122 126h78l42 58" fill="#e5dbc2"/>
  <path d="M106 157V77a54 54 0 0 1 108 0v80" fill="#f7e7dd" stroke="#c9b47a" stroke-width="6"/>
  <g transform="translate(158 144)">${usher('gate-usher')}</g>
  <path d="M105 159V78a55 55 0 0 1 110 0v81" fill="none" stroke="#e7d6a4" stroke-width="4"/>
  <path class="gate-left" d="M109 157V80q0-35 51-50v127z" fill="#3f2e2b" stroke="#b79f66" stroke-width="2"/>
  <path class="gate-right" d="M211 157V80q0-35-51-50v127z" fill="#3f2e2b" stroke="#b79f66" stroke-width="2"/>
  <g class="gate-left gate-lines" fill="none" stroke="#a68f5a"><path d="M118 152V87q0-28 32-44v109zm7-35h21m-21 7h21"/><circle cx="149" cy="115" r="2"/></g>
  <g class="gate-right gate-lines" fill="none" stroke="#a68f5a"><path d="M202 152V87q0-28-32-44v109zm-7-35h-21m21 7h-21"/><circle cx="171" cy="115" r="2"/></g>
</svg>`;

const rider = `<svg class="ride-camera" viewBox="0 0 320 200" aria-hidden="true">
  <defs>
    <linearGradient id="gallop-coat" x2="0%" y2="100%"><stop stop-color="#996e4d"/><stop offset=".55" stop-color="#694631"/><stop offset="1" stop-color="#453427"/></linearGradient>
    <linearGradient id="gallop-jacket" x2="0%" y2="100%"><stop stop-color="#6b423b"/><stop offset="1" stop-color="#46332f"/></linearGradient>
  </defs>
  <path d="M0 144 Q160 124 320 143v57H0Z" fill="#bfa396" opacity=".42"/>
  <g transform="translate(160 140)">
    <g class="horse-travel">
      <ellipse cx="0" cy="5" rx="42" ry="4" fill="#4f3935" opacity=".25"/>
      <g class="horse-speed" fill="none" stroke="#fbf2ed" stroke-linecap="round"><path d="M-82-27h21m-33 6h26m-16 7h12"/><path d="M-108-18h8m9 8h10" opacity=".55"/></g>
      <g class="horse-gait" fill="none" stroke="#584031" stroke-linecap="round" stroke-linejoin="round">
        ${leg('rear far',-22,-20,false)}${leg('front far',20,-22,true)}
        <path class="horse-tail" d="M-31-30q-13 3-20 14-8 7-16 5m32-18q-16 2-25 9" stroke="#312820" stroke-width="3"/>
        <path d="M-33-23q-2-12 8-16 9-4 20 0l15 1q7 0 12-12l7-12 6-3 8 6 8 8-3 5-10-2-5-4q-1 15-7 25-5 9-13 10H-16q-15 0-17-6Z" fill="url(#gallop-coat)" stroke="#513a2c" stroke-width="1.2"/>
        <path d="M-31-27q12-12 25-4m7 9q15 2 23-8m8-21 3-9M-12-19q-8-4-11-11" stroke="#bc9470" opacity=".5" stroke-width=".9"/>
        <path d="m31-62 1-7 4 5m2 1 6-5-2 8" fill="#664832" stroke-width="1.2"/>
        <path d="M16-38q7-10 12-21l5-4m-12 18 5-11" stroke="#33291f" stroke-width="2.8"/>
        <path d="M42-56h.1m5 6h.2" stroke="#251f1c" stroke-width="1.7"/>
        <path d="M38-59l6 9 4 2m-13-7q-14 5-24 2" stroke="#382b22" stroke-width="1.2"/>
        <path d="M-12-39q11 5 26-2l-5 7h-17z" fill="#ba9a61" stroke="#5c4c32" stroke-width="1.1"/>
        <path d="M-11-35q9 3 19 0" stroke="#e1c283" stroke-width="1"/>
        ${leg('rear',-23,-22,false)}${leg('front',20,-22,true)}
      </g>
    </g>
    <g class="rider-travel">
      <g class="rider-bob" fill="#503a36" stroke="#503a36" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="4" cy="-73" r="4.4" fill="#bb8d6d" stroke="none"/>
        <path d="M0-73q0-7 6-6l4 5z" fill="#403930" stroke="none"/>
        <path d="m-5-53 4-14 6 1 2 13-7 8z" fill="url(#gallop-jacket)" stroke="none"/>
        <path d="m3-64 9 9 12-1m-25 8 13 7-1 9" fill="none" stroke-width="3.3"/>
        <path d="m2-47 6 4-2 10h6" stroke="#746b53" fill="none" stroke-width="1.1"/>
      </g>
    </g>
  </g>
  <g transform="translate(159 132)">${usher('rider-landing')}</g>
</svg>`;

export function beginWelcome(mode) {
  const go = () => location.assign('/?shop=1');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    go();
    return;
  }
  const joining = mode === 'signup';
  const scene = document.createElement('div');
  scene.className = `account-welcome ${joining ? 'is-riding' : 'is-gate'}`;
  scene.innerHTML = `${joining ? rider : gate}<div class="account-mist" aria-hidden="true"></div>
    <p role="status">${joining ? 'Welcome to ORRION' : 'Welcome back'}</p>`;
  document.querySelector('.account-page').inert = true;
  document.body.append(scene);
  const timer = window.setTimeout(go, joining ? 2650 : 1700);
  window.addEventListener('pagehide',()=>clearTimeout(timer),{once:true});
}
