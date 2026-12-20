import {
  civilDateRangeToUtcBounds,
  groupByCivilDate,
  isValidCivilDate,
  toCivilDate,
} from "./civil-date";

describe("civil dates the year-month-day pattern still lets through", () => {
  it("rejects month 00, month 13, and day 00", () => {
    expect(isValidCivilDate("2026-00-15")).toBe(false);
    expect(isValidCivilDate("2026-13-01")).toBe(false);
    expect(isValidCivilDate("2026-01-00")).toBe(false);
    expect(isValidCivilDate("2026-04-31")).toBe(false);
  });
});

describe("year-end civil day window", () => {
  it("ends 31 December at the first instant of 1 January", () => {
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-12-31",
      "2026-12-31",
      "UTC",
    );

    expect(startUtc.toISOString()).toBe("2026-12-31T00:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2027-01-01T00:00:00.000Z");
    expect(toCivilDate(new Date("2026-12-31T23:59:59.000Z"), "UTC")).toBe(
      "2026-12-31",
    );
    expect(toCivilDate(endUtcExclusive, "UTC")).toBe("2027-01-01");
  });
});

describe("date-line and southern daylight-saving days", () => {
  it("starts a Kiritimati day at 10:00 UTC on the previous date", () => {
    // Kiritimati is UTC+14, so local midnight is still the previous UTC date.
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-01-15",
      "2026-01-15",
      "Pacific/Kiritimati",
    );

    expect(startUtc.toISOString()).toBe("2026-01-14T10:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-01-15T10:00:00.000Z");
    expect(
      toCivilDate(new Date("2026-01-14T09:59:59.000Z"), "Pacific/Kiritimati"),
    ).toBe("2026-01-14");
    expect(toCivilDate(startUtc, "Pacific/Kiritimati")).toBe("2026-01-15");
  });

  it("starts a Pago Pago day at 11:00 UTC on the same date", () => {
    // Pago Pago is UTC-11, so local midnight is later on the same UTC date.
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-01-15",
      "2026-01-15",
      "Pacific/Pago_Pago",
    );

    expect(startUtc.toISOString()).toBe("2026-01-15T11:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-01-16T11:00:00.000Z");
    expect(
      toCivilDate(new Date("2026-01-15T10:59:59.000Z"), "Pacific/Pago_Pago"),
    ).toBe("2026-01-14");
    expect(toCivilDate(startUtc, "Pacific/Pago_Pago")).toBe("2026-01-15");
  });

  it("keeps both Auckland 2:30 readings on the 25 hour fall-back day", () => {
    // On 5 April 2026 Auckland moves from 3:00 daylight time back to 2:00.
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-04-05",
      "2026-04-05",
      "Pacific/Auckland",
    );
    const firstHalfPastTwo = new Date("2026-04-04T13:30:00.000Z");
    const secondHalfPastTwo = new Date("2026-04-04T14:30:00.000Z");

    expect(startUtc.toISOString()).toBe("2026-04-04T11:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-04-05T12:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstHalfPastTwo, "Pacific/Auckland")).toBe("2026-04-05");
    expect(toCivilDate(secondHalfPastTwo, "Pacific/Auckland")).toBe(
      "2026-04-05",
    );

    const grouped = groupByCivilDate(
      [
        { id: "first", scheduledFor: firstHalfPastTwo },
        { id: "second", scheduledFor: secondHalfPastTwo },
      ],
      "Pacific/Auckland",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-04-05"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "first",
      "second",
    ]);
  });

  it("uses a 23 hour Auckland window on the spring-forward day", () => {
    // On 27 September 2026 Auckland jumps from 2:00 to 3:00.
    const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
      "2026-09-27",
      "2026-09-27",
      "Pacific/Auckland",
    );

    expect(startUtc.toISOString()).toBe("2026-09-26T12:00:00.000Z");
    expect(endUtcExclusive.toISOString()).toBe("2026-09-27T11:00:00.000Z");
    expect(endUtcExclusive.getTime() - startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(
      toCivilDate(new Date("2026-09-26T13:59:00.000Z"), "Pacific/Auckland"),
    ).toBe("2026-09-27");
    expect(
      toCivilDate(new Date("2026-09-26T14:00:00.000Z"), "Pacific/Auckland"),
    ).toBe("2026-09-27");
  });
});
