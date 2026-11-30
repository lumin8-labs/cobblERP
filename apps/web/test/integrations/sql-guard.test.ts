import { describe, expect, it } from 'vitest';
import {
  assertReadOnlySql,
  MAX_SQL_LENGTH,
  ReadOnlySqlError,
} from '../../src/lib/integrations/sql-guard';

describe('read-only SQL guard', () => {
  it('accepts SELECT and WITH queries', () => {
    expect(assertReadOnlySql('SELECT * FROM dual')).toBe(
      'SELECT * FROM dual'
    );
    expect(assertReadOnlySql('select 1 from dual;')).toBe(
      'select 1 from dual'
    );
    expect(
      assertReadOnlySql(
        'WITH sample AS (SELECT 1 AS value FROM dual) SELECT * FROM sample'
      )
    ).toContain('WITH sample');
  });

  it('accepts leading comments and quoted forbidden words', () => {
    expect(
      assertReadOnlySql('-- just a read\nSELECT 1 FROM dual')
    ).toContain('SELECT 1');
    expect(
      assertReadOnlySql("SELECT 'delete' AS word FROM dual")
    ).toContain("'delete'");
    expect(assertReadOnlySql('SELECT created_at FROM orders')).toContain(
      'created_at'
    );
  });

  it('rejects non-select and multi-statement SQL', () => {
    expect(() => assertReadOnlySql('DELETE FROM orders')).toThrow(
      ReadOnlySqlError
    );
    expect(() =>
      assertReadOnlySql('SELECT 1 FROM dual; DROP TABLE users')
    ).toThrow(ReadOnlySqlError);
    expect(() => assertReadOnlySql('BEGIN NULL; END;')).toThrow(
      ReadOnlySqlError
    );
  });

  it('rejects locking clauses and DDL/DML keywords', () => {
    expect(() =>
      assertReadOnlySql('SELECT * FROM orders FOR UPDATE')
    ).toThrow(ReadOnlySqlError);
    expect(() => assertReadOnlySql('CREATE TABLE x (id NUMBER)')).toThrow(
      ReadOnlySqlError
    );
    expect(() =>
      assertReadOnlySql('UPDATE orders SET status = 1')
    ).toThrow(ReadOnlySqlError);
  });

  it('rejects empty and oversized SQL', () => {
    expect(() => assertReadOnlySql('   ')).toThrow(ReadOnlySqlError);
    expect(() =>
      assertReadOnlySql(`SELECT ${'x'.repeat(MAX_SQL_LENGTH)} FROM dual`)
    ).toThrow(ReadOnlySqlError);
  });
});
