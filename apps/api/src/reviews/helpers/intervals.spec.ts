import { parseIntervalsDays } from "./intervals";

describe("parseIntervalsDays", () => {
  it("returns the stored day counts", () => {
    expect(parseIntervalsDays([1, 3, 7])).toEqual([1, 3, 7]);
  });

  it("rejects an entry that is not a finite number", () => {
    expect(() => parseIntervalsDays([1, Number.NaN])).toThrow(
      "intervalsDays must be a number array",
    );
    expect(() => parseIntervalsDays([1, Number.POSITIVE_INFINITY])).toThrow(
      "intervalsDays must be a number array",
    );
    expect(() => parseIntervalsDays([1, "7"])).toThrow(
      "intervalsDays must be a number array",
    );
  });
});
