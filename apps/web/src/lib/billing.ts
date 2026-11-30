import {
  isRecord,
  toErrorMessage,
  unwrap,
  type AuthResponseLike,
  type FlowResult,
  type WebAuthClient,
} from "./flows/types";

export const BILLING_MODE = "emulated" as const;

export type PlanSlug = "free" | "starter" | "pro" | "enterprise";
export type PaidPlanSlug = Exclude<PlanSlug, "free">;

export interface PlanDefinition {
  slug: PaidPlanSlug;
  name: string;
  price: string;
  cadence: string;
  description: string;
  features: string[];
}

export const PLANS: PlanDefinition[] = [
  {
    slug: "starter",
    name: "Starter",
    price: "$49",
    cadence: "per month",
    description: "For a single production line getting off spreadsheets.",
    features: [
      "1 factory workspace",
      "Up to 5 operator accounts",
      "Work orders & production stages",
      "Raw material inventory",
    ],
  },
  {
    slug: "pro",
    name: "Professional",
    price: "$149",
    cadence: "per month",
    description: "For growing factories running multiple lines.",
    features: [
      "Up to 3 factory workspaces",
      "Up to 25 operator accounts",
      "Quality inspection & AQL tracking",
      "Team roles and invitations",
    ],
  },
  {
    slug: "enterprise",
    name: "Enterprise",
    price: "Contact us",
    cadence: "annual",
    description: "For multi-site footwear manufacturers.",
    features: [
      "Unlimited factory workspaces",
      "Unlimited operator accounts",
      "Priority support",
      "Custom integrations",
    ],
  },
];

export interface OrganizationPlan {
  plan: PlanSlug;
  status: "free" | "simulated" | "active";
  selectedAt?: string;
}

export function isPlanSlug(value: unknown): value is PlanSlug {
  return (
    value === "free" ||
    value === "starter" ||
    value === "pro" ||
    value === "enterprise"
  );
}

export function parseOrganizationMetadata(
  metadata: unknown
): Record<string, unknown> {
  if (!metadata) return {};
  if (typeof metadata === "string") {
    try {
      const parsed: unknown = JSON.parse(metadata);
      return isRecord(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return isRecord(metadata) ? metadata : {};
}

export function readOrgPlan(org: {
  metadata?: unknown;
} | null | undefined): OrganizationPlan {
  const metadata = parseOrganizationMetadata(org?.metadata);
  const plan = isPlanSlug(metadata.plan) ? metadata.plan : "free";
  const status =
    metadata.billingStatus === "simulated"
      ? "simulated"
      : metadata.billingStatus === "active"
        ? "active"
        : "free";
  return {
    plan,
    status,
    selectedAt:
      typeof metadata.planSelectedAt === "string"
        ? metadata.planSelectedAt
        : undefined,
  };
}

export async function selectMockPlan(
  client: WebAuthClient,
  input: {
    organizationId: string;
    planSlug: PaidPlanSlug;
    metadata?: unknown;
    now?: Date;
  }
): Promise<FlowResult<OrganizationPlan>> {
  if (!PLANS.some((plan) => plan.slug === input.planSlug)) {
    return { ok: false, message: "Choose a valid plan." };
  }

  const metadata = {
    ...parseOrganizationMetadata(input.metadata),
    plan: input.planSlug,
    billingStatus: "simulated" as const,
    planSelectedAt: (input.now ?? new Date()).toISOString(),
  };

  try {
    const response = (await client.organization.update({
      data: { metadata },
      organizationId: input.organizationId,
    })) as AuthResponseLike<unknown>;
    const result = unwrap(response, "Unable to update the workspace plan.");
    if (!result.ok) return result;

    return {
      ok: true,
      data: readOrgPlan({ metadata }),
    };
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(
        error,
        "Unable to update the workspace plan."
      ),
    };
  }
}
