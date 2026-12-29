import {
  civilDateRangeToUtcBounds,
  groupByCivilDate,
  startOfCivilDateUtc,
  toCivilDate,
} from "./civil-date";

describe("civil-date helpers for Jerusalem, Adelaide, and Marquesas", () => {
  it("uses a 23 hour Jerusalem window on the spring-forward day", () => {
    const start = startOfCivilDateUtc("2026-03-27", "Asia/Jerusalem");
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-03-27",
      "2026-03-27",
      "Asia/Jerusalem",
    );

    expect(start.toISOString()).toBe("2026-03-26T22:00:00.000Z");
    expect(startUtc.toISOString()).toBe("2026-03-26T22:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-03-27T21:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(
      startOfCivilDateUtc("2026-03-26", "Asia/Jerusalem").toISOString(),
    ).toBe("2026-03-25T22:00:00.000Z");
    expect(
      civilDateRangeToUtcBounds(
        "2026-03-26",
        "2026-03-26",
        "Asia/Jerusalem",
      ).endUtcExclusive.toISOString(),
    ).toBe("2026-03-26T22:00:00.000Z");
    expect(toCivilDate(startUtc, "Asia/Jerusalem")).toBe("2026-03-27");
    expect(
      toCivilDate(new Date(startUtc.getTime() - 1), "Asia/Jerusalem"),
    ).toBe("2026-03-26");
    expect(
      toCivilDate(new Date("2026-03-26T23:59:00.000Z"), "Asia/Jerusalem"),
    ).toBe("2026-03-27");
    expect(
      toCivilDate(new Date("2026-03-27T00:00:00.000Z"), "Asia/Jerusalem"),
    ).toBe("2026-03-27");
  });

  it("uses a 25 hour Jerusalem window on the fall-back day and keeps both 1:30 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-10-25",
      "2026-10-25",
      "Asia/Jerusalem",
    );
    const firstRepeated = new Date("2026-10-24T22:30:00.000Z");
    const secondRepeated = new Date("2026-10-24T23:30:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-10-24T21:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-10-25T22:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "Asia/Jerusalem")).toBe("2026-10-25");
    expect(toCivilDate(secondRepeated, "Asia/Jerusalem")).toBe("2026-10-25");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "Asia/Jerusalem",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-10-25"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 25 hour Adelaide window on the fall-back day and keeps both 2:30 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-04-05",
      "2026-04-05",
      "Australia/Adelaide",
    );
    const firstRepeated = new Date("2026-04-04T16:00:00.000Z");
    const secondRepeated = new Date("2026-04-04T17:00:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-04-04T13:30:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-04-05T14:30:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "Australia/Adelaide")).toBe("2026-04-05");
    expect(
      toCivilDate(new Date(startUtc.getTime() - 1), "Australia/Adelaide"),
    ).toBe("2026-04-04");
    expect(toCivilDate(firstRepeated, "Australia/Adelaide")).toBe("2026-04-05");
    expect(toCivilDate(secondRepeated, "Australia/Adelaide")).toBe(
      "2026-04-05",
    );

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "Australia/Adelaide",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-04-05"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 23 hour Adelaide window on the spring-forward day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-10-04",
      "2026-10-04",
      "Australia/Adelaide",
    );

    expect(startUtc.toISOString()).toBe("2026-10-03T14:30:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-10-04T13:30:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(
      toCivilDate(new Date("2026-10-03T16:00:00.000Z"), "Australia/Adelaide"),
    ).toBe("2026-10-04");
    expect(
      toCivilDate(new Date("2026-10-03T16:30:00.000Z"), "Australia/Adelaide"),
    ).toBe("2026-10-04");
    expect(toCivilDate(endUtcExclusive, "Australia/Adelaide")).toBe(
      "2026-10-05",
    );
  });

  it("starts a Marquesas civil day at 09:30 UTC and lasts 24 hours", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-01-15",
      "2026-01-15",
      "Pacific/Marquesas",
    );

    expect(startUtc.toISOString()).toBe("2026-01-15T09:30:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-01-16T09:30:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "Pacific/Marquesas")).toBe("2026-01-15");
    expect(
      toCivilDate(new Date("2026-01-15T09:29:00.000Z"), "Pacific/Marquesas"),
    ).toBe("2026-01-14");
    expect(
      toCivilDate(new Date(endUtcExclusive.getTime() - 1), "Pacific/Marquesas"),
    ).toBe("2026-01-15");
  });
});
