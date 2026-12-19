import { descriptionParagraphs } from './catalogue.js';

export const pageFields = {
  home:[
    ['search','Search placeholder','#query','placeholder'],
    ['hero-title','First banner title','.film-scene:first-child .film-copy h2'],
    ['hero-description','First banner description','.film-scene:first-child .film-copy p'],
    ['hero-media','First banner image','.film-scene:first-child img','src'],
    ['second-title','Second banner title','.film-scene:nth-child(2) .film-copy h2'],
    ['second-description','Second banner description','.film-scene:nth-child(2) .film-copy p'],
    ['second-media','Second banner image','.film-scene:nth-child(2) img','src'],
    ['third-title','Third banner title','.film-scene:nth-child(3) .film-copy h2'],
    ['third-description','Third banner description','.film-scene:nth-child(3) .film-copy p'],
    ['third-media','Third banner image','.film-scene:nth-child(3) img','src'],
    ['viral-title','Viral Finds title','#results .title-viral h2'],
    ['catalogue-title','Catalogue title','#catalogue h2'],
    ['cinema-title','Home cinema title','.home-cinema h2'],
    ['cinema-description','Home cinema subtitle','.home-cinema header p'],
    ['cinema-moon-title','Moon Lamp banner title','.cinema-banner:first-child h3'],
    ['cinema-moon-media','Moon Lamp banner image','.cinema-banner:first-child img','src'],
    ['cinema-projector-title','Mini Projector banner title','.cinema-banner:nth-child(2) h3'],
    ['cinema-projector-media','Mini Projector banner image','.cinema-banner:nth-child(2) img','src'],
    ['essentials-title','Everyday essentials title','.everyday-edit h2'],
    ['essentials-description','Everyday essentials subtitle','.everyday-edit header p'],
    ['budget-title','Budget section title','.budget-edit h2'],
    ['budget-description','Budget section subtitle','.budget-edit header p'],
    ['previews-title','Product previews title','.watch-edit h2'],
    ['previews-description','Product previews subtitle','.watch-edit header p'],
    ['rated-title','Top-rated products title','.rated-edit h2'],
    ['rated-description','Top-rated products subtitle','.rated-edit header p'],
  ],
  product:[
    ['title','Product title','h1'],
    ['description','Product description','.detail-description'],
    ['first-media','First gallery image','.track figure:first-child img','src'],
    ['second-media','Second gallery photo','.track figure:nth-child(2) img','src'],
    ['third-media','Third gallery photo','.track figure:nth-child(3) img','src'],
    ['fourth-media','Fourth gallery photo','.track figure:nth-child(4) img','src'],
    ['overview','Overview','.product-overview'],
    ['highlights-title','Highlights section title','.product-sections > section:nth-child(1) h2'],
    ['specifications-title','Specifications section title','.product-sections > section:nth-child(3) h2'],
    ['delivery-title','Delivery section title','.product-sections > section:nth-child(4) h2'],
    ['ratings-title','Ratings section title','.product-sections > section:nth-child(5) h2'],
    ['questions-title','Questions section title','.product-sections > section:nth-child(6) h2'],
    ['related-title','Related products title','.product-related h2'],
  ],
  cart:[['title','Cart title','h1'],['hero-media','Header image','.checkout-hero-art','src']],
  checkout:[
    ['title','Checkout title','h1'],
    ['total','Order total label','.checkout-hero-total span'],
    ['hero-media','Header image','.checkout-hero-art','src'],
    ['address-media','Address section image','.checkout-house','src'],
    ['delivery-title','Delivery options title','#checkout-delivery-title'],
    ['payment-title','Payment method title','#checkout-payment-title'],
  ],
  payment:[['title','Payment title','h1']],
  'order-success':[['title','Confirmation title','h1'],['hero-media','Confirmation image','.success-art img','src']],
  orders:[['title','Order history title','.history-heading h1']],
  categories:[['title','Categories title','.browse-heading']],
  'all-products':[['title','Products title','#results h1']],
  'saved-products':[['title','Saved products title','#results h2']],
  signin:[['title','Sign-in title','#account-content h1'],['description','Sign-in description','.account-lead']],
  signup:[['title','Sign-up title','#account-content h1'],['description','Sign-up description','.account-lead']],
  recovery:[['title','Password reset title','#account-content h1'],['description','Password reset description','.account-lead']],
  profile:[['title','Profile title','#account-content h1']],
};

