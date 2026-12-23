import { apiFetch } from "./api";

describe("apiFetch", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("keeps the server message when the API rejects the request", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 401,
      ok: false,
      text: async () => JSON.stringify({ message: "invalid credentials" }),
    } as Response) as typeof fetch;

    await expect(
      apiFetch("/auth/login", { method: "POST", body: "{}" }),
    ).rejects.toEqual(
      expect.objectContaining({
        name: "ApiError",
        status: 401,
        message: "invalid credentials",
      }),
    );
  });

  it("uses a status fallback when the error body is not JSON", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 502,
      ok: false,
      text: async () => "<html>bad gateway</html>",
    } as Response) as typeof fetch;

    await expect(apiFetch("/reviews/due")).rejects.toEqual(
      expect.objectContaining({
        name: "ApiError",
        status: 502,
        message: "Request failed (502)",
      }),
    );
  });

  it("uses a status fallback when the error message is empty", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 500,
      ok: false,
      text: async () => JSON.stringify({ message: "" }),
    } as Response) as typeof fetch;

    await expect(apiFetch("/task-cards")).rejects.toEqual(
      expect.objectContaining({
        name: "ApiError",
        status: 500,
        message: "Request failed (500)",
      }),
    );
  });
});
