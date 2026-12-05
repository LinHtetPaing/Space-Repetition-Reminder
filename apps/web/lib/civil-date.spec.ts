import { monthGrid, monthRange, shiftMonth, type MonthCell } from "./civil-date";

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

describe("month grid weekday columns", () => {
  // The calendar paints seven columns, Sunday through Saturday.
  // Date.getUTCDay uses the same order: Sunday is 0.
  const sundayColumn = 0;
  const mondayColumn = 1;
  const thursdayColumn = 4;
  const saturdayColumn = 6;

  function leadingBlanks(cells: MonthCell[]): MonthCell[] {
    const blanks: MonthCell[] = [];
    for (const cell of cells) {
      if (cell.kind !== "empty") {
        break;
      }
      blanks.push(cell);
    }
    return blanks;
  }

  function dayCells(cells: MonthCell[]): Extract<MonthCell, { kind: "day" }>[] {
    return cells.filter(
      (cell): cell is Extract<MonthCell, { kind: "day" }> => cell.kind === "day",
    );
  }

  it("puts 1 January 2023 in the Sunday column with no leading blanks", () => {
    const cells = monthGrid({ year: 2023, month: 1 });

    expect(leadingBlanks(cells)).toEqual([]);
    expect(cells[sundayColumn]).toEqual({
      kind: "day",
      key: "2023-01-01",
      date: "2023-01-01",
      dayOfMonth: 1,
    });
    expect(cells[cells.length - 1]).toEqual({
      kind: "day",
      key: "2023-01-31",
      date: "2023-01-31",
      dayOfMonth: 31,
    });
    expect(new Set(cells.map((cell) => cell.key)).size).toBe(cells.length);
  });

  it("pads Monday 1 January 2024 into the Monday column", () => {
    const cells = monthGrid({ year: 2024, month: 1 });

    expect(leadingBlanks(cells)).toEqual([{ kind: "empty", key: "pad-0" }]);
    expect(cells[mondayColumn]).toEqual({
      kind: "day",
      key: "2024-01-01",
      date: "2024-01-01",
      dayOfMonth: 1,
    });
    expect(cells[cells.length - 1]).toMatchObject({
      kind: "day",
      date: "2024-01-31",
      dayOfMonth: 31,
    });
  });

  it("pads Saturday 1 February 2025 with six blanks so the 1st stays on Saturday", () => {
    const cells = monthGrid({ year: 2025, month: 2 });
    const days = dayCells(cells);

    expect(leadingBlanks(cells).map((cell) => cell.key)).toEqual([
      "pad-0",
      "pad-1",
      "pad-2",
      "pad-3",
      "pad-4",
      "pad-5",
    ]);
    expect(cells[saturdayColumn]).toEqual({
      kind: "day",
      key: "2025-02-01",
      date: "2025-02-01",
      dayOfMonth: 1,
    });
    expect(days.map((cell) => cell.dayOfMonth)).toEqual(
      Array.from({ length: 28 }, (_, index) => index + 1),
    );
    expect(days[days.length - 1]).toEqual({
      kind: "day",
      key: "2025-02-28",
      date: "2025-02-28",
      dayOfMonth: 28,
    });
    expect(cells[cells.length - 1].kind).toBe("day");
    expect(new Set(cells.map((cell) => cell.key)).size).toBe(cells.length);
  });

  it("keeps 29 February 2024 on Thursday after four leading blanks", () => {
    const cells = monthGrid({ year: 2024, month: 2 });
    const days = dayCells(cells);

    expect(leadingBlanks(cells).map((cell) => cell.key)).toEqual([
      "pad-0",
      "pad-1",
      "pad-2",
      "pad-3",
    ]);
    expect(cells[thursdayColumn]).toMatchObject({
      kind: "day",
      date: "2024-02-01",
      dayOfMonth: 1,
    });
    expect(days.map((cell) => cell.dayOfMonth)).toEqual(
      Array.from({ length: 29 }, (_, index) => index + 1),
    );
    const leapDayIndex = cells.findIndex(
      (cell) => cell.kind === "day" && cell.date === "2024-02-29",
    );
    // Four leading blanks, then 28 days, lands the leap day on Thursday again.
    expect(leapDayIndex).toBe(32);
    expect(leapDayIndex % 7).toBe(thursdayColumn);
    expect(cells[leapDayIndex]).toEqual({
      kind: "day",
      key: "2024-02-29",
      date: "2024-02-29",
      dayOfMonth: 29,
    });
  });
});
