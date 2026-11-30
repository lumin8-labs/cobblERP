'use client';

import React, { useState } from 'react';
import {
  Button,
  Column,
  Grid,
  InlineLoading,
  InlineNotification,
  Stack,
  Tag,
  Tile,
} from '@carbon/react';
import { CheckmarkFilled } from '@carbon/icons-react';
import { authClient } from '@/lib/auth-client';
import {
  BILLING_MODE,
  PLANS,
  readOrgPlan,
  selectMockPlan,
  type PaidPlanSlug,
  type PlanDefinition,
} from '@/lib/billing';

interface BillingPanelProps {
  organization?: {
    id: string;
    name: string;
    metadata?: unknown;
  } | null;
  onPlanSelected?: () => void;
}

export function BillingPanel({
  organization,
  onPlanSelected,
}: BillingPanelProps) {
  const current = readOrgPlan(organization);
  const [busySlug, setBusySlug] = useState<PaidPlanSlug | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSelect = async (plan: PlanDefinition) => {
    if (!organization) return;
    setError(null);
    setSuccess(null);
    setBusySlug(plan.slug);
    try {
      const result = await selectMockPlan(authClient, {
        organizationId: organization.id,
        planSlug: plan.slug,
        metadata: organization.metadata,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSuccess(
        `${plan.name} plan selected for ${organization.name} (simulated).`
      );
      onPlanSelected?.();
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <Stack gap={6}>
      <Tile className="cobbl-settings-card">
        <h2 className="cobbl-section-heading">Billing &amp; plan</h2>
        <p className="cobbl-body-muted">
          Plans are selected per factory workspace. Billing is currently
          emulated: no payment is taken and no external payment provider is
          contacted.
        </p>

        <div className="cobbl-notification-wrap">
          <InlineNotification
            kind="info"
            role="status"
            title="Emulated billing"
            subtitle={`Billing mode: ${BILLING_MODE}. Plan changes are stored on the workspace metadata until the payments service is connected.`}
            hideCloseButton
          />
        </div>

        {organization ? (
          <div className="cobbl-inline-cluster">
            <Tag type="outline">Workspace: {organization.name}</Tag>
            <Tag type={current.plan === 'free' ? 'cool-gray' : 'green'}>
              Plan: {current.plan}
            </Tag>
            <Tag type="blue">Status: {current.status}</Tag>
          </div>
        ) : (
          <InlineNotification
            kind="warning"
            role="status"
            title="No active workspace"
            subtitle="Select or create a factory workspace before choosing a plan."
            hideCloseButton
          />
        )}
      </Tile>

      {error ? (
        <InlineNotification
          kind="error"
          role="alert"
          title="Plan update failed"
          subtitle={error}
          onCloseButtonClick={() => setError(null)}
        />
      ) : null}

      {success ? (
        <InlineNotification
          kind="success"
          role="status"
          title="Plan updated"
          subtitle={success}
          onCloseButtonClick={() => setSuccess(null)}
        />
      ) : null}

      <Grid narrow>
        {PLANS.map((plan) => {
          const isCurrent = current.plan === plan.slug;
          return (
            <Column key={plan.slug} sm={4} md={4} lg={4}>
              <Tile className="cobbl-metric-tile">
                <Stack gap={4}>
                  <div>
                    <div className="cobbl-stat-label">{plan.name}</div>
                    <div className="cobbl-stat-number">{plan.price}</div>
                    <div className="cobbl-stat-caption-muted">
                      {plan.cadence}
                    </div>
                  </div>
                  <p className="cobbl-body-muted">{plan.description}</p>
                  <ul className="cobbl-bullet-list">
                    {plan.features.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                  <Button
                    kind={isCurrent ? 'tertiary' : 'primary'}
                    size="sm"
                    renderIcon={
                      busySlug === plan.slug || isCurrent
                        ? undefined
                        : CheckmarkFilled
                    }
                    disabled={
                      !organization || busySlug !== null || isCurrent
                    }
                    onClick={() => void handleSelect(plan)}
                  >
                    {busySlug === plan.slug ? (
                      <InlineLoading description="Applying..." />
                    ) : isCurrent ? (
                      'Current plan'
                    ) : (
                      'Select plan'
                    )}
                  </Button>
                </Stack>
              </Tile>
            </Column>
          );
        })}
      </Grid>
    </Stack>
  );
}
