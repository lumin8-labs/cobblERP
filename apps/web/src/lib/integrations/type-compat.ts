export type TypeFamily =
  | 'string'
  | 'number'
  | 'date'
  | 'boolean'
  | 'binary'
  | 'json'
  | 'other';

export type Compatibility = 'compatible' | 'warning' | 'incompatible';

export interface CompatibilityResult {
  status: Compatibility;
  message: string;
}

const ORACLE_FAMILIES: Array<[TypeFamily, RegExp]> = [
  ['string', /^(char|nchar|varchar|varchar2|nvarchar2|clob|nclob|long|rowid|urowid)\b/],
  ['number', /^(number|integer|int|smallint|decimal|numeric|float|binary_float|binary_double)\b/],
  ['date', /^(date|timestamp|interval)\b/],
  ['boolean', /^boolean\b/],
  ['binary', /^(raw|blob|long raw|bfile)\b/],
  ['json', /^(json|xmltype)\b/],
];

const POSTGRES_FAMILIES: Array<[TypeFamily, RegExp]> = [
  ['string', /^(character varying|character|text|varchar|char|citext|name|bpchar|uuid)\b/],
  ['number', /^(integer|bigint|smallint|numeric|decimal|real|double precision|money|serial|bigserial|smallserial)\b/],
  ['date', /^(date|timestamp|time|interval)\b/],
  ['boolean', /^boolean\b/],
  ['binary', /^bytea\b/],
  ['json', /^(json|jsonb)\b/],
];

function matchFamily(
  value: string,
  mappings: Array<[TypeFamily, RegExp]>
): TypeFamily {
  const normalized = value.trim().toLowerCase();
  for (const [family, pattern] of mappings) {
    if (pattern.test(normalized)) return family;
  }
  return 'other';
}

export function oracleTypeFamily(dataType: string): TypeFamily {
  return matchFamily(dataType, ORACLE_FAMILIES);
}

export function postgresTypeFamily(dataType: string, udtName = ''): TypeFamily {
  const fromDataType = matchFamily(dataType, POSTGRES_FAMILIES);
  if (fromDataType !== 'other') return fromDataType;
  return matchFamily(udtName, POSTGRES_FAMILIES);
}

export function getCompatibility(
  oracle: TypeFamily,
  postgres: TypeFamily
): CompatibilityResult {
  if (oracle === postgres) {
    return { status: 'compatible', message: 'Matching type families.' };
  }
  if (oracle === 'other' || postgres === 'other') {
    return {
      status: 'warning',
      message: 'Unrecognized type; verify the values compare as expected.',
    };
  }
  const textWithValue =
    (oracle === 'string' && ['number', 'date'].includes(postgres)) ||
    (postgres === 'string' && ['number', 'date'].includes(oracle));
  if (textWithValue) {
    return {
      status: 'warning',
      message: 'Text vs value type; values are compared as text.',
    };
  }
  return {
    status: 'incompatible',
    message: 'These type families are unlikely to match.',
  };
}
