import {
  civilDateRangeToUtcBounds,
  isValidCivilDate,
  startOfCivilDateUtc,
  toCivilDate,
} from "./civil-date";

describe("century leap days and month lengths", () => {
  it("accepts 29 February 2000 and rejects 29 February 1900 and 2100", () => {
    expect(isValidCivilDate("2000-02-29")).toBe(true);
    expect(isValidCivilDate("1900-02-29")).toBe(false);
    expect(isValidCivilDate("2100-02-29")).toBe(false);
  });

  it("rejects day 31 in April, June, September, and November", () => {
    expect(isValidCivilDate("2026-04-31")).toBe(false);
    expect(isValidCivilDate("2026-06-31")).toBe(false);
    expect(isValidCivilDate("2026-09-31")).toBe(false);
    expect(isValidCivilDate("2026-11-31")).toBe(false);
  });

  it("accepts the last real day of those 30-day months", () => {
    expect(isValidCivilDate("2026-04-30")).toBe(true);
    expect(isValidCivilDate("2026-06-30")).toBe(true);
    expect(isValidCivilDate("2026-09-30")).toBe(true);
    expect(isValidCivilDate("2026-11-30")).toBe(true);
  });
});

describe("Honolulu civil day window", () => {
  it("starts 15 January 2026 at 10:00 UTC and lasts 24 hours", () => {
    const start = startOfCivilDateUtc("2026-01-15", "Pacific/Honolulu");
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-01-15",
      "2026-01-15",
      "Pacific/Honolulu",
    );

    expect(start.toISOString()).toBe("2026-01-15T10:00:00.000Z");
    expect(startUtc.toISOString()).toBe("2026-01-15T10:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-01-16T10:00:00.000Z");
    expect(toCivilDate(startUtc, "Pacific/Honolulu")).toBe("2026-01-15");
    expect(
      toCivilDate(new Date("2026-01-15T09:59:59.000Z"), "Pacific/Honolulu"),
    ).toBe("2026-01-14");
    expect(toCivilDate(endUtcExclusive, "Pacific/Honolulu")).toBe("2026-01-16");
  });
});
