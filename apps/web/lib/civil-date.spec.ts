import { monthGrid, monthRange, shiftMonth } from "./civil-date";

describe("month navigation", () => {
  it("steps January back to December and December forward to January", () => {
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({
      year: 2025,
      month: 12,
    });
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({
      year: 2027,
      month: 1,
    });
  });

  it("gives February 29 days in 2024 and 28 days in 2025", () => {
    expect(monthRange({ year: 2024, month: 2 })).toEqual({
      from: "2024-02-01",
      to: "2024-02-29",
    });
    expect(monthRange({ year: 2025, month: 2 })).toEqual({
      from: "2025-02-01",
      to: "2025-02-28",
    });

    const leapDays = monthGrid({ year: 2024, month: 2 }).filter(
      (cell) => cell.kind === "day",
    );
    expect(leapDays).toHaveLength(29);
    expect(leapDays[leapDays.length - 1]).toMatchObject({
      date: "2024-02-29",
      dayOfMonth: 29,
    });
  });
});
