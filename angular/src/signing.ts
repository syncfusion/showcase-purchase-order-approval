export function parseUrl(input: string) {
  if (!input.trim()) throw Error('Enter the URL of a signature image.');
  let url: URL;
  try { url = new URL(input.trim()); } catch { throw Error('Enter a complete image URL starting with https:// or http://.'); }
  if (!/^https?:$/.test(url.protocol)) throw Error('Only HTTP and HTTPS URLs are supported.');
  if (url.username || url.password) throw Error('Use an image URL without embedded credentials.');
  if (!/\.(png|jpe?g|gif|bmp|webp)$/i.test(url.pathname)) throw Error('Use a PNG, JPG, JPEG, GIF, BMP or WebP image.');
  return url.href;
}

export function fit(w: number,h: number): [number,number,number,number] {
  if (!(w>0 && h>0)) throw Error('The image has no visible dimensions.');
  const k = Math.min(300/w,200/h);
  return [(300-k*w)/2,(200-k*h)/2,k*w,k*h];
}

export class Preview {
  private revision = 0;
  private timer?: number;
  invalidate() {
    this.revision++;
    clearTimeout(this.timer);
  }
  load(src: string, onReady: (image: HTMLImageElement)=>void, onError: ()=>void) {
    this.invalidate();
    const request = this.revision;
    const image = new Image();
    const settle = (callback: ()=>void) => {
      if (request !== this.revision) return;
      this.invalidate();
      callback();
    };
    image.referrerPolicy = 'no-referrer';
    image.crossOrigin = 'anonymous';
    image.onload = () => settle(()=>onReady(image));
    image.onerror = () => settle(onError);
    this.timer = window.setTimeout(()=>settle(onError),15000);
    image.src = src;
  }
}
