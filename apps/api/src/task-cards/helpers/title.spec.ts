import { parseTitle } from "./title";

describe("parseTitle", () => {
  it("rejects a title that is not text", () => {
    expect(parseTitle(12)).toEqual({
      ok: false,
      error: "title must be a string",
    });
    expect(parseTitle(null)).toEqual({
      ok: false,
      error: "title must be a string",
    });
  });

  it("rejects a blank title", () => {
    expect(parseTitle("")).toEqual({
      ok: false,
      error: "title must be non-empty after trim",
    });
    expect(parseTitle("   ")).toEqual({
      ok: false,
      error: "title must be non-empty after trim",
    });
  });

  it("rejects a title longer than 200 characters after trim", () => {
    const result = parseTitle(` ${"a".repeat(201)} `);
    expect(result).toEqual({
      ok: false,
      error: "title must be at most 200 characters after trim",
    });
  });

  it("keeps a title of exactly 200 characters after trim", () => {
    const title = "a".repeat(200);
    expect(parseTitle(` ${title} `)).toEqual({ ok: true, value: title });
  });
});
