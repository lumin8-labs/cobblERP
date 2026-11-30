import { generateMasterKey } from '@repo/secrets';

const keyId = process.argv[2] || 'v1';
const generated = generateMasterKey(keyId);
const map = { [generated.keyId]: generated.key };

console.log(`SECRETS_MASTER_KEYS='${JSON.stringify(map)}'`);
console.log(`SECRETS_ACTIVE_KEY_VERSION='${generated.keyId}'`);
