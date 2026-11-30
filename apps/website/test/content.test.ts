import { describe, expect, it } from "vitest";
import { APP_URL, CAPABILITIES, PIPELINE_STAGES } from "../src/lib/content";

describe("website content", () => {
  it("exposes a valid ERP application URL", () => {
    expect(() => new URL(APP_URL)).not.toThrow();
  });

  it("lists the five footwear production stages in order", () => {
    expect(PIPELINE_STAGES).toHaveLength(5);
    expect(PIPELINE_STAGES.map((stage) => stage.title)).toEqual([
      "Clicking & Cutting",
      "Closing & Stitching",
      "Lasting & Bottoming",
      "Assembly & Soling",
      "Finishing & QC",
    ]);
  });

  it("describes a set of factory capabilities", () => {
    expect(CAPABILITIES.length).toBeGreaterThanOrEqual(4);
    for (const capability of CAPABILITIES) {
      expect(capability.title.length).toBeGreaterThan(0);
      expect(capability.description.length).toBeGreaterThan(0);
    }
  });
});
