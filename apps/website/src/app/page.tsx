"use client";

import React from "react";
import {
  Button,
  Column,
  Content,
  Grid,
  Header,
  HeaderContainer,
  HeaderMenuItem,
  HeaderName,
  HeaderNavigation,
  Tag,
  Theme,
  Tile,
} from "@carbon/react";
import {
  ArrowRight,
  Box,
  ChartLine,
  CheckmarkFilled,
  Flow,
  InventoryManagement,
  Launch,
  Settings,
  UserMultiple,
} from "@carbon/icons-react";
import { APP_URL, CAPABILITIES, PIPELINE_STAGES } from "@/lib/content";

const METRICS = [
  {
    value: "5 stages",
    label: "Production pipeline",
    caption: "Clicking through finishing & QC",
  },
  {
    value: "AQL 1.5 / 2.5",
    label: "Quality inspection",
    caption: "First-pass yield recorded per batch",
  },
  {
    value: "sq.ft native",
    label: "Leather inventory",
    caption: "Hides, linings, soles, and hardware",
  },
  {
    value: "Multi-tenant",
    label: "Factory workspaces",
    caption: "Every record scoped to its organization",
  },
];

const CONSTRUCTIONS = [
  "Goodyear Welted",
  "Blake Stitched",
  "Cemented / Cupsole",
  "Stitchdown",
  "Norwegian / Storm Welt",
];

const CAPABILITY_ICONS: React.ElementType[] = [
  Box,
  UserMultiple,
  InventoryManagement,
  Flow,
  CheckmarkFilled,
  Settings,
];

