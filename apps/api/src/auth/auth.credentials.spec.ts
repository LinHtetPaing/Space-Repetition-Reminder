import {
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Prisma } from "@prisma/client";
import * as argon2 from "argon2";
import { AuthService } from "./auth.service";
import { REFRESH_TTL_SECONDS } from "./auth.constants";

jest.mock("argon2", () => ({
  hash: jest.fn(async (password: string) => `hashed:${password}`),
  verify: jest.fn(
    async (passwordHash: string, password: string) =>
      passwordHash === `hashed:${password}`,
  ),
}));

const ACCESS_SECRET = "test-access-secret-at-least-32-characters";
const REFRESH_SECRET = "test-refresh-secret-at-least-32-characters";

const createdAt = new Date("2026-03-01T00:00:00.000Z");

function storedUser(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    email: "alex@example.com",
    passwordHash: "hashed:password1",
    createdAt,
    ...overrides,
  };
}

describe("AuthService credentials", () => {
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
    jest.mocked(argon2.hash).mockClear();
    jest.mocked(argon2.verify).mockClear();
    service = new AuthService(prisma as never, redis as never, jwt);
  });

  afterEach(() => {
    jest.useRealTimers();
    delete process.env.JWT_ACCESS_SECRET;
    delete process.env.JWT_REFRESH_SECRET;
  });

  describe("register", () => {
    it("rejects a password mismatch before hashing or creating a user", async () => {
      await expect(
        service.register("alex@example.com", "password1", "password2"),
      ).rejects.toThrow(
        new BadRequestException("password and confirmPassword must match"),
      );
      expect(argon2.hash).not.toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(redis.setJson).not.toHaveBeenCalled();
    });

    it("stores a normalized email and a refresh session", async () => {
      prisma.user.create.mockResolvedValue(storedUser());

      const result = await service.register(
        "  Alex@Example.COM ",
        "password1",
        "password1",
      );

      expect(argon2.hash).toHaveBeenCalledWith("password1");
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          email: "alex@example.com",
          passwordHash: "hashed:password1",
        },
      });
      expect(result.user).toEqual({
        id: "user-1",
        email: "alex@example.com",
        createdAt: "2026-03-01T00:00:00.000Z",
      });
      expect(Object.keys(result.user).sort()).toEqual([
        "createdAt",
        "email",
        "id",
      ]);
      expect(jwt.verify(result.tokens.accessToken, { secret: ACCESS_SECRET })).toEqual(
        expect.objectContaining({ sub: "user-1", typ: "access" }),
      );
      expect(redis.setJson).toHaveBeenCalledWith(
        expect.stringMatching(/^refresh:/),
        {
          userId: "user-1",
          expiresAt: "2026-04-08T12:00:00.000Z",
        },
        REFRESH_TTL_SECONDS,
      );
    });

    it("turns a duplicate email into a conflict and does not open a session", async () => {
      prisma.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
          code: "P2002",
          clientVersion: "6.5.0",
        }),
      );

      await expect(
        service.register("alex@example.com", "password1", "password1"),
      ).rejects.toThrow(new ConflictException("email already registered"));
      expect(redis.setJson).not.toHaveBeenCalled();
    });

    it("rethrows an unexpected database error and does not open a session", async () => {
      prisma.user.create.mockRejectedValue(new Error("database unavailable"));

      await expect(
        service.register("alex@example.com", "password1", "password1"),
      ).rejects.toThrow("database unavailable");
      expect(redis.setJson).not.toHaveBeenCalled();
    });
  });

  describe("login", () => {
    it("rejects an unknown email before checking the password", async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login("  Missing@Example.com ", "password1"),
      ).rejects.toThrow(new UnauthorizedException("invalid credentials"));
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: "missing@example.com" },
      });
      expect(argon2.verify).not.toHaveBeenCalled();
      expect(redis.setJson).not.toHaveBeenCalled();
    });

    it("rejects a wrong password and does not open a session", async () => {
      prisma.user.findUnique.mockResolvedValue(storedUser());

      await expect(
        service.login("alex@example.com", "wrong-password"),
      ).rejects.toThrow(new UnauthorizedException("invalid credentials"));
      expect(argon2.verify).toHaveBeenCalledWith(
        "hashed:password1",
        "wrong-password",
      );
      expect(redis.setJson).not.toHaveBeenCalled();
    });

    it("opens a session for a matching password", async () => {
      prisma.user.findUnique.mockResolvedValue(storedUser());

      const result = await service.login("alex@example.com", "password1");

      expect(result.user.email).toBe("alex@example.com");
      expect(redis.setJson).toHaveBeenCalledWith(
        expect.stringMatching(/^refresh:/),
        {
          userId: "user-1",
          expiresAt: "2026-04-08T12:00:00.000Z",
        },
        REFRESH_TTL_SECONDS,
      );
    });
  });

  describe("me", () => {
    it("rejects a session whose user no longer exists", async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.me("user-1")).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: "user-1" },
      });
    });

    it("returns only the public profile fields", async () => {
      prisma.user.findUnique.mockResolvedValue(storedUser());

      const user = await service.me("user-1");

      expect(user).toEqual({
        id: "user-1",
        email: "alex@example.com",
        createdAt: "2026-03-01T00:00:00.000Z",
      });
      expect(Object.keys(user).sort()).toEqual(["createdAt", "email", "id"]);
    });
  });
});
