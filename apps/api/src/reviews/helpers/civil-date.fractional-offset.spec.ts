import {
  addCivilDays,
  civilDateRangeToUtcBounds,
  groupByCivilDate,
  toCivilDate,
} from "./civil-date";

describe("leap day and fractional-offset daylight saving", () => {
  it("steps onto 29 February in a leap year and from 28 February to 1 March otherwise", () => {
    expect(addCivilDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addCivilDays("2024-02-29", 1)).toBe("2024-03-01");
    expect(addCivilDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(addCivilDays("2025-02-28", 1)).toBe("2025-03-01");
  });

  it("keeps the Kathmandu leap day as a 24 hour window ending at the next local midnight", () => {
    // Nepal is 5 hours and 45 minutes ahead of UTC and does not use daylight saving.
    // Local midnight on 29 February 2024 is 18:15 UTC on 28 February.
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2024-02-29",
      "2024-02-29",
      "Asia/Kathmandu",
    );

    expect(startUtc.toISOString()).toBe("2024-02-28T18:15:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2024-02-29T18:15:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(toCivilDate(startUtc, "Asia/Kathmandu")).toBe("2024-02-29");
    expect(
      toCivilDate(new Date(endUtcExclusive.getTime() - 1), "Asia/Kathmandu"),
    ).toBe("2024-02-29");
    expect(toCivilDate(endUtcExclusive, "Asia/Kathmandu")).toBe("2024-03-01");
  });

  it("uses a 23 hour Newfoundland spring-forward day and keeps both 1:30 readings on the 25 hour fall-back day", () => {
    // Newfoundland standard time is 3 hours 30 minutes behind UTC.
    // Daylight time is 2 hours 30 minutes behind UTC.
    // On 2026-03-08 the clock jumps from 2:00 to 3:00, so the civil day is 23 hours.
    const spring = civilDateRangeToUtcBounds(
      "2026-03-08",
      "2026-03-08",
      "America/St_Johns",
    );
    expect(spring.startUtc.toISOString()).toBe("2026-03-08T03:30:00.000Z");
    expect(spring.endUtcExclusive.toISOString()).toBe(
      "2026-03-09T02:30:00.000Z",
    );
    expect(spring.endUtcExclusive.getTime() - spring.startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(spring.startUtc, "America/St_Johns")).toBe("2026-03-08");
    expect(toCivilDate(spring.endUtcExclusive, "America/St_Johns")).toBe(
      "2026-03-09",
    );

    // On 2026-11-01 the clock falls back from 2:00 daylight to 1:00 standard.
    // 1:30 happens twice, one hour of UTC apart, and both are still 1 November.
    const firstReading = new Date("2026-11-01T04:00:00.000Z");
    const secondReading = new Date("2026-11-01T05:00:00.000Z");
    const nextMidnight = new Date("2026-11-02T03:30:00.000Z");
    const fall = civilDateRangeToUtcBounds(
      "2026-11-01",
      "2026-11-01",
      "America/St_Johns",
    );

    expect(fall.startUtc.toISOString()).toBe("2026-11-01T02:30:00.000Z");
    expect(fall.endUtcExclusive.toISOString()).toBe("2026-11-02T03:30:00.000Z");
    expect(fall.endUtcExclusive.getTime() - fall.startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(firstReading.getTime()).toBeGreaterThanOrEqual(fall.startUtc.getTime());
    expect(secondReading.getTime()).toBeLessThan(fall.endUtcExclusive.getTime());
    expect(nextMidnight.getTime()).toBe(fall.endUtcExclusive.getTime());

    const grouped = groupByCivilDate(
      [
        { id: "after-change", scheduledFor: secondReading },
        { id: "next-day", scheduledFor: nextMidnight },
        { id: "before-change", scheduledFor: firstReading },
      ],
      "America/St_Johns",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-11-01", "2026-11-02"]);
    expect(grouped[0].items.map((row) => row.id).sort()).toEqual([
      "after-change",
      "before-change",
    ]);
    expect(grouped[1].items.map((row) => row.id)).toEqual(["next-day"]);
  });

  it("uses a 23 hour Chatham spring-forward day and keeps both 3:00 readings on the 25 hour fall-back day", () => {
    // Chatham standard time is 12 hours 45 minutes ahead of UTC.
    // Daylight time is 13 hours 45 minutes ahead.
    // On 2026-09-27 the clock jumps from 2:45 to 3:45, so the civil day is 23 hours.
    const spring = civilDateRangeToUtcBounds(
      "2026-09-27",
      "2026-09-27",
      "Pacific/Chatham",
    );
    expect(spring.startUtc.toISOString()).toBe("2026-09-26T11:15:00.000Z");
    expect(spring.endUtcExclusive.toISOString()).toBe(
      "2026-09-27T10:15:00.000Z",
    );
    expect(spring.endUtcExclusive.getTime() - spring.startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(spring.startUtc, "Pacific/Chatham")).toBe("2026-09-27");
    expect(toCivilDate(spring.endUtcExclusive, "Pacific/Chatham")).toBe(
      "2026-09-28",
    );

    // On 2026-04-05 the clock falls back from 3:45 daylight to 2:45 standard.
    // 3:00 happens twice. The later reading is one hour of UTC after the earlier one.
    const firstReading = new Date("2026-04-04T13:15:00.000Z");
    const secondReading = new Date("2026-04-04T14:15:00.000Z");
    const nextMidnight = new Date("2026-04-05T11:15:00.000Z");
    const fall = civilDateRangeToUtcBounds(
      "2026-04-05",
      "2026-04-05",
      "Pacific/Chatham",
    );

    expect(fall.startUtc.toISOString()).toBe("2026-04-04T10:15:00.000Z");
    expect(fall.endUtcExclusive.toISOString()).toBe("2026-04-05T11:15:00.000Z");
    expect(fall.endUtcExclusive.getTime() - fall.startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(firstReading.getTime()).toBeGreaterThanOrEqual(fall.startUtc.getTime());
    expect(secondReading.getTime()).toBeLessThan(fall.endUtcExclusive.getTime());
    expect(nextMidnight.getTime()).toBe(fall.endUtcExclusive.getTime());

    const grouped = groupByCivilDate(
      [
        { id: "after-change", scheduledFor: secondReading },
        { id: "next-day", scheduledFor: nextMidnight },
        { id: "before-change", scheduledFor: firstReading },
      ],
      "Pacific/Chatham",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-04-05", "2026-04-06"]);
    expect(grouped[0].items.map((row) => row.id).sort()).toEqual([
      "after-change",
      "before-change",
    ]);
    expect(grouped[1].items.map((row) => row.id)).toEqual(["next-day"]);
  });
});
