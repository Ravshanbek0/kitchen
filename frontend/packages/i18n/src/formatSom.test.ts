import { describe, expect, it } from "vitest";

import { formatSom } from "./formatSom";

describe("formatSom", () => {
  it("groups thousands with a space and appends so'm", () => {
    expect(formatSom(93000)).toBe("93 000 so'm");
  });

  it("handles zero", () => {
    expect(formatSom(0)).toBe("0 so'm");
  });

  it("groups millions", () => {
    expect(formatSom(1250000)).toBe("1 250 000 so'm");
  });

  it("rounds to whole so'm", () => {
    expect(formatSom(45000.6)).toBe("45 001 so'm");
  });

  it("keeps a sign for negative amounts (refunds)", () => {
    expect(formatSom(-8300)).toBe("-8 300 so'm");
  });
});
