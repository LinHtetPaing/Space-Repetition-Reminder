import { UnauthorizedException } from "@nestjs/common";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "./auth.constants";
import { AuthController } from "./auth.controller";

jest.mock("argon2", () => ({
  hash: jest.fn(),
  verify: jest.fn(),
}));

const user = {
  id: "user-1",
  email: "alex@example.com",
  createdAt: "2026-03-01T00:00:00.000Z",
};

const tokens = {
  accessToken: "access-secret",
  refreshToken: "refresh-secret",
};

function responseDouble() {
  return {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
  };
}

describe("AuthController session cookies", () => {
  const auth = {
    register: jest.fn(),
    login: jest.fn(),
    logout: jest.fn().mockResolvedValue(undefined),
    me: jest.fn(),
  };
  const controller = new AuthController(auth as never);

  beforeEach(() => {
    jest.clearAllMocks();
    auth.logout.mockResolvedValue(undefined);
  });

  it("returns the profile and stores both tokens only in cookies after register", async () => {
    auth.register.mockResolvedValue({ user, tokens });
    const response = responseDouble();

    const result = await controller.register(
      {
        email: "  Alex@Example.COM ",
        password: "password1",
        confirmPassword: "password1",
      },
      response as never,
    );

    expect(auth.register).toHaveBeenCalledWith(
      "  Alex@Example.COM ",
      "password1",
      "password1",
    );
    expect(response.cookie).toHaveBeenNthCalledWith(
      1,
      ACCESS_COOKIE,
      "access-secret",
      expect.objectContaining({ httpOnly: true, path: "/" }),
    );
    expect(response.cookie).toHaveBeenNthCalledWith(
      2,
      REFRESH_COOKIE,
      "refresh-secret",
      expect.objectContaining({ httpOnly: true, path: "/" }),
    );
    expect(result).toEqual({ user });
    expect(result).not.toHaveProperty("tokens");
  });

  it("does not set cookies when register fails", async () => {
    auth.register.mockRejectedValue(
      new UnauthorizedException("invalid credentials"),
    );
    const response = responseDouble();

    await expect(
      controller.register(
        {
          email: "alex@example.com",
          password: "password1",
          confirmPassword: "password2",
        },
        response as never,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(response.cookie).not.toHaveBeenCalled();
  });

  it("returns the profile and stores both tokens only in cookies after login", async () => {
    auth.login.mockResolvedValue({ user, tokens });
    const response = responseDouble();

    const result = await controller.login(
      { email: "alex@example.com", password: "password1" },
      response as never,
    );

    expect(auth.login).toHaveBeenCalledWith("alex@example.com", "password1");
    expect(response.cookie).toHaveBeenNthCalledWith(
      1,
      ACCESS_COOKIE,
      "access-secret",
      expect.objectContaining({ httpOnly: true }),
    );
    expect(response.cookie).toHaveBeenNthCalledWith(
      2,
      REFRESH_COOKIE,
      "refresh-secret",
      expect.objectContaining({ httpOnly: true }),
    );
    expect(result).toEqual({ user });
    expect(result).not.toHaveProperty("tokens");
  });

  it("does not set cookies when login fails", async () => {
    auth.login.mockRejectedValue(
      new UnauthorizedException("invalid credentials"),
    );
    const response = responseDouble();

    await expect(
      controller.login(
        { email: "alex@example.com", password: "wrong-password" },
        response as never,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(response.cookie).not.toHaveBeenCalled();
  });

  it("deletes the refresh session before clearing both cookies", async () => {
    const response = responseDouble();
    auth.logout.mockImplementation(async () => {
      expect(response.clearCookie).not.toHaveBeenCalled();
    });

    await controller.logout(
      { cookies: { [REFRESH_COOKIE]: "refresh-secret" } } as never,
      response as never,
    );

    expect(auth.logout).toHaveBeenCalledWith("refresh-secret");
    expect(response.clearCookie).toHaveBeenNthCalledWith(
      1,
      ACCESS_COOKIE,
      expect.objectContaining({ httpOnly: true, path: "/" }),
    );
    expect(response.clearCookie).toHaveBeenNthCalledWith(
      2,
      REFRESH_COOKIE,
      expect.objectContaining({ httpOnly: true, path: "/" }),
    );
  });

  it("still clears both cookies when the browser sent no refresh cookie", async () => {
    const response = responseDouble();

    await controller.logout({} as never, response as never);

    expect(auth.logout).toHaveBeenCalledWith(undefined);
    expect(response.clearCookie).toHaveBeenCalledTimes(2);
  });

  it("loads the profile for the signed-in user", async () => {
    auth.me.mockResolvedValue(user);

    await expect(controller.me({ userId: "user-1" } as never)).resolves.toEqual(
      { user },
    );
    expect(auth.me).toHaveBeenCalledWith("user-1");
  });
});
