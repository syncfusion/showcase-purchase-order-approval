import {copyFileSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync} from 'node:fs';
const {showcase,version}=JSON.parse(readFileSync('package.json','utf8'));
const base = '/' + showcase.id + '/' + showcase.platform + '/';
const out='dist/po/browser/';
let html=readFileSync(out+'index.html','utf8');
if (!html.includes('<base href="'+base+'">')) throw Error('Angular baseHref must match the Showcase route');
mkdirSync(out+'assets',{recursive:true});
// Keep dynamic imports next to the entry bundle. The viewer loads its own
// themes, order, images and PDFium files relative to the document base.
for(const file of readdirSync(out)){
  if(!file.endsWith('.js') && !/^styles-.*\.css$/.test(file) && file!=='media') continue;
  renameSync(out+file,out+'assets/'+file);
  html=html.replaceAll('"'+file+'"','"'+base+'assets/'+file+'"');
}
if(!html.includes('src="'+base+'assets/main-')) throw Error('Missing prefixed entry bundle');
writeFileSync(out+'index.html',html);
writeFileSync('dist/po/package.json', JSON.stringify({name:showcase.id,version,showcase,private:true,scripts:{start:'node server.mjs'}},null,2));
copyFileSync('scripts/server.mjs','dist/po/server.mjs');
