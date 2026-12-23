import { describe, expect, it, vi } from 'vitest';
import { fit, parseUrl, Preview } from './signing';

describe('Signature preview',()=>{
  it.each(['PNG','jpg','Jpeg','gif','bmp','webp'])('accepts %s with URL suffixes', ext=>{
    const url='https://cdn.example.org/sign.'+ext+'?access=1#detail';
    expect(parseUrl('  '+url+'  ')).toBe(url);
  });
  it.each(['','   ','https://user@example.org/sign.png','file:///etc/image.png','data:image/png','https://example.org/sign.svg','https://example.org/?x=.png','invalid.png'])('rejects %s',url=>{
    expect(()=>parseUrl(url)).toThrow();
  });
  it('centers landscape and portrait images without stretching',()=>{
    expect(fit(600,200)).toEqual([0,50,300,100]);
    expect(fit(400,800)).toEqual([100,0,100,200]);
    expect(()=>fit(0,0)).toThrow();
  });
  it('ignores an old response after a retry or reset',()=>{
    const requests: any[]=[];
    vi.stubGlobal('window',globalThis);
    vi.stubGlobal('Image',class {constructor(){requests.push(this)}});
    try {
      const preview=new Preview();
      const ready=vi.fn(),failed=vi.fn();
      preview.load('a',ready,failed);
      preview.load('b',ready,failed);
      expect(requests[0].crossOrigin).toBe('anonymous');
      requests[0].onload();
      preview.invalidate();
      requests[1].onerror();
      expect(ready).not.toHaveBeenCalled();
      expect(failed).not.toHaveBeenCalled();
      preview.load('c',ready,failed);
      requests[2].onload();
      expect(ready).toHaveBeenCalledExactlyOnceWith(requests[2]);
    } finally {vi.unstubAllGlobals();}
  });
});
