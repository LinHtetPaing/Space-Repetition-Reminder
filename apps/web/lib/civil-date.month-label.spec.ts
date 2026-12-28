import { monthLabel } from "./civil-date";

describe("monthLabel", () => {
  const originalTimeZone = process.env.TZ;

  afterEach(() => {
    if (originalTimeZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTimeZone;
    }
  });

  it("keeps January 2026 on January even when the local zone is still in December", () => {
    process.env.TZ = "America/Los_Angeles";

    const january = monthLabel({ year: 2026, month: 1 });
    const december = monthLabel({ year: 2025, month: 12 });
    const utcJanuary = new Intl.DateTimeFormat(undefined, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(2026, 0, 1)));

    expect(january).toBe(utcJanuary);
    expect(january).not.toBe(december);
    expect(january).toContain("2026");
    expect(december).toContain("2025");
  });
});
