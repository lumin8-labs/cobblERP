'use client';

import React from 'react';
import Link from 'next/link';
import {
  Button,
  ClickableTile,
  Column,
  Grid,
  Tag,
  Tile,
} from '@carbon/react';
import {
  ArrowRight,
  Settings,
  UserMultiple,
} from '@carbon/icons-react';
import { AppShell } from '@/components/AppShell';
import { useSession } from '@/lib/auth-client';
import { MODULES } from '@/lib/modules';

export default function HomePage() {
  const { data: session } = useSession();
  const firstName =
    session?.user?.name?.trim().split(/\s+/)[0] || 'operator';

  return (
    <AppShell>
      <Grid className="cobbl-grid-group">
        <Column sm={4} md={8} lg={16}>
          <div className="cobbl-hero-tile cobbl-home-hero">
            <div className="cobbl-hero-meta">
              <Tag type="cyan">CobblERP workspace</Tag>
              {session?.user ? (
                <Tag type="outline">{session.user.email}</Tag>
              ) : (
                <Tag type="outline">Not signed in</Tag>
              )}
              {session?.user && !session.user.emailVerified ? (
                <Tag type="red">Email unverified</Tag>
              ) : null}
            </div>

            <p className="cobbl-auth-eyebrow">Footwear manufacturing hub</p>
            <h1 className="cobbl-hero-title">Welcome back, {firstName}</h1>
            <p className="cobbl-hero-subtitle">
              Pick a module to run today&apos;s factory work, or open the
              production floor to review live work orders and assembly stages.
            </p>

            <div className="cobbl-form-actions">
              <Button
                as={Link}
                href="/production"
                kind="primary"
                renderIcon={ArrowRight}
              >
                Open production floor
              </Button>
              <Button
                as={Link}
                href="/settings"
                kind="tertiary"
                renderIcon={Settings}
              >
                Workspace settings
              </Button>
            </div>
          </div>
        </Column>
      </Grid>

      <Grid className="cobbl-grid-group">
        <Column sm={4} md={8} lg={16}>
          <div className="cobbl-inline-row cobbl-section-bar">
            <div>
              <h2 className="cobbl-section-heading">Modules</h2>
              <p className="cobbl-body-muted">
                Inventory, production, sales, wages, and sampling in one
                workspace.
              </p>
            </div>
            <Tag type="outline">{MODULES.length} modules</Tag>
          </div>

          <div className="cobbl-module-grid">
            {MODULES.map((module) => {
              const Icon = module.icon;
              return (
                <ClickableTile
                  key={module.slug}
                  href={module.href}
                  className="cobbl-module-tile"
                >
                  <div className="cobbl-module-tile__top">
                    <Icon
                      size={24}
                      className="cobbl-module-tile__icon"
                      aria-hidden="true"
                    />
                    <Tag type={module.accent}>{module.title}</Tag>
                  </div>
                  <h3 className="cobbl-module-tile__title">{module.title}</h3>
                  <p className="cobbl-module-tile__description">
                    {module.description}
                  </p>
                  <div className="cobbl-module-tile__footer">
                    <span>Open module</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </div>
                </ClickableTile>
              );
            })}
          </div>
        </Column>
      </Grid>

      <Grid narrow className="cobbl-grid-narrow">
        <Column sm={4} md={4} lg={8}>
          <Tile className="cobbl-metric-tile">
            <h3 className="cobbl-subsection-heading">Workspace</h3>
            <p className="cobbl-body-muted">
              Manage your operator profile, factory workspaces, and the
              emulated billing plan.
            </p>
            <div className="cobbl-form-actions">
              <Button
                as={Link}
                href="/settings?tab=profile"
                kind="tertiary"
                size="sm"
              >
                Profile
              </Button>
              <Button
                as={Link}
                href="/settings?tab=organizations"
                kind="tertiary"
                size="sm"
              >
                Workspaces
              </Button>
              <Button
                as={Link}
                href="/settings?tab=billing"
                kind="tertiary"
                size="sm"
              >
                Billing
              </Button>
            </div>
          </Tile>
        </Column>

        <Column sm={4} md={4} lg={8}>
          <Tile className="cobbl-metric-tile">
            <h3 className="cobbl-subsection-heading">Team</h3>
            <p className="cobbl-body-muted">
              Invite supervisors and operators to your factory workspace, or
              accept a pending invitation.
            </p>
            <div className="cobbl-form-actions">
              <Button
                as={Link}
                href="/settings?tab=organizations"
                kind="primary"
                size="sm"
                renderIcon={UserMultiple}
              >
                Invite teammates
              </Button>
            </div>
          </Tile>
        </Column>
      </Grid>
    </AppShell>
  );
}
