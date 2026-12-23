import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as argon2 from "argon2";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

function cookieHeaderList(
  value: string | string[] | undefined,
): string[] {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function cookieValue(cookies: string[], name: string): string {
  const header = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  expect(header).toBeTruthy();
  return header!.split(";")[0].slice(name.length + 1);
}

describe("Auth secrets and cookie boundaries (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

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

  it("stores an argon2 hash and never returns the password or hash", async () => {
    const email = uniqueEmail("secret");
    const password = "password1";
    const agent = request.agent(app.getHttpServer());

    const register = await agent.post("/auth/register").send({
      email,
      password,
      confirmPassword: password,
    });

    expect(register.status).toBe(201);
    expect(register.body.user).not.toHaveProperty("passwordHash");
    expect(JSON.stringify(register.body)).not.toContain(password);
    expect(JSON.stringify(register.body)).not.toContain("passwordHash");

    const stored = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    expect(stored).toBeTruthy();
    expect(stored!.passwordHash).not.toBe(password);
    expect(stored!.passwordHash.startsWith("$argon2")).toBe(true);
    await expect(argon2.verify(stored!.passwordHash, password)).resolves.toBe(
      true,
    );

    const login = await request(app.getHttpServer()).post("/auth/login").send({
      email,
      password,
    });
    expect(login.status).toBe(200);
    expect(login.body.user).not.toHaveProperty("passwordHash");
    expect(JSON.stringify(login.body)).not.toContain(password);
    expect(JSON.stringify(login.body)).not.toContain("passwordHash");

    const me = await agent.get("/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user).not.toHaveProperty("passwordHash");
    expect(JSON.stringify(me.body)).not.toContain(password);
    expect(JSON.stringify(me.body)).not.toContain("passwordHash");
  });

  it("sets HttpOnly session cookies and rejects a refresh cookie used alone", async () => {
    const email = uniqueEmail("cookie");
    const register = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email,
        password: "password1",
        confirmPassword: "password1",
      });

    expect(register.status).toBe(201);
    const cookies = cookieHeaderList(register.headers["set-cookie"]);
    const accessCookie = cookies.find((cookie) =>
      cookie.startsWith("access_token="),
    );
    const refreshCookie = cookies.find((cookie) =>
      cookie.startsWith("refresh_token="),
    );

    expect(accessCookie).toMatch(/HttpOnly/i);
    expect(accessCookie).toMatch(/SameSite=Lax/i);
    expect(refreshCookie).toMatch(/HttpOnly/i);
    expect(refreshCookie).toMatch(/SameSite=Lax/i);

    const refreshToken = cookieValue(cookies, "refresh_token");
    const refreshOnly = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", `refresh_token=${refreshToken}`);
    expect(refreshOnly.status).toBe(401);

    const cards = await request(app.getHttpServer())
      .get("/task-cards")
      .set("Cookie", `refresh_token=${refreshToken}`);
    expect(cards.status).toBe(401);

    const accessAsRefreshName = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", `refresh_token=${cookieValue(cookies, "access_token")}`);
    expect(accessAsRefreshName.status).toBe(401);
  });
});
