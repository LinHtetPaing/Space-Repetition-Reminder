import {
  monthGrid,
  monthRange,
  todayCivilDate,
  toCivilDate,
} from "./civil-date";

describe("month length used by the calendar request", () => {
  it("ends April, June, September, and November on day 30", () => {
    expect(monthRange({ year: 2026, month: 4 })).toEqual({
      from: "2026-04-01",
      to: "2026-04-30",
    });
    expect(monthRange({ year: 2026, month: 6 })).toEqual({
      from: "2026-06-01",
      to: "2026-06-30",
    });
    expect(monthRange({ year: 2026, month: 9 })).toEqual({
      from: "2026-09-01",
      to: "2026-09-30",
    });
    expect(monthRange({ year: 2026, month: 11 })).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("gives February 2000 29 days and February 2100 28 days", () => {
    expect(monthRange({ year: 2000, month: 2 })).toEqual({
      from: "2000-02-01",
      to: "2000-02-29",
    });
    expect(monthRange({ year: 2100, month: 2 })).toEqual({
      from: "2100-02-01",
      to: "2100-02-28",
    });

    const leapDays = monthGrid({ year: 2000, month: 2 }).filter(
      (cell) => cell.kind === "day",
    );
    const nonLeapDays = monthGrid({ year: 2100, month: 2 }).filter(
      (cell) => cell.kind === "day",
    );
    expect(leapDays).toHaveLength(29);
    expect(leapDays[leapDays.length - 1]).toMatchObject({
      date: "2000-02-29",
      dayOfMonth: 29,
    });
    expect(nonLeapDays).toHaveLength(28);
    expect(nonLeapDays[nonLeapDays.length - 1]).toMatchObject({
      date: "2100-02-28",
      dayOfMonth: 28,
    });
  });
});

describe("browser civil day near midnight", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("keeps 16:59 UTC on 15 March in Bangkok on 15 March and moves 17:00 UTC to 16 March", () => {
    expect(
      toCivilDate(new Date("2026-03-15T16:59:59.000Z"), "Asia/Bangkok"),
    ).toBe("2026-03-15");
    expect(
      toCivilDate(new Date("2026-03-15T17:00:00.000Z"), "Asia/Bangkok"),
    ).toBe("2026-03-16");
  });

  it("opens today on the Bangkok civil day after 17:00 UTC", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-15T17:00:00.000Z"));

    expect(todayCivilDate("Asia/Bangkok")).toBe("2026-03-16");
    expect(todayCivilDate("UTC")).toBe("2026-03-15");
  });
});
