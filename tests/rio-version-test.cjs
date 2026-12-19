'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const versions=require('../versions.json');
const read=path=>fs.readFileSync(path,'utf8');
const semver=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const product=process.env.RIO_PRODUCT;
assert.ok(['pwa','sdk'].includes(product),'Run via npm run test:pwa or test:sdk');
assert.match(versions[product].version,semver);
assert.equal(require('../package.json').version,undefined,'Private workspace must not have a product-wide version');
const readme=read('README.md');
const label=product==='pwa'?'PWA':'SDK';
assert.ok(readme.includes(`| Rio AI ${label} | ${versions[product].version} |`),'Update current version in README');
if(product==='pwa'){
  const {version,cacheRevision}=versions.pwa;
  assert.ok(Number.isSafeInteger(cacheRevision)&&cacheRevision>0);
  const html=read('dist/index.html');
  assert.ok(html.includes(`<title>Rio ${version} —`));
  assert.ok(html.includes(`class="note version-note">Rio ${version}</p>`));
  assert.doesNotMatch(html,/<script[^>]+src=["'][^"']*\/sdk\/rio\.js/);
  const sw=read('dist/sw.js');
  assert.ok(sw.includes(`const CACHE="rio-static-${cacheRevision}";`));
  const htmlAssets=[...html.matchAll(/(?:src|href)="([^"]+\?v=\d+)"/g)].map(m=>m[1]);
  assert.ok(htmlAssets.length>0);
  const manifest=JSON.parse(read('dist/manifest.json'));
  const assets=[...htmlAssets,...manifest.icons.map(icon=>icon.src)];
  const swAssets=[...sw.matchAll(/\["([^"]+\?v=\d+)"/g)].map(m=>m[1]);
  assert.ok(swAssets.length>0);
  for(const asset of [...assets,...swAssets]){
    assert.ok(asset.endsWith(`?v=${cacheRevision}`),`Old cache revision: ${asset}`);
  }
  for(const asset of assets)assert.ok(swAssets.includes(asset),`Missing SW asset: ${asset}`);
  assert.doesNotMatch(sw,/\["sdk\//);
}else{
  const {version}=versions.sdk;
  assert.equal(require('../dist/sdk/rio.js').VERSION,version);
  assert.ok(read('dist/sdk/rio.js').startsWith(`/*! Rio AI SDK ${version} —`));
  const demo=read('dist/sdk/demo.html');
  assert.ok(demo.includes(`<title>Rio AI ${version} SDK — Demo</title>`));
  assert.match(demo,/<script src="\.\/rio\.js"><\/script>/);
}
console.log(`PASS: independent Rio ${label} version metadata, release documentation and runtime version consistency.`);
