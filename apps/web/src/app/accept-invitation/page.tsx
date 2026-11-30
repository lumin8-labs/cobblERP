'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Button,
  InlineLoading,
  InlineNotification,
  Link as CarbonLink,
  Stack,
  Tag,
  Tile,
} from '@carbon/react';
import { ArrowRight, CheckmarkFilled, Close } from '@carbon/icons-react';
import { AuthShell } from '@/components/AuthShell';
import { authClient, useSession } from '@/lib/auth-client';
import {
  acceptInvitation,
  getInvitation,
  rejectInvitation,
  type OrganizationInvitation,
} from '@/lib/flows/invitations';

function AcceptInvitationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const invitationId = searchParams.get('id')?.trim() ?? '';

  const { data: session, isPending } = useSession();
  const [invitation, setInvitation] = useState<
    (OrganizationInvitation & { inviterEmail?: string }) | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const callbackUrl = `/accept-invitation?id=${encodeURIComponent(invitationId)}`;

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      router.replace(
        `/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`
      );
    }
  }, [isPending, session?.user, router, callbackUrl]);

  const loadInvitation = useCallback(async () => {
    if (!invitationId) {
      setLoading(false);
      setError('This invitation link is missing an identifier.');
      return;
    }
    if (!session?.user) return;

    setLoading(true);
    setError(null);
    const result = await getInvitation(authClient, invitationId);
    if (!result.ok) {
      setError(result.message);
    } else {
      setInvitation(result.data);
    }
    setLoading(false);
  }, [invitationId, session?.user]);

  useEffect(() => {
    void loadInvitation();
  }, [loadInvitation]);

  const handleAccept = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await acceptInvitation(authClient, invitationId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.push('/');
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleDecline = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await rejectInvitation(authClient, invitationId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.push('/');
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const title = invitation
    ? `Join ${invitation.organizationName || 'this factory'}`
    : 'Workspace invitation';

  return (
    <AuthShell
      eyebrow="Factory Invitation"
      title={title}
      subtitle="Accept this invitation to join an existing factory workspace."
      footer={
        <CarbonLink as={Link} href="/">
          Go to the production floor
        </CarbonLink>
      }
    >
      {error ? (
        <div className="cobbl-notification-wrap">
          <InlineNotification
            kind="error"
            role="alert"
            title="Invitation problem"
            subtitle={error}
            onCloseButtonClick={() => setError(null)}
          />
        </div>
      ) : null}

      {isPending || loading ? (
        <InlineLoading description="Loading invitation..." />
      ) : null}

      {!isPending && !session?.user ? (
        <InlineLoading description="Redirecting to sign in..." />
      ) : null}

      {!loading && session?.user && !invitation ? (
        <Stack gap={5}>
          <p className="cobbl-body-muted">
            This invitation could not be loaded. It may have been canceled, or
            it may already have been accepted.
          </p>
          <div className="cobbl-form-actions">
            <Button
              as={Link}
              href="/"
              kind="primary"
              renderIcon={ArrowRight}
            >
              Continue to CobblERP
            </Button>
          </div>
        </Stack>
      ) : null}

      {invitation ? (
        <Stack gap={6}>
          <Tile>
            <Stack gap={4}>
              <div>
                <div className="cobbl-stat-label">Factory workspace</div>
                <p className="cobbl-subsection-heading">
                  {invitation.organizationName || invitation.organizationId}
                </p>
              </div>
              <div className="cobbl-inline-cluster">
                <Tag type="outline">Role: {invitation.role || 'member'}</Tag>
                {invitation.inviterEmail ? (
                  <Tag type="cool-gray">
                    Invited by {invitation.inviterEmail}
                  </Tag>
                ) : null}
                <Tag type="blue">Sent to {invitation.email}</Tag>
              </div>
            </Stack>
          </Tile>

          {!session?.user.emailVerified ? (
            <InlineNotification
              kind="warning"
              role="status"
              title="Verify your email first"
              subtitle="Confirm your email address before accepting the invitation."
              hideCloseButton
            />
          ) : null}

          <div className="cobbl-form-actions">
            <Button
              kind="primary"
              renderIcon={busy ? undefined : CheckmarkFilled}
              disabled={busy || !session?.user.emailVerified}
              onClick={() => void handleAccept()}
            >
              {busy ? (
                <InlineLoading description="Accepting..." />
              ) : (
                'Accept invitation'
              )}
            </Button>
            <Button
              kind="ghost"
              renderIcon={busy ? undefined : Close}
              disabled={busy}
              onClick={() => void handleDecline()}
            >
              Decline
            </Button>
          </div>

          {!session?.user.emailVerified ? (
            <CarbonLink
              as={Link}
              href={`/verify-email?email=${encodeURIComponent(session?.user.email ?? '')}`}
            >
              Verify your email address
            </CarbonLink>
          ) : null}
        </Stack>
      ) : null}
    </AuthShell>
  );
}

export default function AcceptInvitationPage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          eyebrow="Factory Invitation"
          title="Workspace invitation"
          subtitle="Loading invitation..."
        >
          <InlineLoading description="Loading..." />
        </AuthShell>
      }
    >
      <AcceptInvitationContent />
    </Suspense>
  );
}
