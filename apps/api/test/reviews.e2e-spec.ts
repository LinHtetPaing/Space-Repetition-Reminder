import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { DEFAULT_INTERVALS_DAYS } from "../src/reviews/defaults";

const emptyDoc = { type: "doc" as const };
const updatedDoc = {
  type: "doc" as const,
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: "updated body" }],
    },
  ],
};

type ReviewRow = {
  id: string;
  scheduledFor: string;
  intervalDays: number;
};

describe("Reviews API remaining schedule rules (e2e)", () => {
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
    return created.body.taskCard as { id: string };
  }

  it("reuses one retention policy when the same user creates a second card", async () => {
    const { agent, userId } = await registerAgent("second-card");
    const first = await createCard(agent, "First card");
    const second = await createCard(agent, "Second card");

    const policies = await prisma.retentionPolicy.findMany({
      where: { userId },
    });
    expect(policies).toHaveLength(1);
    expect(policies[0].horizonMonths).toBe(6);
    expect(policies[0].intervalsDays).toEqual([...DEFAULT_INTERVALS_DAYS]);

    const firstReviews = await agent.get(`/task-cards/${first.id}/reviews`);
    const secondReviews = await agent.get(`/task-cards/${second.id}/reviews`);
    expect(firstReviews.status).toBe(200);
    expect(secondReviews.status).toBe(200);
    expect(firstReviews.body.reviews).toHaveLength(DEFAULT_INTERVALS_DAYS.length);
    expect(secondReviews.body.reviews).toHaveLength(
      DEFAULT_INTERVALS_DAYS.length,
    );
    expect(
      (firstReviews.body.reviews as ReviewRow[]).map(
        (review) => review.intervalDays,
      ),
    ).toEqual([...DEFAULT_INTERVALS_DAYS]);
    expect(
      (secondReviews.body.reviews as ReviewRow[]).map(
        (review) => review.intervalDays,
      ),
    ).toEqual([...DEFAULT_INTERVALS_DAYS]);

    const stored = await prisma.reviewSchedule.count({ where: { userId } });
    expect(stored).toBe(DEFAULT_INTERVALS_DAYS.length * 2);
  });

  it("keeps the original schedule after the card description is updated", async () => {
    const { agent } = await registerAgent("description-update");
    const card = await createCard(agent, "Original card");

    const before = await agent.get(`/task-cards/${card.id}/reviews`);
    expect(before.status).toBe(200);
    const original = before.body.reviews as ReviewRow[];

    const patched = await agent.patch(`/task-cards/${card.id}`).send({
      description: updatedDoc,
    });
    expect(patched.status).toBe(200);
    expect(patched.body.taskCard.description).toEqual(updatedDoc);

    const after = await agent.get(`/task-cards/${card.id}/reviews`);
    expect(after.status).toBe(200);
    const updated = after.body.reviews as ReviewRow[];

    expect(updated.map((review) => review.id)).toEqual(
      original.map((review) => review.id),
    );
    expect(updated.map((review) => review.scheduledFor)).toEqual(
      original.map((review) => review.scheduledFor),
    );
    expect(updated).toHaveLength(DEFAULT_INTERVALS_DAYS.length);
  });

  it("rejects calendar and due queries that omit the time zone", async () => {
    const { agent } = await registerAgent("missing-zone");

    const calendar = await agent.get("/reviews/calendar").query({
      from: "2026-03-01",
      to: "2026-03-31",
    });
    expect(calendar.status).toBe(400);

    const due = await agent.get("/reviews/due");
    expect(due.status).toBe(400);
  });
});
