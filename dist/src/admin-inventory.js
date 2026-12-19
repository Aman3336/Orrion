import { categories, framesFor, productPath } from './catalogue.js';
import { loadCatalogue } from './catalogue-live.js';
import { assetPath, countRatings, escapeHtml as esc, inventoryMedia, listingPhoto, validSku } from './inventory-data.js';
import { icon } from './icons.js';
import { money, ratingFormValues } from './views.js';

const plus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const options = categories.map(([name])=>name).sort((a,b)=>a.localeCompare(b));
const order = new Intl.Collator('en-IN',{numeric:true,sensitivity:'base'});
const serial = product => product.id.toUpperCase();
const title = (heading, back) => `<div class="admin-title"><a aria-label="Back" href="${back}">←</a><h1>${esc(heading)}</h1></div>`;
const actionButton = (label,glyph,attrs) =>
  `<button class="inventory-fab" ${attrs} aria-label="${label}" title="${label}">${icon(glyph)}</button>`;
const groups = (name,contents) => `<section class="inventory-group"><h2>${name}</h2>${contents}</section>`;
const field = (label,name,value,attrs='') => `<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const area = (label,name,value,attrs='') => `<label>${label}<textarea name="${name}" ${attrs}>${esc(value)}</textarea></label>`;

function results(products, query = '') {
  const term = query.trim().toLowerCase();
  const matches = products.filter(product=>[product.name,serial(product),
    /^OR-0*(\d+)$/i.exec(product.id)?.[1]].some(value=>value?.toLowerCase().includes(term)));
  const grouped = new Map();
  for (const product of matches) {
    const category = product.category || 'Other';
    if (!grouped.has(category)) grouped.set(category,[]);
    grouped.get(category).push(product);
  }
  return matches.length
    ? [...grouped.entries()].sort(([a],[b])=>order.compare(a,b)).map(([category,items])=>groups(esc(category),
      `<ul class="inventory-rows">${items.sort((a,b)=>order.compare(serial(a),serial(b))).map(product=>{
        const photo = assetPath(listingPhoto(product));
        return `<li><a href="#inventory/${esc(product.id.toLowerCase())}">
          ${photo ? `<img src="${esc(photo)}" width="58" height="58" alt="" loading="lazy">` : `<span class="inventory-no-photo">${icon('box')}</span>`}
          <span><strong>${esc(product.name)}</strong><small>${esc(serial(product))}</small></span>
          <b>${money(product.price)}</b>
        </a></li>`;
      }).join('')}</ul>`)).join('')
    : '<p class="inventory-empty">No products match your search.</p>';
}

function listing(products) {
  return title('Product inventory','#')+`<div class="inventory-screen">
    <label class="inventory-search">Search inventory<span>${icon('search')}<input type="search" data-inventory-search placeholder="Product name or serial number" autocomplete="off"></span></label>
    <p class="inventory-result-count" aria-live="polite">${products.length} products in inventory</p>
    <div class="inventory-categories" data-inventory-results>${results(products)}</div>
    <a class="inventory-fab" href="#inventory/new" aria-label="Add product" title="Add product">${plus}</a>
  </div>`;
}

function photoRow(url='') {
  const media = inventoryMedia(url);
  return `<div class="inventory-photo">
    ${media ? `<img src="${esc(media)}" width="58" height="58" alt="" loading="lazy">` : `<span class="inventory-no-photo">${icon('box')}</span>`}
    ${field('Photo link','photo',url,'type="text" maxlength="1200" placeholder="https://… or /assets/…"')}
    <button type="button" class="inventory-icon" data-photo="up" aria-label="Move photo earlier">↑</button>
    <button type="button" class="inventory-icon" data-photo="down" aria-label="Move photo later">↓</button>
    <button type="button" class="inventory-icon" data-photo="remove" aria-label="Remove photo">${icon('trash')}</button>
  </div>`;
}

const lineList = values => (values ?? []).join('\n');
const pairList = values => (values ?? []).map(([key,value])=>`${key} | ${value}`).join('\n');
const toLines = value => String(value ?? '').split('\n').map(entry=>entry.trim()).filter(Boolean);
function toPairs(value) {
  return toLines(value).map(line=>{
    const divider = line.indexOf('|');
    if (divider < 1 || !line.slice(divider+1).trim()) throw Error('Use a vertical bar between the label and the value on each line.');
    return [line.slice(0,divider).trim(),line.slice(divider+1).trim()];
  });
}
const discount = (price,original) => original>price && price>0 ? Math.min(99,Math.round((1-price/original)*100)) : '';

function editor(product, filtered) {
  const editing = Boolean(product);
  const frames = editing ? framesFor(product) : [];
  const photoPaths = [...new Set(frames.filter(([,mode])=>mode!=='video').map(([asset])=>assetPath(asset)))];
  const clip = frames.find(([,mode])=>mode==='video')?.[0];
  const video = product?.video ?? (clip ? '/assets/'+clip+'.mp4' : '');
  const rating = editing ? ratingFormValues(product) : {total:0,counts:[0,0,0,0,0],demo:false};
  const serials = filtered.map(p=>/^(?:OR-)(\d+)$/i.exec(p.id)?.[1] ?? 0).map(Number);
  const next = serials.reduce((highest,serial)=>Math.max(highest,serial),0)+1;
  const stockId = product?.id ?? 'OR-'+String(next).padStart(3,'0');
  const highlights = product?.features?.map(([,title,caption])=>[title,caption].filter(Boolean).join(' ')) ?? product?.highlights;
  return title(editing ? product.name : 'New product','#inventory')+`<form class="inventory-editor" data-inventory-form data-persisted-id="${esc(product?.id ?? '')}" data-revision="${esc(product?.inventoryRevision ?? '')}">
    <div class="inventory-form-status"><p data-inventory-status role="status" aria-live="polite"></p>
      ${editing ? `<a href="${productPath(product.id)}">View product</a>` : ''}
    </div>
    ${groups('Product details',`<div class="inventory-fields">
      ${field('Product name','name',product?.name,'required maxlength="160"')}
      ${field('Serial number','id',stockId,editing ? 'readonly' : 'required maxlength="40" pattern="[A-Za-z][A-Za-z0-9\\-]{1,39}"')}
      <label>Category<select name="category" required><option value="">Choose a category</option>
        ${options.map(option=>`<option ${option===product?.category?'selected':''}>${esc(option)}</option>`).join('')}</select></label>
      ${field('Selling price (₹)','price',product?.price,'type="number" min="1" max="250000" required inputmode="numeric"')}
      ${field('Original price (₹)','original',product?.original,'type="number" min="2" max="500000" inputmode="numeric"')}
      ${field('Discount (%)','discount',discount(product?.price,product?.original),'type="number" min="0" max="99" inputmode="numeric"')}
    </div>`)}
    ${groups('Photos and video',`<div class="inventory-photo-list" data-photos>${photoPaths.map(photoRow).join('')}</div>
      <div class="inventory-media-controls">
        <label class="inventory-upload">${plus} Upload photos<input type="file" accept="image/*" multiple data-inventory-upload></label>
        <button type="button" data-inventory-action="photo">Add photo link</button>
      </div>
      <div class="inventory-fields">
        ${field('Cover photo link (optional)','cover',product?.cover ?? (product?.gallery?.length ? assetPath(listingPhoto(product)) : ''),'maxlength="1200"')}
        ${field('Product video link','video',video,'maxlength="1200" placeholder="https://… or /assets/…"')}
        ${field('Photo credit or media note','gallery-note',product?.galleryNote,'maxlength="260"')}
      </div>`)}
    ${groups('Key highlights',area('One highlight per line','highlights',lineList(highlights),'rows="4"'))}
    ${groups('Description',area('Product description','description',product?.description,'maxlength="6000" rows="5"')+
      area('Additional overview','overview',product?.overview,'maxlength="3500" rows="3"'))}
    ${groups('Specifications and variants',area('One specification per line','specifications',pairList(product?.specifications),'rows="5" placeholder="Material | Ceramic"')+
      area('One colour option per line','colors',lineList(product?.colors),'rows="2"'))}
    ${groups('Ratings',`<div class="inventory-rating-header">
      ${field('Total customers who rated','rating-total',rating.total,'type="number" min="0" max="50000000" inputmode="numeric" required')}
      <button type="button" data-inventory-action="rating-total">Use sum of star counts</button></div>
      <div class="inventory-stars">${rating.counts.map((count,index)=>`<label><span>${5-index} stars</span><progress max="100" value="0"></progress>
        <input name="rating-star" type="number" min="0" max="10000000" placeholder="0" value="${count}" inputmode="numeric" aria-label="${5-index}-star customer count"></label>`).join('')}</div>
      <p class="inventory-rating-note" data-rating-note aria-live="polite"></p>
      <label class="inventory-check"><input name="rating-demo" type="checkbox" ${rating.demo?'checked':''}> These ratings are demo or estimated data</label>`)}
    ${groups('Questions and answers',area('One question and answer per line','questions',pairList(product?.questions),'rows="4" placeholder="Is it rechargeable? | Yes, via USB."'))}
    ${editing ? '<button class="inventory-remove" type="button" data-inventory-action="remove">Remove product from storefront</button>' : ''}
    ${actionButton('Save product','check','type="submit"')}
  </form>`;
}

function ratingPreview(form) {
  const counts = [...form.querySelectorAll('[name="rating-star"]')].map(input=>Number(input.value)||0);
  const {total,average} = countRatings(counts);
  const chosen = Number(form.elements['rating-total'].value);
  form.querySelectorAll('progress').forEach((progress,index)=>{progress.value=total ? counts[index]*100/total : 0;});
  const note = form.querySelector('[data-rating-note]');
  note.textContent = total!==chosen
    ? `${total.toLocaleString('en-IN')} in the breakdown. Enter matching totals to save.`
    : average ? `${average} out of 5 · ${total.toLocaleString('en-IN')} ratings` : 'No ratings yet';
  note.classList.toggle('is-mismatched',total!==chosen);
  return {counts,total};
}

async function encodePhoto(file) {
  if (file.size>25000000) throw Error('Choose a photo under 25 MB.');
  const bitmap = await createImageBitmap(file).catch(()=>{throw Error('This photo format could not be opened. Choose a JPEG, PNG or WebP.');});
  const canvas = document.createElement('canvas');
  const scale = Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  canvas.width = Math.max(1,Math.round(bitmap.width*scale));
  canvas.height = Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  const data = canvas.toDataURL('image/webp',.83);
  if (!data.startsWith('data:image/webp;base64,') || data.length>2400000) throw Error('Choose a smaller JPEG, PNG or WebP photo.');
  return data.split(',')[1];
}

export function inventoryController(root, request, rerender, notice) {
  let products = [];
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('orrion-inventory') : null;
  const announceChange = () => channel?.postMessage('published');

  async function page(param) {
    ({products} = await loadCatalogue({requireLive:true}));
    const product = products.find(item=>item.id.toLowerCase()===param);
    if (!param) return listing(products);
    if (param==='new' || product) return editor(product,products);
    return title('Product not found','#inventory');
  }

  function appendPhoto(form, url='') {
    const photos = form.querySelector('[data-photos]');
    if (photos.children.length>=12) throw Error('A product can have up to 12 photos.');
    photos.insertAdjacentHTML('beforeend',photoRow(url));
    return photos.lastElementChild;
  }

  root.addEventListener('input',event=>{
    const input = event.target;
    if (input.matches('[data-inventory-search]')) root.querySelector('[data-inventory-results]').innerHTML=results(products,input.value);
    const form = input.closest('[data-inventory-form]');
    if (!form) return;
    if (input.name.startsWith('rating-')) ratingPreview(form);
    if (['discount','original','price'].includes(input.name)) {
      const price = Number(form.elements.price.value), original = form.elements.original;
      if (input.name==='discount' && input.validity.valid && price>0) {
        original.value = Number(input.value)>0 ? Math.max(price+1,Math.round(price/(1-Number(input.value)/100))) : '';
      } else if (input.name!=='discount') {
        form.elements.discount.value = discount(price,Number(original.value));
      }
    }
  });

  root.addEventListener('click',async event=>{
    const trigger = event.target.closest('[data-inventory-action],[data-photo]');
    const form = trigger?.closest('[data-inventory-form]');
    if (!form) return;
    const status = form.querySelector('[data-inventory-status]');
    const row = trigger.closest('.inventory-photo');
    const submit = form.querySelector('[type=submit]');
    try {
      if (trigger.dataset.photo==='remove') row.remove();
      if (trigger.dataset.photo==='up') row.previousElementSibling?.before(row);
      if (trigger.dataset.photo==='down') row.nextElementSibling?.after(row);
      if (trigger.dataset.inventoryAction==='photo') appendPhoto(form).querySelector('input').focus();
      if (trigger.dataset.inventoryAction==='rating-total') {
        form.elements['rating-total'].value=ratingPreview(form).total;
        ratingPreview(form);
      }
      if (trigger.dataset.inventoryAction==='remove' && !submit.disabled && confirm('Remove this product from the live storefront? Existing orders will keep their product details.')) {
        trigger.disabled=true;
        submit.disabled=true;
        await request('inventory-remove',{id:form.dataset.persistedId,revision:form.dataset.revision||null});
        announceChange();
        location.hash='#inventory';
      }
    } catch(error) {
      status.textContent=error.message;
      trigger.disabled=false;
      submit.disabled=false;
    }
  });

  root.addEventListener('change',async event=>{
    const input=event.target;
    if (!input.matches('[data-inventory-upload]') || !input.files.length) return;
    const form=input.form, status=form.querySelector('[data-inventory-status]');
    const submit=form.querySelector('[type=submit]');
    if (submit.disabled) { input.value=''; return; }
    const files=[...input.files];
    input.disabled=submit.disabled=true;
    try {
      if (files.length+form.querySelector('[data-photos]').children.length>12) throw Error('A product can have up to 12 photos.');
      for (const [index,file] of files.entries()) {
        status.textContent=`Uploading photo ${index+1} of ${files.length}…`;
        const {url}=await request('inventory-upload',{base64:await encodePhoto(file)});
        appendPhoto(form,url);
      }
      status.textContent='Photos ready. Save the product to publish them.';
    } catch(error) {
      status.textContent=error.message;
    } finally {
      input.value='';
      input.disabled=submit.disabled=false;
    }
  });

  root.addEventListener('submit',async event=>{
    const form=event.target;
    if (!form.matches('[data-inventory-form]')) return;
    event.preventDefault();
    const submit=form.querySelector('[type=submit]'), status=form.querySelector('[data-inventory-status]');
    if (submit.disabled) return;
    submit.disabled=true;
    try {
      const data=new FormData(form), read=name=>String(data.get(name)??'').trim();
      const id=form.dataset.persistedId || read('id').toUpperCase();
      if (!validSku(id) || id.toLowerCase()==='new') throw Error('Choose a valid serial number such as OR-151.');
      const {counts,total}=ratingPreview(form);
      if (total!==Number(read('rating-total'))) throw Error('Enter a customer total that matches the five star counts.');
      const images=data.getAll('photo').map(value=>value.trim()).filter(Boolean);
      const cover=read('cover'), video=read('video');
      if ([...images,cover,video].some(value=>value&&!inventoryMedia(value))) throw Error('Enter valid HTTPS or ORRION media links.');
      const price=Number(read('price')), original=Number(read('original'))||null;
      if (original!==null && original<=price) throw Error('The original price must be higher than the selling price.');
      const product={name:read('name'),category:read('category'),price,original,cover,video,media:images,
        galleryNote:read('gallery-note'),keepCredit:products.find(p=>p.id===id)?.photoCredit===true,
        description:read('description'),overview:read('overview'),highlights:toLines(read('highlights')),
        colors:toLines(read('colors')),specifications:toPairs(read('specifications')),questions:toPairs(read('questions')),
        ratingTotal:total,starCounts:counts,ratingsDemo:data.has('rating-demo')};
      status.textContent='Publishing product…';
      const {revision}=await request('inventory-save',{id,product,revision:form.dataset.revision||null,create:!form.dataset.persistedId});
      announceChange();
      form.dataset.revision=revision;
      form.dataset.persistedId=id;
      form.elements.id.readOnly=true;
      if (location.hash==='#inventory/new') {
        history.replaceState(null,'','#inventory/'+id.toLowerCase());
        await rerender();
      } else {
        status.textContent='Saved to the live storefront.';
      }
      notice('Saved to the live storefront.');
    } catch(error) {
      status.textContent=error.message;
    } finally {
      submit.disabled=false;
    }
  });

  return {page, activate(){const form=root.querySelector('[data-inventory-form]'); if(form) ratingPreview(form);}};
}
