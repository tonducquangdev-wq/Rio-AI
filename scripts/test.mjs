import {spawnSync} from 'node:child_process';

const suites={
  pwa:[
    ['tests/rio-version-test.cjs',{RIO_PRODUCT:'pwa'}],
    ['tests/rio53-test.cjs',{}],
    ['tests/rio53-test.cjs',{RIO_IOS_TEST:'1'}],
    ['tests/rio53-test.cjs',{RIO_MIGRATION_TEST:'1'}],
    ['tests/rio53-pwa-test.cjs',{}],
    ['tests/rio60-live-test.cjs',{}]
  ],
  sdk:[
    ['tests/rio-version-test.cjs',{RIO_PRODUCT:'sdk'}],
    ['tests/rio-sdk-test.cjs',{}],
    ['tests/rio-shared-test.mjs',{}],
    ['tests/rio-sdk-voice-test.cjs',{}],
    ['tests/rio-kokoro-voice-test.cjs',{}],
    ['tests/rio-whisper-capture-test.cjs',{}],
    ['tests/rio-whisper-server-test.mjs',{}],
    ['tests/rio-sdk-cache-test.cjs',{}],
    ['tests/rio-agent-test.cjs',{}],
    ['tests/rio-agent-server-test.mjs',{}],
    ['tests/rio-agent-demo-test.cjs',{}]
  ]
};
const group=process.argv[2]||'all';
if(!['all','pwa','sdk'].includes(group)||process.argv.length>3){
  console.error('Usage: node scripts/test.mjs [pwa|sdk|all]');
  process.exit(1);
}
for(const [file,extra] of group==='all'?[...suites.pwa,...suites.sdk]:suites[group]){
  const env={...process.env};
  for(const key of ['RIO_IOS_TEST','RIO_MIGRATION_TEST','RIO_PRODUCT'])delete env[key];
  const result=spawnSync(process.execPath,[file],{stdio:'inherit',env:{...env,...extra}});
  if(result.status!==0)process.exit(result.status||1);
}
