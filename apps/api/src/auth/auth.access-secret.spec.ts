import { UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { AuthService } from "./auth.service";

const ACCESS_SECRET = "test-access-secret-at-least-32-characters";
const REFRESH_SECRET = "test-refresh-secret-at-least-32-characters";

describe("access token secret separation", () => {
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

  it("rejects an access-shaped token signed with the refresh secret", () => {
    const token = jwt.sign(
      { sub: "user-1", typ: "access" },
      { secret: REFRESH_SECRET, expiresIn: "15m" },
    );

    expect(() => service.verifyAccessToken(token)).toThrow(
      UnauthorizedException,
    );
  });

  it("accepts an access-shaped token signed with the access secret", () => {
    const token = jwt.sign(
      { sub: "user-1", typ: "access" },
      { secret: ACCESS_SECRET, expiresIn: "15m" },
    );

    expect(service.verifyAccessToken(token)).toEqual(
      expect.objectContaining({ sub: "user-1", typ: "access" }),
    );
  });
});
