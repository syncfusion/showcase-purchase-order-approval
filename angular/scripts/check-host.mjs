import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync} from 'node:fs';

test('Showcase routing and static resources', {timeout:20000}, async t=>{
  assert.ok(existsSync('dist/po/server.mjs'),'Run npm run build first');
  const child=spawn(process.execPath,['dist/po/server.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:'0'}});
  t.after(()=>child.kill());
  const [message]=await once(child.stdout,'data');
  const host='http://127.0.0.1:'+String(message).match(/port (\d+)/)[1];
  const prefix='/custom-signature/angular';
  const redirect=await fetch(host+prefix+'?test=1',{redirect:'manual'});
  assert.equal(redirect.status,301);
  assert.equal(redirect.headers.get('location'),prefix+'/?test=1');
  for(const path of ['', '/',prefix,prefix+'/']){
    await t.test(host+path,async()=>{
      const base=path.startsWith(prefix)?prefix+'/':'/';
      const response=await fetch(host+path);
      assert.equal(response.status,200);
      assert.equal(response.url,host+base);
      const html=await response.text();
      assert.ok(html.includes('<base href="'+base+'">'));
      const script=html.match(/<script src="([^"]+)"/)[1];
      assert.ok(script.startsWith(base+'assets/main-'));
      for(const [url,type] of [[script,'text/javascript'],[base+'order.json','application/json'],[base+'documents/PO-2026-0148.pdf','application/pdf'],[base+'pdfium/pdfium.wasm','application/wasm'],[base+'images/signature.png','image/png'],[base+'images/manager-signature.png','image/png']]){
        const asset=await fetch(host+url,{method:'HEAD'});
        assert.equal(asset.status,200);
        assert.equal(asset.headers.get('content-type'),type);
      }
      assert.equal(await (await fetch(host+base+'review/order')).text(),html);
      assert.equal((await fetch(host+base+'assets/missing.js')).status,404);
      assert.equal((await (await fetch(host+base+'healthz')).json()).status,'ok');
    });
  }
});
