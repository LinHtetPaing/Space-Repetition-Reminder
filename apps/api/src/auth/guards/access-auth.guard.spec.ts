import { UnauthorizedException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { ACCESS_COOKIE } from "../auth.constants";
import { AccessAuthGuard } from "./access-auth.guard";

type RequestDouble = {
  cookies?: Record<string, unknown>;
  userId?: string;
};

function contextFor(request: RequestDouble): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as ExecutionContext;
}

describe("AccessAuthGuard", () => {
  const verifyAccessToken = jest.fn();
  const guard = new AccessAuthGuard({ verifyAccessToken } as never);

  beforeEach(() => {
    verifyAccessToken.mockReset();
  });

  it("rejects a request with no access cookie and does not verify a token", () => {
    const request: RequestDouble = { cookies: {} };

    expect(() => guard.canActivate(contextFor(request))).toThrow(
      UnauthorizedException,
    );
    expect(verifyAccessToken).not.toHaveBeenCalled();
    expect(request.userId).toBeUndefined();
  });

  it("rejects a non-text access cookie", () => {
    const request: RequestDouble = { cookies: { [ACCESS_COOKIE]: 15 } };

    expect(() => guard.canActivate(contextFor(request))).toThrow(
      UnauthorizedException,
    );
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  it("stores the user id from a valid access token", () => {
    verifyAccessToken.mockReturnValue({ sub: "user-1", typ: "access" });
    const request: RequestDouble = {
      cookies: { [ACCESS_COOKIE]: "access-token" },
    };

    expect(guard.canActivate(contextFor(request))).toBe(true);
    expect(verifyAccessToken).toHaveBeenCalledWith("access-token");
    expect(request.userId).toBe("user-1");
  });

  it("rejects when the access token does not verify", () => {
    verifyAccessToken.mockImplementation(() => {
      throw new UnauthorizedException();
    });
    const request: RequestDouble = {
      cookies: { [ACCESS_COOKIE]: "expired-token" },
    };

    expect(() => guard.canActivate(contextFor(request))).toThrow(
      UnauthorizedException,
    );
    expect(request.userId).toBeUndefined();
  });
});
