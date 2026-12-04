'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  InlineLoading,
  InlineNotification,
  Select,
  SelectItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  TextInput,
  Tile,
  Toggle,
} from '@carbon/react';
import { QueryQueue, Renew } from '@carbon/icons-react';
import {
  getCompatibility,
  oracleTypeFamily,
  postgresTypeFamily,
} from '@/lib/integrations/type-compat';

interface OracleTableRef {
  owner: string;
  table: string;
}

interface OracleColumn {
  name: string;
  dataType: string;
  dataLength: number | null;
  dataPrecision: number | null;
  dataScale: number | null;
  nullable: boolean;
  position: number;
}

interface PgColumn {
  name: string;
  dataType: string;
  udtName: string;
  nullable: boolean;
  position: number;
}

interface PgTable {
  table: string;
  label: string;
}

interface CheckResult {
  oracle: { count: number; truncated: boolean };
  postgres: { count: number; truncated: boolean };
  missingCount: number;
  missingSample: string[];
  extraCount: number;
  extraSample: string[];
  key: { oracleColumn: string; postgresColumn: string };
  normalized: { caseInsensitive: boolean; numeric: boolean };
  durationMs: number;
}

const NORMALIZE_PATTERN = /[^a-z0-9]/g;

function normalizeName(name: string): string {
  return name.toLowerCase().replace(NORMALIZE_PATTERN, '');
}

function autoMapping(
  oracleColumns: OracleColumn[],
  pgColumns: PgColumn[]
): Record<string, string> {
  const byName = new Map<string, string>();
  for (const column of pgColumns) {
    const key = normalizeName(column.name);
    if (!byName.has(key)) byName.set(key, column.name);
  }

  const mapping: Record<string, string> = {};
  for (const column of oracleColumns) {
    const match = byName.get(normalizeName(column.name));
    if (match) mapping[column.name] = match;
  }
  return mapping;
}

function tableKey(ref: OracleTableRef): string {
  return `${ref.owner}::${ref.table}`;
}

