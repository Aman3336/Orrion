const mobile = matchMedia('(max-width:800px)');
const menu = document.querySelector('aside');
const toggle = menu.querySelector('button');
const links = Array.from(menu.querySelectorAll('a'));
const sections = links.map(link => document.querySelector(link.hash));
const close = () => toggle.setAttribute('aria-expanded','false');
function setLayout() {
  toggle.hidden = !mobile.matches;
  close();
}
setLayout();
mobile.addEventListener('change',setLayout);
toggle.addEventListener('click',() => {
  const opening = toggle.getAttribute('aria-expanded') !== 'true';
  toggle.setAttribute('aria-expanded',String(opening));
  if (opening && document.getElementById('contents').getBoundingClientRect().bottom > innerHeight) {
    window.scrollBy({top:menu.getBoundingClientRect().top,behavior:'instant'});
  }
});
document.addEventListener('click',event => {
  if (!menu.contains(event.target) || event.target.closest('a')) close();
});
document.addEventListener('focusin',event => {
  if (!menu.contains(event.target)) close();
});
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
    close();
    toggle.focus();
  }
});

// Highlight the section nearest the reading line, also on deep links.
let current = -1;
let pending = false;
function update() {
  pending = false;
  const line = Math.min(150,innerHeight * .3);
  let index = 0;
  for (let i = 1; i < sections.length; i++) {
    if (sections[i].getBoundingClientRect().top > line) break;
    index = i;
  }
  if (index === current) return;
  links[current]?.removeAttribute('aria-current');
  links[index].setAttribute('aria-current','location');
  current = index;
}
function schedule() {
  if (!pending) {
    pending = true;
    requestAnimationFrame(update);
  }
}
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',schedule);
window.addEventListener('pageshow',schedule);
document.fonts.ready.then(schedule);
