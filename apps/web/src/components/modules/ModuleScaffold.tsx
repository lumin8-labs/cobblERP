'use client';

import React from 'react';
import Link from 'next/link';
import {
  Button,
  Column,
  Grid,
  InlineNotification,
  Tag,
  Tile,
} from '@carbon/react';
import { ArrowLeft, ArrowRight } from '@carbon/icons-react';
import { AppShell } from '@/components/AppShell';
import { getModuleBySlug, type ModuleSlug } from '@/lib/modules';

interface ModuleScaffoldProps {
  slug: ModuleSlug;
}

export function ModuleScaffold({ slug }: ModuleScaffoldProps) {
  const moduleMeta = getModuleBySlug(slug);

  if (!moduleMeta) {
    throw new Error(`Unknown module: ${slug}`);
  }

  const Icon = moduleMeta.icon;

  return (
    <AppShell>
      <Grid className="cobbl-grid-group">
        <Column sm={4} md={8} lg={16}>
          <div className="cobbl-hero-tile">
            <div className="cobbl-hero-meta">
              <Tag type={moduleMeta.accent}>{moduleMeta.title}</Tag>
              <Tag type="outline">Module scaffold</Tag>
            </div>
            <div className="cobbl-inline-cluster cobbl-module-hero-title">
              <Icon size={32} aria-hidden="true" />
              <h1 className="cobbl-hero-title">{moduleMeta.title}</h1>
            </div>
            <p className="cobbl-hero-subtitle">{moduleMeta.description}</p>
          </div>
        </Column>
      </Grid>

      <Grid className="cobbl-grid-group">
        <Column sm={4} md={8} lg={16}>
          <InlineNotification
            kind="info"
            role="status"
            title="Module ready for implementation"
            subtitle={`Navigation and workspace routing are in place. The ${moduleMeta.title} data model and feature set are the next build step.`}
            hideCloseButton
          />
        </Column>
      </Grid>

      <Grid narrow className="cobbl-grid-narrow">
        {moduleMeta.navItems.map((item) => (
          <Column key={item.href} sm={4} md={4} lg={5}>
            <Tile className="cobbl-metric-tile">
              <Tag type="outline">Planned</Tag>
              <h3 className="cobbl-subsection-heading">{item.label}</h3>
              <p className="cobbl-body-muted">
                This area will be implemented as part of the {moduleMeta.title}{' '}
                module.
              </p>
            </Tile>
          </Column>
        ))}
      </Grid>

      <Grid className="cobbl-grid-group">
        <Column sm={4} md={8} lg={16}>
          <div className="cobbl-form-actions">
            <Button as={Link} href="/" kind="tertiary" renderIcon={ArrowLeft}>
              Back to modules
            </Button>
            <Button
              as={Link}
              href={moduleMeta.navItems[0]?.href ?? moduleMeta.href}
              kind="primary"
              renderIcon={ArrowRight}
            >
              Open {moduleMeta.title} overview
            </Button>
          </div>
        </Column>
      </Grid>
    </AppShell>
  );
}
