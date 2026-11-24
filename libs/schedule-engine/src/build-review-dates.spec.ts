import { buildReviewDates } from "./build-review-dates";
import { addUtcDays, addUtcMonths } from "./utc-calendar";

describe("addUtcMonths", () => {
  it("clamps Jan 31 + 1 month to Feb 28 in a non-leap year", () => {
    const start = new Date(Date.UTC(2025, 0, 31, 15, 30, 0));
    expect(addUtcMonths(start, 1).toISOString()).toBe(
      "2025-02-28T15:30:00.000Z",
    );
  });

  it("clamps Jan 31 + 1 month to Feb 29 in a leap year", () => {
    const start = new Date(Date.UTC(2024, 0, 31, 12, 0, 0));
    expect(addUtcMonths(start, 1).toISOString()).toBe(
      "2024-02-29T12:00:00.000Z",
    );
  });

  it("keeps 29 February when that day exists in the target year", () => {
    const leapDay = new Date(Date.UTC(2024, 1, 29, 9, 0, 0));
    expect(addUtcMonths(leapDay, 48).toISOString()).toBe(
      "2028-02-29T09:00:00.000Z",
    );
  });

  it("turns 31 December plus one month into 31 January", () => {
    const start = new Date(Date.UTC(2025, 11, 31, 8, 0, 0));
    expect(addUtcMonths(start, 1).toISOString()).toBe(
      "2026-01-31T08:00:00.000Z",
    );
  });

  it("clamps 31 March plus one month to 30 April", () => {
    const start = new Date(Date.UTC(2026, 2, 31, 6, 0, 0));
    expect(addUtcMonths(start, 1).toISOString()).toBe(
      "2026-04-30T06:00:00.000Z",
    );
  });
});

describe("buildReviewDates", () => {
  it("returns ascending candidates for simple intervals", () => {
    const createdAt = new Date(Date.UTC(2025, 0, 1, 10, 0, 0));
    const dates = buildReviewDates({
      createdAt,
      intervalsDays: [7, 1, 3],
      horizonMonths: 6,
    });

    expect(dates.map((d) => d.toISOString())).toEqual([
      addUtcDays(createdAt, 1).toISOString(),
      addUtcDays(createdAt, 3).toISOString(),
      addUtcDays(createdAt, 7).toISOString(),
    ]);
  });

  it("filters out intervals past the month-aware horizon", () => {
    const createdAt = new Date(Date.UTC(2025, 0, 1, 10, 0, 0));
    const dates = buildReviewDates({
      createdAt,
      intervalsDays: [1, 30, 200],
      horizonMonths: 1,
    });

    expect(dates.map((d) => d.toISOString())).toEqual([
      addUtcDays(createdAt, 1).toISOString(),
      addUtcDays(createdAt, 30).toISOString(),
    ]);
  });

  it("includes a candidate exactly on the horizon end", () => {
    const createdAt = new Date(Date.UTC(2025, 0, 15, 8, 0, 0));
    const horizonEnd = addUtcMonths(createdAt, 1);
    const daysUntilHorizon = Math.round(
      (horizonEnd.getTime() - createdAt.getTime()) / (24 * 60 * 60 * 1000),
    );

    const dates = buildReviewDates({
      createdAt,
      intervalsDays: [daysUntilHorizon],
      horizonMonths: 1,
    });

    expect(dates).toHaveLength(1);
    expect(dates[0]!.toISOString()).toBe(horizonEnd.toISOString());
  });

  it("uses clamped month horizon so late-January create does not drop early Feb reviews under a 1-month horizon", () => {
    const createdAt = new Date(Date.UTC(2025, 0, 31, 9, 0, 0));
    const dates = buildReviewDates({
      createdAt,
      intervalsDays: [28, 60],
      horizonMonths: 1,
    });

    expect(dates.map((d) => d.toISOString())).toEqual([
      addUtcDays(createdAt, 28).toISOString(),
    ]);
    expect(addUtcMonths(createdAt, 1).toISOString()).toBe(
      "2025-02-28T09:00:00.000Z",
    );
  });

  it("keeps default intervals within a 6-month horizon from Jan 1", () => {
    const createdAt = new Date(Date.UTC(2025, 0, 1, 0, 0, 0));
    const intervalsDays = [1, 3, 7, 14, 30, 60, 90, 180];
    const dates = buildReviewDates({
      createdAt,
      intervalsDays,
      horizonMonths: 6,
    });

    expect(dates).toHaveLength(8);
    expect(dates.map((d) => d.toISOString())).toEqual(
      intervalsDays.map((d) => addUtcDays(createdAt, d).toISOString()),
    );
  });

  it("keeps a 31-day review on a December horizon and drops day 32", () => {
    const createdAt = new Date(Date.UTC(2025, 11, 31, 8, 0, 0));
    const dates = buildReviewDates({
      createdAt,
      intervalsDays: [31, 32],
      horizonMonths: 1,
    });

    expect(dates.map((date) => date.toISOString())).toEqual([
      "2026-01-31T08:00:00.000Z",
    ]);
  });

  it("keeps the default intervals from 15 August and drops a review past six months", () => {
    const createdAt = new Date(Date.UTC(2025, 7, 15, 12, 0, 0));
    const intervalsDays = [1, 3, 7, 14, 30, 60, 90, 180];
    const dates = buildReviewDates({
      createdAt,
      intervalsDays: [...intervalsDays, 200],
      horizonMonths: 6,
    });

    expect(addUtcMonths(createdAt, 6).toISOString()).toBe(
      "2026-02-15T12:00:00.000Z",
    );
    expect(dates).toHaveLength(8);
    expect(dates.map((date) => date.toISOString())).toEqual(
      intervalsDays.map((intervalDays) =>
        addUtcDays(createdAt, intervalDays).toISOString(),
      ),
    );
    expect(addUtcDays(createdAt, 200).getTime()).toBeGreaterThan(
      addUtcMonths(createdAt, 6).getTime(),
    );
  });

  it("keeps duplicate intervals as two reviews", () => {
    const createdAt = new Date(Date.UTC(2025, 7, 15, 12, 0, 0));
    const dates = buildReviewDates({
      createdAt,
      intervalsDays: [7, 7],
      horizonMonths: 6,
    });
    const expected = addUtcDays(createdAt, 7).toISOString();

    expect(dates).toHaveLength(2);
    expect(dates.map((date) => date.toISOString())).toEqual([expected, expected]);
  });
});
