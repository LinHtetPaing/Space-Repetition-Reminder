import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const emptyDoc = { type: "doc" as const };

describe("Phoenix, Regina, and Anchorage due windows (e2e)", () => {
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

  it("keeps a 06:30 UTC review on Phoenix 8 March and moves the same instant onto Denver 9 March", async () => {
    const { agent, userId } = await registerAgent("phoenix-due");
    const { firstId, secondId } = await seedTwoReviews(
      agent,
      userId,
      "2026-03-09T06:30:00.000Z",
      "2026-03-09T07:00:00.000Z",
    );

    const phoenixDueOn8 = await agent.get(
      "/reviews/due?timezone=America/Phoenix&on=2026-03-08",
    );
    expect(phoenixDueOn8.status).toBe(200);
    expect(phoenixDueOn8.body.on).toBe("2026-03-08");
    expect(
      (phoenixDueOn8.body.reviews as Array<{ id: string }>).map(
        (review) => review.id,
      ),
    ).toEqual([firstId]);

    const phoenixDueOn9 = await agent.get(
      "/reviews/due?timezone=America/Phoenix&on=2026-03-09",
    );
    expect(phoenixDueOn9.status).toBe(200);
    expect(
      (phoenixDueOn9.body.reviews as Array<{ id: string }>).map(
        (review) => review.id,
      ),
    ).toEqual([secondId]);

    const denverDueOn8 = await agent.get(
      "/reviews/due?timezone=America/Denver&on=2026-03-08",
    );
    expect(denverDueOn8.status).toBe(200);
    expect(denverDueOn8.body.reviews).toEqual([]);

    const denverDueOn9 = await agent.get(
      "/reviews/due?timezone=America/Denver&on=2026-03-09",
    );
    expect(denverDueOn9.status).toBe(200);
    expect(
      (denverDueOn9.body.reviews as Array<{ id: string }>).map(
        (review) => review.id,
      ),
    ).toEqual([firstId, secondId]);

    const phoenixCalendar = await agent.get(
      "/reviews/calendar?from=2026-03-08&to=2026-03-09&timezone=America/Phoenix",
    );
    expect(phoenixCalendar.status).toBe(200);
    expect(
      (
        phoenixCalendar.body.days as Array<{
          date: string;
          reviews: Array<{ id: string }>;
        }>
      ).map((day) => ({
        date: day.date,
        ids: day.reviews.map((review) => review.id),
      })),
    ).toEqual([
      { date: "2026-03-08", ids: [firstId] },
      { date: "2026-03-09", ids: [secondId] },
    ]);
  });

  it("returns only the Regina review that falls on 8 March and keeps the next civil day out of that due queue", async () => {
    const { agent, userId } = await registerAgent("regina-due");
    const { firstId, secondId } = await seedTwoReviews(
      agent,
      userId,
      "2026-03-09T05:59:00.000Z",
      "2026-03-09T06:00:00.000Z",
    );

    const dueOn8 = await agent.get(
      "/reviews/due?timezone=America/Regina&on=2026-03-08",
    );
    expect(dueOn8.status).toBe(200);
    expect(dueOn8.body.on).toBe("2026-03-08");
    expect(
      (dueOn8.body.reviews as Array<{ id: string }>).map((review) => review.id),
    ).toEqual([firstId]);

    const dueOn9 = await agent.get(
      "/reviews/due?timezone=America/Regina&on=2026-03-09",
    );
    expect(dueOn9.status).toBe(200);
    expect(
      (dueOn9.body.reviews as Array<{ id: string }>).map((review) => review.id),
    ).toEqual([secondId]);

    const chicagoDueOn9 = await agent.get(
      "/reviews/due?timezone=America/Chicago&on=2026-03-09",
    );
    expect(chicagoDueOn9.status).toBe(200);
    expect(
      (chicagoDueOn9.body.reviews as Array<{ id: string }>).map(
        (review) => review.id,
      ),
    ).toEqual([firstId, secondId]);

    const calendar = await agent.get(
      "/reviews/calendar?from=2026-03-08&to=2026-03-09&timezone=America/Regina",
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
      { date: "2026-03-08", ids: [firstId] },
      { date: "2026-03-09", ids: [secondId] },
    ]);
  });

  it("keeps both Anchorage 1:00 readings on 1 November and leaves the next civil day out of that due queue", async () => {
    const { agent, userId } = await registerAgent("anchorage-due");
    const { firstId, secondId } = await seedTwoReviews(
      agent,
      userId,
      "2026-11-01T09:00:00.000Z",
      "2026-11-01T10:00:00.000Z",
    );

    const dueOn1 = await agent.get(
      "/reviews/due?timezone=America/Anchorage&on=2026-11-01",
    );
    expect(dueOn1.status).toBe(200);
    expect(dueOn1.body.on).toBe("2026-11-01");
    expect(
      (dueOn1.body.reviews as Array<{ id: string }>).map((review) => review.id),
    ).toEqual([firstId, secondId]);

    const dueOn2 = await agent.get(
      "/reviews/due?timezone=America/Anchorage&on=2026-11-02",
    );
    expect(dueOn2.status).toBe(200);
    expect(dueOn2.body.reviews).toEqual([]);

    const calendar = await agent.get(
      "/reviews/calendar?from=2026-11-01&to=2026-11-02&timezone=America/Anchorage",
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
    ).toEqual([{ date: "2026-11-01", ids: [firstId, secondId] }]);
  });
});
