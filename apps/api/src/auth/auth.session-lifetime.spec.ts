import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { AuthService } from "./auth.service";
import {
  ACCESS_TTL_SECONDS,
  REFRESH_TTL_SECONDS,
} from "./auth.constants";

jest.mock("argon2", () => ({
  hash: jest.fn(async (password: string) => `hashed:${password}`),
  verify: jest.fn(
    async (passwordHash: string, password: string) =>
      passwordHash === `hashed:${password}`,
  ),
}));

const ACCESS_SECRET = "test-access-secret-at-least-32-characters";
const REFRESH_SECRET = "test-refresh-secret-at-least-32-characters";

type TokenTimes = {
  iat: number;
  exp: number;
  typ: string;
  jti?: string;
};

describe("AuthService session lifetime", () => {
  const jwt = new JwtService();
  const prisma = {
    user: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
  };
  const redis = {
    setJson: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
  };
  let service: AuthService;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-04-01T12:00:00.000Z"));
    process.env.JWT_ACCESS_SECRET = ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;
    prisma.user.create.mockReset();
    prisma.user.findUnique.mockReset();
    redis.setJson.mockClear();
    redis.del.mockClear();
    jest.mocked(argon2.hash).mockClear();
    jest.mocked(argon2.verify).mockClear();
    service = new AuthService(prisma as never, redis as never, jwt);
  });

  afterEach(() => {
    jest.useRealTimers();
    delete process.env.JWT_ACCESS_SECRET;
    delete process.env.JWT_REFRESH_SECRET;
  });

  function storedUser() {
    return {
      id: "user-1",
      email: "alex@example.com",
      passwordHash: "hashed:password1",
      createdAt: new Date("2026-03-01T00:00:00.000Z"),
    };
  }

  it("issues an access token that lasts 15 minutes and a refresh token that lasts 7 days", async () => {
    prisma.user.create.mockResolvedValue(storedUser());

    const result = await service.register(
      "alex@example.com",
      "password1",
      "password1",
    );

    const access = jwt.decode(result.tokens.accessToken) as TokenTimes;
    const refresh = jwt.decode(result.tokens.refreshToken) as TokenTimes;

    expect(access.typ).toBe("access");
    expect(refresh.typ).toBe("refresh");
    expect(access.exp - access.iat).toBe(ACCESS_TTL_SECONDS);
    expect(refresh.exp - refresh.iat).toBe(REFRESH_TTL_SECONDS);
    expect(redis.setJson).toHaveBeenCalledWith(
      expect.stringMatching(/^refresh:/),
      {
        userId: "user-1",
        expiresAt: "2026-04-08T12:00:00.000Z",
      },
      REFRESH_TTL_SECONDS,
    );
  });

  it("opens a second login session without deleting the first refresh session", async () => {
    prisma.user.findUnique.mockResolvedValue(storedUser());

    const first = await service.login("alex@example.com", "password1");
    const second = await service.login("alex@example.com", "password1");

    expect(redis.setJson).toHaveBeenCalledTimes(2);
    expect(redis.del).not.toHaveBeenCalled();

    const firstRefresh = jwt.decode(first.tokens.refreshToken) as TokenTimes;
    const secondRefresh = jwt.decode(second.tokens.refreshToken) as TokenTimes;
    expect(firstRefresh.jti).toBeTruthy();
    expect(secondRefresh.jti).toBeTruthy();
    expect(secondRefresh.jti).not.toBe(firstRefresh.jti);

    const storedKeys = redis.setJson.mock.calls.map((call) => call[0]);
    expect(storedKeys).toEqual([
      `refresh:${firstRefresh.jti}`,
      `refresh:${secondRefresh.jti}`,
    ]);
  });
});
