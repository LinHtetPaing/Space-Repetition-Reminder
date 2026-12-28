import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { AuthService } from "./auth.service";
import { refreshKey } from "./auth.constants";

jest.mock("argon2", () => ({
  hash: jest.fn(async (password: string) => `hashed:${password}`),
  verify: jest.fn(
    async (passwordHash: string, password: string) =>
      passwordHash === `hashed:${password}`,
  ),
}));

const ACCESS_SECRET = "test-access-secret-at-least-32-characters";
const REFRESH_SECRET = "test-refresh-secret-at-least-32-characters";

type RefreshClaims = {
  jti: string;
  typ: string;
};

describe("AuthService session isolation", () => {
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

  it("deletes only the refresh session named by the token being logged out", async () => {
    prisma.user.findUnique.mockResolvedValue(storedUser());

    const first = await service.login("alex@example.com", "password1");
    const second = await service.login("alex@example.com", "password1");
    const firstRefresh = jwt.decode(first.tokens.refreshToken) as RefreshClaims;
    const secondRefresh = jwt.decode(
      second.tokens.refreshToken,
    ) as RefreshClaims;

    await service.logout(first.tokens.refreshToken);

    expect(redis.del).toHaveBeenCalledTimes(1);
    expect(redis.del).toHaveBeenCalledWith(refreshKey(firstRefresh.jti));
    expect(redis.del).not.toHaveBeenCalledWith(refreshKey(secondRefresh.jti));
  });
});
