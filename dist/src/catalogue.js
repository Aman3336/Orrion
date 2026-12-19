export const categories = [
  ['Lighting', 'category-lighting.png', 'catalogue/or-007-01-cover.webp'],
  ['Decor', 'category-home.png', 'catalogue/or-071-01-v2-cover.webp'],
  ['Audio & Film', 'category-cinema.png', 'trending-projector.webp'],
  ['Collectibles', 'category-figures.png', 'catalogue/or-011-01-cover.webp'],
  ['Anime', 'category-anime.png', 'catalogue/or-091-01-cover.webp'],
  ['Games', 'category-games.png', 'catalogue/or-021-01-cover.webp'],
  ['Tech', 'category-phone.png', 'catalogue/or-024-01-cover.webp'],
  ['Home Care', 'category-tools.png', 'catalogue/or-033-01-cover.webp'],
  ['Kitchen', 'category-kitchen.png', 'catalogue/or-052-01-cover.webp'],
  ['Essentials', 'category-lifestyle.png', 'trending-bag.webp'],
];

export const browsePaths = {Categories:'/categories/', Products:'/products/', Orders:'/orders/'};
export const browseTab = pathname => Object.keys(browsePaths)
  .find(tab => pathname.replace(/\/$/, '') + '/' === browsePaths[tab]);

const sentences = new Intl.Segmenter('en', {granularity:'sentence'});

export function descriptionParagraphs(description) {
  const parts = [...sentences.segment(description.trim())].map(({segment}) => segment.trim()).filter(Boolean);
  if (parts.length > 1) {
    const split = Math.ceil(parts.length / 2);
    return [parts.slice(0, split).join(' '), parts.slice(split).join(' ')];
  }
  return parts;
}

export const cartArtwork = product => product.cartThumbnail ?? (product.cover || product.media?.[0]) ?? product.image
  ?? (product.gallery?.[0] ? product.gallery[0] + '-cover' : '');

export const cartArtworkFallback = product => {
  const alternate = product.media?.[0] || product.gallery?.[0] || product.image;
  return alternate && alternate !== cartArtwork(product) ? alternate : '';
};

export const productPath = id => `/products/${id.toLowerCase()}/`;

export const relatedProducts = (products, product) => products.filter(item => item.id !== product.id)
  .sort((a,b) => Number(b.category === product.category) - Number(a.category === product.category))
  .slice(0,4);

export const framesFor = product => {
  if (product.media) return [
    ...product.media.map(asset => [asset,'catalogue-frame']),
    ...(product.video ? [[product.video,'video']] : []),
  ];
  if (product.gallery?.length) return product.gallery.map(asset => [asset, 'catalogue-frame']);
  const still = product.image;
  if (!still) return [];
  const opening = [[still,'portrait'], [still,'video']];
  return product.id === 'headphones'
    ? [...opening, ['gallery-headphones','portrait'], [still,'zoom-top'], ['gallery-headphones','zoom-top'],
      [still,'zoom-bottom'], ['gallery-headphones','zoom-bottom']]
    : [...opening, [still,'zoom-top'], [still,'zoom-bottom']];
};
