const skuPattern = /^[a-z][a-z0-9-]{1,39}$/i;
const revisionPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const categories = ['Lighting','Decor','Audio & Film','Collectibles','Anime','Games','Tech','Home Care','Kitchen','Essentials'];
const bucket = 'orrion-inventory-media';
type Send = (data: unknown, status?: number) => Response;
type Service = (path: string, method: string, body: unknown) => Promise<unknown>;
type Product = Record<string, unknown>;

function media(value: unknown): string {
  if (typeof value !== 'string' || value.length > 1200 || /[\s<>"'`\\]/.test(value)) return '';
  if (/^\/assets\/[a-z0-9_/.-]+$/i.test(value) && !value.split('/').includes('..')) return value;
  try {
    const link = new URL(value);
    return link.protocol === 'https:' && !link.username && !link.password ? link.href : '';
  } catch {
    return '';
  }
}
const text = (value: unknown, max: number) => typeof value === 'string' && value.length <= max;
const whole = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const arrayOf = (value: unknown, max: number, test: (entry: unknown) => boolean): boolean =>
  Array.isArray(value) && value.length <= max && value.every(test);
const listText = (value: unknown, max: number, length: number) => arrayOf(value,max,entry => text(entry,length));
const pairs = (value: unknown, max: number, a: number, b: number) =>
  arrayOf(value,max,entry => Array.isArray(entry) && entry.length === 2 && text(entry[0],a) && text(entry[1],b));

function productError(product: Product): string {
  if (!text(product.name,160) || !String(product.name).trim() || !categories.includes(String(product.category))) {
    return 'Enter the product name and choose a category.';
  }
  if (!whole(product.price,1,250000) || (product.original !== null && !whole(product.original,Number(product.price)+1,500000))) {
    return 'Enter a selling price and, if applicable, a higher original price.';
  }
  if (!text(product.galleryNote,260) || !text(product.description,6000) || !text(product.overview,3500) || !listText(product.highlights,24,300)
    || !listText(product.colors,12,45) || !pairs(product.specifications,24,100,350)
    || !pairs(product.questions,15,180,650)) return 'Review the lengths and number of product fields.';
  if (!arrayOf(product.media,12,entry=>Boolean(media(entry))) || (product.video && !media(product.video)) || (product.cover && !media(product.cover))) {
    return 'Enter valid secure photo or video links.';
  }
  if (!Array.isArray(product.starCounts) || product.starCounts.length !== 5
    || !product.starCounts.every(count=>whole(count,0,10000000))
    || product.starCounts.reduce((sum,count)=>sum+count,0)!==product.ratingTotal
    || typeof product.ratingsDemo !== 'boolean') return 'The five star counts must add up to the total number of ratings.';
  return '';
}

export async function inventoryAction(body: Record<string,unknown>, json: Send, server: Service, url: string, secret: string) {
  if (body.action === 'inventory-upload') {
    if (typeof body.base64 !== 'string' || body.base64.length > 2400000 || !/^[a-z0-9+/]+={0,2}$/i.test(body.base64)) {
      return json({error:'Choose a smaller product photo.'},400);
    }
    const raw = atob(body.base64);
    if (raw.slice(0,4)!=='RIFF' || raw.slice(8,12)!=='WEBP') return json({error:'Unsupported product photo.'},400);
    const asset = crypto.randomUUID()+'.webp';
    const path = '/storage/v1/object/'+bucket+'/'+asset;
    const response = await fetch(url+path,{method:'POST',
      headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'image/webp','Cache-Control':'31536000'},
      body:Uint8Array.from(raw,char=>char.charCodeAt(0))});
    if (!response.ok) throw Error('Media upload failed');
    return json({url:url+'/storage/v1/object/public/'+bucket+'/'+asset});
  }
  const {id,revision} = body;
  if (typeof id !== 'string' || !skuPattern.test(id) || (revision !== null && (typeof revision !== 'string' || !revisionPattern.test(revision)))) {
    return json({error:'Enter a valid product serial number.'},400);
  }
  const deleting = body.action === 'inventory-remove';
  const raw = body.product as Product | undefined;
  if (!deleting) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return json({error:'Product details are missing.'},400);
    const invalid = productError(raw);
    if (invalid) return json({error:invalid},400);
  }
  const record = deleting || !raw ? null : {
    id, name:String(raw.name).trim(), category:raw.category, price:raw.price, original:raw.original,
    description:raw.description, overview:raw.overview, highlights:raw.highlights, specifications:raw.specifications,
    questions:raw.questions, colors:raw.colors, media:(raw.media as string[]).map(media),
    video:media(raw.video), cover:media(raw.cover), galleryNote:raw.galleryNote, photoCredit:raw.keepCredit===true, starCounts:raw.starCounts, ratingTotal:raw.ratingTotal, ratingsDemo:raw.ratingsDemo,
  };
  const saved = await server('/rest/v1/rpc/orrion_save_inventory','POST',{
    sku:id, record, checkout_image:record?.cover || record?.media[0] || null, expected:revision, create_only:body.create===true,
  });
  return saved ? json({saved:true,revision:saved}) : json({error:'This serial number already exists, or another edit was saved first. Reopen the list and try again.'},409);
}
