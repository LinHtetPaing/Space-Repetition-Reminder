import { UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { AuthService } from "./auth.service";
import { refreshKey } from "./auth.constants";

jest.mock("argon2", () => ({
  hash: jest.fn(),
  verify: jest.fn(),
}));

const ACCESS_SECRET = "test-access-secret-at-least-32-characters";
const REFRESH_SECRET = "test-refresh-secret-at-least-32-characters";

describe("AuthService sessions", () => {
  const jwt = new JwtService();
  const redis = {
    del: jest.fn().mockResolvedValue(undefined),
    setJson: jest.fn().mockResolvedValue(undefined),
  };
  let service: AuthService;

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;
    redis.del.mockClear();
    service = new AuthService({} as never, redis as never, jwt);
  });

  afterEach(() => {
    delete process.env.JWT_ACCESS_SECRET;
    delete process.env.JWT_REFRESH_SECRET;
  });

  function signAccess(claims: { sub: string; typ: "access" | "refresh" }): string {
    return jwt.sign(claims, { secret: ACCESS_SECRET, expiresIn: "15m" });
  }

  function signRefresh(claims: { sub: string; typ: "access" | "refresh"; jti?: string }): string {
    return jwt.sign(claims, { secret: REFRESH_SECRET, expiresIn: "7d" });
  }

  describe("logout", () => {
    it("does nothing when no refresh token is present", async () => {
      await expect(service.logout(undefined)).resolves.toBeUndefined();
      expect(redis.del).not.toHaveBeenCalled();
    });

    it("does not throw or delete a session when the token cannot be verified", async () => {
      await expect(service.logout("not-a-token")).resolves.toBeUndefined();
      expect(redis.del).not.toHaveBeenCalled();
    });

    it("does not delete a session for a token that is not a refresh token", async () => {
      const accessToken = signRefresh({ sub: "user-1", typ: "access" });

      await service.logout(accessToken);

      expect(redis.del).not.toHaveBeenCalled();
    });

    it("does not delete a session when the refresh token has no session id", async () => {
      const token = signRefresh({ sub: "user-1", typ: "refresh" });

      await service.logout(token);

      expect(redis.del).not.toHaveBeenCalled();
    });

    it("deletes only the refresh session named by the token", async () => {
      const token = signRefresh({
        sub: "user-1",
        jti: "session-1",
        typ: "refresh",
      });

      await service.logout(token);

      expect(redis.del).toHaveBeenCalledTimes(1);
      expect(redis.del).toHaveBeenCalledWith(refreshKey("session-1"));
    });
  });

  describe("verifyAccessToken", () => {
    it("accepts an access token", () => {
      const token = signAccess({ sub: "user-1", typ: "access" });

      expect(service.verifyAccessToken(token)).toEqual(
        expect.objectContaining({ sub: "user-1", typ: "access" }),
      );
    });

    it("rejects a refresh token presented as an access token", () => {
      const token = signAccess({ sub: "user-1", typ: "refresh" });

      expect(() => service.verifyAccessToken(token)).toThrow(
        UnauthorizedException,
      );
    });

    it("rejects an access token with no user id", () => {
      const token = signAccess({ sub: "", typ: "access" });

      expect(() => service.verifyAccessToken(token)).toThrow(
        UnauthorizedException,
      );
    });

    it("rejects a token that was not signed as an access token", () => {
      const refreshToken = signRefresh({
        sub: "user-1",
        jti: "session-1",
        typ: "refresh",
      });

      expect(() => service.verifyAccessToken(refreshToken)).toThrow(
        UnauthorizedException,
      );
      expect(() => service.verifyAccessToken("not-a-token")).toThrow(
        UnauthorizedException,
      );
    });
  });
});
