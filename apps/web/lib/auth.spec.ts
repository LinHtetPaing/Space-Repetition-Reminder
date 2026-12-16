import { ApiError } from "./api";
import { login, logout, me, register } from "./auth";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
  };
}

describe("auth requests", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("registers with the confirmation password and returns the profile", async () => {
    const profile = {
      user: {
        id: "user-1",
        email: "ada@example.com",
        createdAt: "2026-03-01T00:00:00.000Z",
      },
    };
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(profile, 201));
    global.fetch = fetchMock as typeof fetch;

    await expect(
      register("ada@example.com", "password1", "password1"),
    ).resolves.toEqual(profile);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${apiUrl}/auth/register`);
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(init.body as string)).toEqual({
      email: "ada@example.com",
      password: "password1",
      confirmPassword: "password1",
    });
  });

  it("sends a login without a confirmation password", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({
        user: {
          id: "user-1",
          email: "ada@example.com",
          createdAt: "2026-03-01T00:00:00.000Z",
        },
      }),
    );
    global.fetch = fetchMock as typeof fetch;

    await login("ada@example.com", "password1");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${apiUrl}/auth/login`);
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(init.body as string)).toEqual({
      email: "ada@example.com",
      password: "password1",
    });
  });

  it("logs out with the session cookie and no request body", async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(undefined, 204));
    global.fetch = fetchMock as typeof fetch;

    await expect(logout()).resolves.toBeUndefined();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${apiUrl}/auth/logout`);
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(init.body).toBeUndefined();
    expect((init.headers as Headers).get("Content-Type")).toBeNull();
  });

  it("loads the signed-in profile with the session cookie", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({
        user: {
          id: "user-1",
          email: "ada@example.com",
          createdAt: "2026-03-01T00:00:00.000Z",
        },
      }),
    );
    global.fetch = fetchMock as typeof fetch;

    await me();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${apiUrl}/auth/me`);
    expect(init.method).toBeUndefined();
    expect(init.credentials).toBe("include");
    expect(init.body).toBeUndefined();
  });

  it("keeps the server message when registration is rejected", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({ message: "email already registered" }, 409),
    );
    global.fetch = fetchMock as typeof fetch;

    const error = await register(
      "ada@example.com",
      "password1",
      "password1",
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      message: "email already registered",
    });
  });
});
