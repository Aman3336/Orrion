import { inventoryMedia } from './inventory-data.js';
import { galleryAssets } from './gallery-assets.js';

const sizes = '(max-width: 580px) 100vw, 580px';

export function galleryPhoto(asset) {
  const live = inventoryMedia(asset);
  if (live) {
    const bundled = /^\/assets\/(.+)\.webp$/i.exec(live)?.[1];
    if (bundled && Object.hasOwn(galleryAssets,bundled)) return galleryPhoto(bundled);
    return {src:live,poster:live};
  }
  const original = `./assets/${asset}.webp`;
  const entry = Object.hasOwn(galleryAssets, asset) ? galleryAssets[asset] : null;
  if (!entry) return {src:original,poster:original};

  const [width,height,small,large,hdWidth,preview] = entry;
  const version = size => `./assets/gallery-display/${asset.split('/').at(-1)}-${size}.webp`;
  const src = version(large);
  const poster = version(small);
  const hd = version('hd');
  const srcset = [small < large ? `${poster} ${small}w` : '', `${src} ${large}w`, hdWidth > large ? `${hd} ${hdWidth}w` : ''].filter(Boolean).join(', ');
  return {src, poster, width, height, preview, sizes, srcset};
}
