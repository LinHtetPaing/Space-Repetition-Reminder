import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { AuthService } from "./auth.service";

jest.mock("argon2", () => ({
  hash: jest.fn(async (password: string) => `hashed:${password}`),
  verify: jest.fn(
    async (passwordHash: string, password: string) =>
      passwordHash === `hashed:${password}`,
  ),
}));

const ACCESS_SECRET = "test-access-secret-at-least-32-characters";
const REFRESH_SECRET = "test-refresh-secret-at-least-32-characters";

describe("login with a mixed-case email", () => {
  const jwt = new JwtService();
  const prisma = {
    user: {
      findUnique: jest.fn(),
    },
  };
  const redis = {
    setJson: jest.fn().mockResolvedValue(undefined),
  };
  let service: AuthService;

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;
    prisma.user.findUnique.mockReset();
    redis.setJson.mockClear();
    jest.mocked(argon2.verify).mockClear();
    service = new AuthService(prisma as never, redis as never, jwt);
  });

  afterEach(() => {
    delete process.env.JWT_ACCESS_SECRET;
    delete process.env.JWT_REFRESH_SECRET;
  });

  it("looks up the lowercase email and opens a session", async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "alex@example.com",
      passwordHash: "hashed:password1",
      createdAt: new Date("2026-03-01T00:00:00.000Z"),
    });

    const result = await service.login("  Alex@Example.COM ", "password1");

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: "alex@example.com" },
    });
    expect(argon2.verify).toHaveBeenCalledWith(
      "hashed:password1",
      "password1",
    );
    expect(result.user.email).toBe("alex@example.com");
    expect(redis.setJson).toHaveBeenCalledTimes(1);
  });
});
