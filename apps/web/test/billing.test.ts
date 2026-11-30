import { describe, expect, it, vi } from "vitest";
import {
  BILLING_MODE,
  PLANS,
  parseOrganizationMetadata,
  readOrgPlan,
  selectMockPlan,
} from "../src/lib/billing";
import type { WebAuthClient } from "../src/lib/flows/types";

function makeClient() {
  return { organization: { update: vi.fn() } };
}

const asAuth = (client: ReturnType<typeof makeClient>) =>
  client as unknown as WebAuthClient;

describe("mock billing", () => {
  it("exposes the three paid plans", () => {
    expect(BILLING_MODE).toBe("emulated");
    expect(PLANS.map((plan) => plan.slug)).toEqual([
      "starter",
      "pro",
      "enterprise",
    ]);
  });

  it("parses metadata whether it is an object or a JSON string", () => {
    expect(parseOrganizationMetadata('{"plan":"pro"}')).toEqual({
      plan: "pro",
    });
    expect(parseOrganizationMetadata({ plan: "starter" })).toEqual({
      plan: "starter",
    });
    expect(parseOrganizationMetadata("not-json")).toEqual({});
    expect(parseOrganizationMetadata(null)).toEqual({});
  });

  it("reads a free plan by default", () => {
    expect(readOrgPlan(null)).toEqual({
      plan: "free",
      status: "free",
      selectedAt: undefined,
    });
    expect(readOrgPlan({ metadata: "{}" }).plan).toBe("free");
  });

  it("reads a simulated plan from raw list metadata", () => {
    const plan = readOrgPlan({
      metadata: JSON.stringify({
        plan: "pro",
        billingStatus: "simulated",
        planSelectedAt: "2026-01-01T00:00:00.000Z",
        other: "kept",
      }),
    });

    expect(plan).toEqual({
      plan: "pro",
      status: "simulated",
      selectedAt: "2026-01-01T00:00:00.000Z",
    });
  });

  it("merges metadata and persists the simulated plan", async () => {
    const client = makeClient();
    client.organization.update.mockResolvedValue({ data: {} });
    const now = new Date("2026-02-03T04:05:06.000Z");

    const result = await selectMockPlan(asAuth(client), {
      organizationId: "org-1",
      planSlug: "starter",
      metadata: '{"existing":"value"}',
      now,
    });

    expect(result).toEqual({
      ok: true,
      data: { plan: "starter", status: "simulated", selectedAt: now.toISOString() },
    });
    expect(client.organization.update).toHaveBeenCalledWith({
      organizationId: "org-1",
      data: {
        metadata: {
          existing: "value",
          plan: "starter",
          billingStatus: "simulated",
          planSelectedAt: now.toISOString(),
        },
      },
    });
  });

  it("rejects unknown plans without calling the API", async () => {
    const client = makeClient();

    const result = await selectMockPlan(asAuth(client), {
      organizationId: "org-1",
      planSlug: "platinum" as never,
    });

    expect(result.ok).toBe(false);
    expect(client.organization.update).not.toHaveBeenCalled();
  });

  it("surfaces a plan update error", async () => {
    const client = makeClient();
    client.organization.update.mockResolvedValue({
      error: { message: "You are not an admin" },
    });

    const result = await selectMockPlan(asAuth(client), {
      organizationId: "org-1",
      planSlug: "pro",
    });

    expect(result).toEqual({ ok: false, message: "You are not an admin" });
  });
});
