import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const emptyDoc = { type: "doc" as const };

describe("unsigned routes and login messages (e2e)", () => {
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

  it("rejects unsigned card writes and review reads without creating a card", async () => {
    const server = app.getHttpServer();

    const created = await request(server).post("/task-cards").send({
      title: "Should not write",
      description: emptyDoc,
    });
    expect(created.status).toBe(401);

    const got = await request(server).get("/task-cards/missing-card-id");
    expect(got.status).toBe(401);

    const patched = await request(server)
      .patch("/task-cards/missing-card-id")
      .send({ title: "Should not write" });
    expect(patched.status).toBe(401);

    const reviews = await request(server).get(
      "/task-cards/missing-card-id/reviews",
    );
    expect(reviews.status).toBe(401);

    const calendar = await request(server).get("/reviews/calendar").query({
      from: "2026-03-01",
      to: "2026-03-31",
      timezone: "UTC",
    });
    expect(calendar.status).toBe(401);

    const due = await request(server)
      .get("/reviews/due")
      .query({ timezone: "UTC" });
    expect(due.status).toBe(401);

    const complete = await request(server).post(
      "/reviews/missing-review-id/complete",
    );
    expect(complete.status).toBe(401);

    expect(await prisma.taskCard.count()).toBe(0);
    expect(await prisma.reviewSchedule.count()).toBe(0);
  });

  it("returns the same login message for an unknown email and a wrong password", async () => {
    const email = uniqueEmail("same-message");
    await request(app.getHttpServer()).post("/auth/register").send({
      email,
      password: "password1",
      confirmPassword: "password1",
    });

    const unknown = await request(app.getHttpServer()).post("/auth/login").send({
      email: uniqueEmail("missing"),
      password: "password1",
    });
    const wrong = await request(app.getHttpServer()).post("/auth/login").send({
      email,
      password: "wrongpass",
    });

    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body.message).toBe("invalid credentials");
    expect(wrong.body.message).toBe(unknown.body.message);
    expect(unknown.headers["set-cookie"]).toBeUndefined();
    expect(wrong.headers["set-cookie"]).toBeUndefined();
  });

  it("rejects a signed-in calendar query that omits from or to", async () => {
    const email = uniqueEmail("calendar-missing");
    const agent = request.agent(app.getHttpServer());
    const register = await agent.post("/auth/register").send({
      email,
      password: "password1",
      confirmPassword: "password1",
    });
    expect(register.status).toBe(201);

    const missingFrom = await agent.get("/reviews/calendar").query({
      to: "2026-03-31",
      timezone: "UTC",
    });
    const missingTo = await agent.get("/reviews/calendar").query({
      from: "2026-03-01",
      timezone: "UTC",
    });

    expect(missingFrom.status).toBe(400);
    expect(missingTo.status).toBe(400);
  });
});
