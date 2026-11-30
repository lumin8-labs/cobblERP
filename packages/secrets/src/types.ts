export interface SecretContext {
  organizationId: string;
  kind: string;
  name: string;
}

export interface MasterKeySet {
  activeKeyId: string;
  keys: Map<string, Buffer>;
}

export interface GeneratedMasterKey {
  keyId: string;
  key: string;
}
