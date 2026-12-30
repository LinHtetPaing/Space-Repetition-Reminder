import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const emptyDoc = { type: "doc" as const };

describe("stored retention policy, cascade delete, and Gaza due window (e2e)", () => {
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

  it("uses the stored retention policy for a later card and leaves the first card schedule unchanged", async () => {
    const { agent, userId } = await registerAgent("stored-policy");

    const first = await agent.post("/task-cards").send({
      title: "First card",
      description: emptyDoc,
    });
    expect(first.status).toBe(201);
    const firstCardId = first.body.taskCard.id as string;

    const firstReviews = await agent.get(`/task-cards/${firstCardId}/reviews`);
    expect(firstReviews.status).toBe(200);
    expect(firstReviews.body.reviews).toHaveLength(8);

    await prisma.retentionPolicy.update({
      where: { userId },
      data: {
        horizonMonths: 1,
        intervalsDays: [2, 5, 40],
      },
    });

    const second = await agent.post("/task-cards").send({
      title: "Second card",
      description: emptyDoc,
    });
    expect(second.status).toBe(201);
    const secondCardId = second.body.taskCard.id as string;
    const createdAt = new Date(second.body.taskCard.createdAt as string);

    const secondReviews = await agent.get(
      `/task-cards/${secondCardId}/reviews`,
    );
    expect(secondReviews.status).toBe(200);
    const scheduled = secondReviews.body.reviews as Array<{
      intervalDays: number;
      scheduledFor: string;
    }>;
    expect(scheduled.map((review) => review.intervalDays)).toEqual([2, 5]);
    expect(scheduled.map((review) => review.scheduledFor)).toEqual([
      new Date(createdAt.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      new Date(createdAt.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    ]);

    const firstAgain = await agent.get(`/task-cards/${firstCardId}/reviews`);
    expect(firstAgain.status).toBe(200);
    expect(
      (firstAgain.body.reviews as Array<{ id: string }>).map(
        (review) => review.id,
      ),
    ).toEqual(
      (firstReviews.body.reviews as Array<{ id: string }>).map(
        (review) => review.id,
      ),
    );
    expect(await prisma.retentionPolicy.count({ where: { userId } })).toBe(1);
  });

  it("deletes a user's cards, reviews, and retention policy when the user row is removed", async () => {
    const { agent, userId } = await registerAgent("cascade");
    const created = await agent.post("/task-cards").send({
      title: "Cascade card",
      description: emptyDoc,
    });
    expect(created.status).toBe(201);

    expect(await prisma.taskCard.count({ where: { userId } })).toBe(1);
    expect(await prisma.reviewSchedule.count({ where: { userId } })).toBe(8);
    expect(await prisma.retentionPolicy.count({ where: { userId } })).toBe(1);

    await prisma.user.delete({ where: { id: userId } });

    expect(await prisma.taskCard.count({ where: { userId } })).toBe(0);
    expect(await prisma.reviewSchedule.count({ where: { userId } })).toBe(0);
    expect(await prisma.retentionPolicy.count({ where: { userId } })).toBe(0);
  });

  it("returns only the Gaza review that falls on 28 March and keeps the previous civil day out of that due queue", async () => {
    const { agent, userId } = await registerAgent("gaza-due");
    const created = await agent.post("/task-cards").send({
      title: "Gaza card",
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
      data: { scheduledFor: new Date("2026-03-27T21:59:00.000Z") },
    });
    await prisma.reviewSchedule.update({
      where: { id: reviews[1].id },
      data: { scheduledFor: new Date("2026-03-27T22:00:00.000Z") },
    });
    await prisma.reviewSchedule.deleteMany({
      where: {
        userId,
        id: { notIn: [reviews[0].id, reviews[1].id] },
      },
    });

    const dueOn28 = await agent.get(
      "/reviews/due?timezone=Asia/Gaza&on=2026-03-28",
    );
    expect(dueOn28.status).toBe(200);
    expect(dueOn28.body.on).toBe("2026-03-28");
    expect(
      (dueOn28.body.reviews as Array<{ id: string }>).map((review) => review.id),
    ).toEqual([reviews[1].id]);

    const dueOn27 = await agent.get(
      "/reviews/due?timezone=Asia/Gaza&on=2026-03-27",
    );
    expect(dueOn27.status).toBe(200);
    expect(
      (dueOn27.body.reviews as Array<{ id: string }>).map((review) => review.id),
    ).toEqual([reviews[0].id]);

    const calendar = await agent.get(
      "/reviews/calendar?from=2026-03-27&to=2026-03-28&timezone=Asia/Gaza",
    );
    expect(calendar.status).toBe(200);
    expect(
      (calendar.body.days as Array<{ date: string; reviews: Array<{ id: string }> }>).map(
        (day) => ({
          date: day.date,
          ids: day.reviews.map((review) => review.id),
        }),
      ),
    ).toEqual([
      { date: "2026-03-27", ids: [reviews[0].id] },
      { date: "2026-03-28", ids: [reviews[1].id] },
    ]);
  });
});
