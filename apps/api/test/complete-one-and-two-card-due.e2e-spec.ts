import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const emptyDoc = { type: "doc" as const };

type ReviewRow = {
  id: string;
  taskCardId: string;
  scheduledFor: string;
  status: "Pending" | "Completed";
  completedAt: string | null;
  intervalDays: number;
  taskCardTitle?: string;
};

describe("Complete one review and due reviews from two cards (e2e)", () => {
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

  async function createCard(
    agent: ReturnType<typeof request.agent>,
    title: string,
  ) {
    const created = await agent.post("/task-cards").send({
      title,
      description: emptyDoc,
    });
    expect(created.status).toBe(201);
    return created.body.taskCard as { id: string; title: string };
  }

  async function listReviews(
    agent: ReturnType<typeof request.agent>,
    cardId: string,
  ): Promise<ReviewRow[]> {
    const listed = await agent.get(`/task-cards/${cardId}/reviews`);
    expect(listed.status).toBe(200);
    return listed.body.reviews as ReviewRow[];
  }

  function utcCivilDate(iso: string): string {
    return iso.slice(0, 10);
  }

  it("completing one review leaves the other reviews on that card pending", async () => {
    const { agent } = await registerAgent("complete-one");
    const card = await createCard(agent, "Keep the rest");
    const before = await listReviews(agent, card.id);
    expect(before).toHaveLength(8);

    const first = before[0];
    const second = before[1];
    const completed = await agent.post(`/reviews/${first.id}/complete`);
    expect(completed.status).toBe(200);
    expect(completed.body.review.id).toBe(first.id);
    expect(completed.body.review.status).toBe("Completed");

    const after = await listReviews(agent, card.id);
    expect(after).toHaveLength(8);
    expect(after.find((review) => review.id === first.id)?.status).toBe(
      "Completed",
    );
    expect(
      after
        .filter((review) => review.id !== first.id)
        .every((review) => review.status === "Pending"),
    ).toBe(true);
    expect(
      after
        .filter((review) => review.id !== first.id)
        .every((review) => review.completedAt === null),
    ).toBe(true);

    const dueSecond = await agent.get("/reviews/due").query({
      timezone: "UTC",
      on: utcCivilDate(second.scheduledFor),
    });
    expect(dueSecond.status).toBe(200);
    expect(dueSecond.body.reviews.map((review: ReviewRow) => review.id)).toEqual(
      [second.id],
    );
    expect(dueSecond.body.reviews[0].status).toBe("Pending");
  });

  it("lists only the requested card reviews and keeps the other card pending after one complete", async () => {
    const { agent } = await registerAgent("two-cards");
    const firstCard = await createCard(agent, "First card");
    const secondCard = await createCard(agent, "Second card");

    const firstReviews = await listReviews(agent, firstCard.id);
    const secondReviews = await listReviews(agent, secondCard.id);
    expect(firstReviews).toHaveLength(8);
    expect(secondReviews).toHaveLength(8);
    expect(firstReviews.every((review) => review.taskCardId === firstCard.id)).toBe(
      true,
    );
    expect(
      secondReviews.every((review) => review.taskCardId === secondCard.id),
    ).toBe(true);

    const firstIds = new Set(firstReviews.map((review) => review.id));
    expect(secondReviews.some((review) => firstIds.has(review.id))).toBe(false);

    const completed = await agent.post(
      `/reviews/${firstReviews[0].id}/complete`,
    );
    expect(completed.status).toBe(200);

    const secondAfter = await listReviews(agent, secondCard.id);
    expect(secondAfter.map((review) => review.id)).toEqual(
      secondReviews.map((review) => review.id),
    );
    expect(secondAfter.every((review) => review.status === "Pending")).toBe(
      true,
    );
  });

  it("returns due and calendar reviews from both cards on the same civil day", async () => {
    const { agent, userId } = await registerAgent("both-due");
    const firstCard = await createCard(agent, "Alpha notes");
    const secondCard = await createCard(agent, "Beta notes");
    const firstReviews = await listReviews(agent, firstCard.id);
    const secondReviews = await listReviews(agent, secondCard.id);

    const sharedInstant = new Date("2026-06-15T12:00:00.000Z");
    await prisma.reviewSchedule.update({
      where: { id: firstReviews[0].id },
      data: { scheduledFor: sharedInstant },
    });
    await prisma.reviewSchedule.update({
      where: { id: secondReviews[0].id },
      data: { scheduledFor: sharedInstant },
    });

    const due = await agent.get("/reviews/due").query({
      timezone: "UTC",
      on: "2026-06-15",
    });
    expect(due.status).toBe(200);
    expect(due.body.reviews.map((review: ReviewRow) => review.id).sort()).toEqual(
      [firstReviews[0].id, secondReviews[0].id].sort(),
    );
    expect(
      due.body.reviews.map((review: ReviewRow) => review.taskCardTitle).sort(),
    ).toEqual(["Alpha notes", "Beta notes"]);
    expect(
      due.body.reviews.every((review: ReviewRow) => review.status === "Pending"),
    ).toBe(true);

    const calendar = await agent.get("/reviews/calendar").query({
      from: "2026-06-15",
      to: "2026-06-15",
      timezone: "UTC",
    });
    expect(calendar.status).toBe(200);
    expect(calendar.body.days).toHaveLength(1);
    expect(calendar.body.days[0].date).toBe("2026-06-15");
    expect(
      calendar.body.days[0].reviews
        .map((review: ReviewRow) => review.id)
        .sort(),
    ).toEqual([firstReviews[0].id, secondReviews[0].id].sort());

    const stored = await prisma.reviewSchedule.count({
      where: { userId, scheduledFor: sharedInstant, status: "Pending" },
    });
    expect(stored).toBe(2);
  });

  it("places a 17:00 UTC review on the next Bangkok civil day and keeps 16:59 UTC on the previous day", async () => {
    const { agent, userId } = await registerAgent("bangkok-due");
    const card = await createCard(agent, "Bangkok boundary");
    await prisma.reviewSchedule.deleteMany({
      where: { taskCardId: card.id, userId },
    });

    const previousDay = await prisma.reviewSchedule.create({
      data: {
        taskCardId: card.id,
        userId,
        scheduledFor: new Date("2026-03-15T16:59:59.000Z"),
        status: "Pending",
        completedAt: null,
        intervalDays: 1,
      },
    });
    const nextDay = await prisma.reviewSchedule.create({
      data: {
        taskCardId: card.id,
        userId,
        scheduledFor: new Date("2026-03-15T17:00:00.000Z"),
        status: "Pending",
        completedAt: null,
        intervalDays: 3,
      },
    });

    const duePrevious = await agent.get("/reviews/due").query({
      timezone: "Asia/Bangkok",
      on: "2026-03-15",
    });
    expect(duePrevious.status).toBe(200);
    expect(duePrevious.body.on).toBe("2026-03-15");
    expect(
      duePrevious.body.reviews.map((review: ReviewRow) => review.id),
    ).toEqual([previousDay.id]);

    const dueNext = await agent.get("/reviews/due").query({
      timezone: "Asia/Bangkok",
      on: "2026-03-16",
    });
    expect(dueNext.status).toBe(200);
    expect(dueNext.body.on).toBe("2026-03-16");
    expect(dueNext.body.reviews.map((review: ReviewRow) => review.id)).toEqual([
      nextDay.id,
    ]);

    const dueUtc = await agent.get("/reviews/due").query({
      timezone: "UTC",
      on: "2026-03-15",
    });
    expect(dueUtc.status).toBe(200);
    expect(
      dueUtc.body.reviews.map((review: ReviewRow) => review.id).sort(),
    ).toEqual([previousDay.id, nextDay.id].sort());

    const calendar = await agent.get("/reviews/calendar").query({
      from: "2026-03-15",
      to: "2026-03-16",
      timezone: "Asia/Bangkok",
    });
    expect(calendar.status).toBe(200);
    expect(calendar.body.days.map((day: { date: string }) => day.date)).toEqual([
      "2026-03-15",
      "2026-03-16",
    ]);
    expect(calendar.body.days[0].reviews.map((review: ReviewRow) => review.id)).toEqual(
      [previousDay.id],
    );
    expect(calendar.body.days[1].reviews.map((review: ReviewRow) => review.id)).toEqual(
      [nextDay.id],
    );
  });
});
