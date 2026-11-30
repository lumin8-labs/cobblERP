export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export interface PipelineStage {
  stage: string;
  title: string;
  description: string;
}

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    stage: "Stage 1",
    title: "Clicking & Cutting",
    description:
      "Hide grading, pattern nesting, and die cutting with square-foot yield tracking.",
  },
  {
    stage: "Stage 2",
    title: "Closing & Stitching",
    description:
      "Skiving, edge inking, lining seams, and upper assembly under one work order.",
  },
  {
    stage: "Stage 3",
    title: "Lasting & Bottoming",
    description:
      "Toe and side lasting, Goodyear welt sewing, cork filling, and shank insertion.",
  },
  {
    stage: "Stage 4",
    title: "Assembly & Soling",
    description:
      "Sole cementing or stitching, heel attaching, edge trimming, and burnishing.",
  },
  {
    stage: "Stage 5",
    title: "Finishing & QC",
    description:
      "De-lasting, polishing, AQL 1.5/2.5 inspection, tagging, and boxed dispatch.",
  },
];

export interface Capability {
  title: string;
  description: string;
}

export const CAPABILITIES: Capability[] = [
  {
    title: "Multi-level Bill of Materials",
    description:
      "Upper leather, linings, toe puffs, welting, midsoles, outsoles, and hardware in one style record.",
  },
  {
    title: "Multi-tenant factory workspaces",
    description:
      "Every product, work order, and inventory item is scoped to its own organization.",
  },
  {
    title: "Leather inventory in square feet",
    description:
      "Track hides, rolls, sole pairs, adhesives, and hardware in their native units of measure.",
  },
  {
    title: "Shop-floor WIP tracking",
    description:
      "Follow each batch lot across cutting, stitching, lasting, soling, and final inspection.",
  },
  {
    title: "Quality audits built in",
    description:
      "Record first-pass yield and AQL inspection results before footwear leaves the line.",
  },
  {
    title: "Carbon-styled operator tools",
    description:
      "Web dashboards and bare React Native scanners share one industrial design language.",
  },
];
