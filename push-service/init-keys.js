// Only for the first deployment. Further deployments retain Worker secrets.
import {generateKeyPairSync} from 'node:crypto'
import {writeFileSync} from 'node:fs'
const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
const key=pair.privateKey.export({format:'jwk'})
const PUBLIC_KEY=Buffer.concat([Buffer.from([4]),Buffer.from(key.x,'base64url'),Buffer.from(key.y,'base64url')]).toString('base64url')
writeFileSync(process.argv[2],JSON.stringify({PUBLIC_KEY,PRIVATE_KEY:key.d}),{mode:0o600,flag:'wx'})
