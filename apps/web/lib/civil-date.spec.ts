import { monthFromCivilDate, monthRange } from "./civil-date";

describe("opening month from a civil date", () => {
  it("requests March when today is a day in March, not the day number as the month", () => {
    expect(monthFromCivilDate("2026-03-16")).toEqual({ year: 2026, month: 3 });
    expect(monthRange(monthFromCivilDate("2026-03-16"))).toEqual({
      from: "2026-03-01",
      to: "2026-03-31",
    });
  });

  it("keeps January as month 1 so the range does not use month 0", () => {
    expect(monthFromCivilDate("2026-01-09")).toEqual({ year: 2026, month: 1 });
    expect(monthRange(monthFromCivilDate("2026-01-09"))).toEqual({
      from: "2026-01-01",
      to: "2026-01-31",
    });
  });

  it("keeps 31 December in December of the same year", () => {
    expect(monthFromCivilDate("2026-12-31")).toEqual({ year: 2026, month: 12 });
    expect(monthRange(monthFromCivilDate("2026-12-31"))).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });
});
