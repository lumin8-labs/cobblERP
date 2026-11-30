import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'node:crypto';
import { parseMasterKeys } from './keys';
import type { MasterKeySet, SecretContext } from './types';

const PAYLOAD_PREFIX = 'sv1';
const ALGORITHM = 'aes-256-gcm';
const DEK_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

function contextAad(context: SecretContext): Buffer {
  const { organizationId, kind, name } = context;
  if (!organizationId || !kind || !name) {
    throw new Error('Secret context requires organizationId, kind, and name.');
  }
  return Buffer.from(`${organizationId}:${kind}:${name}`, 'utf8');
}

function resolveKeys(masterKeys?: MasterKeySet): MasterKeySet {
  return masterKeys ?? parseMasterKeys();
}

function getKey(masterKeys: MasterKeySet, keyId: string): Buffer {
  const key = masterKeys.keys.get(keyId);
  if (!key) {
    throw new Error(
      `Master key "${keyId}" is not available. Check SECRETS_MASTER_KEYS.`
    );
  }
  return key;
}

function encryptWithKey(
  plaintext: Buffer,
  key: Buffer,
  aad?: Buffer
): { iv: Buffer; tag: Buffer; ciphertext: Buffer } {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  if (aad) cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return { iv, tag: cipher.getAuthTag(), ciphertext };
}

function decryptWithKey(
  ciphertext: Buffer,
  key: Buffer,
  iv: Buffer,
  tag: Buffer,
  aad?: Buffer
): Buffer {
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  if (aad) decipher.setAAD(aad);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function parsePayload(payload: string): {
  keyId: string;
  wrapIv: Buffer;
  wrapTag: Buffer;
  wrappedDek: Buffer;
  dataIv: Buffer;
  dataTag: Buffer;
  ciphertext: Buffer;
} {
  const parts = payload.split(':');
  if (parts.length !== 8 || parts[0] !== PAYLOAD_PREFIX) {
    throw new Error('Unsupported secret payload format.');
  }

  const [
    ,
    keyId,
    wrapIv,
    wrapTag,
    wrappedDek,
    dataIv,
    dataTag,
    ciphertext,
  ] = parts;

  const decoded = {
    keyId,
    wrapIv: Buffer.from(wrapIv, 'base64'),
    wrapTag: Buffer.from(wrapTag, 'base64'),
    wrappedDek: Buffer.from(wrappedDek, 'base64'),
    dataIv: Buffer.from(dataIv, 'base64'),
    dataTag: Buffer.from(dataTag, 'base64'),
    ciphertext: Buffer.from(ciphertext, 'base64'),
  };

  if (
    decoded.wrapIv.length !== IV_BYTES ||
    decoded.dataIv.length !== IV_BYTES ||
    decoded.wrapTag.length !== TAG_BYTES ||
    decoded.dataTag.length !== TAG_BYTES
  ) {
    throw new Error('Unsupported secret payload format.');
  }

  return decoded;
}

export function encryptSecretValue(
  plaintext: string,
  context: SecretContext,
  masterKeys?: MasterKeySet
): string {
  if (!plaintext) {
    throw new Error('Cannot encrypt an empty secret.');
  }

  const keys = resolveKeys(masterKeys);
  const keyId = keys.activeKeyId;
  const kek = getKey(keys, keyId);
  const dek = randomBytes(DEK_BYTES);
  const aad = contextAad(context);

  const data = encryptWithKey(Buffer.from(plaintext, 'utf8'), dek, aad);
  const wrapped = encryptWithKey(dek, kek);

  return [
    PAYLOAD_PREFIX,
    keyId,
    wrapped.iv.toString('base64'),
    wrapped.tag.toString('base64'),
    wrapped.ciphertext.toString('base64'),
    data.iv.toString('base64'),
    data.tag.toString('base64'),
    data.ciphertext.toString('base64'),
  ].join(':');
}

export function decryptSecretValue(
  payload: string,
  context: SecretContext,
  masterKeys?: MasterKeySet
): string {
  const keys = resolveKeys(masterKeys);
  const parsed = parsePayload(payload);
  const kek = getKey(keys, parsed.keyId);

  const dek = decryptWithKey(
    parsed.wrappedDek,
    kek,
    parsed.wrapIv,
    parsed.wrapTag
  );

  const plaintext = decryptWithKey(
    parsed.ciphertext,
    dek,
    parsed.dataIv,
    parsed.dataTag,
    contextAad(context)
  );

  return plaintext.toString('utf8');
}

export function rewrapSecretValue(
  payload: string,
  context: SecretContext,
  targetKeyId: string,
  masterKeys?: MasterKeySet
): string {
  const keys = resolveKeys(masterKeys);
  const parsed = parsePayload(payload);
  const sourceKek = getKey(keys, parsed.keyId);
  const targetKek = getKey(keys, targetKeyId);

  // Validate the payload belongs to this tenant/field before rotating it.
  const dek = decryptWithKey(
    parsed.wrappedDek,
    sourceKek,
    parsed.wrapIv,
    parsed.wrapTag
  );
  decryptWithKey(
    parsed.ciphertext,
    dek,
    parsed.dataIv,
    parsed.dataTag,
    contextAad(context)
  );

  const wrapped = encryptWithKey(dek, targetKek);

  return [
    PAYLOAD_PREFIX,
    targetKeyId,
    wrapped.iv.toString('base64'),
    wrapped.tag.toString('base64'),
    wrapped.ciphertext.toString('base64'),
    parsed.dataIv.toString('base64'),
    parsed.dataTag.toString('base64'),
    parsed.ciphertext.toString('base64'),
  ].join(':');
}

export function getPayloadKeyId(payload: string): string {
  return parsePayload(payload).keyId;
}
