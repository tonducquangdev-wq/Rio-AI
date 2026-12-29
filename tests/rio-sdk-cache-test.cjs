'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = path => fs.readFileSync(path, 'utf8');

// Guard the actual Cloudflare deploy artifact, not just local server defaults.
const headers = read('dist/_headers');
const lines = headers.split(/\r?\n/).filter(line => line.trim() && !line.trim().startsWith('#'));
assert.deepEqual(lines.map(line=>line.trim()), [
  '/sdk/*',
  'Cache-Control: public, no-cache, max-age=0, must-revalidate'
]);
const routes = JSON.parse(read('dist/_routes.json'));
assert.deepEqual(routes.include,['/api/rio-chat','/api/rio-transcribe']); // SDK stays a static asset.
const demo = read('dist/sdk/demo.html');
assert.match(demo, /<script src="\.\/rio\.js"><\/script>/);
assert.match(demo, /https:\/\/rio-ai\.pages\.dev\/sdk\/rio\.js"/);
assert.doesNotMatch(demo, /rio\.js\?/);
const readme = read('README.md');
assert.match(readme, /<script src="https:\/\/rio-ai\.pages\.dev\/sdk\/rio\.js"><\/script>/);
assert.doesNotMatch(readme, /<script src="https:\/\/rio-ai\.pages\.dev\/sdk\/rio\.js\?/);
assert.equal(require('../dist/sdk/rio.js').VERSION, require('../versions.json').sdk.version);
console.log('PASS: SDK stable URL, Cloudflare cache revalidation, static routing, version consistency and unversioned embed documentation.');
