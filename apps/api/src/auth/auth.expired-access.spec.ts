import { UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { AuthService } from "./auth.service";

jest.mock("argon2", () => ({
  hash: jest.fn(),
  verify: jest.fn(),
}));

const ACCESS_SECRET = "test-access-secret-at-least-32-characters";
const REFRESH_SECRET = "test-refresh-secret-at-least-32-characters";

describe("expired access tokens", () => {
  const jwt = new JwtService();
  let service: AuthService;

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;
    service = new AuthService({} as never, {} as never, jwt);
  });

  afterEach(() => {
    delete process.env.JWT_ACCESS_SECRET;
    delete process.env.JWT_REFRESH_SECRET;
  });

  it("accepts an access token that has not expired", () => {
    const token = jwt.sign(
      { sub: "user-1", typ: "access" },
      { secret: ACCESS_SECRET, expiresIn: "15m" },
    );

    expect(service.verifyAccessToken(token)).toEqual(
      expect.objectContaining({ sub: "user-1", typ: "access" }),
    );
  });

  it("rejects an access token whose expiry is already past", () => {
    const token = jwt.sign(
      {
        sub: "user-1",
        typ: "access",
        exp: Math.floor(Date.now() / 1000) - 30,
      },
      { secret: ACCESS_SECRET },
    );

    expect(() => service.verifyAccessToken(token)).toThrow(
      UnauthorizedException,
    );
  });
});
