import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const emptyDoc = { type: "doc" as const };

describe("due order and card bounds (e2e)", () => {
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

  it("returns an empty card list for a new user and writes nothing when create omits the title", async () => {
    const { agent, userId } = await registerAgent("empty-list");

    const list = await agent.get("/task-cards");
    expect(list.status).toBe(200);
    expect(list.body.taskCards).toEqual([]);

    const created = await agent.post("/task-cards").send({
      description: emptyDoc,
    });
    expect(created.status).toBe(400);
    expect(await prisma.taskCard.count({ where: { userId } })).toBe(0);
    expect(await prisma.reviewSchedule.count({ where: { userId } })).toBe(0);
  });

  it("returns same-day due reviews in scheduled order and keeps the card title on the calendar", async () => {
    const { agent, userId } = await registerAgent("due-order");

    const first = await agent.post("/task-cards").send({
      title: "Earlier card",
      description: emptyDoc,
    });
    expect(first.status).toBe(201);
    const second = await agent.post("/task-cards").send({
      title: "Later card",
      description: emptyDoc,
    });
    expect(second.status).toBe(201);

    const firstReview = await prisma.reviewSchedule.findFirst({
      where: { taskCardId: first.body.taskCard.id, intervalDays: 1 },
    });
    const secondReview = await prisma.reviewSchedule.findFirst({
      where: { taskCardId: second.body.taskCard.id, intervalDays: 1 },
    });
    expect(firstReview).toBeTruthy();
    expect(secondReview).toBeTruthy();

    const earlier = new Date("2026-06-15T08:00:00.000Z");
    const later = new Date("2026-06-15T18:00:00.000Z");
    await prisma.reviewSchedule.update({
      where: { id: firstReview!.id },
      data: { scheduledFor: later },
    });
    await prisma.reviewSchedule.update({
      where: { id: secondReview!.id },
      data: { scheduledFor: earlier },
    });

    const due = await agent.get("/reviews/due").query({
      timezone: "UTC",
      on: "2026-06-15",
    });
    expect(due.status).toBe(200);
    expect(due.body.on).toBe("2026-06-15");
    expect(due.body.reviews.map((review: { id: string }) => review.id)).toEqual([
      secondReview!.id,
      firstReview!.id,
    ]);
    expect(
      due.body.reviews.map(
        (review: { taskCardTitle?: string }) => review.taskCardTitle,
      ),
    ).toEqual(["Later card", "Earlier card"]);

    const calendar = await agent.get("/reviews/calendar").query({
      from: "2026-06-15",
      to: "2026-06-15",
      timezone: "UTC",
    });
    expect(calendar.status).toBe(200);
    expect(calendar.body.timezone).toBe("UTC");
    expect(calendar.body.days).toHaveLength(1);
    expect(calendar.body.days[0].date).toBe("2026-06-15");
    expect(
      calendar.body.days[0].reviews.map((review: { id: string }) => review.id),
    ).toEqual([secondReview!.id, firstReview!.id]);
    expect(
      calendar.body.days[0].reviews.map(
        (review: { taskCardTitle?: string }) => review.taskCardTitle,
      ),
    ).toEqual(["Later card", "Earlier card"]);

    const completeGet = await agent.get(
      `/reviews/${firstReview!.id}/complete`,
    );
    expect(completeGet.status).toBe(404);
    const stillPending = await prisma.reviewSchedule.findUnique({
      where: { id: firstReview!.id },
    });
    expect(stillPending?.status).toBe("Pending");
    expect(await prisma.reviewSchedule.count({ where: { userId } })).toBe(16);
  });
});
