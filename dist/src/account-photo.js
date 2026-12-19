const photoKey = id => 'orrion-profile-photo:' + id;
const styleKey = id => 'orrion-profile-avatar:' + id;
export const avatarStyles = ['neutral','man','woman'];

export function savedProfilePhoto(id) {
  try {
    const photo = localStorage.getItem(photoKey(id));
    return /^data:image\/(?:jpeg|webp);base64,[a-z0-9+/=]+$/i.test(photo ?? '') ? photo : '';
  } catch { return ''; }
}

export function savedAvatarStyle(id) {
  try {
    const style = localStorage.getItem(styleKey(id));
    if (avatarStyles.includes(style)) return style;
  } catch {}
  return 'neutral';
}

export function saveAvatarStyle(id, style) {
  if (!avatarStyles.includes(style)) throw new Error('invalid_photo');
  localStorage.setItem(styleKey(id),style);
}

export function removeProfilePhoto(id) {
  localStorage.setItem(photoKey(id),'hidden');
}

export function useAccountAvatar(id) {
  try { return localStorage.getItem(photoKey(id)) !== 'hidden'; } catch { return true; }
}

export async function saveProfilePhoto(id, file) {
  if (!file?.size || file.size > 25 * 1024 * 1024) {
    throw new Error('invalid_photo');
  }
  // Gallery providers sometimes leave the MIME type blank. Let the browser decode the file.
  let bitmap;
  let url;
  try {
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file).catch(() => undefined);
    }
    let image = bitmap;
    if (!image) {
      url = URL.createObjectURL(file);
      image = await new Promise((resolve,reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error('invalid_photo'));
        element.src = url;
      });
    }
    const width = image.naturalWidth ?? image.width;
    const height = image.naturalHeight ?? image.height;
    const size = Math.min(width,height);
    if (!size || width * height > 65_000_000) throw new Error('invalid_photo');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d',{alpha:false});
    context.fillStyle = '#f0ddd0';
    context.fillRect(0,0,256,256);
    context.drawImage(image,(width-size)/2,(height-size)/2,size,size,0,0,256,256);
    const photo = canvas.toDataURL('image/webp',.86);
    localStorage.setItem(photoKey(id),photo.startsWith('data:image/webp;') ? photo : canvas.toDataURL('image/jpeg',.86));
  } finally {
    bitmap?.close();
    if (url) URL.revokeObjectURL(url);
  }
}
