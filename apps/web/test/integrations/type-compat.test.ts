import { describe, expect, it } from 'vitest';
import {
  getCompatibility,
  oracleTypeFamily,
  postgresTypeFamily,
} from '../../src/lib/integrations/type-compat';

describe('type compatibility', () => {
  it('classifies common Oracle types', () => {
    expect(oracleTypeFamily('VARCHAR2')).toBe('string');
    expect(oracleTypeFamily('NUMBER')).toBe('number');
    expect(oracleTypeFamily('DATE')).toBe('date');
    expect(oracleTypeFamily('TIMESTAMP(6) WITH TIME ZONE')).toBe('date');
    expect(oracleTypeFamily('BLOB')).toBe('binary');
    expect(oracleTypeFamily('JSON')).toBe('json');
    expect(oracleTypeFamily('SDO_GEOMETRY')).toBe('other');
  });

  it('classifies common Postgres types', () => {
    expect(postgresTypeFamily('character varying', 'varchar')).toBe('string');
    expect(postgresTypeFamily('numeric', 'numeric')).toBe('number');
    expect(postgresTypeFamily('timestamp with time zone', 'timestamptz')).toBe(
      'date'
    );
    expect(postgresTypeFamily('boolean', 'bool')).toBe('boolean');
    expect(postgresTypeFamily('bytea', 'bytea')).toBe('binary');
    expect(postgresTypeFamily('jsonb', 'jsonb')).toBe('json');
    expect(postgresTypeFamily('uuid', 'uuid')).toBe('string');
  });

  it('flags matching, text-vs-value, and incompatible pairs', () => {
    expect(getCompatibility('string', 'string').status).toBe('compatible');
    expect(getCompatibility('number', 'number').status).toBe('compatible');
    expect(getCompatibility('number', 'string').status).toBe('warning');
    expect(getCompatibility('date', 'string').status).toBe('warning');
    expect(getCompatibility('other', 'string').status).toBe('warning');
    expect(getCompatibility('binary', 'number').status).toBe('incompatible');
  });
});