export default function WebsiteHome() {
  return (
    <Theme theme="g100">
      <div className="site-shell">
        <HeaderContainer
          render={() => (
            <>
              <Header
                aria-label="CobblERP website navigation"
                className="site-header"
              >
                <HeaderName href="/" prefix="CobblERP">
                  [Footwear Manufacturing]
                </HeaderName>
                <HeaderNavigation aria-label="Website sections">
                  <HeaderMenuItem href="#platform">Platform</HeaderMenuItem>
                  <HeaderMenuItem href="#pipeline">Pipeline</HeaderMenuItem>
                  <HeaderMenuItem href="#capabilities">Capabilities</HeaderMenuItem>
                  <HeaderMenuItem href={APP_URL}>Open ERP</HeaderMenuItem>
                </HeaderNavigation>
              </Header>

              <Content id="main-content" className="site-main">
                <section className="site-hero">
                  <Grid>
                    <Column sm={4} md={8} lg={10}>
                      <div className="site-meta">
                        <Tag type="cyan">ERP &amp; MES for footwear</Tag>
                        <Tag type="outline">IBM Carbon Design System</Tag>
                      </div>
                      <p className="site-eyebrow">CobblERP</p>
                      <h1 className="site-title">
                        From leather hide to boxed shoe, on one production
                        system.
                      </h1>
                      <p className="site-subtitle">
                        CobblERP runs the entire footwear manufacturing
                        lifecycle — style specifications and bills of materials,
                        clicking and cutting yield, closing and lasting, soling,
                        finishing, and final AQL inspection — across web
                        dashboards and shop-floor scanners.
                      </p>
                      <div className="site-actions">
                        <Button
                          as="a"
                          href={`${APP_URL}/sign-up`}
                          kind="primary"
                          size="lg"
                          renderIcon={ArrowRight}
                        >
                          Create a factory workspace
                        </Button>
                        <Button
                          as="a"
                          href={APP_URL}
                          kind="tertiary"
                          size="lg"
                          renderIcon={Launch}
                        >
                          Open the production floor
                        </Button>
                      </div>
                    </Column>
                  </Grid>
                </section>

                <section className="site-section--narrow">
                  <Grid>
                    <Column sm={4} md={8} lg={16}>
                      <div className="site-metric-grid">
                        {METRICS.map((metric) => (
                          <div className="site-metric" key={metric.label}>
                            <div className="site-metric__label">
                              {metric.label}
                            </div>
                            <div className="site-metric__value">
                              {metric.value}
                            </div>
                            <div className="site-metric__caption">
                              {metric.caption}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Column>
                  </Grid>
                </section>

                <section className="site-section" id="platform">
                  <Grid>
                    <Column sm={4} md={8} lg={16}>
                      <h2 className="site-section-heading">
                        Purpose-built for footwear manufacturing
                      </h2>
                      <p className="site-section-intro">
                        Generic ERP tools force shoe factories into
                        spreadsheet-shaped boxes. CobblERP models shoe styles,
                        lasts, size runs, and material yields the way the
                        factory floor actually works.
                      </p>
                    </Column>

                    <Column sm={4} md={4} lg={8}>
                      <Tile className="site-card">
                        <ChartLine
                          size={20}
                          className="site-card__icon"
                          aria-hidden="true"
                        />
                        <h3 className="site-card__title">Style &amp; BOM</h3>
                        <p className="site-card__description">
                          Multi-level bills of materials for uppers, linings,
                          toe puffs, heel stiffeners, welting, cork filler,
                          midsoles, outsoles, eyelets, laces, and adhesives.
                        </p>
                      </Tile>
                    </Column>

                    <Column sm={4} md={4} lg={8}>
                      <Tile className="site-card">
                        <Box
                          size={20}
                          className="site-card__icon"
                          aria-hidden="true"
                        />
                        <h3 className="site-card__title">
                          Construction methods
                        </h3>
                        <ul className="site-list">
                          {CONSTRUCTIONS.map((method) => (
                            <li key={method}>{method}</li>
                          ))}
                        </ul>
                      </Tile>
                    </Column>
                  </Grid>
                </section>

                <section className="site-section" id="pipeline">
                  <Grid>
                    <Column sm={4} md={8} lg={16}>
                      <h2 className="site-section-heading">
                        The full workshop pipeline
                      </h2>
                      <p className="site-section-intro">
                        Track batches lot by lot as they move through the
                        factory, with work-in-progress visibility at every
                        stage.
                      </p>
                      <div className="site-stage-grid">
                        {PIPELINE_STAGES.map((stage) => (
                          <Tile className="site-stage-card" key={stage.title}>
                            <div className="site-stage__eyebrow">
                              {stage.stage}
                            </div>
                            <div className="site-stage__title">
                              {stage.title}
                            </div>
                            <p className="site-stage__description">
                              {stage.description}
                            </p>
                          </Tile>
                        ))}
                      </div>
                    </Column>
                  </Grid>
                </section>

                <section className="site-section" id="capabilities">
                  <Grid>
                    <Column sm={4} md={8} lg={16}>
                      <h2 className="site-section-heading">
                        Capabilities across the plant
                      </h2>
                      <p className="site-section-intro">
                        One shared foundation for production planners, inventory
                        supervisors, line operators, and quality inspectors.
                      </p>
                      <div className="site-card-grid">
                        {CAPABILITIES.map((capability, index) => {
                          const Icon =
                            CAPABILITY_ICONS[index % CAPABILITY_ICONS.length];
                          return (
                            <Tile className="site-card" key={capability.title}>
                              <Icon
                                size={20}
                                className="site-card__icon"
                                aria-hidden="true"
                              />
                              <h3 className="site-card__title">
                                {capability.title}
                              </h3>
                              <p className="site-card__description">
                                {capability.description}
                              </p>
                            </Tile>
                          );
                        })}
                      </div>
                    </Column>
                  </Grid>
                </section>

                <section className="site-section--narrow">
                  <Grid>
                    <Column sm={4} md={8} lg={16}>
                      <div className="site-cta">
                        <h2 className="site-cta__title">
                          Ready to bring your factory onto one system?
                        </h2>
                        <p className="site-cta__copy">
                          Create an account, verify your email with a one-time
                          code, and provision a factory workspace in minutes.
                        </p>
                        <div className="site-actions">
                          <Button
                            as="a"
                            href={`${APP_URL}/sign-up`}
                            kind="primary"
                            renderIcon={ArrowRight}
                          >
                            Get started
                          </Button>
                          <Button
                            as="a"
                            href={`${APP_URL}/sign-in`}
                            kind="tertiary"
                          >
                            Sign in
                          </Button>
                        </div>
                      </div>
                    </Column>
                  </Grid>
                </section>

                <footer className="site-footer">
                  <Grid>
                    <Column sm={4} md={8} lg={16}>
                      <div className="site-footer__inner">
                        <div>
                          <div className="site-footer__brand">CobblERP</div>
                          <div className="site-footer__copy">
                            Enterprise ERP &amp; MES for footwear manufacturing.
                          </div>
                        </div>
                        <nav
                          className="site-footer__links"
                          aria-label="Footer navigation"
                        >
                          <a className="site-footer__link" href={APP_URL}>
                            Production floor
                          </a>
                          <a
                            className="site-footer__link"
                            href={`${APP_URL}/sign-in`}
                          >
                            Sign in
                          </a>
                          <a
                            className="site-footer__link"
                            href={`${APP_URL}/sign-up`}
                          >
                            Create account
                          </a>
                        </nav>
                      </div>
                    </Column>
                  </Grid>
                </footer>
              </Content>
            </>
          )}
        />
      </div>
    </Theme>
  );
}
