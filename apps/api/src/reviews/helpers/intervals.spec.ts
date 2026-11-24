import { parseIntervalsDays } from "./intervals";

describe("parseIntervalsDays", () => {
  it("accepts a list of finite numbers", () => {
    expect(parseIntervalsDays([1, 0, -1, 1.5])).toEqual([1, 0, -1, 1.5]);
  });

  it("rejects a value that is not a list of finite numbers", () => {
    expect(() => parseIntervalsDays("1,3")).toThrow(
      "intervalsDays must be a number array",
    );
    expect(() => parseIntervalsDays([1, Number.NaN])).toThrow(
      "intervalsDays must be a number array",
    );
    expect(() => parseIntervalsDays([1, Number.POSITIVE_INFINITY])).toThrow(
      "intervalsDays must be a number array",
    );
    expect(() => parseIntervalsDays([1, "3"])).toThrow(
      "intervalsDays must be a number array",
    );
  });
});
