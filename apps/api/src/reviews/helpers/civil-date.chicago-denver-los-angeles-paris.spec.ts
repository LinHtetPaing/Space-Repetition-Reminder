import {
  civilDateRangeToUtcBounds,
  groupByCivilDate,
  startOfCivilDateUtc,
  toCivilDate,
} from "./civil-date";

describe("civil-date helpers for Chicago, Denver, Los Angeles, and Paris", () => {
  it("uses a 23 hour Chicago window on the March spring-forward day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-03-08",
      "2026-03-08",
      "America/Chicago",
    );

    expect(startOfCivilDateUtc("2026-03-08", "America/Chicago").toISOString()).toBe(
      "2026-03-08T06:00:00.000Z",
    );
    expect(startUtc.toISOString()).toBe("2026-03-08T06:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-03-09T05:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(
      civilDateRangeToUtcBounds(
        "2026-03-07",
        "2026-03-07",
        "America/Chicago",
      ).endUtcExclusive.toISOString(),
    ).toBe("2026-03-08T06:00:00.000Z");
    expect(toCivilDate(startUtc, "America/Chicago")).toBe("2026-03-08");
    expect(
      toCivilDate(new Date(startUtc.getTime() - 1), "America/Chicago"),
    ).toBe("2026-03-07");
    expect(
      toCivilDate(new Date("2026-03-09T04:59:00.000Z"), "America/Chicago"),
    ).toBe("2026-03-08");
    expect(toCivilDate(endUtcExclusive, "America/Chicago")).toBe("2026-03-09");
  });

  it("uses a 25 hour Chicago window on the November fall-back day and keeps both 1:00 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-11-01",
      "2026-11-01",
      "America/Chicago",
    );
    const firstRepeated = new Date("2026-11-01T06:00:00.000Z");
    const secondRepeated = new Date("2026-11-01T07:00:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-11-01T05:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-11-02T06:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "America/Chicago")).toBe("2026-11-01");
    expect(toCivilDate(secondRepeated, "America/Chicago")).toBe("2026-11-01");
    expect(
      toCivilDate(new Date("2026-11-02T05:59:00.000Z"), "America/Chicago"),
    ).toBe("2026-11-01");
    expect(toCivilDate(endUtcExclusive, "America/Chicago")).toBe("2026-11-02");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "America/Chicago",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-11-01"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 23 hour Denver window on the March spring-forward day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-03-08",
      "2026-03-08",
      "America/Denver",
    );

    expect(startUtc.toISOString()).toBe("2026-03-08T07:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-03-09T06:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "America/Denver")).toBe("2026-03-08");
    expect(
      toCivilDate(new Date(startUtc.getTime() - 1), "America/Denver"),
    ).toBe("2026-03-07");
    expect(
      toCivilDate(new Date("2026-03-09T05:59:00.000Z"), "America/Denver"),
    ).toBe("2026-03-08");
    expect(toCivilDate(endUtcExclusive, "America/Denver")).toBe("2026-03-09");
  });

  it("uses a 25 hour Denver window on the November fall-back day and keeps both 1:00 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-11-01",
      "2026-11-01",
      "America/Denver",
    );
    const firstRepeated = new Date("2026-11-01T07:00:00.000Z");
    const secondRepeated = new Date("2026-11-01T08:00:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-11-01T06:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-11-02T07:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "America/Denver")).toBe("2026-11-01");
    expect(toCivilDate(secondRepeated, "America/Denver")).toBe("2026-11-01");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "America/Denver",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-11-01"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 23 hour Los Angeles window on the March spring-forward day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-03-08",
      "2026-03-08",
      "America/Los_Angeles",
    );

    expect(startUtc.toISOString()).toBe("2026-03-08T08:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-03-09T07:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "America/Los_Angeles")).toBe("2026-03-08");
    expect(
      toCivilDate(new Date(startUtc.getTime() - 1), "America/Los_Angeles"),
    ).toBe("2026-03-07");
    expect(
      toCivilDate(new Date("2026-03-09T06:59:00.000Z"), "America/Los_Angeles"),
    ).toBe("2026-03-08");
    expect(toCivilDate(endUtcExclusive, "America/Los_Angeles")).toBe(
      "2026-03-09",
    );
  });

  it("uses a 25 hour Los Angeles window on the November fall-back day and keeps both 1:00 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-11-01",
      "2026-11-01",
      "America/Los_Angeles",
    );
    const firstRepeated = new Date("2026-11-01T08:00:00.000Z");
    const secondRepeated = new Date("2026-11-01T09:00:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-11-01T07:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-11-02T08:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "America/Los_Angeles")).toBe("2026-11-01");
    expect(toCivilDate(secondRepeated, "America/Los_Angeles")).toBe(
      "2026-11-01",
    );
    expect(
      toCivilDate(new Date("2026-11-02T07:59:00.000Z"), "America/Los_Angeles"),
    ).toBe("2026-11-01");
    expect(toCivilDate(endUtcExclusive, "America/Los_Angeles")).toBe(
      "2026-11-02",
    );

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "America/Los_Angeles",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-11-01"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 23 hour Paris window on the March spring-forward day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-03-29",
      "2026-03-29",
      "Europe/Paris",
    );

    expect(startUtc.toISOString()).toBe("2026-03-28T23:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-03-29T22:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(
      civilDateRangeToUtcBounds(
        "2026-03-28",
        "2026-03-28",
        "Europe/Paris",
      ).endUtcExclusive.toISOString(),
    ).toBe("2026-03-28T23:00:00.000Z");
    expect(toCivilDate(startUtc, "Europe/Paris")).toBe("2026-03-29");
    expect(toCivilDate(new Date(startUtc.getTime() - 1), "Europe/Paris")).toBe(
      "2026-03-28",
    );
    expect(
      toCivilDate(new Date("2026-03-29T21:59:00.000Z"), "Europe/Paris"),
    ).toBe("2026-03-29");
    expect(toCivilDate(endUtcExclusive, "Europe/Paris")).toBe("2026-03-30");
  });

  it("uses a 25 hour Paris window on the October fall-back day and keeps both 2:00 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-10-25",
      "2026-10-25",
      "Europe/Paris",
    );
    const firstRepeated = new Date("2026-10-25T00:00:00.000Z");
    const secondRepeated = new Date("2026-10-25T01:00:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-10-24T22:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-10-25T23:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "Europe/Paris")).toBe("2026-10-25");
    expect(toCivilDate(secondRepeated, "Europe/Paris")).toBe("2026-10-25");
    expect(
      toCivilDate(new Date("2026-10-25T22:59:00.000Z"), "Europe/Paris"),
    ).toBe("2026-10-25");
    expect(toCivilDate(endUtcExclusive, "Europe/Paris")).toBe("2026-10-26");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "Europe/Paris",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-10-25"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });
});
