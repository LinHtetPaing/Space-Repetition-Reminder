import { toCivilDate, todayCivilDate } from "./civil-date";

describe("browser civil day for Phoenix, Regina, Mexico City, Anchorage, and Halifax", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("keeps Phoenix on 8 March at 06:30 UTC on 9 March while Denver is already on 9 March", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-08T06:59:59.000Z"));
    expect(todayCivilDate("America/Phoenix")).toBe("2026-03-07");

    jest.setSystemTime(new Date("2026-03-08T07:00:00.000Z"));
    expect(todayCivilDate("America/Phoenix")).toBe("2026-03-08");
    expect(
      toCivilDate(new Date("2026-03-09T06:30:00.000Z"), "America/Phoenix"),
    ).toBe("2026-03-08");
    expect(
      toCivilDate(new Date("2026-03-09T06:30:00.000Z"), "America/Denver"),
    ).toBe("2026-03-09");
    expect(
      toCivilDate(new Date("2026-03-09T07:00:00.000Z"), "America/Phoenix"),
    ).toBe("2026-03-09");
  });

  it("keeps Phoenix on 31 October at 06:30 UTC on 1 November while Denver is already on 1 November", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-11-01T06:59:59.000Z"));
    expect(todayCivilDate("America/Phoenix")).toBe("2026-10-31");

    jest.setSystemTime(new Date("2026-11-01T07:00:00.000Z"));
    expect(todayCivilDate("America/Phoenix")).toBe("2026-11-01");
    expect(
      toCivilDate(new Date("2026-11-01T06:30:00.000Z"), "America/Denver"),
    ).toBe("2026-11-01");
  });

  it("opens Regina and Mexico City on 8 March at 06:00 UTC", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-08T05:59:59.000Z"));
    expect(todayCivilDate("America/Regina")).toBe("2026-03-07");
    expect(todayCivilDate("America/Mexico_City")).toBe("2026-03-07");

    jest.setSystemTime(new Date("2026-03-08T06:00:00.000Z"));
    expect(todayCivilDate("America/Regina")).toBe("2026-03-08");
    expect(todayCivilDate("America/Mexico_City")).toBe("2026-03-08");
    expect(
      toCivilDate(new Date("2026-03-09T05:30:00.000Z"), "America/Regina"),
    ).toBe("2026-03-08");
    expect(
      toCivilDate(new Date("2026-03-09T05:30:00.000Z"), "America/Chicago"),
    ).toBe("2026-03-09");
  });

  it("opens Anchorage on 8 March at 09:00 UTC and Halifax on 8 March at 04:00 UTC", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-08T08:59:59.000Z"));
    expect(todayCivilDate("America/Anchorage")).toBe("2026-03-07");

    jest.setSystemTime(new Date("2026-03-08T09:00:00.000Z"));
    expect(todayCivilDate("America/Anchorage")).toBe("2026-03-08");
    expect(
      toCivilDate(new Date("2026-11-01T09:00:00.000Z"), "America/Anchorage"),
    ).toBe("2026-11-01");
    expect(
      toCivilDate(new Date("2026-11-01T10:00:00.000Z"), "America/Anchorage"),
    ).toBe("2026-11-01");

    jest.setSystemTime(new Date("2026-03-08T03:59:59.000Z"));
    expect(todayCivilDate("America/Halifax")).toBe("2026-03-07");

    jest.setSystemTime(new Date("2026-03-08T04:00:00.000Z"));
    expect(todayCivilDate("America/Halifax")).toBe("2026-03-08");
  });
});
