import { toCivilDate, todayCivilDate } from "./civil-date";

describe("browser civil day for Santiago, Azores, Nuuk, and Norfolk", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("opens Santiago on 4 April at 03:00 UTC and stays on that day through the repeated 23:00 hour", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-04-04T02:59:59.000Z"));
    expect(todayCivilDate("America/Santiago")).toBe("2026-04-03");

    jest.setSystemTime(new Date("2026-04-04T03:00:00.000Z"));
    expect(todayCivilDate("America/Santiago")).toBe("2026-04-04");

    expect(
      toCivilDate(new Date("2026-04-05T02:00:00.000Z"), "America/Santiago"),
    ).toBe("2026-04-04");
    expect(
      toCivilDate(new Date("2026-04-05T03:00:00.000Z"), "America/Santiago"),
    ).toBe("2026-04-04");
    expect(
      toCivilDate(new Date("2026-04-05T04:00:00.000Z"), "America/Santiago"),
    ).toBe("2026-04-05");
  });

  it("opens Azores on 25 October at midnight UTC and stays on that day through the repeated midnight hour", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-10-24T23:59:59.000Z"));
    expect(todayCivilDate("Atlantic/Azores")).toBe("2026-10-24");

    jest.setSystemTime(new Date("2026-10-25T00:00:00.000Z"));
    expect(todayCivilDate("Atlantic/Azores")).toBe("2026-10-25");
    expect(
      toCivilDate(new Date("2026-10-25T01:00:00.000Z"), "Atlantic/Azores"),
    ).toBe("2026-10-25");
    expect(
      toCivilDate(new Date("2026-10-26T01:00:00.000Z"), "Atlantic/Azores"),
    ).toBe("2026-10-26");
  });

  it("opens Nuuk on 28 March after 02:00 UTC", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-28T01:59:59.000Z"));
    expect(todayCivilDate("America/Nuuk")).toBe("2026-03-27");

    jest.setSystemTime(new Date("2026-03-28T02:00:00.000Z"));
    expect(todayCivilDate("America/Nuuk")).toBe("2026-03-28");
    expect(toCivilDate(new Date("2026-03-28T02:00:00.000Z"), "America/Nuuk")).toBe(
      "2026-03-28",
    );
  });

  it("opens Norfolk on 5 April after 12:00 UTC on 4 April and stays on that day through the repeated 2:00 hour", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-04-04T11:59:59.000Z"));
    expect(todayCivilDate("Pacific/Norfolk")).toBe("2026-04-04");

    jest.setSystemTime(new Date("2026-04-04T12:00:00.000Z"));
    expect(todayCivilDate("Pacific/Norfolk")).toBe("2026-04-05");
    expect(
      toCivilDate(new Date("2026-04-04T14:00:00.000Z"), "Pacific/Norfolk"),
    ).toBe("2026-04-05");
    expect(
      toCivilDate(new Date("2026-04-04T15:00:00.000Z"), "Pacific/Norfolk"),
    ).toBe("2026-04-05");
    expect(
      toCivilDate(new Date("2026-04-05T13:00:00.000Z"), "Pacific/Norfolk"),
    ).toBe("2026-04-06");
  });
});