export function SyncMappingPanel() {
  const [forbidden, setForbidden] = useState(false);

  const [loadingOracleTables, setLoadingOracleTables] = useState(false);
  const [oracleOwners, setOracleOwners] = useState<string[]>([]);
  const [oracleTables, setOracleTables] = useState<OracleTableRef[]>([]);
  const [oracleTablesTruncated, setOracleTablesTruncated] = useState(false);
  const [owner, setOwner] = useState('');
  const [oracleTableKey, setOracleTableKey] = useState('');
  const [tableFilter, setTableFilter] = useState('');
  const [oracleError, setOracleError] = useState<string | null>(null);

  const [pgTables, setPgTables] = useState<PgTable[]>([]);
  const [pgTable, setPgTable] = useState('');

  const [loadingColumns, setLoadingColumns] = useState(false);
  const [oracleColumns, setOracleColumns] = useState<OracleColumn[]>([]);
  const [pgColumns, setPgColumns] = useState<PgColumn[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [keyOracleColumn, setKeyOracleColumn] = useState('');

  const [caseInsensitive, setCaseInsensitive] = useState(false);
  const [maxRows, setMaxRows] = useState('5000');

  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);

  const selectedOracleTable = useMemo(() => {
    if (!oracleTableKey) return null;
    return (
      oracleTables.find((entry) => tableKey(entry) === oracleTableKey) ?? null
    );
  }, [oracleTableKey, oracleTables]);

  const handleForbidden = useCallback(() => {
    setForbidden(true);
  }, []);

  const loadPostgresTables = useCallback(async () => {
    try {
      const response = await fetch(
        '/api/integrations/shoetech/sync/tables?side=postgres',
        { cache: 'no-store' }
      );
      if (response.status === 403) {
        handleForbidden();
        return;
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) return;
      setPgTables((payload.data?.tables ?? []) as PgTable[]);
    } catch {
      // Non-fatal; the select stays empty.
    }
  }, [handleForbidden]);

  const loadOracleTables = useCallback(
    async (nextOwner: string) => {
      setLoadingOracleTables(true);
      setOracleError(null);
      try {
        const params = new URLSearchParams({ side: 'oracle' });
        if (nextOwner) params.set('owner', nextOwner);
        const response = await fetch(
          `/api/integrations/shoetech/sync/tables?${params.toString()}`,
          { cache: 'no-store' }
        );
        if (response.status === 403) {
          handleForbidden();
          return;
        }
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          setOracleTables([]);
          setOracleOwners([]);
          setOracleTablesTruncated(false);
          setOracleError(
            payload.error || 'Unable to load the Oracle table catalog.'
          );
          return;
        }
        const owners = (payload.data?.owners ?? []) as string[];
        const tables = (payload.data?.tables ?? []) as OracleTableRef[];
        if (!nextOwner) setOracleOwners(owners);
        setOracleTables(tables);
        setOracleTablesTruncated(Boolean(payload.data?.truncated));
      } catch {
        setOracleError('Network error while loading Oracle tables.');
      } finally {
        setLoadingOracleTables(false);
      }
    },
    [handleForbidden]
  );

  useEffect(() => {
    void loadPostgresTables();
  }, [loadPostgresTables]);

  useEffect(() => {
    void loadOracleTables(owner);
    setOracleTableKey('');
  }, [owner, loadOracleTables]);

  useEffect(() => {
    if (!selectedOracleTable) {
      setOracleColumns([]);
      return;
    }
    let active = true;
    setLoadingColumns(true);
    setOracleError(null);
    (async () => {
      try {
        const params = new URLSearchParams({
          side: 'oracle',
          owner: selectedOracleTable.owner,
          table: selectedOracleTable.table,
        });
        const response = await fetch(
          `/api/integrations/shoetech/sync/columns?${params.toString()}`,
          { cache: 'no-store' }
        );
        if (response.status === 403) {
          handleForbidden();
          return;
        }
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (active) {
            setOracleColumns([]);
            setOracleError(
              payload.error || 'Unable to load Oracle columns.'
            );
          }
          return;
        }
        if (active) {
          setOracleColumns((payload.data?.columns ?? []) as OracleColumn[]);
        }
      } catch {
        if (active) setOracleError('Network error while loading Oracle columns.');
      } finally {
        if (active) setLoadingColumns(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedOracleTable, handleForbidden]);

  useEffect(() => {
    if (!pgTable) {
      setPgColumns([]);
      return;
    }
    let active = true;
    setLoadingColumns(true);
    (async () => {
      try {
        const params = new URLSearchParams({
          side: 'postgres',
          table: pgTable,
        });
        const response = await fetch(
          `/api/integrations/shoetech/sync/columns?${params.toString()}`,
          { cache: 'no-store' }
        );
        if (response.status === 403) {
          handleForbidden();
          return;
        }
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (active) {
            setPgColumns([]);
            setError(payload.error || 'Unable to load Postgres columns.');
          }
          return;
        }
        if (active) {
          setPgColumns((payload.data?.columns ?? []) as PgColumn[]);
        }
      } catch {
        if (active) setError('Network error while loading Postgres columns.');
      } finally {
        if (active) setLoadingColumns(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [pgTable, handleForbidden]);

  useEffect(() => {
    setMapping(autoMapping(oracleColumns, pgColumns));
    setKeyOracleColumn('');
    setResult(null);
  }, [oracleColumns, pgColumns]);

  const filteredTables = useMemo(() => {
    const filter = tableFilter.trim().toLowerCase();
    if (!filter) return oracleTables;
    return oracleTables.filter((entry) =>
      entry.table.toLowerCase().includes(filter)
    );
  }, [oracleTables, tableFilter]);

  const pgByName = useMemo(() => {
    const map = new Map<string, PgColumn>();
    for (const column of pgColumns) map.set(column.name, column);
    return map;
  }, [pgColumns]);

  const mappedKeyOptions = useMemo(() => {
    return Object.entries(mapping)
      .filter(([, pgName]) => Boolean(pgName))
      .map(([oracleName, pgName]) => ({ oracleName, pgName }));
  }, [mapping]);

  const handleMappingChange = (oracleName: string, pgName: string) => {
    setMapping((previous) => ({ ...previous, [oracleName]: pgName }));
    if (keyOracleColumn === oracleName && !pgName) {
      setKeyOracleColumn('');
    }
  };

  const handleReset = () => {
    setOracleTableKey('');
    setOracleColumns([]);
    setPgTable('');
    setPgColumns([]);
    setMapping({});
    setKeyOracleColumn('');
    setResult(null);
    setError(null);
    setTableFilter('');
  };

  const canCheck =
    Boolean(selectedOracleTable) &&
    Boolean(pgTable) &&
    Boolean(keyOracleColumn) &&
    Boolean(mapping[keyOracleColumn]);

  const handleCheck = async () => {
    if (!selectedOracleTable || !canCheck) return;
    setChecking(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch('/api/integrations/shoetech/sync/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          oracle: {
            owner: selectedOracleTable.owner,
            table: selectedOracleTable.table,
            keyColumn: keyOracleColumn,
          },
          postgres: {
            table: pgTable,
            keyColumn: mapping[keyOracleColumn],
          },
          options: {
            caseInsensitive,
            maxRows: Number(maxRows) || undefined,
          },
        }),
      });
      if (response.status === 403) {
        handleForbidden();
        return;
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error || 'Unable to compare the selected tables.');
        return;
      }
      setResult(payload.data as CheckResult);
    } catch {
      setError('Network error while comparing the selected tables.');
    } finally {
      setChecking(false);
    }
  };

  if (forbidden) {
    return (
      <Tile className="cobbl-settings-card">
        <h2 className="cobbl-section-heading">Data mapping &amp; reconciliation</h2>
        <p className="cobbl-body-muted">
          Only workspace owners and admins can map Shoetech tables or check for
          missing records.
        </p>
      </Tile>
    );
  }

  return (
    <Stack gap={6}>
      <Tile className="cobbl-settings-card">
        <div className="cobbl-inline-row">
          <div>
            <h2 className="cobbl-section-heading">
              Data mapping &amp; missing-record check
            </h2>
            <p className="cobbl-body-muted">
              Pick a Shoetech Oracle table and a CobblERP Postgres table, match
              the columns, then preview which Oracle records are missing in
              Postgres.
            </p>
          </div>
          <Tag type="outline">Read-only</Tag>
        </div>

        <div className="cobbl-notification-wrap">
          <InlineNotification
            kind="info"
            role="status"
            title="Nothing is written"
            subtitle="This preview only runs SELECT statements. No records are created, updated, or deleted in Oracle or Postgres."
            hideCloseButton
          />
        </div>

        <Stack gap={5}>
          <div className="cobbl-inline-cluster">
            <Select
              id="sync-oracle-owner"
              labelText="Oracle schema / owner"
              value={owner}
              onChange={(event) => setOwner(event.target.value)}
            >
              <SelectItem value="" text="All schemas" />
              {oracleOwners.map((entry) => (
                <SelectItem key={entry} value={entry} text={entry} />
              ))}
            </Select>

            <TextInput
              id="sync-oracle-filter"
              labelText="Filter Oracle tables"
              placeholder="e.g. PRODUCT"
              value={tableFilter}
              onChange={(event) => setTableFilter(event.target.value)}
            />
          </div>

          {loadingOracleTables ? (
            <InlineLoading description="Loading Oracle tables..." />
          ) : oracleError ? (
            <InlineNotification
              kind="error"
              role="alert"
              title="Oracle tables unavailable"
              subtitle={oracleError}
              hideCloseButton
            />
          ) : (
            <Select
              id="sync-oracle-table"
              labelText="Oracle table"
              value={oracleTableKey}
              onChange={(event) => {
                setOracleTableKey(event.target.value);
                setResult(null);
              }}
            >
              <SelectItem value="" text="Choose an Oracle table" />
              {filteredTables.map((entry) => (
                <SelectItem
                  key={tableKey(entry)}
                  value={tableKey(entry)}
                  text={`${entry.owner}.${entry.table}`}
                />
              ))}
            </Select>
          )}

          {oracleTablesTruncated ? (
            <Tag type="red">Oracle table list truncated</Tag>
          ) : null}

          <Select
            id="sync-pg-table"
            labelText="CobblERP Postgres table"
            value={pgTable}
            onChange={(event) => {
              setPgTable(event.target.value);
              setResult(null);
            }}
          >
            <SelectItem value="" text="Choose a Postgres table" />
            {pgTables.map((entry) => (
              <SelectItem
                key={entry.table}
                value={entry.table}
                text={entry.label}
              />
            ))}
          </Select>
        </Stack>
      </Tile>

      {loadingColumns ? (
        <Tile className="cobbl-settings-card">
          <InlineLoading description="Loading columns..." />
        </Tile>
      ) : null}

      {oracleColumns.length > 0 && pgColumns.length > 0 ? (
        <Tile className="cobbl-settings-card">
          <h2 className="cobbl-section-heading">Column mapping</h2>
          <p className="cobbl-body-muted">
            Match each Oracle column to a Postgres column. Choose one mapped
            pair as the match key used to compare records.
          </p>

          <Select
            id="sync-match-key"
            labelText="Match key (unique column pair)"
            helperText="Records are compared using only this mapped key."
            value={keyOracleColumn}
            onChange={(event) => setKeyOracleColumn(event.target.value)}
          >
            <SelectItem value="" text="Choose the match-key pair" />
            {mappedKeyOptions.map((entry) => (
              <SelectItem
                key={entry.oracleName}
                value={entry.oracleName}
                text={`${entry.oracleName} → ${entry.pgName}`}
              />
            ))}
          </Select>

          <Table size="sm" aria-label="Oracle to Postgres column mapping">
            <TableHead>
              <TableRow>
                <TableHeader>Oracle column</TableHeader>
                <TableHeader>Oracle type</TableHeader>
                <TableHeader>Postgres column</TableHeader>
                <TableHeader>Postgres type</TableHeader>
                <TableHeader>Compatibility</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {oracleColumns.map((column) => {
                const mappedName = mapping[column.name] ?? '';
                const pgColumn = pgByName.get(mappedName);
                const compatibility = pgColumn
                  ? getCompatibility(
                      oracleTypeFamily(column.dataType),
                      postgresTypeFamily(pgColumn.dataType, pgColumn.udtName)
                    )
                  : null;
                const isKey = keyOracleColumn === column.name;
                return (
                  <TableRow key={column.name}>
                    <TableCell>
                      {column.name}
                      {isKey ? (
                        <>
                          {' '}
                          <Tag type="blue">Key</Tag>
                        </>
                      ) : null}
                    </TableCell>
                    <TableCell>{column.dataType}</TableCell>
                    <TableCell>
                      <Select
                        id={`sync-map-${column.name}`}
                        labelText={`Map ${column.name}`}
                        hideLabel
                        value={mappedName}
                        onChange={(event) =>
                          handleMappingChange(column.name, event.target.value)
                        }
                      >
                        <SelectItem value="" text="Not mapped" />
                        {pgColumns.map((pg) => (
                          <SelectItem
                            key={pg.name}
                            value={pg.name}
                            text={`${pg.name} (${pg.dataType})`}
                          />
                        ))}
                      </Select>
                    </TableCell>
                    <TableCell>{pgColumn?.dataType ?? '—'}</TableCell>
                    <TableCell>
                      {compatibility ? (
                        <Tag
                          type={
                            compatibility.status === 'compatible'
                              ? 'green'
                              : compatibility.status === 'warning'
                                ? 'cool-gray'
                                : 'red'
                          }
                        >
                          {compatibility.message}
                        </Tag>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Tile>
      ) : null}

      {oracleColumns.length > 0 && pgColumns.length > 0 ? (
        <Tile className="cobbl-settings-card">
          <h2 className="cobbl-section-heading">Preview missing records</h2>
          <Stack gap={5}>
            <Toggle
              id="sync-case-insensitive"
              labelText="Case-insensitive string keys"
              labelA="Off"
              labelB="On"
              toggled={caseInsensitive}
              onToggle={(checked) => setCaseInsensitive(checked)}
            />

            <TextInput
              id="sync-max-rows"
              type="number"
              labelText="Maximum rows to compare per side"
              helperText="Up to 50,000 rows. Results are flagged when truncated."
              value={maxRows}
              onChange={(event) => setMaxRows(event.target.value)}
            />

            <div className="cobbl-form-actions">
              <Button
                type="button"
                kind="primary"
                renderIcon={checking ? undefined : QueryQueue}
                disabled={checking || !canCheck}
                onClick={() => void handleCheck()}
              >
                {checking ? (
                  <InlineLoading description="Comparing..." />
                ) : (
                  'Check missing records'
                )}
              </Button>
              <Button
                type="button"
                kind="ghost"
                renderIcon={Renew}
                disabled={checking || !canCheck}
                onClick={handleReset}
              >
                Reset
              </Button>
            </div>

            {!canCheck ? (
              <p className="cobbl-body-muted">
                Choose both tables, map at least one column, and select a match
                key to run the check.
              </p>
            ) : null}

            {error ? (
              <InlineNotification
                kind="error"
                role="alert"
                title="Could not compare tables"
                subtitle={error}
                onCloseButtonClick={() => setError(null)}
              />
            ) : null}

            {result ? (
              <div className="cobbl-query-result">
                <div className="cobbl-inline-row">
                  <span className="cobbl-body-muted">
                    Compared {result.oracle.count} Oracle key
                    {result.oracle.count === 1 ? '' : 's'} against{' '}
                    {result.postgres.count} Postgres key
                    {result.postgres.count === 1 ? '' : 's'} in{' '}
                    {result.durationMs} ms
                  </span>
                  <Tag type={result.missingCount > 0 ? 'red' : 'green'}>
                    {result.missingCount} missing
                  </Tag>
                </div>

                {result.oracle.truncated || result.postgres.truncated ? (
                  <Tag type="red">Row limit reached — results truncated</Tag>
                ) : null}

                {result.missingCount === 0 ? (
                  <InlineNotification
                    kind="success"
                    role="status"
                    title="No missing records"
                    subtitle={`Every Oracle ${result.key.oracleColumn} value exists in Postgres ${result.key.postgresColumn}.`}
                    hideCloseButton
                  />
                ) : (
                  <>
                    <InlineNotification
                      kind="info"
                      role="status"
                      title={`${result.missingCount} Oracle record${
                        result.missingCount === 1 ? ' is' : 's are'
                      } missing in Postgres`}
                      subtitle={`Showing up to ${result.missingSample.length} sample key values for ${result.key.oracleColumn} → ${result.key.postgresColumn}.`}
                      hideCloseButton
                    />
                    <Table size="sm" aria-label="Missing records">
                      <TableHead>
                        <TableRow>
                          <TableHeader>
                            Missing {result.key.oracleColumn}
                          </TableHeader>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {result.missingSample.map((value, index) => (
                          <TableRow key={`${value}-${index}`}>
                            <TableCell>{value}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </>
                )}

                {result.extraCount > 0 ? (
                  <p className="cobbl-body-muted">
                    {result.extraCount} Postgres key
                    {result.extraCount === 1 ? '' : 's'} not present in Oracle
                    (informational only; no records are deleted).
                  </p>
                ) : null}
              </div>
            ) : null}
          </Stack>
        </Tile>
      ) : null}
    </Stack>
  );
}
