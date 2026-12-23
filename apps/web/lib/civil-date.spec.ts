import { browserTimeZone } from "./civil-date";

describe("browserTimeZone", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns the zone reported by the browser", () => {
    jest.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      locale: "en-US",
      calendar: "gregory",
      numberingSystem: "latn",
      timeZone: "Asia/Bangkok",
    });

    expect(browserTimeZone()).toBe("Asia/Bangkok");
  });

  it("falls back to UTC when the browser reports an empty zone", () => {
    jest.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      locale: "en-US",
      calendar: "gregory",
      numberingSystem: "latn",
      timeZone: "",
    });

    expect(browserTimeZone()).toBe("UTC");
  });
});