export const inventoryManagedFields = new Set(['title','description','overview','first-media','second-media','third-media','fourth-media']);

export const cleanMedia = value => typeof value==='string' && (/^\/assets\/[a-z0-9/_.-]+$/i.test(value) || /^https:\/\//i.test(value)) ? value : '';

let records = {};
async function fetchPublishedRows(page) {
  const configResponse=await fetch('/data/account-config.json');
  if(!configResponse.ok)throw Error('The storefront connection is unavailable.');
  const config=await configResponse.json();
  const endpoint=new URL('/rest/v1/orrion_content',config.url);
  endpoint.searchParams.set('select','page,content');
  if(page)endpoint.searchParams.set('page','eq.'+page);
  const response=await fetch(endpoint,{headers:{apikey:config.publishableKey},cache:'no-store'});
  if(!response.ok)throw Error('Published content couldn’t be loaded. Try again.');
  return response.json();
}
export async function loadPublishedRecord(page) {
  const rows=await fetchPublishedRows(page);
  return rows[0]?.content??null;
}
export async function loadSiteContent() {
  try {
    records=Object.fromEntries((await fetchPublishedRows()).map(row=>[row.page,row.content]));
  } catch {}
  return records;
}

export function applySiteContent(page, root) {
  const record = records[page];
  if (!record || !root) return;
  const fields = pageFields[page.startsWith('product-')?'product':page] ?? [];
  for(const [key,,selector,attribute] of fields) {
    if (root.hasAttribute('data-inventory-product') && inventoryManagedFields.has(key)) continue;
    const value = record.fields?.[key], element = root.querySelector(selector);
    if (typeof value!=='string' || !element) continue;
    if (value === '' && attribute !== 'placeholder') {
      element.style.display='none';
      continue;
    }
    if(attribute==='src') {
      const media = cleanMedia(value);
      if(media) {
        element.removeAttribute('srcset');
        element.removeAttribute('sizes');
        if (element.matches('.track img')) element.style.removeProperty('background');
        element.src = media;
      }
    } else if (element.matches('.detail-description')) {
      const paragraphs = element.hasAttribute('data-split-description') ? descriptionParagraphs(value) : [value];
      element.replaceChildren(...paragraphs.map(text => {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        return paragraph;
      }));
    } else if(attribute==='placeholder') element.placeholder=value;
    else {
      const directText = [...element.childNodes].find(node=>node.nodeType===3 && node.textContent.trim());
      if (directText && element.querySelector('svg')) directText.textContent=' '+value;
      else element.textContent=value;
    }
  }
  root.querySelector('[data-published-blocks]')?.remove();
  if(!record.blocks?.length) return;
  const container=document.createElement('div');
  container.dataset.publishedBlocks='';
  container.style.cssText='display:grid;gap:1rem;padding:1rem 5% 5rem;overflow-wrap:anywhere';
  for(const block of record.blocks) {
    const section=document.createElement('section');
    if(block.title) { const title=document.createElement('h2'); title.textContent=block.title; section.append(title); }
    if(block.text) { const body=document.createElement('p'); body.textContent=block.text; section.append(body); }
    const media=cleanMedia(block.media);
    if(media) {
      const isVideo=/\.(mp4|webm)(?:[?#]|$)/i.test(media);
      const visual=document.createElement(isVideo?'video':'img');
      if(isVideo) {
        visual.controls=true;
        visual.playsInline=true;
        visual.preload='none';
        visual.setAttribute('aria-label',block.title||'Section video');
      } else {
        visual.loading='lazy';
        visual.alt='';
      }
      visual.src=media;
      visual.style.width='100%';
      section.append(visual);
    }
    container.append(section);
  }
  root.append(container);
}
