'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  InlineLoading,
  InlineNotification,
  PasswordInput,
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
  TextArea,
  TextInput,
  Tile,
  Toggle,
} from '@carbon/react';
import { QueryQueue, Renew, Save, TrashCan } from '@carbon/icons-react';
import { DEFAULT_ORACLE_PORT } from '@/lib/integrations/validation';

interface StoredConnection {
  id: string;
  host: string;
  port: number;
  serviceName: string;
  username: string;
  enabled: boolean;
  status: string;
  lastTestedAt: string | null;
  lastError: string | null;
  hasPassword: boolean;
  updatedAt: string;
}

interface QueryData {
  columns: string[];
  rows: unknown[][];
  rowCount: number;
  truncated: boolean;
  durationMs: number;
}

interface Feedback {
  kind: 'error' | 'success' | 'info';
  title: string;
  subtitle: string;
}

function statusTagType(status: string | undefined) {
  if (status === 'connected') return 'green';
  if (status === 'failed') return 'red';
  return 'cool-gray';
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function ShoetechPanel() {
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [saved, setSaved] = useState<StoredConnection | null>(null);

  const [enabled, setEnabled] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [host, setHost] = useState('');
  const [port, setPort] = useState(String(DEFAULT_ORACLE_PORT));
  const [serviceName, setServiceName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [hasPassword, setHasPassword] = useState(false);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const [sql, setSql] = useState('SELECT * FROM dual');
  const [maxRows, setMaxRows] = useState('100');
  const [querying, setQuerying] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [queryData, setQueryData] = useState<QueryData | null>(null);

  const loadConnection = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/integrations/shoetech', {
        cache: 'no-store',
      });
      const payload = await response.json().catch(() => ({}));

      if (response.status === 403) {
        setForbidden(true);
        setSaved(null);
        return;
      }
      if (!response.ok) {
        setFeedback({
          kind: 'error',
          title: 'Could not load Shoetech',
          subtitle:
            payload.error || 'Unable to load the Shoetech connection.',
        });
        return;
      }

      setForbidden(false);
      const connection = (payload.data ?? null) as StoredConnection | null;
      setSaved(connection);

      if (connection) {
        setHost(connection.host);
        setPort(String(connection.port));
        setServiceName(connection.serviceName);
        setUsername(connection.username);
        setEnabled(connection.enabled);
        setHasPassword(connection.hasPassword);
      } else {
        setHost('');
        setPort(String(DEFAULT_ORACLE_PORT));
        setServiceName('');
        setUsername('');
        setEnabled(false);
        setHasPassword(false);
      }
    } catch {
      setFeedback({
        kind: 'error',
        title: 'Could not load Shoetech',
        subtitle: 'Network error while loading the connection.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConnection();
  }, [loadConnection]);

  const connectionPayload = (overrides?: {
    enabled?: boolean;
    password?: string;
  }) => ({
    host,
    port,
    serviceName,
    username,
    password:
      overrides?.password !== undefined
        ? overrides.password
        : password || undefined,
    enabled: overrides?.enabled ?? enabled,
  });

  const handleSave = async (overrides?: { enabled?: boolean }) => {
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/integrations/shoetech', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(connectionPayload(overrides)),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const fieldErrors = payload.errors
          ? Object.values(payload.errors).join(' ')
          : payload.error;
        setFeedback({
          kind: 'error',
          title: 'Could not save connection',
          subtitle: fieldErrors || 'Check the connection details and try again.',
        });
        return;
      }

      setSaved(payload.data as StoredConnection);
      setHasPassword(true);
      setPassword('');
      setIsEditing(false);
      setEnabled(Boolean(payload.data?.enabled));
      setFeedback({
        kind: 'success',
        title: 'Shoetech saved',
        subtitle: 'The Oracle connection settings were stored for this workspace.',
      });
    } catch {
      setFeedback({
        kind: 'error',
        title: 'Could not save connection',
        subtitle: 'Network error while saving the connection.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = (nextEnabled: boolean) => {
    setEnabled(nextEnabled);
    if (saved) {
      void handleSave({ enabled: nextEnabled });
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/integrations/shoetech/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(connectionPayload()),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const fieldErrors = payload.errors
          ? Object.values(payload.errors).join(' ')
          : payload.error;
        setFeedback({
          kind: 'error',
          title: 'Connection test failed',
          subtitle: fieldErrors || 'Unable to test the connection.',
        });
        return;
      }

      const result = payload.data as {
        ok: boolean;
        version?: string;
        error?: string;
      };

      if (
        saved &&
        saved.host === host.trim() &&
        saved.port === Number(port) &&
        saved.serviceName === serviceName.trim() &&
        saved.username === username.trim()
      ) {
        setSaved({
          ...saved,
          status: result.ok ? 'connected' : 'failed',
          lastTestedAt: new Date().toISOString(),
          lastError: result.ok ? null : result.error ?? 'Connection failed.',
        });
      }

      setFeedback({
        kind: result.ok ? 'success' : 'error',
        title: result.ok ? 'Connection successful' : 'Connection failed',
        subtitle: result.ok
          ? `Connected to ${result.version || 'Oracle'}.`
          : result.error || 'Oracle rejected the connection.',
      });
    } catch {
      setFeedback({
        kind: 'error',
        title: 'Connection test failed',
        subtitle: 'Network error while testing the connection.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/integrations/shoetech', {
        method: 'DELETE',
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        setFeedback({
          kind: 'error',
          title: 'Could not disconnect',
          subtitle: payload.error || 'Unable to remove the connection.',
        });
        return;
      }

      setSaved(null);
      setEnabled(false);
      setHasPassword(false);
      setPassword('');
      setHost('');
      setPort(String(DEFAULT_ORACLE_PORT));
      setServiceName('');
      setUsername('');
      setIsEditing(false);
      setQueryData(null);
      setQueryError(null);
      setFeedback({
        kind: 'info',
        title: 'Shoetech disconnected',
        subtitle: 'The stored Oracle connection was removed.',
      });
    } catch {
      setFeedback({
        kind: 'error',
        title: 'Could not disconnect',
        subtitle: 'Network error while removing the connection.',
      });
    } finally {
      setDisconnecting(false);
    }
  };

  const handleRunQuery = async () => {
    setQuerying(true);
    setQueryError(null);
    setQueryData(null);
    try {
      const response = await fetch('/api/integrations/shoetech/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, maxRows: Number(maxRows) }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        setQueryError(
          payload.error || 'Unable to run the read-only query.'
        );
        return;
      }

      setQueryData(payload.data as QueryData);
    } catch {
      setQueryError('Network error while running the query.');
    } finally {
      setQuerying(false);
    }
  };

  if (loading) {
    return (
      <Tile className="cobbl-settings-card">
        <InlineLoading description="Loading Shoetech connection..." />
      </Tile>
    );
  }

  if (forbidden) {
    return (
      <Tile className="cobbl-settings-card">
        <h2 className="cobbl-section-heading">Shoetech Oracle connection</h2>
        <p className="cobbl-body-muted">
          Only workspace owners and admins can configure the Shoetech
          connection or run read-only queries.
        </p>
      </Tile>
    );
  }

  const showForm = !saved || enabled || isEditing;

  return (
    <Stack gap={6}>
      <Tile className="cobbl-settings-card">
        <div className="cobbl-inline-row">
          <div>
            <h2 className="cobbl-section-heading">Shoetech Oracle connection</h2>
            <p className="cobbl-body-muted">
              Connect a read-only Oracle user for Shoetech data. Credentials are
              encrypted at rest and every query runs in a READ ONLY transaction.
            </p>
          </div>
          <Tag type="outline">Read-only</Tag>
        </div>

        {feedback ? (
          <div className="cobbl-notification-wrap">
            <InlineNotification
              kind={feedback.kind}
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              title={feedback.title}
              subtitle={feedback.subtitle}
              onCloseButtonClick={() => setFeedback(null)}
            />
          </div>
        ) : null}

        <Toggle
          id="shoetech-enabled"
          labelText="Connect Shoetech"
          labelA="Off"
          labelB="On"
          toggled={enabled}
          onToggle={handleToggle}
        />

        {saved ? (
          <div className="cobbl-inline-cluster cobbl-shoetech-status">
            <Tag type={statusTagType(saved.status)}>
              {saved.status === 'connected'
                ? 'Connected'
                : saved.status === 'failed'
                  ? 'Failed'
                  : 'Untested'}
            </Tag>
            <span className="cobbl-body-muted">
              {saved.username}@{saved.host}:{saved.port}/{saved.serviceName}
            </span>
            {saved.lastTestedAt ? (
              <span className="cobbl-body-muted">
                Last tested{' '}
                {new Date(saved.lastTestedAt).toLocaleString()}
              </span>
            ) : null}
          </div>
        ) : null}

        {saved?.lastError ? (
          <InlineNotification
            kind="error"
            role="alert"
            title="Last connection error"
            subtitle={saved.lastError}
            hideCloseButton
          />
        ) : null}

        {saved && !showForm ? (
          <div className="cobbl-form-actions">
            <Button kind="tertiary" size="sm" onClick={() => setIsEditing(true)}>
              Edit connection
            </Button>
            <Button
              kind="danger--tertiary"
              size="sm"
              renderIcon={TrashCan}
              disabled={disconnecting}
              onClick={() => void handleDisconnect()}
            >
              Disconnect
            </Button>
          </div>
        ) : null}

        {showForm ? (
          <Stack gap={5}>
            <TextInput
              id="shoetech-host"
              name="host"
              type="text"
              labelText="Hostname"
              placeholder="oracle.shoetech.internal"
              autoComplete="off"
              spellCheck={false}
              value={host}
              onChange={(event) => setHost(event.target.value)}
            />
            <TextInput
              id="shoetech-port"
              name="port"
              type="number"
              labelText="Port"
              placeholder="1521"
              min={1}
              max={65535}
              value={port}
              onChange={(event) => setPort(event.target.value)}
            />
            <TextInput
              id="shoetech-service"
              name="serviceName"
              type="text"
              labelText="Service name"
              placeholder="SHOETECH"
              autoComplete="off"
              spellCheck={false}
              value={serviceName}
              onChange={(event) => setServiceName(event.target.value)}
            />
            <TextInput
              id="shoetech-username"
              name="username"
              type="text"
              labelText="Username"
              placeholder="readonly_user"
              autoComplete="off"
              spellCheck={false}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
            <PasswordInput
              id="shoetech-password"
              name="password"
              labelText="Password"
              helperText={
                hasPassword
                  ? 'Leave blank to keep the stored password.'
                  : 'Stored encrypted; never returned to the browser.'
              }
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />

            <div className="cobbl-form-actions">
              <Button
                type="button"
                kind="primary"
                renderIcon={saving ? undefined : Save}
                disabled={saving || testing}
                onClick={() => void handleSave()}
              >
                {saving ? (
                  <InlineLoading description="Saving..." />
                ) : (
                  'Save connection'
                )}
              </Button>
              <Button
                type="button"
                kind="secondary"
                renderIcon={testing ? undefined : Renew}
                disabled={saving || testing}
                onClick={() => void handleTest()}
              >
                {testing ? (
                  <InlineLoading description="Testing..." />
                ) : (
                  'Test connection'
                )}
              </Button>
              {saved ? (
                <Button
                  type="button"
                  kind="danger--tertiary"
                  renderIcon={TrashCan}
                  disabled={disconnecting}
                  onClick={() => void handleDisconnect()}
                >
                  Disconnect
                </Button>
              ) : null}
              {saved && !enabled ? (
                <Button
                  type="button"
                  kind="ghost"
                  disabled={saving}
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </Button>
              ) : null}
            </div>
          </Stack>
        ) : null}
      </Tile>

      {saved?.enabled ? (
        <Tile className="cobbl-settings-card">
          <div className="cobbl-inline-row">
            <div>
              <h2 className="cobbl-section-heading">Temporary SQL console</h2>
              <p className="cobbl-body-muted">
                SELECT-only queries against the connected Shoetech database.
                This console is temporary and will be replaced by module sync.
              </p>
            </div>
            <Tag type="red">Temporary</Tag>
          </div>

          <div className="cobbl-notification-wrap">
            <InlineNotification
              kind="warning"
              role="status"
              title="Read-only mode enforced"
              subtitle="Queries run in an Oracle READ ONLY transaction and are capped in rows and time."
              hideCloseButton
            />
          </div>

          <Stack gap={5}>
            <TextArea
              id="shoetech-sql"
              labelText="SQL query"
              helperText="Only SELECT and WITH … SELECT statements are accepted."
              rows={7}
              value={sql}
              onChange={(event) => setSql(event.target.value)}
            />

            <div className="cobbl-inline-cluster">
              <Select
                id="shoetech-max-rows"
                labelText="Row limit"
                value={maxRows}
                onChange={(event) => setMaxRows(event.target.value)}
              >
                <SelectItem value="50" text="50 rows" />
                <SelectItem value="100" text="100 rows" />
                <SelectItem value="200" text="200 rows" />
              </Select>

              <Button
                type="button"
                kind="primary"
                renderIcon={querying ? undefined : QueryQueue}
                disabled={querying}
                onClick={() => void handleRunQuery()}
              >
                {querying ? (
                  <InlineLoading description="Running query..." />
                ) : (
                  'Run query'
                )}
              </Button>
            </div>

            {queryError ? (
              <InlineNotification
                kind="error"
                role="alert"
                title="Query failed"
                subtitle={queryError}
                onCloseButtonClick={() => setQueryError(null)}
              />
            ) : null}

            {queryData ? (
              <div className="cobbl-query-result">
                <div className="cobbl-inline-row">
                  <span className="cobbl-body-muted">
                    {queryData.rowCount} row
                    {queryData.rowCount === 1 ? '' : 's'} in{' '}
                    {queryData.durationMs} ms
                  </span>
                  {queryData.truncated ? (
                    <Tag type="red">Row limit reached</Tag>
                  ) : null}
                </div>

                {queryData.columns.length === 0 ? (
                  <p className="cobbl-body-muted">
                    The query returned no columns.
                  </p>
                ) : (
                  <Table size="sm" aria-label="Shoetech query results">
                    <TableHead>
                      <TableRow>
                        {queryData.columns.map((column, index) => (
                          <TableHeader key={`${column}-${index}`}>
                            {column}
                          </TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {queryData.rows.map((row, rowIndex) => (
                        <TableRow key={rowIndex}>
                          {row.map((cell, cellIndex) => (
                            <TableCell key={`${rowIndex}-${cellIndex}`}>
                              {formatCell(cell)}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            ) : null}
          </Stack>
        </Tile>
      ) : null}
    </Stack>
  );
}

