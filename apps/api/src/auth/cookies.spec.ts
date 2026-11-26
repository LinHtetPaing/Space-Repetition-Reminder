import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  REFRESH_COOKIE,
  REFRESH_TTL_SECONDS,
} from "./auth.constants";
import { clearAuthCookies, setAuthCookies } from "./cookies";

function responseDouble() {
  return {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
  };
}

describe("auth cookies", () => {
  it("sets httpOnly cookies with separate lifetimes for access and refresh", () => {
    const response = responseDouble();

    setAuthCookies(response as never, "access-value", "refresh-value");

    expect(response.cookie).toHaveBeenNthCalledWith(
      1,
      ACCESS_COOKIE,
      "access-value",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: ACCESS_TTL_SECONDS * 1000,
      }),
    );
    expect(response.cookie).toHaveBeenNthCalledWith(
      2,
      REFRESH_COOKIE,
      "refresh-value",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: REFRESH_TTL_SECONDS * 1000,
      }),
    );
    expect(ACCESS_COOKIE).not.toBe(REFRESH_COOKIE);
  });

  it("clears both cookies with the same path and httpOnly flag used to set them", () => {
    const response = responseDouble();

    clearAuthCookies(response as never);

    expect(response.clearCookie).toHaveBeenNthCalledWith(1, ACCESS_COOKIE, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
    });
    expect(response.clearCookie).toHaveBeenNthCalledWith(2, REFRESH_COOKIE, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
    });
  });
});
