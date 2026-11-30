'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Button,
  InlineLoading,
  InlineNotification,
  Select,
  SelectItem,
  Stack,
  Tag,
  TextInput,
  Tile,
} from '@carbon/react';
import { Add, TrashCan } from '@carbon/icons-react';
import { authClient } from '@/lib/auth-client';
import {
  INVITABLE_ROLES,
  acceptInvitation,
  cancelInvitation,
  inviteMember,
  listOrganizationInvitations,
  rejectInvitation,
  type InvitableRole,
  type OrganizationInvitation,
} from '@/lib/flows/invitations';
import { loadPendingInvitations } from '@/lib/flows/signup';

interface WorkspaceInvitationsPanelProps {
  organizationId?: string;
  onChanged?: () => void;
}

export function WorkspaceInvitationsPanel({
  organizationId,
  onChanged,
}: WorkspaceInvitationsPanelProps) {
  const router = useRouter();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InvitableRole>('member');
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [orgInvitations, setOrgInvitations] = useState<
    OrganizationInvitation[]
  >([]);
  const [userInvitations, setUserInvitations] = useState<
    OrganizationInvitation[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadInvitations = useCallback(async () => {
    setLoading(true);
    try {
      if (organizationId) {
        const orgResult = await listOrganizationInvitations(
          authClient,
          organizationId
        );
        if (orgResult.ok) setOrgInvitations(orgResult.data);
      } else {
        setOrgInvitations([]);
      }

      const userResult = await loadPendingInvitations(authClient);
      if (userResult.ok) setUserInvitations(userResult.data);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setInviting(true);
    try {
      const result = await inviteMember(authClient, {
        email: inviteEmail,
        role: inviteRole,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setInviteEmail('');
      setSuccess(`Invitation sent to ${inviteEmail.trim()}.`);
      await loadInvitations();
      onChanged?.();
    } finally {
      setInviting(false);
    }
  };

  const handleCancel = async (invitationId: string) => {
    setError(null);
    setSuccess(null);
    setBusyId(invitationId);
    try {
      const result = await cancelInvitation(authClient, invitationId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await loadInvitations();
      setSuccess('Invitation canceled.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAccept = async (invitationId: string) => {
    setError(null);
    setSuccess(null);
    setBusyId(invitationId);
    try {
      const result = await acceptInvitation(authClient, invitationId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await loadInvitations();
      onChanged?.();
      router.refresh();
      setSuccess('Invitation accepted. The workspace is now active.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (invitationId: string) => {
    setError(null);
    setSuccess(null);
    setBusyId(invitationId);
    try {
      const result = await rejectInvitation(authClient, invitationId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await loadInvitations();
      setSuccess('Invitation declined.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Tile className="cobbl-settings-card">
      <h2 className="cobbl-section-heading">Teammates &amp; invitations</h2>
      <p className="cobbl-body-muted">
        Invite operators or supervisors to this factory workspace, and accept
        invitations that have been sent to your email.
      </p>

      {error ? (
        <div className="cobbl-notification-wrap">
          <InlineNotification
            kind="error"
            role="alert"
            title="Invitation action failed"
            subtitle={error}
            onCloseButtonClick={() => setError(null)}
          />
        </div>
      ) : null}

      {success ? (
        <div className="cobbl-notification-wrap">
          <InlineNotification
            kind="success"
            role="status"
            title="Updated"
            subtitle={success}
            onCloseButtonClick={() => setSuccess(null)}
          />
        </div>
      ) : null}

      <form onSubmit={handleInvite} noValidate>
        <Stack gap={5}>
          <TextInput
            id="invite-email"
            name="inviteEmail"
            type="email"
            labelText="Teammate email"
            helperText="They will receive an invitation link to join this workspace."
            placeholder="teammate@footwearco.com"
            autoComplete="email"
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="none"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
          />
          <Select
            id="invite-role"
            name="inviteRole"
            labelText="Workspace role"
            value={inviteRole}
            onChange={(e) =>
              setInviteRole(e.target.value as InvitableRole)
            }
          >
            {INVITABLE_ROLES.map((role) => (
              <SelectItem
                key={role}
                value={role}
                text={role === 'admin' ? 'Admin' : 'Member'}
              />
            ))}
          </Select>
          <div className="cobbl-form-actions">
            <Button
              type="submit"
              kind="primary"
              renderIcon={inviting ? undefined : Add}
              disabled={inviting || !organizationId}
            >
              {inviting ? (
                <InlineLoading description="Sending..." />
              ) : (
                'Send invitation'
              )}
            </Button>
          </div>
        </Stack>
      </form>

      <hr className="cobbl-divider" />

      <h3 className="cobbl-subsection-heading">
        Pending invitations for this workspace
      </h3>
      {loading ? (
        <InlineLoading description="Loading invitations..." />
      ) : orgInvitations.length === 0 ? (
        <p className="cobbl-body-muted">No pending invitations.</p>
      ) : (
        <Stack gap={4}>
          {orgInvitations.map((invitation) => (
            <div className="cobbl-inline-row" key={invitation.id}>
              <div>
                <p className="cobbl-body-muted">{invitation.email}</p>
                <Tag type="outline">{invitation.role || 'member'}</Tag>
              </div>
              <Button
                kind="danger--ghost"
                size="sm"
                renderIcon={TrashCan}
                disabled={busyId === invitation.id}
                onClick={() => void handleCancel(invitation.id)}
              >
                Cancel
              </Button>
            </div>
          ))}
        </Stack>
      )}

      <hr className="cobbl-divider" />

      <h3 className="cobbl-subsection-heading">Your pending invitations</h3>
      {userInvitations.length === 0 ? (
        <p className="cobbl-body-muted">
          No invitations have been sent to your email.
        </p>
      ) : (
        <Stack gap={4}>
          {userInvitations.map((invitation) => (
            <div className="cobbl-inline-row" key={invitation.id}>
              <div>
                <p className="cobbl-subsection-heading">
                  {invitation.organizationName || invitation.organizationId}
                </p>
                <Tag type="cool-gray">
                  Role: {invitation.role || 'member'}
                </Tag>
              </div>
              <div className="cobbl-inline-cluster">
                <Button
                  kind="primary"
                  size="sm"
                  disabled={busyId === invitation.id}
                  onClick={() => void handleAccept(invitation.id)}
                >
                  Accept
                </Button>
                <Button
                  kind="ghost"
                  size="sm"
                  disabled={busyId === invitation.id}
                  onClick={() => void handleReject(invitation.id)}
                >
                  Decline
                </Button>
              </div>
            </div>
          ))}
        </Stack>
      )}
    </Tile>
  );
}
