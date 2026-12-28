import { INestApplication, ValidationPipe } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { refreshKey } from "../src/auth/auth.constants";
import { PrismaService } from "../src/prisma/prisma.service";
import { RedisService } from "../src/redis/redis.service";

function cookieHeaderList(
  value: string | string[] | undefined,
): string[] {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function cookieValue(
  cookies: string[],
  name: string,
): string | undefined {
  const match = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  return match?.split(";")[0]?.split("=")[1];
}

describe("session isolation and cookie-only auth (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  const jwt = new JwtService();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    redis = app.get(RedisService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  function uniqueEmail(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
  }

  function refreshSecret(): string {
    return (
      process.env.JWT_REFRESH_SECRET ?? "change-me-refresh-secret-min-32-chars"
    );
  }

  it("logging out one session leaves the other refresh session and access cookie usable", async () => {
    const email = uniqueEmail("isolate");
    const password = "password1";
    const server = app.getHttpServer();

    const first = await request(server).post("/auth/register").send({
      email,
      password,
      confirmPassword: password,
    });
    expect(first.status).toBe(201);

    const second = await request(server).post("/auth/login").send({
      email,
      password,
    });
    expect(second.status).toBe(200);

    const firstCookies = cookieHeaderList(first.headers["set-cookie"]);
    const secondCookies = cookieHeaderList(second.headers["set-cookie"]);
    const firstRefresh = cookieValue(firstCookies, "refresh_token");
    const secondRefresh = cookieValue(secondCookies, "refresh_token");
    const firstAccess = cookieValue(firstCookies, "access_token");
    expect(firstRefresh).toBeTruthy();
    expect(secondRefresh).toBeTruthy();
    expect(firstAccess).toBeTruthy();

    const firstJti = jwt.verify<{ jti: string }>(firstRefresh!, {
      secret: refreshSecret(),
    }).jti;
    const secondJti = jwt.verify<{ jti: string }>(secondRefresh!, {
      secret: refreshSecret(),
    }).jti;

    const logout = await request(server)
      .post("/auth/logout")
      .set("Cookie", [`refresh_token=${secondRefresh}`]);
    expect(logout.status).toBe(204);

    expect(await redis.getJson(refreshKey(secondJti))).toBeNull();
    expect(await redis.getJson(refreshKey(firstJti))).toMatchObject({
      userId: first.body.user.id,
    });

    const me = await request(server)
      .get("/auth/me")
      .set("Cookie", [`access_token=${firstAccess}`]);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(email.toLowerCase());
  });

  it("revokes the refresh session when logout is sent with only the refresh cookie", async () => {
    const email = uniqueEmail("refresh-only");
    const register = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email,
        password: "password1",
        confirmPassword: "password1",
      });
    expect(register.status).toBe(201);

    const cookies = cookieHeaderList(register.headers["set-cookie"]);
    const refresh = cookieValue(cookies, "refresh_token");
    expect(refresh).toBeTruthy();
    const jti = jwt.verify<{ jti: string }>(refresh!, {
      secret: refreshSecret(),
    }).jti;
    expect(await redis.getJson(refreshKey(jti))).toMatchObject({
      userId: register.body.user.id,
    });

    const logout = await request(app.getHttpServer())
      .post("/auth/logout")
      .set("Cookie", [`refresh_token=${refresh}`]);
    expect(logout.status).toBe(204);
    expect(await redis.getJson(refreshKey(jti))).toBeNull();

    const cleared = cookieHeaderList(logout.headers["set-cookie"]);
    expect(cleared.some((cookie) => cookie.startsWith("access_token="))).toBe(
      true,
    );
    expect(cleared.some((cookie) => cookie.startsWith("refresh_token="))).toBe(
      true,
    );
  });

  it("rejects a bearer access token that is not sent as the access cookie", async () => {
    const email = uniqueEmail("bearer");
    const register = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email,
        password: "password1",
        confirmPassword: "password1",
      });
    expect(register.status).toBe(201);

    const cookies = cookieHeaderList(register.headers["set-cookie"]);
    const access = cookieValue(cookies, "access_token");
    expect(access).toBeTruthy();

    const me = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Authorization", `Bearer ${access}`);
    expect(me.status).toBe(401);

    const cards = await request(app.getHttpServer())
      .get("/task-cards")
      .set("Authorization", `Bearer ${access}`);
    expect(cards.status).toBe(401);

    const due = await request(app.getHttpServer())
      .get("/reviews/due")
      .query({ timezone: "UTC" })
      .set("Authorization", `Bearer ${access}`);
    expect(due.status).toBe(401);
  });
});
