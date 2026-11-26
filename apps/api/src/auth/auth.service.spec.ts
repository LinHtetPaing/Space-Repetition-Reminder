import { UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { AuthService } from "./auth.service";
import { refreshKey } from "./auth.constants";

const ACCESS_SECRET = "test-access-secret-at-least-32-characters";
const REFRESH_SECRET = "test-refresh-secret-at-least-32-characters";

describe("AuthService token checks", () => {
  const jwt = new JwtService();
  const redis = { del: jest.fn().mockResolvedValue(undefined) };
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

  function signAccess(payload: Record<string, unknown>, secret = ACCESS_SECRET) {
    return jwt.sign(payload, { secret, expiresIn: "15m" });
  }

  function signRefresh(
    payload: Record<string, unknown>,
    secret = REFRESH_SECRET,
  ) {
    return jwt.sign(payload, { secret, expiresIn: "7d" });
  }

  describe("verifyAccessToken", () => {
    it("accepts an access token for the user", () => {
      const token = signAccess({ sub: "user-1", typ: "access" });

      expect(service.verifyAccessToken(token)).toEqual(
        expect.objectContaining({ sub: "user-1", typ: "access" }),
      );
    });

    it("rejects a refresh token, a token with no user, and a bad signature", () => {
      const refresh = signRefresh({
        sub: "user-1",
        jti: "session-1",
        typ: "refresh",
      });
      const missingUser = signAccess({ typ: "access" });
      const wrongSecret = signAccess(
        { sub: "user-1", typ: "access" },
        "different-access-secret-32-characters",
      );

      expect(() => service.verifyAccessToken(refresh)).toThrow(
        UnauthorizedException,
      );
      expect(() => service.verifyAccessToken(missingUser)).toThrow(
        UnauthorizedException,
      );
      expect(() => service.verifyAccessToken(wrongSecret)).toThrow(
        UnauthorizedException,
      );
      expect(() => service.verifyAccessToken("not-a-token")).toThrow(
        UnauthorizedException,
      );
    });
  });

  describe("logout", () => {
    it("does nothing when no refresh token was sent", async () => {
      await service.logout(undefined);
      expect(redis.del).not.toHaveBeenCalled();
    });

    it("deletes the stored session for a valid refresh token", async () => {
      const token = signRefresh({
        sub: "user-1",
        jti: "session-1",
        typ: "refresh",
      });

      await service.logout(token);

      expect(redis.del).toHaveBeenCalledTimes(1);
      expect(redis.del).toHaveBeenCalledWith(refreshKey("session-1"));
    });

    it("does not delete a session for an invalid token or an access token", async () => {
      const access = signAccess({ sub: "user-1", typ: "access" });
      const accessSignedAsRefresh = signRefresh({
        sub: "user-1",
        jti: "session-1",
        typ: "access",
      });

      await service.logout("not-a-token");
      await service.logout(access);
      await service.logout(accessSignedAsRefresh);

      expect(redis.del).not.toHaveBeenCalled();
    });
  });
});
