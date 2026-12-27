import {
  civilDateRangeToUtcBounds,
  groupByCivilDate,
  startOfCivilDateUtc,
  toCivilDate,
} from "./civil-date";

function hoursBetween(startUtc: Date, endUtcExclusive: Date): number {
  return (endUtcExclusive.getTime() - startUtc.getTime()) / (60 * 60 * 1000);
}

describe("civil-date windows for London, Sydney, Kolkata, and Casablanca", () => {
  describe("Europe/London", () => {
    it("starts the spring-forward day at midnight UTC and lasts 23 hours", () => {
      const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
        "2026-03-29",
        "2026-03-29",
        "Europe/London",
      );

      expect(startUtc.toISOString()).toBe("2026-03-29T00:00:00.000Z");
      expect(endUtcExclusive.toISOString()).toBe("2026-03-29T23:00:00.000Z");
      expect(hoursBetween(startUtc, endUtcExclusive)).toBe(23);
      expect(toCivilDate(startUtc, "Europe/London")).toBe("2026-03-29");
      expect(
        toCivilDate(new Date("2026-03-29T00:59:59.000Z"), "Europe/London"),
      ).toBe("2026-03-29");
      expect(
        toCivilDate(new Date("2026-03-29T01:00:00.000Z"), "Europe/London"),
      ).toBe("2026-03-29");
      expect(
        toCivilDate(new Date("2026-03-29T22:59:59.000Z"), "Europe/London"),
      ).toBe("2026-03-29");
      expect(
        toCivilDate(new Date("2026-03-29T23:00:00.000Z"), "Europe/London"),
      ).toBe("2026-03-30");
    });

    it("ends the day before the spring-forward change at that same midnight UTC start", () => {
      const previous = civilDateRangeToUtcBounds(
        "2026-03-28",
        "2026-03-28",
        "Europe/London",
      );
      const spring = startOfCivilDateUtc("2026-03-29", "Europe/London");

      expect(previous.endUtcExclusive.toISOString()).toBe(spring.toISOString());
    });

    it("starts the fall-back day at 23:00 UTC on the previous date and lasts 25 hours", () => {
      const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
        "2026-10-25",
        "2026-10-25",
        "Europe/London",
      );

      expect(startUtc.toISOString()).toBe("2026-10-24T23:00:00.000Z");
      expect(endUtcExclusive.toISOString()).toBe("2026-10-26T00:00:00.000Z");
      expect(hoursBetween(startUtc, endUtcExclusive)).toBe(25);
      expect(toCivilDate(startUtc, "Europe/London")).toBe("2026-10-25");
    });

    it("keeps both London 1:30 readings on the fall-back day", () => {
      const first = new Date("2026-10-25T00:30:00.000Z");
      const second = new Date("2026-10-25T01:30:00.000Z");

      expect(toCivilDate(first, "Europe/London")).toBe("2026-10-25");
      expect(toCivilDate(second, "Europe/London")).toBe("2026-10-25");

      const grouped = groupByCivilDate(
        [
          { id: "first-0130", scheduledFor: first },
          { id: "second-0130", scheduledFor: second },
        ],
        "Europe/London",
      );
      expect(grouped).toHaveLength(1);
      expect(grouped[0]?.date).toBe("2026-10-25");
      expect(grouped[0]?.items.map((item) => item.id)).toEqual([
        "first-0130",
        "second-0130",
      ]);
    });
  });

  describe("Australia/Sydney", () => {
    it("starts the April fall-back day at 13:00 UTC on 4 April and lasts 25 hours", () => {
      const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
        "2026-04-05",
        "2026-04-05",
        "Australia/Sydney",
      );

      expect(startUtc.toISOString()).toBe("2026-04-04T13:00:00.000Z");
      expect(endUtcExclusive.toISOString()).toBe("2026-04-05T14:00:00.000Z");
      expect(hoursBetween(startUtc, endUtcExclusive)).toBe(25);
      expect(toCivilDate(startUtc, "Australia/Sydney")).toBe("2026-04-05");
    });

    it("keeps both Sydney 2:30 readings on the April fall-back day", () => {
      const first = new Date("2026-04-04T15:30:00.000Z");
      const second = new Date("2026-04-04T16:30:00.000Z");

      expect(toCivilDate(first, "Australia/Sydney")).toBe("2026-04-05");
      expect(toCivilDate(second, "Australia/Sydney")).toBe("2026-04-05");
    });

    it("starts the October spring-forward day at 14:00 UTC on 3 October and lasts 23 hours", () => {
      const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
        "2026-10-04",
        "2026-10-04",
        "Australia/Sydney",
      );

      expect(startUtc.toISOString()).toBe("2026-10-03T14:00:00.000Z");
      expect(endUtcExclusive.toISOString()).toBe("2026-10-04T13:00:00.000Z");
      expect(hoursBetween(startUtc, endUtcExclusive)).toBe(23);
      expect(
        toCivilDate(new Date("2026-10-03T13:59:59.000Z"), "Australia/Sydney"),
      ).toBe("2026-10-03");
      expect(toCivilDate(startUtc, "Australia/Sydney")).toBe("2026-10-04");
      expect(
        toCivilDate(new Date("2026-10-04T12:59:59.000Z"), "Australia/Sydney"),
      ).toBe("2026-10-04");
      expect(
        toCivilDate(new Date("2026-10-04T13:00:00.000Z"), "Australia/Sydney"),
      ).toBe("2026-10-05");
    });
  });

  describe("Asia/Kolkata", () => {
    it("starts 15 January 2026 at 18:30 UTC on 14 January and lasts 24 hours", () => {
      const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
        "2026-01-15",
        "2026-01-15",
        "Asia/Kolkata",
      );

      expect(startUtc.toISOString()).toBe("2026-01-14T18:30:00.000Z");
      expect(endUtcExclusive.toISOString()).toBe("2026-01-15T18:30:00.000Z");
      expect(hoursBetween(startUtc, endUtcExclusive)).toBe(24);
      expect(
        toCivilDate(new Date("2026-01-14T18:29:59.000Z"), "Asia/Kolkata"),
      ).toBe("2026-01-14");
      expect(toCivilDate(startUtc, "Asia/Kolkata")).toBe("2026-01-15");
    });
  });

  describe("Africa/Casablanca", () => {
    it("starts 15 February 2026 at 23:00 UTC on 14 February and lasts 25 hours", () => {
      const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
        "2026-02-15",
        "2026-02-15",
        "Africa/Casablanca",
      );

      expect(startUtc.toISOString()).toBe("2026-02-14T23:00:00.000Z");
      expect(endUtcExclusive.toISOString()).toBe("2026-02-16T00:00:00.000Z");
      expect(hoursBetween(startUtc, endUtcExclusive)).toBe(25);
      expect(
        toCivilDate(new Date("2026-02-14T22:59:59.000Z"), "Africa/Casablanca"),
      ).toBe("2026-02-14");
      expect(toCivilDate(startUtc, "Africa/Casablanca")).toBe("2026-02-15");
    });

    it("starts 22 March 2026 at midnight UTC and lasts 23 hours", () => {
      const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
        "2026-03-22",
        "2026-03-22",
        "Africa/Casablanca",
      );

      expect(startUtc.toISOString()).toBe("2026-03-22T00:00:00.000Z");
      expect(endUtcExclusive.toISOString()).toBe("2026-03-22T23:00:00.000Z");
      expect(hoursBetween(startUtc, endUtcExclusive)).toBe(23);
      expect(
        toCivilDate(new Date("2026-03-21T23:59:59.000Z"), "Africa/Casablanca"),
      ).toBe("2026-03-21");
      expect(toCivilDate(startUtc, "Africa/Casablanca")).toBe("2026-03-22");
      expect(
        toCivilDate(new Date("2026-03-22T22:59:59.000Z"), "Africa/Casablanca"),
      ).toBe("2026-03-22");
      expect(
        toCivilDate(new Date("2026-03-22T23:00:00.000Z"), "Africa/Casablanca"),
      ).toBe("2026-03-23");
    });

    it("starts 20 September 2026 at 23:00 UTC on 19 September and lasts 25 hours", () => {
      const { startUtc, endUtcExclusive } = civilDateRangeToUtcBounds(
        "2026-09-20",
        "2026-09-20",
        "Africa/Casablanca",
      );

      expect(startUtc.toISOString()).toBe("2026-09-19T23:00:00.000Z");
      expect(endUtcExclusive.toISOString()).toBe("2026-09-21T00:00:00.000Z");
      expect(hoursBetween(startUtc, endUtcExclusive)).toBe(25);
      expect(toCivilDate(startUtc, "Africa/Casablanca")).toBe("2026-09-20");
    });
  });
});
