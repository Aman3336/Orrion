import { getShopClient } from './shop-data.js';
import { dispatchBrief, dispatchIssue } from './fulfilment.js';
import { revealPageContent } from './page-motion.js';
import { inventoryController } from './admin-inventory.js';
import { loadCatalogue } from './catalogue-live.js';
import { icon } from './icons.js';
import { cleanMedia, inventoryManagedFields, loadPublishedRecord, pageFields } from './site-content.js';

const root=document.querySelector('#admin');
const notice=document.querySelector('#admin-feedback');
const dialog=document.querySelector('#admin-dialog');
const shell=document.querySelector('.admin-shell');
const adminNav=shell.querySelector('.admin-nav');
const workspaces=[
  {key:'editor', label:'Storefront editor', short:'Editor', glyph:'edit', description:'Edit pages and media.'},
  {key:'inventory', label:'Product inventory', short:'Inventory', glyph:'grid', description:'Manage products and pricing.'},
  {key:'orders', label:'Orders', short:'Orders', glyph:'box', description:'Review orders and update status.'},
  {key:'users', label:'Customers', short:'Customers', glyph:'user', description:'Find and manage accounts.'},
];
const pageGroups=[
  {title:'Storefront', icon:'home', pages:[['home','Home'],['categories','Categories'],['all-products','All products']]},
  {title:'Catalogue', icon:'grid', pages:[['products','Product pages']]},
  {title:'Checkout & orders', icon:'bag', pages:[['cart','Cart'],['checkout','Checkout'],['payment','Payment'],['order-success','Order confirmation'],['orders','Customer orders']]},
  {title:'Customer account', icon:'user', pages:[['signin','Sign in'],['signup','Sign up'],['recovery','Password reset'],['profile','Profile'],['saved-products','Saved products']]},
];
const pages=pageGroups.flatMap(group=>group.pages);
const fieldGroups={
  home:[
    ['Search',['search']],
    ['First banner',['hero-title','hero-description','hero-media']],
    ['Second banner',['second-title','second-description','second-media']],
    ['Third banner',['third-title','third-description','third-media']],
    ['Product listings',['viral-title','catalogue-title']],
    ['Home cinema',['cinema-title','cinema-description','cinema-moon-title','cinema-moon-media','cinema-projector-title','cinema-projector-media']],
    ['Collections',['essentials-title','essentials-description','budget-title','budget-description','previews-title','previews-description','rated-title','rated-description']],
  ],
  product:[
    ['Product details',['title','description','overview']],
    ['Gallery',['first-media','second-media','third-media','fourth-media']],
    ['Section headings',['highlights-title','specifications-title','delivery-title','ratings-title','questions-title','related-title']],
  ],
  checkout:[
    ['Header',['title','total','hero-media']],
    ['Delivery and payment',['address-media','delivery-title','payment-title']],
  ],
};
const statuses=['Order Shipped','Order Cancelled','Order on the way','Order Delivered'];
let users=[],orders=[],catalogue=[],activeOrder,renderId=0,unlocked=false;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const money=value=>'₹'+Number(value).toLocaleString('en-IN');
const date=value=>new Date(value).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
const orderCode=id=>'#ORR'+id;
const title=(text,back='#')=>`<div class="admin-title"><a aria-label="Back" href="${back}">${icon('back')}</a><h1>${esc(text)}</h1></div>`;
const field=(label,value)=>`<div><dt>${esc(label)}</dt><dd>${esc(value||'—')}</dd></div>`;
function navigation(route) {
  const active=({edit:'editor',user:'users'})[route] ?? route;
  const sections=[{key:'',short:'Overview',glyph:'home'},...workspaces];
  adminNav.innerHTML=sections.map(({key,short,glyph})=>
    `<a href="#${key}"${key===active?' aria-current="page"':''}>${icon(glyph)}<span>${short}</span></a>`).join('');
}
function dashboard() {
  return `<section class="admin-dashboard" aria-labelledby="admin-dashboard-title">
    <header class="admin-dash-hero">
      <h1 id="admin-dashboard-title">Store overview</h1>
      <a href="/?shop=1">View storefront</a>
    </header>
    <div class="admin-workspaces">
      ${workspaces.map(({key,label,description,glyph})=>`<a class="admin-workspace admin-workspace--${key}" href="#${key}" aria-labelledby="workspace-${key}" aria-describedby="workspace-description-${key}">
        <span class="admin-workspace-icon">${icon(glyph)}</span>
        <img class="admin-workspace-art" src="/assets/admin-${key}.svg" width="320" height="200" alt="">
        <div class="admin-workspace-copy">
          <strong id="workspace-${key}">${label}</strong>
          <p id="workspace-description-${key}">${description}</p>
        </div>
      </a>`).join('')}
    </div>
  </section>`;
}
function editorIndex() {
  return title('Editor')+`<div class="admin-page-groups">${pageGroups.map(group=>`<section class="admin-page-group">
    <h2>${icon(group.icon)}${group.title}</h2>
    <ul>${group.pages.map(([key,label])=>`<li><a href="#edit/${key}">${label}</a></li>`).join('')}</ul>
  </section>`).join('')}</div>`;
}
function productList(query='') {
  const term=query.trim().toLowerCase();
  const matches=catalogue.filter(product=>[product.id,product.name,product.category].some(value=>String(value??'').toLowerCase().includes(term)));
  const categories=[...new Set(matches.map(product=>product.category))];
  return categories.length ? categories.map(category=>`<section class="admin-page-group">
    <h2>${esc(category)}</h2><ul>${matches.filter(product=>product.category===category).map(product=>`<li>
      <a href="#edit/product-${esc(product.id.toLowerCase())}">${esc(product.name)}</a>
    </li>`).join('')}</ul></section>`).join('') : '<p>No products match your search.</p>';
}
const statusText=(message='')=>{notice.textContent=message;};
async function request(action,body={}) {
  const client=await getShopClient();
  const token=(await client?.auth.getSession())?.data.session?.access_token;
  if(!token) {
    unlocked=false;
    orders=[]; users=[];
    if(dialog.open)dialog.close();
    lockView();
    throw Error('Sign in with your ORRION admin account first.');
  }
  const response=await fetch('/api/orrion-admin/',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify({action,...body}),
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok) {
    if(response.status===401 && unlocked) {
      unlocked=false;
      if(dialog.open)dialog.close();
      lockView();
    }
    if(action==='unlock' && result.error==='Admin access denied or temporarily locked.') {
      throw Error('Passcode rejected. Check all six digits. If you’ve tried several times, wait 15 minutes.');
    }
    throw Error(result.error||'Admin access is temporarily unavailable.');
  }
  return result;
}
function lockView() {
  shell.classList.add('is-locked');
  root.innerHTML=`<section class="admin-access">
    <div class="admin-lock-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v2"/></svg></div>
    <h1>Enter passcode</h1>
    <p id="pin-hint"><a href="/account/">Sign in with your admin account</a>, then return here and enter your six-digit passcode.</p>
    <form data-form="unlock">
      <label class="admin-pin-field">
        <span class="admin-visually-hidden">Six-digit passcode</span>
        <input type="password" name="pin" inputmode="none" pattern="[0-9]{6}" maxlength="6" required autocomplete="off" aria-describedby="pin-hint">
        <span class="admin-pin-dots" aria-hidden="true">${'<i></i>'.repeat(6)}</span>
      </label>
      <button type="button" class="admin-pin-reveal" data-action="reveal-pin" aria-pressed="false">Show passcode</button>
      <div class="admin-keypad" role="group" aria-label="Passcode keypad">
        ${Array.from({length:9},(_,index)=>`<button type="button" data-digit="${index+1}">${index+1}</button>`).join('')}
        <button type="button" class="admin-keypad-clear" data-digit="clear">Clear</button>
        <button type="button" data-digit="0">0</button>
        <button type="button" data-digit="backspace" aria-label="Delete last digit">⌫</button>
      </div>
      <button type="submit" class="admin-unlock" disabled>Unlock</button>
    </form>
  </section>`;
}
function drawPin(input) {
  const form=input.form;
  const revealed=form.querySelector('[data-action="reveal-pin"]').getAttribute('aria-pressed')==='true';
  input.nextElementSibling.querySelectorAll('i').forEach((dot,index)=>{
    const digit=input.value[index];
    dot.classList.toggle('is-filled',Boolean(digit));
    dot.classList.toggle('is-revealed',Boolean(digit)&&revealed);
    dot.textContent=revealed?(digit??''):'';
  });
}
function updatePin(input) {
  input.value=input.value.replace(/[^0-9]/g,'').slice(0,6);
  drawPin(input);
  input.form.querySelector('.admin-unlock').disabled=input.value.length!==6;
  statusText();
}
const orderList=entries=>entries.length?`<div class="admin-list">${entries.map(o=>`<button type="button" data-action="order" data-id="${o.id}"><strong>${orderCode(o.id)}</strong><small>${esc(date(o.created_at))} · ${esc(o.status)} · ${esc(o.payment.toUpperCase())}</small>${o.status==='Order placed' ? `<small>${dispatchIssue(o)||'Confirm stock and customer'}</small>` : ''}<b>${money(o.total)}</b></button>`).join('')}</div>`:'<p>No synced orders yet.</p>';
function userList(query='') {
  const term=query.trim().toLowerCase();
  const list=users.filter(user=>[user.name,user.email,user.phone].some(value=>String(value??'').toLowerCase().includes(term)));
  return list.length ? list.map(user=>`<article>
    <a href="#user/${user.id}"><strong>${esc(user.name||user.email||user.phone||'Customer')}</strong><small>${esc([user.email,user.phone].filter(Boolean).join(' · '))}</small></a>
    <button type="button" data-action="delete" data-id="${user.id}" aria-label="Delete customer account">✕</button>
  </article>`).join('') : '<p>No matching accounts.</p>';
}
function block(item={}) {
  return `<fieldset class="admin-block"><label>Heading<input name="block-title" maxlength="120" value="${esc(item.title)}"></label>
    <label>Text<textarea name="block-text" maxlength="1500" rows="3">${esc(item.text)}</textarea></label>
    <label>Image or video URL<input name="block-media" maxlength="800" value="${esc(item.media)}"></label>
    <div class="admin-block-controls">
      <button data-action="move-up" type="button">Move up</button>
      <button data-action="move-down" type="button">Move down</button>
      <button data-action="remove-block" type="button">Remove section</button>
    </div></fieldset>`;
}
function editor(page,record) {
  const product=page.startsWith('product-')?catalogue.find(p=>'product-'+p.id.toLowerCase()===page):null;
  const label=product?.name??pages.find(([id])=>id===page)?.[1];
  if(!label)return title('Page not found','#editor');
  const type=product?'product':page;
  const fields=(pageFields[type]??[]).filter(([key])=>!product?.inventoryRevision || !inventoryManagedFields.has(key));
  const groups=fieldGroups[type]??[['Page content',fields.map(([id])=>id)]];
  const defaults=product?{title:product.name,description:product.description,overview:product.overview,'first-media':(product.gallery?.[0]??product.image)?'/assets/'+(product.gallery?.[0]??product.image)+'.webp':''}:{};
  const values=record?.fields??{};
  return title(label,product?'#edit/products':'#editor')+(product ? '<p><a href="#inventory/'+esc(product.id.toLowerCase())+'">Edit listing in Product inventory</a></p>' : '')+`<form data-form="save" data-page="${esc(page)}" class="admin-edit">
    <div class="admin-edit-toolbar">
      <p data-save-status role="status"></p>
      <button class="publish-bird" type="submit"><img src="/assets/bird.png" alt="">Publish changes</button>
    </div>
    ${groups.filter(([,keys])=>fields.some(([key])=>keys.includes(key))).map(([name,keys])=>`<section class="admin-field-group">
      <h2>${name}</h2>
      ${fields.filter(([id])=>keys.includes(id)).map(([id,label,,attribute])=>`
        <div class="admin-editor-field">
          <label>${esc(label)}<input name="field-${id}" value="${esc(values[id]??'')}" maxlength="500" placeholder="${esc(defaults[id]??'Use storefront default')}"></label>
          <label class="admin-hide-field"><input type="checkbox" name="hide-${id}" ${values[id]===''?'checked':''}> Hide ${attribute==='src'?'media':attribute==='placeholder'?'placeholder':'text'}</label>
        </div>`).join('')}
    </section>`).join('')}
    <section class="admin-field-group">
      <h2>Additional sections</h2>
      <div id="admin-blocks">${(record?.blocks??[]).map(block).join('')}</div>
      <button type="button" data-action="add-block">Add section</button>
    </section>
  </form>`;
}
function samePublishedContent(expected,actual) {
  const values=actual?.fields;
  return Boolean(values && Object.keys(values).length===Object.keys(expected.fields).length
    && Object.entries(expected.fields).every(([key,value])=>values[key]===value)
    && actual.blocks?.length===expected.blocks.length
    && expected.blocks.every((block,index)=>Object.entries(block).every(([key,value])=>actual.blocks[index][key]===value)));
}
const inventory=inventoryController(root,request,render,statusText);
async function render() {
  const id=++renderId;
  statusText();
  if(!unlocked) {
    try { await request('session'); unlocked=true; } catch {}
    if(id!==renderId)return;
    if(!unlocked){lockView();return;}
  }
  shell.classList.remove('is-locked');
  const [route,param]=location.hash.slice(1).split('/');
  navigation(route);
  try {
    if(route==='inventory') {
      root.innerHTML=title('Product inventory')+'<p role="status">Loading inventory…</p>';
      const page=await inventory.page(param);
      if(id===renderId) { root.innerHTML=page; inventory.activate(); }
      return;
    }
    if(route==='editor'){root.innerHTML=editorIndex();return;}
    if(route==='edit') {
      if(!param){root.innerHTML=editorIndex();return;}
      if(param==='products'||param.startsWith('product-')) {
        ({products:catalogue}=await loadCatalogue());
        if(id!==renderId)return;
        if(param==='products'){
          root.innerHTML=title('Product pages','#editor')+`<label class="admin-filter">Search products<input id="admin-product-search" type="search" placeholder="Product name, category, or ID"></label><div class="admin-page-groups" id="admin-products">${productList()}</div>`;
          return;
        }
      }
      const record=await loadPublishedRecord(param);
      if(id===renderId)root.innerHTML=editor(param,record);
      return;
    }
    if(route==='users'||route==='user') {
      const [userResult, orderResult]=await Promise.all([request('users'),request('orders')]);
      users=userResult.users;orders=orderResult.orders;
      if(id!==renderId)return;
      if(route==='users') {
        root.innerHTML=title('Customers')+`<label class="admin-filter">Search customers<input id="admin-search" type="search" placeholder="Name, mobile number or email"></label><div id="admin-users" class="admin-list">${userList()}</div>`;
      } else {
        const user=users.find(item=>item.id===param);
        if(!user){root.innerHTML=title('User not found','#users');return;}
        const related=orders.filter(order=>order.owner_id===user.id);
        const address=related[0]?.address;
        root.innerHTML=title(user.name||'Customer','#users')+`<dl class="admin-info">${field('Name',user.name)}${field('Email',user.email)}${field('Mobile number',user.phone)}${field('Address',address&&[address.street,address.city,address.pin].join(', '))}${field('Registered',date(user.createdAt))}</dl><h2>Orders</h2>${orderList(related)}`;
      }
      return;
    }
    if(route==='orders') {
      orders=(await request('orders')).orders;
      if(id===renderId)root.innerHTML=title('Orders')+`<section class="admin-page-group">
        <h2>Dispatch queue</h2>
        <p>Confirm stock, PIN coverage and the customer’s order before sharing delivery details. Check your dispatch log for duplicates.</p>
        ${orderList(orders.filter(o=>o.status==='Order placed' && o.payment==='cod'))}
        </section><h2>Other orders</h2>`+orderList(orders.filter(o=>o.status!=='Order placed'||o.payment!=='cod'));
      return;
    }
    root.innerHTML=dashboard();
  } catch(error) {
    if(id===renderId){if(unlocked)root.innerHTML=title('Admin');statusText(error.message);}
  }
}
function showOrder(id) {
  const order=orders.find(row=>row.id===id);
  if(!order)return;
  activeOrder=id;
  const customer=users.find(row=>row.id===order.owner_id);
  const address=order.address;
  dialog.innerHTML=`<button type="button" data-action="close" aria-label="Close">×</button>
    <h2>${orderCode(order.id)}</h2><p>${date(order.created_at)} · ${esc(order.status)}</p>
    <div class="admin-list">${order.items.map(item=>`<article>${cleanMedia(item.image)?`<img src="${esc(item.image)}" alt="">`:''}<span>${esc(item.name)} · ${esc(item.id)} · ${esc(item.variant || (Object.hasOwn(item,'variant')?'Standard':'Verify variant'))} · ×${Number(item.quantity)}</span><b>${money(item.price)}</b></article>`).join('')}</div>
    <h3>Customer details</h3><dl class="admin-info">${field('Recipient',address.name)}${field('Delivery mobile',address.phone)}${field('Delivery',address.delivery)}${field('Order total',money(order.total))}
    ${field('Email',customer?.email)}${field('Delivery address',[address.street,address.city,address.pin].join(', '))}
    ${field('Payment type',({cashfree:'Paid via Cashfree',cod:'Cash on delivery',card:'Card (demo)',upi:'UPI (demo)',wallet:'Wallet (demo)'})[order.payment])}${order.payment==='cashfree'?field('Payment link ID',address.link):''}</dl>
    ${dispatchIssue(order) ? `<p>${dispatchIssue(order)}</p>` : `<details class="dispatch-panel">
      <summary>Prepare supplier handoff</summary>
      <p>For one supplier shipping the entire order. Never send this full COD amount to multiple suppliers.</p>
      <label><input type="checkbox" id="dispatch-confirm"> I confirmed the customer, stock, variants, PIN, COD amount and supplier. This order has not been sent.</label>
      <button type="button" data-action="dispatch-copy">Copy delivery details</button>
      <p role="status" id="dispatch-result"></p>
    </details>`}
    <form data-form="status"><label>Order status<select name="status" required><option value="">Choose status</option>
    ${statuses.map(value=>`<option ${value===order.status?'selected':''}>${value}</option>`).join('')}</select></label><button type="submit">Save</button><p data-dialog-status role="status"></p></form>`;
  if(!dialog.open)dialog.showModal();
}
document.addEventListener('input',event=>{
  if(event.target.name==='pin')updatePin(event.target);
  if(event.target.id==='admin-product-search')document.querySelector('#admin-products').innerHTML=productList(event.target.value);
  if(event.target.id==='admin-search')document.querySelector('#admin-users').innerHTML=userList(event.target.value);
});
document.addEventListener('click',async event=>{
  const digit=event.target.closest('[data-digit]')?.dataset.digit;
  if(digit) {
    const input=root.querySelector('input[name=pin]');
    if(input.form.getAttribute('aria-busy')==='true')return;
    if(digit==='clear')input.value='';
    else if(digit==='backspace')input.value=input.value.slice(0,-1);
    else if(input.value.length<6)input.value+=digit;
    updatePin(input);
    return;
  }
  const button=event.target.closest('[data-action]');
  if(!button)return;
  const {action,id}=button.dataset;
  if(action==='reveal-pin') {
    const revealed=button.getAttribute('aria-pressed')!=='true';
    button.setAttribute('aria-pressed',String(revealed));
    button.textContent=revealed?'Hide passcode':'Show passcode';
    drawPin(button.form.elements.pin);
    return;
  }
  if(action==='lock') {
    button.disabled=true;
    try {
      await request('lock');
      unlocked=false;
      users=[];orders=[];
      if(dialog.open)dialog.close();
      history.replaceState(null,'',location.pathname);
      await render();
    } catch(error) {statusText(error.message);}
    finally {button.disabled=false;}
    return;
  }
  if(action==='close')dialog.close();
  if(action==='dispatch-copy' && unlocked) {
    const result=dialog.querySelector('#dispatch-result');
    if(!dialog.querySelector('#dispatch-confirm').checked) {
      result.textContent='Complete the checks first.';
      return;
    }
    button.disabled=true;
    try {
      const fresh=(await request('orders')).orders.find(o=>o.id===activeOrder);
      const previous=orders.find(o=>o.id===activeOrder);
      if(!fresh || !previous || !dispatchBrief(fresh) || dispatchBrief(fresh)!==dispatchBrief(previous)) {
        result.textContent='Order changed. Reopen Orders before dispatch.';
        return;
      }
      if(!dialog.open || !unlocked || !result.isConnected)return;
      const brief=dispatchBrief(fresh);
      try {
        await navigator.clipboard.writeText(brief);
        result.textContent='Copied only. Send securely to the agreed supplier and record the handoff in your log.';
      } catch {
        const area=document.createElement('textarea');
        area.readOnly=true;
        area.value=brief;
        area.setAttribute('aria-label','Delivery details to copy');
        result.replaceChildren(area);
        area.select();
      }
    } catch(error) {result.textContent=error.message;}
    finally {button.disabled=false;}
    return;
  }
  if(action==='add-block') {
    const blocks=document.querySelector('#admin-blocks');
    if(blocks.children.length>=30){statusText('A page can have up to 30 additional sections.');return;}
    blocks.insertAdjacentHTML('beforeend',block());
    blocks.lastElementChild.querySelector('input')?.focus();
  }
  if(action==='remove-block')button.closest('fieldset').remove();
  if(action==='move-up'||action==='move-down') {
    const section=button.closest('fieldset');
    const adjacent=action==='move-up'?section.previousElementSibling:section.nextElementSibling;
    if(adjacent) {
      if(action==='move-up') adjacent.before(section);
      else adjacent.after(section);
      button.focus();
    }
  }
  if(action==='order') {
    if(!users.length){try{users=(await request('users')).users;}catch{}}
    showOrder(id);
  }
  if(action==='delete'&&confirm('Permanently delete this customer account? Existing order records will be retained.')) {
    try{ await request('delete',{id}); await render(); statusText('Customer account deleted.'); }
    catch(error){statusText(error.message);}
  }
});
document.addEventListener('submit',async event=>{
  const form=event.target,action=form.dataset.form;
  if(!action)return;
  event.preventDefault();
  const data=new FormData(form);
  const control=form.querySelector('button[type=submit]');
  if(control.disabled)return;
  control.disabled=true;
  try{
    if(action==='unlock') {
      form.setAttribute('aria-busy','true');
      form.elements.pin.readOnly=true;
      const reveal=form.querySelector('[data-action="reveal-pin"]');
      reveal.setAttribute('aria-pressed','false');
      reveal.textContent='Show passcode';
      drawPin(form.elements.pin);
      statusText('');
      await request('unlock',{pin:data.get('pin')});
      form.reset();
      unlocked=true;
      await render();
    }
    if(action==='save') {
      const fields=Object.fromEntries([...data].filter(([key,value])=>key.startsWith('field-')&&String(value).trim()).map(([key,value])=>[key.slice(6),String(value).trim()]));
      for(const [key] of data) if(key.startsWith('hide-'))fields[key.slice(5)]='';
      const blocks=data.getAll('block-title').map((heading,index)=>({title:heading,text:data.getAll('block-text')[index],media:data.getAll('block-media')[index]}));
      const page=form.dataset.page;
      const saveStatus=form.querySelector('[data-save-status]');
      saveStatus.textContent='Publishing…';
      const content={fields,blocks};
      await request('save',{page,content});
      const live=await loadPublishedRecord(page).catch(()=>null);
      saveStatus.textContent=samePublishedContent(content,live)
        ? 'Live on the storefront.'
        : 'Saved. The storefront read could not be verified.';

    }
    if(action==='status') {
      const {order}=await request('status',{id:activeOrder,status:data.get('status')});
      orders=orders.map(row=>row.id===order.id?order:row);
      dialog.close(); await render(); statusText('Order status updated.');
    }
  }catch(error){
    const local=form.querySelector('[data-dialog-status], [data-save-status]');
    if(local)local.textContent=error.message;
    else statusText(error.message);
  }finally{
    control.disabled=false;
    if(action==='unlock') {
      form.removeAttribute('aria-busy');
      form.elements.pin.readOnly=false;
      control.disabled=form.elements.pin.value.length!==6;
    }
  }
});
async function openAdminPage() {
  const route = location.hash;
  await render();
  if (route === location.hash) revealPageContent(root.querySelectorAll('h1, .admin-filter'));
}

window.addEventListener('hashchange',()=>{
  window.scrollTo(0,0);
  void openAdminPage();
});
await openAdminPage();
