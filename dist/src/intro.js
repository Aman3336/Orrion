// The opening lives outside #app, so catalogue renders never replace it.
// The initial stroke draws as one vector. Its expansion uses four
// synchronized compositor edges at a constant one-pixel stroke.
const root = document.documentElement;
let stage, controller;
export const openingActive = () => root.classList.contains('orrion-opening-active');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
const EASE = 'cubic-bezier(.45,0,.25,1)';
const EXPAND = 'cubic-bezier(.42,0,.66,1)';
const birdRatio = 283/252;
const wordRatio = 718/99;
const position = (x,y,scale=1) => `translate3d(${x}px,${y}px,0) scale(${scale})`;
// Identical path commands at each point let the browser interpolate the
// complete connected outline. A zero-length final segment leaves it open.
const pathData = ({left,top,right,bottom,leftEnd=bottom}) =>
  `M${left} ${top} H${right} V${bottom} H${left} V${leftEnd}`;
const cssPath = shape => `path("${pathData(shape)}")`;
const mixShape = (a,b,t) => Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+(b[k]-a[k])*t]));
function easeProgress(easing,t) {
  if(easing==='linear'||t<=0||t>=1)return Math.max(0,Math.min(1,t));
  const [x1,y1,x2,y2]=easing.match(/-?(?:\d*\.)?\d+/g).map(Number);
  const coord=(a,b,k)=>3*(1-k)**2*k*a+3*(1-k)*k*k*b+k**3;
  let lo=0,hi=1;
  for(let i=0;i<14;i++){const k=(lo+hi)/2; if(coord(x1,x2,k)<t)lo=k;else hi=k;}
  return t<=0?0:t>=1?1:coord(y1,y2,(lo+hi)/2);
}

// Width and height converge in viewport-normalized space, then expand
// together at the exact screen aspect ratio. A smootherstep curve has
// zero slope and acceleration at its ends, avoiding a kink during morph.
// Sample once, then let the browser interpolate the one connected path.
export function expansionStops(closed,width,height,duration) {
  const startX=(closed.right-closed.left)/width;
  const startY=(closed.bottom-closed.top)/height;
  const endScale=1.045;
  const morphEnd=.72;
  const steps=24;
  return Array.from({length:steps+1},(_,i)=>{
    const t=i/steps;
    const q=Math.min(1,t/morphEnd);
    const blend=q*q*q*(10+q*(-15+6*q));
    // Gentle acceleration from the closed frame, then a continuous
    // outward glide. The border is still inside the viewport at 85%.
    const growth=t*t*(2-t);
    const scaleX=startX+(endScale-startX)*growth;
    const scaleY=scaleX+(startY-startX)*(1-blend);
    const left=(width-width*scaleX)/2, top=(height-height*scaleY)/2;
    const shape=i===0?closed:{left,top,right:width-left,bottom:height-top,leftEnd:top};
    return {at:duration*t,shape,easing:'linear'};
  });
}

function headerDestination() {
  const logo = document.querySelector('#app .home-page .site-header .orrion-lockup');
  if (!logo || !logo.getBoundingClientRect().width) return null;
  const box = logo.getBoundingClientRect();
  const bird = getComputedStyle(logo,'::before');
  const word = getComputedStyle(logo,'::after');
  const bw = parseFloat(bird.width), ww = parseFloat(word.width);
  if (!(bw > 0 && ww > 0)) return null;
  return {
    bird:{x:box.left,y:box.top+(box.height-bw/birdRatio)/2-1,width:bw},
    word:{x:box.right-ww,y:box.top+(box.height-ww/wordRatio)/2,width:ww},
    color:getComputedStyle(logo).color,
  };
}

