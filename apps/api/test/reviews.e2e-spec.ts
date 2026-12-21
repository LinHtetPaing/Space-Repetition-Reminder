import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { DEFAULT_INTERVALS_DAYS } from "../src/reviews/defaults";

const emptyDoc = { type: "doc" as const };

type ReviewRow = {
  id: string;
  taskCardId: string;
  userId: string;
  scheduledFor: string;
  status: "Pending" | "Completed";
  completedAt: string | null;
  intervalDays: number;
  taskCardTitle?: string;
};

describe("Reviews API (e2e)", () => {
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
    expect(register.body.user).not.toHaveProperty("passwordHash");
    return { agent, email, userId: register.body.user.id as string };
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
    return created.body.taskCard as {
      id: string;
      createdAt: string;
      title: string;
    };
  }

  function utcCivilDate(iso: string): string {
    return iso.slice(0, 10);
  }

  it("creates eight pending reviews when a card is created", async () => {
    const { agent, userId } = await registerAgent("schedule");
    const card = await createCard(agent, "Cell biology");

    const listed = await agent.get(`/task-cards/${card.id}/reviews`);
    expect(listed.status).toBe(200);

    const reviews = listed.body.reviews as ReviewRow[];
    expect(reviews).toHaveLength(DEFAULT_INTERVALS_DAYS.length);
    expect(reviews.map((review) => review.intervalDays)).toEqual([
      ...DEFAULT_INTERVALS_DAYS,
    ]);
    expect(reviews.every((review) => review.status === "Pending")).toBe(true);
    expect(reviews.every((review) => review.completedAt === null)).toBe(true);
    expect(reviews.every((review) => review.userId === userId)).toBe(true);
    expect(reviews.every((review) => review.taskCardId === card.id)).toBe(true);
    expect(reviews.every((review) => review.taskCardTitle === undefined)).toBe(
      true,
    );

    const createdAtMs = new Date(card.createdAt).getTime();
    for (const review of reviews) {
      const scheduledMs = new Date(review.scheduledFor).getTime();
      const expectedMs = createdAtMs + review.intervalDays * 24 * 60 * 60 * 1000;
      expect(scheduledMs).toBe(expectedMs);
    }

    const stored = await prisma.reviewSchedule.count({
      where: { taskCardId: card.id, userId },
    });
    expect(stored).toBe(8);
  });

  it("keeps the original schedule after the card title is updated", async () => {
    const { agent } = await registerAgent("noupdate");
    const card = await createCard(agent, "Original title");

    const before = await agent.get(`/task-cards/${card.id}/reviews`);
    expect(before.status).toBe(200);
    const original = before.body.reviews as ReviewRow[];

    const patched = await agent.patch(`/task-cards/${card.id}`).send({
      title: "Renamed title",
    });
    expect(patched.status).toBe(200);

    const after = await agent.get(`/task-cards/${card.id}/reviews`);
    expect(after.status).toBe(200);
    const updated = after.body.reviews as ReviewRow[];

    expect(updated.map((review) => review.id)).toEqual(
      original.map((review) => review.id),
    );
    expect(updated.map((review) => review.scheduledFor)).toEqual(
      original.map((review) => review.scheduledFor),
    );
    expect(updated).toHaveLength(8);
  });

  it("shows a due review, then removes it from the due queue after completion while the calendar still lists it", async () => {
    const { agent } = await registerAgent("complete");
    const card = await createCard(agent, "Due card");

    const listed = await agent.get(`/task-cards/${card.id}/reviews`);
    const first = (listed.body.reviews as ReviewRow[])[0];
    const on = utcCivilDate(first.scheduledFor);

    const dueBefore = await agent
      .get("/reviews/due")
      .query({ timezone: "UTC", on });
    expect(dueBefore.status).toBe(200);
    expect(dueBefore.body.on).toBe(on);
    expect(dueBefore.body.reviews.map((review: ReviewRow) => review.id)).toEqual(
      [first.id],
    );
    expect(dueBefore.body.reviews[0].taskCardTitle).toBe("Due card");
    expect(dueBefore.body.reviews[0].status).toBe("Pending");

    const calendarBefore = await agent.get("/reviews/calendar").query({
      from: on,
      to: on,
      timezone: "UTC",
    });
    expect(calendarBefore.status).toBe(200);
    expect(calendarBefore.body.days).toHaveLength(1);
    expect(calendarBefore.body.days[0].date).toBe(on);
    expect(calendarBefore.body.days[0].reviews[0].id).toBe(first.id);

    const completed = await agent.post(`/reviews/${first.id}/complete`);
    expect(completed.status).toBe(200);
    expect(completed.body.review.id).toBe(first.id);
    expect(completed.body.review.status).toBe("Completed");
    expect(completed.body.review.completedAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T.*Z$/,
    );

    const dueAfter = await agent
      .get("/reviews/due")
      .query({ timezone: "UTC", on });
    expect(dueAfter.status).toBe(200);
    expect(dueAfter.body.reviews).toEqual([]);

    const calendarAfter = await agent.get("/reviews/calendar").query({
      from: on,
      to: on,
      timezone: "UTC",
    });
    expect(calendarAfter.status).toBe(200);
    expect(calendarAfter.body.days[0].reviews).toHaveLength(1);
    expect(calendarAfter.body.days[0].reviews[0].id).toBe(first.id);
    expect(calendarAfter.body.days[0].reviews[0].status).toBe("Completed");

    const again = await agent.post(`/reviews/${first.id}/complete`);
    expect(again.status).toBe(409);
  });

  it("hides another user's reviews and refuses to complete them", async () => {
    const owner = await registerAgent("owner");
    const card = await createCard(owner.agent, "Private schedule");
    const listed = await owner.agent.get(`/task-cards/${card.id}/reviews`);
    const reviewId = (listed.body.reviews as ReviewRow[])[0].id;
    const on = utcCivilDate(
      (listed.body.reviews as ReviewRow[])[0].scheduledFor,
    );

    const other = await registerAgent("intruder");

    const stolenList = await other.agent.get(`/task-cards/${card.id}/reviews`);
    expect(stolenList.status).toBe(404);

    const stolenComplete = await other.agent.post(
      `/reviews/${reviewId}/complete`,
    );
    expect(stolenComplete.status).toBe(404);

    const otherCalendar = await other.agent.get("/reviews/calendar").query({
      from: on,
      to: on,
      timezone: "UTC",
    });
    expect(otherCalendar.status).toBe(200);
    expect(otherCalendar.body.days).toEqual([]);

    const otherDue = await other.agent
      .get("/reviews/due")
      .query({ timezone: "UTC", on });
    expect(otherDue.status).toBe(200);
    expect(otherDue.body.reviews).toEqual([]);

    const ownerStillPending = await owner.agent.get(
      `/task-cards/${card.id}/reviews`,
    );
    expect(ownerStillPending.body.reviews[0].status).toBe("Pending");
  });

  it("requires a signed-in session for review routes", async () => {
    const calendar = await request(app.getHttpServer())
      .get("/reviews/calendar")
      .query({ from: "2026-03-01", to: "2026-03-31", timezone: "UTC" });
    expect(calendar.status).toBe(401);

    const due = await request(app.getHttpServer())
      .get("/reviews/due")
      .query({ timezone: "UTC" });
    expect(due.status).toBe(401);

    const complete = await request(app.getHttpServer()).post(
      "/reviews/review-1/complete",
    );
    expect(complete.status).toBe(401);

    const list = await request(app.getHttpServer()).get(
      "/task-cards/card-1/reviews",
    );
    expect(list.status).toBe(401);
  });

  it("rejects an unknown time zone and a calendar range that starts after it ends", async () => {
    const { agent } = await registerAgent("badquery");

    const badZone = await agent
      .get("/reviews/due")
      .query({ timezone: "Not/AZone" });
    expect(badZone.status).toBe(400);

    const reversed = await agent.get("/reviews/calendar").query({
      from: "2026-03-20",
      to: "2026-03-01",
      timezone: "UTC",
    });
    expect(reversed.status).toBe(400);
  });
});
