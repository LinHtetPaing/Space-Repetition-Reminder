import {
  civilDateRangeToUtcBounds,
  groupByCivilDate,
  toCivilDate,
} from "./civil-date";

describe("civil days that skip local midnight", () => {
  it("starts the Beirut spring-forward day at 01:00 and keeps a 23 hour window", () => {
    // Lebanon moves the clock from 00:00 to 01:00 on 2026-03-29.
    // Local midnight does not exist, so the civil day starts at 01:00,
    // which is 22:00 UTC on 28 March. The next midnight is 21:00 UTC on 29 March.
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-03-29",
      "2026-03-29",
      "Asia/Beirut",
    );

    expect(startUtc.toISOString()).toBe("2026-03-28T22:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-03-29T21:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(new Date(startUtc.getTime() - 1), "Asia/Beirut")).toBe(
      "2026-03-28",
    );
    expect(toCivilDate(startUtc, "Asia/Beirut")).toBe("2026-03-29");
    expect(
      toCivilDate(new Date(endUtcExclusive.getTime() - 1), "Asia/Beirut"),
    ).toBe("2026-03-29");
    expect(toCivilDate(endUtcExclusive, "Asia/Beirut")).toBe("2026-03-30");
  });

  it("ends the day before the Beirut clock change at that same 01:00 start", () => {
    const previousDay = civilDateRangeToUtcBounds(
      "2026-03-28",
      "2026-03-28",
      "Asia/Beirut",
    );
    const skipDay = civilDateRangeToUtcBounds(
      "2026-03-29",
      "2026-03-29",
      "Asia/Beirut",
    );

    expect(previousDay.endUtcExclusive.toISOString()).toBe(
      skipDay.startUtc.toISOString(),
    );
    expect(previousDay.endUtcExclusive.toISOString()).toBe(
      "2026-03-28T22:00:00.000Z",
    );
    expect(
      toCivilDate(
        new Date(previousDay.endUtcExclusive.getTime() - 1),
        "Asia/Beirut",
      ),
    ).toBe("2026-03-28");
  });

  it("starts the Cairo spring-forward day at 01:00 and keeps a 23 hour window", () => {
    // Egypt moves the clock from 00:00 to 01:00 on 2026-04-24.
    // The civil day starts at 01:00, which is 22:00 UTC on 23 April.
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-04-24",
      "2026-04-24",
      "Africa/Cairo",
    );

    expect(startUtc.toISOString()).toBe("2026-04-23T22:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-04-24T21:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(new Date(startUtc.getTime() - 1), "Africa/Cairo")).toBe(
      "2026-04-23",
    );
    expect(toCivilDate(startUtc, "Africa/Cairo")).toBe("2026-04-24");
    expect(
      toCivilDate(new Date(endUtcExclusive.getTime() - 1), "Africa/Cairo"),
    ).toBe("2026-04-24");
    expect(toCivilDate(endUtcExclusive, "Africa/Cairo")).toBe("2026-04-25");
  });

  it("groups the last minute of the previous Beirut day apart from the 01:00 start", () => {
    const lastMinuteBefore = new Date("2026-03-28T21:59:00.000Z");
    const firstInstant = new Date("2026-03-28T22:00:00.000Z");
    const nextMidnight = new Date("2026-03-29T21:00:00.000Z");

    const grouped = groupByCivilDate(
      [
        { id: "next-day", scheduledFor: nextMidnight },
        { id: "first-instant", scheduledFor: firstInstant },
        { id: "previous-day", scheduledFor: lastMinuteBefore },
      ],
      "Asia/Beirut",
    );

    expect(grouped.map((day) => day.date)).toEqual([
      "2026-03-28",
      "2026-03-29",
      "2026-03-30",
    ]);
    expect(grouped[0].items.map((row) => row.id)).toEqual(["previous-day"]);
    expect(grouped[1].items.map((row) => row.id)).toEqual(["first-instant"]);
    expect(grouped[2].items.map((row) => row.id)).toEqual(["next-day"]);
  });
});