function makeController(element) {
  const app = document.getElementById('app');
  const veil = element.querySelector('.opening-veil');
  const bird = element.querySelector('.opening-bird');
  const clip = element.querySelector('.opening-word-window');
  const word = element.querySelector('.opening-word');
  const frame = element.querySelector('.opening-frame');
  const outline = element.querySelector('.opening-outline');
  const nativePathMotion = typeof CSS !== 'undefined' && CSS.supports('d','path("M0 0 H1 V1 H0 V0")');
  const skip = element.querySelector('.opening-skip');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const animations = new Set();
  const events = new AbortController();
  let expansionLayer;
  let ended = false, fast = preference.matches, ready = false, releasing = false;
  let acceptReady;
  const readiness = new Promise(resolve => { acceptReady = resolve; });
  let width = element.clientWidth, height = element.clientHeight;
  const supported = typeof bird.animate === 'function';

  function motion(target, keyframes, duration, easing=EASE, delay=0) {
    if (ended || !supported) return Promise.resolve();
    const {offset: _offset, easing: _ease, ...last} = keyframes.at(-1);
    Object.assign(target.style,last);
    const animation = target.animate(keyframes,{duration,easing,delay,fill:'both'});
    animations.add(animation);
    return animation.finished.catch(()=>{}).finally(()=>{
      animations.delete(animation);
      animation.cancel();
    });
  }
  function frameShape(shape) {
    outline.setAttribute('d',pathData(shape));
    if (nativePathMotion) outline.style.d=cssPath(shape);
  }
  function frameSequence(stops,duration,delay=0,timelineEase='linear') {
    if (ended || fast) return Promise.resolve();
    // Interpolate the complete path from one shared browser timeline.
    // Each stage has its own ease, but no JS callback between stages can
    // introduce an accidental pause or jump. Older engines use rAF.
    if (nativePathMotion && supported) {
      const keys=stops.map(({shape,at,easing=EASE})=>({d:cssPath(shape),offset:at/duration,easing}));
      return motion(outline,keys,duration,timelineEase,delay);
    }
    const start=performance.now()+delay;
    return new Promise(resolve=>{
      const tick = now=>{
        if(ended||fast||releasing){resolve();return;}
        const raw=Math.max(0,Math.min(duration,now-start));
        const elapsed=easeProgress(timelineEase,raw/duration)*duration;
        let index=stops.findIndex((stop,i)=>i>0&&elapsed<=stop.at);
        if(index<1)index=stops.length-1;
        const a=stops[index-1],b=stops[index];
        frameShape(mixShape(a.shape,b.shape,easeProgress(a.easing??EASE,(elapsed-a.at)/(b.at-a.at))));
        if(raw<duration)requestAnimationFrame(tick);else resolve();
      };
      requestAnimationFrame(tick);
    });
  }
  function expandFrame(stops,duration) {
    expansionLayer = document.createElement('div');
    expansionLayer.className = 'opening-expansion';
    expansionLayer.setAttribute('aria-hidden','true');
    expansionLayer.innerHTML = '<i></i><i></i><i></i><i></i>';
    frame.after(expansionLayer);
    const transformFor = (shape,index) => index < 2
      ? `translate3d(0,${(index === 0 ? shape.top : shape.bottom)-height/2-.5}px,0) scaleX(${(shape.right-shape.left+1)/width})`
      : `translate3d(${(index === 2 ? shape.left : shape.right)-width/2-.5}px,0,0) scaleY(${(shape.bottom-shape.top+1)/height})`;
    // All four edges share identical offsets; the half-pixel overlaps
    // keep the corners joined without animating width, height, or SVG d.
    const flights = [...expansionLayer.children].map((edge,index) =>
      motion(edge,stops.map(({shape,at}) => ({
        transform: transformFor(shape,index), offset: at/duration
      })),duration,'linear'));
    frame.style.opacity='0';
    return Promise.all(flights);
  }
  function stopAnimations() {
    for (const animation of animations) animation.cancel();
    animations.clear();
  }
  function finish() {
    if (ended) return;
    ended = true;
    clearTimeout(window.__orrionOpeningFailsafe);
    stopAnimations();
    events.abort();
    // Reveal the original header and remove the duplicate in the same
    // rendering turn; the two marks have identical proportions at landing.
    root.classList.remove('orrion-opening-active');
    app?.removeAttribute('inert');
    element.remove();
    document.dispatchEvent(new Event('orrion-opening-end'));
  }
  async function quickReveal() {
    if (ended || releasing || !ready) return;
    releasing = true;
    // A tap retains the earlier instant-enter behaviour, once the shop is ready.
    const opacity = getComputedStyle(veil).opacity;
    // Freeze the brand/frame at their current positions before cancelling.
    for (const part of [bird,clip,word,frame,...(expansionLayer?.children ?? [])]) {
      const css = getComputedStyle(part);
      part.style.transform = css.transform;
      part.style.opacity = css.opacity;
      part.style.color = css.color;
    }
    outline.style.stroke=getComputedStyle(outline).stroke;
    if (nativePathMotion) {
      const d=getComputedStyle(outline).d;
      if(d&&d!=='none') outline.style.d=d;
    }
    stopAnimations();
    if (preference.matches || !supported) { finish(); return; }
    await Promise.all([
      motion(veil,[{opacity},{opacity:'0'}],200,'ease-out'),
      ...[bird,clip,frame,...(expansionLayer?.children ?? [])].map(part=>motion(part,[{opacity:getComputedStyle(part).opacity},{opacity:'0'}],190,'ease-out')),
    ]);
    finish();
  }
  function requestSkip() {
    if (ended) return;
    fast = true;
    if (ready) void quickReveal();
  }
  skip.addEventListener('click',requestSkip,{signal:events.signal});
  preference.addEventListener?.('change',()=>{if(preference.matches) requestSkip();},{signal:events.signal});
  // Orientation changes should never leave the user stuck with stale geometry.
  window.addEventListener('resize',()=>{
    if (Math.abs(element.clientWidth-width)>20 || Math.abs(element.clientHeight-height)>100) requestSkip();
  },{signal:events.signal});
  document.addEventListener('orrion-opening-end',()=>{
    if (!ended) { ended=true; stopAnimations(); events.abort(); }
  },{signal:events.signal});
  app?.setAttribute('inert','');
  window.scrollTo(0,0);

  async function play() {
    if (!supported || preference.matches) {
      await readiness; finish(); return;
    }
    width=element.clientWidth; height=element.clientHeight;
    const cx=width/2, cy=height/2;
    // Tiny, tight lockup: 25% of the phone width, capped on desktops.
    // Size the height to the bird rather than using a tall empty 16:9 box.
    const fw=Math.min(width*.25,108);
    const bw=fw*.19, ww=fw*.62, gap=fw*.05;
    const bh=bw/birdRatio, wh=ww/wordRatio;
    const fh=bh+Math.max(7,fw*.085);
    const groupWidth=bw+gap+ww;
    const bx=cx-groupWidth/2, by=cy-bh/2;
    const wx=bx+bw+gap, wy=cy-wh/2;
    const closed={left:cx-fw/2,top:cy-fh/2,right:cx+fw/2,bottom:cy+fh/2,leftEnd:cy-fh/2};
    const open={...closed,left:bx+bw+gap*.35,leftEnd:closed.bottom};
    const revealStart={...open,right:open.left+.01};
    const extended={...closed,leftEnd:closed.bottom};
    const birdStart=position(cx-bw/2,by);
    const birdLeft=position(bx,by);
    const wordAt=position(wx,wy);

    Object.assign(bird.style,{left:'0px',top:'0px',width:bw+'px',height:bh+'px',transform:birdStart});
    Object.assign(clip.style,{width:ww+'px',height:wh+'px',transform:wordAt});
    frameShape(revealStart);
    // Start every reveal motion on the same clock. Browser-scheduled
    // delays ensure the bird appears alone, slides, then title/frame
    // unfold, even if the shop has work to do on the main thread.
    const hold=300, slide=680, titleStart=hold+slide;
    const revealTime=1050, extendTime=480, closeTime=420, closedHold=150;
    const extendAt=revealTime+extendTime;
    const closeAt=extendAt+closeTime, revealEnd=closeAt+closedHold;
    await Promise.all([
      motion(bird,[{transform:birdStart},{transform:birdLeft}],slide,EASE,hold),
      motion(clip,[{opacity:'0'},{opacity:'1'}],1,'linear',titleStart),
      motion(word,[{transform:'translate3d(-100%,0,0)'},{transform:'translate3d(0,0,0)'}],revealTime,EASE,titleStart),
      motion(frame,[{opacity:'0'},{opacity:'1'}],330,'ease-out',titleStart),
      // Title and the three-sided outline extend together. At full width
      // the left side is still absent. Only then draw the final left edge.
      frameSequence([
        {at:0,shape:revealStart},
        {at:revealTime,shape:open},
        {at:extendAt,shape:extended},
        {at:closeAt,shape:closed},
        {at:revealEnd,shape:closed},
      ],revealEnd,titleStart),
    ]);
    await readiness;
    if (ended || fast) { if(!ended) void quickReveal(); return; }
    await nextFrame();
    if (ended || fast) { if(!ended) void quickReveal(); return; }
    window.scrollTo(0,0);
    const dest = headerDestination();
    if (!dest) { void quickReveal(); return; }

    // One continuous, constant-weight stroke first reshapes fluidly
    // into the screen ratio, then crosses all four viewport edges
    // together. Keep the faster expansion and header glide synchronized.
    const duration=560;
    const revealAt=Math.round(duration*.85);
    const expansion=expansionStops(closed,width,height,duration);
    const handoff = [
      motion(bird,[{transform:birdLeft,color:'#dfbe80'},
        {transform:position(dest.bird.x,dest.bird.y,dest.bird.width/bw),color:dest.color}],duration,EXPAND),
      motion(clip,[{transform:wordAt,color:'#dfbe80'},
        {transform:position(dest.word.x,dest.word.y,dest.word.width/ww),color:dest.color}],duration,EXPAND),
      expandFrame(expansion,duration),
      // Keep the homepage completely concealed for the first 85% of
      // the expansion timeline; complete the handoff at its endpoint.
      motion(veil,[{opacity:'1'},{opacity:'0'}],duration-revealAt,'cubic-bezier(.3,0,.45,1)',revealAt),
    ];
    await Promise.all(handoff);
    if (!ended && !fast) finish();
  }
  play().catch(()=>{fast=true; if(ready) void quickReveal();});
  return {
    ready() {
      if(ended || ready) return;
      ready = true; acceptReady();
      if(fast) void quickReveal();
    },
    finish,
  };
}

