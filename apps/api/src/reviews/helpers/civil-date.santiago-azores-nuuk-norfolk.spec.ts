import {
  civilDateRangeToUtcBounds,
  groupByCivilDate,
  startOfCivilDateUtc,
  toCivilDate,
} from "./civil-date";

describe("civil-date helpers for Santiago, Azores, Nuuk, and Norfolk", () => {
  it("uses a 25 hour Santiago window on the April fall-back day and keeps both 23:00 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-04-04",
      "2026-04-04",
      "America/Santiago",
    );
    const firstRepeated = new Date("2026-04-05T02:00:00.000Z");
    const secondRepeated = new Date("2026-04-05T03:00:00.000Z");

    expect(startOfCivilDateUtc("2026-04-04", "America/Santiago").toISOString()).toBe(
      "2026-04-04T03:00:00.000Z",
    );
    expect(startUtc.toISOString()).toBe("2026-04-04T03:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-04-05T04:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "America/Santiago")).toBe("2026-04-04");
    expect(
      toCivilDate(new Date(startUtc.getTime() - 1), "America/Santiago"),
    ).toBe("2026-04-03");
    expect(toCivilDate(firstRepeated, "America/Santiago")).toBe("2026-04-04");
    expect(toCivilDate(secondRepeated, "America/Santiago")).toBe("2026-04-04");
    expect(
      toCivilDate(new Date("2026-04-05T03:59:00.000Z"), "America/Santiago"),
    ).toBe("2026-04-04");
    expect(toCivilDate(endUtcExclusive, "America/Santiago")).toBe("2026-04-05");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "America/Santiago",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-04-04"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 24 hour Santiago window on the day after the April fall-back", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-04-05",
      "2026-04-05",
      "America/Santiago",
    );

    expect(startUtc.toISOString()).toBe("2026-04-05T04:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-04-06T04:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "America/Santiago")).toBe("2026-04-05");
    expect(
      toCivilDate(new Date("2026-04-05T03:59:00.000Z"), "America/Santiago"),
    ).toBe("2026-04-04");
  });

  it("uses a 25 hour Azores window on the October fall-back day and keeps both midnight readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-10-25",
      "2026-10-25",
      "Atlantic/Azores",
    );
    const firstRepeated = new Date("2026-10-25T00:00:00.000Z");
    const secondRepeated = new Date("2026-10-25T01:00:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-10-25T00:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-10-26T01:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "Atlantic/Azores")).toBe("2026-10-25");
    expect(toCivilDate(secondRepeated, "Atlantic/Azores")).toBe("2026-10-25");
    expect(
      toCivilDate(new Date("2026-10-26T00:59:00.000Z"), "Atlantic/Azores"),
    ).toBe("2026-10-25");
    expect(toCivilDate(endUtcExclusive, "Atlantic/Azores")).toBe("2026-10-26");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "Atlantic/Azores",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-10-25"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 23 hour Nuuk window on the March spring-forward day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-03-28",
      "2026-03-28",
      "America/Nuuk",
    );

    expect(startUtc.toISOString()).toBe("2026-03-28T02:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-03-29T01:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(
      civilDateRangeToUtcBounds(
        "2026-03-27",
        "2026-03-27",
        "America/Nuuk",
      ).endUtcExclusive.toISOString(),
    ).toBe("2026-03-28T02:00:00.000Z");
    expect(toCivilDate(startUtc, "America/Nuuk")).toBe("2026-03-28");
    expect(toCivilDate(new Date(startUtc.getTime() - 1), "America/Nuuk")).toBe(
      "2026-03-27",
    );
    expect(toCivilDate(new Date("2026-03-29T00:59:00.000Z"), "America/Nuuk")).toBe(
      "2026-03-28",
    );
    expect(toCivilDate(endUtcExclusive, "America/Nuuk")).toBe("2026-03-29");
  });

  it("uses a 25 hour Nuuk window on the October fall-back day and keeps both 23:00 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-10-24",
      "2026-10-24",
      "America/Nuuk",
    );
    const firstRepeated = new Date("2026-10-25T00:00:00.000Z");
    const secondRepeated = new Date("2026-10-25T01:00:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-10-24T01:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-10-25T02:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "America/Nuuk")).toBe("2026-10-24");
    expect(toCivilDate(secondRepeated, "America/Nuuk")).toBe("2026-10-24");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "America/Nuuk",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-10-24"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 25 hour Norfolk window on the April fall-back day and keeps both 2:00 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-04-05",
      "2026-04-05",
      "Pacific/Norfolk",
    );
    const firstRepeated = new Date("2026-04-04T14:00:00.000Z");
    const secondRepeated = new Date("2026-04-04T15:00:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-04-04T12:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-04-05T13:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "Pacific/Norfolk")).toBe("2026-04-05");
    expect(
      toCivilDate(new Date(startUtc.getTime() - 1), "Pacific/Norfolk"),
    ).toBe("2026-04-04");
    expect(toCivilDate(firstRepeated, "Pacific/Norfolk")).toBe("2026-04-05");
    expect(toCivilDate(secondRepeated, "Pacific/Norfolk")).toBe("2026-04-05");
    expect(
      toCivilDate(new Date("2026-04-05T12:59:00.000Z"), "Pacific/Norfolk"),
    ).toBe("2026-04-05");
    expect(toCivilDate(endUtcExclusive, "Pacific/Norfolk")).toBe("2026-04-06");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "Pacific/Norfolk",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-04-05"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 23 hour Norfolk window on the October spring-forward day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-10-04",
      "2026-10-04",
      "Pacific/Norfolk",
    );

    expect(startUtc.toISOString()).toBe("2026-10-03T13:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-10-04T12:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "Pacific/Norfolk")).toBe("2026-10-04");
    expect(
      toCivilDate(new Date("2026-10-03T12:59:00.000Z"), "Pacific/Norfolk"),
    ).toBe("2026-10-03");
    expect(
      toCivilDate(new Date("2026-10-04T11:59:00.000Z"), "Pacific/Norfolk"),
    ).toBe("2026-10-04");
    expect(toCivilDate(endUtcExclusive, "Pacific/Norfolk")).toBe("2026-10-05");
  });

  it("starts a Tehran civil day at 20:30 UTC on the previous date and lasts 24 hours", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-01-15",
      "2026-01-15",
      "Asia/Tehran",
    );

    expect(startUtc.toISOString()).toBe("2026-01-14T20:30:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-01-15T20:30:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(
      toCivilDate(new Date("2026-01-14T20:29:00.000Z"), "Asia/Tehran"),
    ).toBe("2026-01-14");
    expect(toCivilDate(startUtc, "Asia/Tehran")).toBe("2026-01-15");
  });

  it("starts a Darwin civil day at 14:30 UTC on the previous date and lasts 24 hours", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-01-15",
      "2026-01-15",
      "Australia/Darwin",
    );

    expect(startUtc.toISOString()).toBe("2026-01-14T14:30:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-01-15T14:30:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(
      toCivilDate(new Date("2026-01-14T14:29:00.000Z"), "Australia/Darwin"),
    ).toBe("2026-01-14");
    expect(toCivilDate(startUtc, "Australia/Darwin")).toBe("2026-01-15");
  });
});
