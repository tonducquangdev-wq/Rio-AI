import {spawnSync} from 'node:child_process';
for(const [file,extra] of [
  ['tests/rio53-test.cjs',{}],
  ['tests/rio53-test.cjs',{RIO_IOS_TEST:'1'}],
  ['tests/rio53-test.cjs',{RIO_MIGRATION_TEST:'1'}],
  ['tests/rio53-pwa-test.cjs',{}],
  ['tests/rio60-live-test.cjs',{}],
  ['tests/rio-sdk-test.cjs',{}],
  ['tests/rio-shared-test.mjs',{}],
  ['tests/rio-sdk-voice-test.cjs',{}],
  ['tests/rio-sdk-cache-test.cjs',{}]
]){
  const env={...process.env};delete env.RIO_IOS_TEST;delete env.RIO_MIGRATION_TEST;
  const result=spawnSync(process.execPath,[file],{stdio:'inherit',env:{...env,...extra}});
  if(result.status!==0)process.exit(result.status||1);
}
