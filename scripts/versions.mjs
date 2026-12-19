import {readFileSync} from 'node:fs';
const {pwa,sdk}=JSON.parse(readFileSync(new URL('../versions.json',import.meta.url),'utf8'));
console.log(`Rio AI PWA: ${pwa.version} (cache revision ${pwa.cacheRevision})`);
console.log(`Rio AI SDK: ${sdk.version}`);
