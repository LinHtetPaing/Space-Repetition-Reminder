import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const emptyDoc = { type: "doc" as const };

describe("Santiago, Nuuk, and Azores due windows (e2e)", () => {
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

  async function registerAgent(prefix: string) {
    const email = uniqueEmail(prefix);
    const agent = request.agent(app.getHttpServer());
    const register = await agent.post("/auth/register").send({
      email,
      password: "password1",
      confirmPassword: "password1",
    });
    expect(register.status).toBe(201);
    return { agent, userId: register.body.user.id as string };
  }

  async function seedTwoReviews(
    agent: ReturnType<typeof request.agent>,
    userId: string,
    firstInstant: string,
    secondInstant: string,
  ) {
    const created = await agent.post("/task-cards").send({
      title: "Due window card",
      description: emptyDoc,
    });
    expect(created.status).toBe(201);
    const cardId = created.body.taskCard.id as string;

    const listed = await agent.get(`/task-cards/${cardId}/reviews`);
    expect(listed.status).toBe(200);
    const reviews = listed.body.reviews as Array<{ id: string }>;
    expect(reviews.length).toBeGreaterThanOrEqual(2);

    await prisma.reviewSchedule.update({
      where: { id: reviews[0].id },
      data: { scheduledFor: new Date(firstInstant) },
    });
    await prisma.reviewSchedule.update({
      where: { id: reviews[1].id },
      data: { scheduledFor: new Date(secondInstant) },
    });
    await prisma.reviewSchedule.deleteMany({
      where: {
        userId,
        id: { notIn: [reviews[0].id, reviews[1].id] },
      },
    });

    return { firstId: reviews[0].id, secondId: reviews[1].id };
  }

  it("keeps both Santiago 23:00 readings on 4 April and leaves the next civil day out of that due queue", async () => {
    const { agent, userId } = await registerAgent("santiago-due");
    const { firstId, secondId } = await seedTwoReviews(
      agent,
      userId,
      "2026-04-05T02:00:00.000Z",
      "2026-04-05T03:00:00.000Z",
    );

    const dueOn4 = await agent.get(
      "/reviews/due?timezone=America/Santiago&on=2026-04-04",
    );
    expect(dueOn4.status).toBe(200);
    expect(dueOn4.body.on).toBe("2026-04-04");
    expect(
      (dueOn4.body.reviews as Array<{ id: string }>).map((review) => review.id),
    ).toEqual([firstId, secondId]);

    const dueOn5 = await agent.get(
      "/reviews/due?timezone=America/Santiago&on=2026-04-05",
    );
    expect(dueOn5.status).toBe(200);
    expect(dueOn5.body.reviews).toEqual([]);

    const calendar = await agent.get(
      "/reviews/calendar?from=2026-04-04&to=2026-04-05&timezone=America/Santiago",
    );
    expect(calendar.status).toBe(200);
    expect(
      (
        calendar.body.days as Array<{
          date: string;
          reviews: Array<{ id: string }>;
        }>
      ).map((day) => ({
        date: day.date,
        ids: day.reviews.map((review) => review.id),
      })),
    ).toEqual([{ date: "2026-04-04", ids: [firstId, secondId] }]);
  });

  it("returns only the Nuuk review that falls on 28 March and keeps the previous civil day out of that due queue", async () => {
    const { agent, userId } = await registerAgent("nuuk-due");
    const { firstId, secondId } = await seedTwoReviews(
      agent,
      userId,
      "2026-03-28T01:59:00.000Z",
      "2026-03-28T02:00:00.000Z",
    );

    const dueOn28 = await agent.get(
      "/reviews/due?timezone=America/Nuuk&on=2026-03-28",
    );
    expect(dueOn28.status).toBe(200);
    expect(dueOn28.body.on).toBe("2026-03-28");
    expect(
      (dueOn28.body.reviews as Array<{ id: string }>).map((review) => review.id),
    ).toEqual([secondId]);

    const dueOn27 = await agent.get(
      "/reviews/due?timezone=America/Nuuk&on=2026-03-27",
    );
    expect(dueOn27.status).toBe(200);
    expect(
      (dueOn27.body.reviews as Array<{ id: string }>).map((review) => review.id),
    ).toEqual([firstId]);

    const calendar = await agent.get(
      "/reviews/calendar?from=2026-03-27&to=2026-03-28&timezone=America/Nuuk",
    );
    expect(calendar.status).toBe(200);
    expect(
      (
        calendar.body.days as Array<{
          date: string;
          reviews: Array<{ id: string }>;
        }>
      ).map((day) => ({
        date: day.date,
        ids: day.reviews.map((review) => review.id),
      })),
    ).toEqual([
      { date: "2026-03-27", ids: [firstId] },
      { date: "2026-03-28", ids: [secondId] },
    ]);
  });

  it("keeps both Azores midnight readings on 25 October", async () => {
    const { agent, userId } = await registerAgent("azores-due");
    const { firstId, secondId } = await seedTwoReviews(
      agent,
      userId,
      "2026-10-25T00:00:00.000Z",
      "2026-10-25T01:00:00.000Z",
    );

    const dueOn25 = await agent.get(
      "/reviews/due?timezone=Atlantic/Azores&on=2026-10-25",
    );
    expect(dueOn25.status).toBe(200);
    expect(
      (dueOn25.body.reviews as Array<{ id: string }>).map((review) => review.id),
    ).toEqual([firstId, secondId]);

    const calendar = await agent.get(
      "/reviews/calendar?from=2026-10-25&to=2026-10-25&timezone=Atlantic/Azores",
    );
    expect(calendar.status).toBe(200);
    expect(
      (
        calendar.body.days as Array<{
          date: string;
          reviews: Array<{ id: string }>;
        }>
      ).map((day) => ({
        date: day.date,
        ids: day.reviews.map((review) => review.id),
      })),
    ).toEqual([{ date: "2026-10-25", ids: [firstId, secondId] }]);
  });
});
