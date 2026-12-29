import { toCivilDate, todayCivilDate } from "./civil-date";

describe("browser civil day for Jerusalem, Adelaide, and Marquesas", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("opens Jerusalem on 27 March after 22:00 UTC on 26 March", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-26T21:59:59.000Z"));
    expect(todayCivilDate("Asia/Jerusalem")).toBe("2026-03-26");

    jest.setSystemTime(new Date("2026-03-26T22:00:00.000Z"));
    expect(todayCivilDate("Asia/Jerusalem")).toBe("2026-03-27");
    expect(
      toCivilDate(new Date("2026-03-26T22:00:00.000Z"), "Asia/Jerusalem"),
    ).toBe("2026-03-27");
  });

  it("opens Adelaide on 5 April after 13:30 UTC on 4 April", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-04-04T13:29:59.000Z"));
    expect(todayCivilDate("Australia/Adelaide")).toBe("2026-04-04");

    jest.setSystemTime(new Date("2026-04-04T13:30:00.000Z"));
    expect(todayCivilDate("Australia/Adelaide")).toBe("2026-04-05");
  });

  it("keeps 09:29 UTC on 15 January in Marquesas on 14 January and moves 09:30 UTC to 15 January", () => {
    expect(
      toCivilDate(new Date("2026-01-15T09:29:00.000Z"), "Pacific/Marquesas"),
    ).toBe("2026-01-14");
    expect(
      toCivilDate(new Date("2026-01-15T09:30:00.000Z"), "Pacific/Marquesas"),
    ).toBe("2026-01-15");
  });
});
