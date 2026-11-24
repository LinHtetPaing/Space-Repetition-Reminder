import { apiFetch } from "./api";

describe("apiFetch", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("sends cookies and joins a list of validation messages", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      status: 400,
      ok: false,
      text: async () =>
        JSON.stringify({
          message: ["title must be a string", 12, "description is invalid"],
        }),
    } as Response);
    global.fetch = fetchMock as typeof fetch;

    await expect(
      apiFetch("/task-cards", { method: "POST", body: "{}" }),
    ).rejects.toEqual(
      expect.objectContaining({
        name: "ApiError",
        status: 400,
        message: "title must be a string, description is invalid",
      }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toMatch(/\/task-cards$/);
    expect(init).toEqual(
      expect.objectContaining({
        credentials: "include",
        method: "POST",
      }),
    );
    expect(new Headers(init?.headers).get("Content-Type")).toBe(
      "application/json",
    );
  });

  it("returns nothing for an empty success response", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 204,
      ok: true,
      text: async () => "",
    } as Response) as typeof fetch;

    await expect(apiFetch("/auth/logout", { method: "POST" })).resolves.toBe(
      undefined,
    );
  });
});
