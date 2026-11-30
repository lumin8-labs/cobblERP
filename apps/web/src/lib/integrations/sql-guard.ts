export const MAX_SQL_LENGTH = 10_000;
export const MAX_QUERY_ROWS = 200;
export const QUERY_TIMEOUT_MS = 15_000;

const FORBIDDEN_KEYWORDS =
  /\b(insert|update|delete|merge|drop|alter|create|truncate|grant|revoke|call|execute|begin|declare|commit|rollback|lock|upsert|replace)\b/i;
const FORBIDDEN_LOCKING = /\bfor\s+(update|share)\b/i;

export class ReadOnlySqlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReadOnlySqlError';
  }
}

function maskQuotedSegments(sql: string): string {
  let output = '';
  let index = 0;

  while (index < sql.length) {
    const char = sql[index];

    if (char === "'" || char === '"') {
      const quote = char;
      output += ' ';
      index += 1;

      while (index < sql.length) {
        const current = sql[index];
        if (current === quote) {
          if (sql[index + 1] === quote) {
            output += '  ';
            index += 2;
            continue;
          }
          output += ' ';
          index += 1;
          break;
        }
        output += ' ';
        index += 1;
      }
      continue;
    }

    output += char;
    index += 1;
  }

  return output;
}

function stripComments(sql: string): string {
  return sql
    .replace(/--[^\n\r]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ');
}

export function assertReadOnlySql(rawSql: string): string {
  const trimmed = rawSql.trim();

  if (!trimmed) {
    throw new ReadOnlySqlError('Enter a SQL query to run.');
  }
  if (trimmed.length > MAX_SQL_LENGTH) {
    throw new ReadOnlySqlError(
      `Query must be at most ${MAX_SQL_LENGTH} characters.`
    );
  }

  let sql = trimmed;
  if (sql.endsWith(';')) {
    sql = sql.slice(0, -1).trimEnd();
  }
  if (sql.includes(';')) {
    throw new ReadOnlySqlError('Only a single SQL statement is allowed.');
  }

  const masked = maskQuotedSegments(sql);
  const withoutComments = stripComments(masked).trim();

  if (!/^(select|with)\b/i.test(withoutComments)) {
    throw new ReadOnlySqlError(
      'Only SELECT queries (or WITH … SELECT) are allowed in read-only mode.'
    );
  }
  if (FORBIDDEN_KEYWORDS.test(withoutComments)) {
    throw new ReadOnlySqlError(
      'This query contains a statement that is not allowed in read-only mode.'
    );
  }
  if (FORBIDDEN_LOCKING.test(withoutComments)) {
    throw new ReadOnlySqlError('Locking clauses are not allowed.');
  }

  return sql;
}
