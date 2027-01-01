import { toCivilDate, todayCivilDate } from "./civil-date";

describe("browser civil day for Chicago, Denver, Los Angeles, and Paris", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("opens Chicago on 8 March at 06:00 UTC", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-08T05:59:59.000Z"));
    expect(todayCivilDate("America/Chicago")).toBe("2026-03-07");

    jest.setSystemTime(new Date("2026-03-08T06:00:00.000Z"));
    expect(todayCivilDate("America/Chicago")).toBe("2026-03-08");
    expect(
      toCivilDate(new Date("2026-03-09T04:59:00.000Z"), "America/Chicago"),
    ).toBe("2026-03-08");
    expect(
      toCivilDate(new Date("2026-03-09T05:00:00.000Z"), "America/Chicago"),
    ).toBe("2026-03-09");
  });

  it("opens Denver on 8 March at 07:00 UTC", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-08T06:59:59.000Z"));
    expect(todayCivilDate("America/Denver")).toBe("2026-03-07");

    jest.setSystemTime(new Date("2026-03-08T07:00:00.000Z"));
    expect(todayCivilDate("America/Denver")).toBe("2026-03-08");
  });

  it("opens Los Angeles on 1 November at 07:00 UTC and stays on that day through the repeated 1:00 hour", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-11-01T06:59:59.000Z"));
    expect(todayCivilDate("America/Los_Angeles")).toBe("2026-10-31");

    jest.setSystemTime(new Date("2026-11-01T07:00:00.000Z"));
    expect(todayCivilDate("America/Los_Angeles")).toBe("2026-11-01");
    expect(
      toCivilDate(new Date("2026-11-01T08:00:00.000Z"), "America/Los_Angeles"),
    ).toBe("2026-11-01");
    expect(
      toCivilDate(new Date("2026-11-01T09:00:00.000Z"), "America/Los_Angeles"),
    ).toBe("2026-11-01");
    expect(
      toCivilDate(new Date("2026-11-02T08:00:00.000Z"), "America/Los_Angeles"),
    ).toBe("2026-11-02");
  });

  it("opens Paris on 29 March after 23:00 UTC on 28 March and stays on 25 October through the repeated 2:00 hour", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-28T22:59:59.000Z"));
    expect(todayCivilDate("Europe/Paris")).toBe("2026-03-28");

    jest.setSystemTime(new Date("2026-03-28T23:00:00.000Z"));
    expect(todayCivilDate("Europe/Paris")).toBe("2026-03-29");
    expect(
      toCivilDate(new Date("2026-10-25T00:00:00.000Z"), "Europe/Paris"),
    ).toBe("2026-10-25");
    expect(
      toCivilDate(new Date("2026-10-25T01:00:00.000Z"), "Europe/Paris"),
    ).toBe("2026-10-25");
    expect(
      toCivilDate(new Date("2026-10-25T23:00:00.000Z"), "Europe/Paris"),
    ).toBe("2026-10-26");
  });
});