export function mountOpening() {
  if (!openingActive()) return;
  stage = document.getElementById('orrion-opening');
  if (stage && !controller) controller = makeController(stage);
}

// The initial layout is generated in HTML. Wait for the active hero images,
// visible categories, and header atmosphere before permitting the handoff.
// Below-the-fold product media stays lazy-loaded.
export async function openingReady() {
  if (!openingActive()) return;
  mountOpening();
  if (!controller) return;
  const images = [...document.querySelectorAll('#app .home-page :is(.film-backdrop,.film-canopy-full,.film-canopy-sprig,.film-scene:not([hidden]) img)')]
    .filter(img => { const r=img.getBoundingClientRect(); return r.top<innerHeight+80 && r.right>0 && r.left<innerWidth && r.width>0 && r.height>0; });
  const atmosphere = new Image();
  atmosphere.src = '/assets/spring-header-atmosphere.webp';
  const decode = image => {
    if (image.decode) return image.decode().catch(()=>{});
    if (image.complete) return Promise.resolve();
    return new Promise(resolve => {
      image.addEventListener('load',resolve,{once:true});
      image.addEventListener('error',resolve,{once:true});
    });
  };
  for (const image of images) if (image.loading==='lazy') image.loading='eager';
  await Promise.race([
    Promise.allSettled([...images,atmosphere].map(decode).concat(document.fonts?.ready ?? Promise.resolve())),
    wait(750),
  ]);
  controller.ready();
}
export function openingFailed() { controller?.ready(); }

mountOpening();
