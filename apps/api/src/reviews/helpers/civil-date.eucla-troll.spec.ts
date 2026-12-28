import {
  civilDateRangeToUtcBounds,
  groupByCivilDate,
  startOfCivilDateUtc,
  toCivilDate,
} from "./civil-date";

describe("civil-date helpers for Eucla and Troll", () => {
  it("starts a Eucla civil day at 15:15 UTC on the previous date and lasts 24 hours", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-01-15",
      "2026-01-15",
      "Australia/Eucla",
    );

    expect(startUtc.toISOString()).toBe("2026-01-14T15:15:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-01-15T15:15:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "Australia/Eucla")).toBe("2026-01-15");
    expect(
      toCivilDate(new Date(startUtc.getTime() - 1), "Australia/Eucla"),
    ).toBe("2026-01-14");
    expect(
      toCivilDate(new Date(endUtcExclusive.getTime() - 1), "Australia/Eucla"),
    ).toBe("2026-01-15");
  });

  it("uses a 22 hour Troll window on the spring-forward day", () => {
    const start = startOfCivilDateUtc("2026-03-29", "Antarctica/Troll");
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-03-29",
      "2026-03-29",
      "Antarctica/Troll",
    );

    expect(start.toISOString()).toBe("2026-03-29T00:00:00.000Z");
    expect(startUtc.toISOString()).toBe("2026-03-29T00:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-03-29T22:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      22 * 60 * 60 * 1000,
    );
    expect(
      startOfCivilDateUtc("2026-03-28", "Antarctica/Troll").toISOString(),
    ).toBe("2026-03-28T00:00:00.000Z");
    expect(toCivilDate(endUtcExclusive, "Antarctica/Troll")).toBe("2026-03-30");
    expect(
      toCivilDate(new Date("2026-03-29T21:59:59.000Z"), "Antarctica/Troll"),
    ).toBe("2026-03-29");
  });

  it("uses a 26 hour Troll window on the fall-back day and keeps both repeated readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-10-25",
      "2026-10-25",
      "Antarctica/Troll",
    );
    const firstRepeated = new Date("2026-10-25T00:30:00.000Z");
    const secondRepeated = new Date("2026-10-25T01:30:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-10-24T22:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-10-26T00:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      26 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "Antarctica/Troll")).toBe("2026-10-25");
    expect(toCivilDate(secondRepeated, "Antarctica/Troll")).toBe("2026-10-25");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "Antarctica/Troll",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-10-25"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });
});
