import { toCivilDate, todayCivilDate } from "./civil-date";

describe("browser civil day for Gaza, Hebron, and Easter Island", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("opens Gaza on 28 March after 22:00 UTC on 27 March", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-27T21:59:59.000Z"));
    expect(todayCivilDate("Asia/Gaza")).toBe("2026-03-27");

    jest.setSystemTime(new Date("2026-03-27T22:00:00.000Z"));
    expect(todayCivilDate("Asia/Gaza")).toBe("2026-03-28");
    expect(toCivilDate(new Date("2026-03-27T22:00:00.000Z"), "Asia/Gaza")).toBe(
      "2026-03-28",
    );
  });

  it("opens Hebron on 24 October at 21:00 UTC on 23 October", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-10-23T20:59:59.000Z"));
    expect(todayCivilDate("Asia/Hebron")).toBe("2026-10-23");

    jest.setSystemTime(new Date("2026-10-23T21:00:00.000Z"));
    expect(todayCivilDate("Asia/Hebron")).toBe("2026-10-24");
  });

  it("opens Easter Island on 5 September after 06:00 UTC and stays on 4 April through the repeated 21:00 hour", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-09-05T05:59:59.000Z"));
    expect(todayCivilDate("Pacific/Easter")).toBe("2026-09-04");

    jest.setSystemTime(new Date("2026-09-05T06:00:00.000Z"));
    expect(todayCivilDate("Pacific/Easter")).toBe("2026-09-05");

    expect(
      toCivilDate(new Date("2026-04-05T02:00:00.000Z"), "Pacific/Easter"),
    ).toBe("2026-04-04");
    expect(
      toCivilDate(new Date("2026-04-05T03:00:00.000Z"), "Pacific/Easter"),
    ).toBe("2026-04-04");
    expect(
      toCivilDate(new Date("2026-04-05T06:00:00.000Z"), "Pacific/Easter"),
    ).toBe("2026-04-05");
  });
});
