import {
  civilDateRangeToUtcBounds,
  groupByCivilDate,
  startOfCivilDateUtc,
  toCivilDate,
} from "./civil-date";

describe("civil-date helpers for Gaza, Hebron, and Easter Island", () => {
  it("uses a 23 hour Gaza window on the spring-forward day", () => {
    const start = startOfCivilDateUtc("2026-03-28", "Asia/Gaza");
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-03-28",
      "2026-03-28",
      "Asia/Gaza",
    );

    expect(start.toISOString()).toBe("2026-03-27T22:00:00.000Z");
    expect(startUtc.toISOString()).toBe("2026-03-27T22:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-03-28T21:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(
      civilDateRangeToUtcBounds(
        "2026-03-27",
        "2026-03-27",
        "Asia/Gaza",
      ).endUtcExclusive.toISOString(),
    ).toBe("2026-03-27T22:00:00.000Z");
    expect(toCivilDate(startUtc, "Asia/Gaza")).toBe("2026-03-28");
    expect(toCivilDate(new Date(startUtc.getTime() - 1), "Asia/Gaza")).toBe(
      "2026-03-27",
    );
    expect(toCivilDate(new Date("2026-03-28T20:59:00.000Z"), "Asia/Gaza")).toBe(
      "2026-03-28",
    );
    expect(toCivilDate(endUtcExclusive, "Asia/Gaza")).toBe("2026-03-29");
  });

  it("uses a 25 hour Gaza window on the fall-back day and keeps both 1:30 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-10-24",
      "2026-10-24",
      "Asia/Gaza",
    );
    const firstRepeated = new Date("2026-10-23T22:30:00.000Z");
    const secondRepeated = new Date("2026-10-23T23:30:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-10-23T21:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-10-24T22:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "Asia/Gaza")).toBe("2026-10-24");
    expect(toCivilDate(secondRepeated, "Asia/Gaza")).toBe("2026-10-24");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "Asia/Gaza",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-10-24"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 23 hour Hebron window on the spring-forward day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-03-28",
      "2026-03-28",
      "Asia/Hebron",
    );

    expect(startUtc.toISOString()).toBe("2026-03-27T22:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-03-28T21:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "Asia/Hebron")).toBe("2026-03-28");
    expect(
      toCivilDate(new Date("2026-03-27T21:59:00.000Z"), "Asia/Hebron"),
    ).toBe("2026-03-27");
    expect(toCivilDate(endUtcExclusive, "Asia/Hebron")).toBe("2026-03-29");
  });

  it("uses a 25 hour Hebron window on the fall-back day and keeps both 1:30 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-10-24",
      "2026-10-24",
      "Asia/Hebron",
    );
    const firstRepeated = new Date("2026-10-23T22:30:00.000Z");
    const secondRepeated = new Date("2026-10-23T23:30:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-10-23T21:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-10-24T22:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "Asia/Hebron")).toBe("2026-10-24");
    expect(toCivilDate(secondRepeated, "Asia/Hebron")).toBe("2026-10-24");
  });

  it("uses a 25 hour Easter Island window on the fall-back day and keeps both 21:00 readings on that day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-04-04",
      "2026-04-04",
      "Pacific/Easter",
    );
    const firstRepeated = new Date("2026-04-05T02:00:00.000Z");
    const secondRepeated = new Date("2026-04-05T03:00:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-04-04T05:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-04-05T06:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "Pacific/Easter")).toBe("2026-04-04");
    expect(
      toCivilDate(new Date(startUtc.getTime() - 1), "Pacific/Easter"),
    ).toBe("2026-04-03");
    expect(toCivilDate(firstRepeated, "Pacific/Easter")).toBe("2026-04-04");
    expect(toCivilDate(secondRepeated, "Pacific/Easter")).toBe("2026-04-04");
    expect(
      toCivilDate(new Date("2026-04-05T05:59:00.000Z"), "Pacific/Easter"),
    ).toBe("2026-04-04");
    expect(toCivilDate(endUtcExclusive, "Pacific/Easter")).toBe("2026-04-05");

    const grouped = groupByCivilDate(
      [
        { id: "first-repeated", scheduledFor: firstRepeated },
        { id: "second-repeated", scheduledFor: secondRepeated },
      ],
      "Pacific/Easter",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-04-04"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });

  it("uses a 23 hour Easter Island window on the spring-forward day", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-09-05",
      "2026-09-05",
      "Pacific/Easter",
    );

    expect(startUtc.toISOString()).toBe("2026-09-05T06:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-09-06T05:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "Pacific/Easter")).toBe("2026-09-05");
    expect(
      toCivilDate(new Date("2026-09-05T05:59:00.000Z"), "Pacific/Easter"),
    ).toBe("2026-09-04");
    expect(
      toCivilDate(new Date("2026-09-06T04:59:00.000Z"), "Pacific/Easter"),
    ).toBe("2026-09-05");
    expect(toCivilDate(endUtcExclusive, "Pacific/Easter")).toBe("2026-09-06");
  });
});
