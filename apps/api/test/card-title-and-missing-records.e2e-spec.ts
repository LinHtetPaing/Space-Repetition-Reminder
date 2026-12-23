import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const emptyDoc = { type: "doc" as const };

describe("Task card titles and missing records (e2e)", () => {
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

  it("rejects a blank title and a title longer than 200 characters without writing a card", async () => {
    const { agent, userId } = await registerAgent("title-bounds");

    const blank = await agent.post("/task-cards").send({
      title: "   ",
      description: emptyDoc,
    });
    expect(blank.status).toBe(400);

    const tooLong = await agent.post("/task-cards").send({
      title: ` ${"a".repeat(201)} `,
      description: emptyDoc,
    });
    expect(tooLong.status).toBe(400);

    expect(await prisma.taskCard.count({ where: { userId } })).toBe(0);
    expect(await prisma.reviewSchedule.count({ where: { userId } })).toBe(0);
    expect(await prisma.retentionPolicy.count({ where: { userId } })).toBe(0);
  });

  it("stores a 200-character title after trim and keeps it when a later blank update is rejected", async () => {
    const { agent, userId } = await registerAgent("title-keep");
    const title = "a".repeat(200);

    const created = await agent.post("/task-cards").send({
      title: `  ${title}  `,
      description: emptyDoc,
    });
    expect(created.status).toBe(201);
    expect(created.body.taskCard.title).toBe(title);

    const cardId = created.body.taskCard.id as string;
    const blankUpdate = await agent.patch(`/task-cards/${cardId}`).send({
      title: "   ",
    });
    expect(blankUpdate.status).toBe(400);

    const tooLongUpdate = await agent.patch(`/task-cards/${cardId}`).send({
      title: "b".repeat(201),
    });
    expect(tooLongUpdate.status).toBe(400);

    const stored = await prisma.taskCard.findFirst({
      where: { id: cardId, userId },
    });
    expect(stored?.title).toBe(title);

    const reviews = await prisma.reviewSchedule.count({
      where: { taskCardId: cardId },
    });
    expect(reviews).toBe(8);
  });

  it("returns 404 for an unknown card or review and does not complete another record", async () => {
    const { agent } = await registerAgent("missing");
    const created = await agent.post("/task-cards").send({
      title: "Existing card",
      description: emptyDoc,
    });
    expect(created.status).toBe(201);
    const cardId = created.body.taskCard.id as string;

    const missingCard = await agent.get("/task-cards/missing-card-id");
    expect(missingCard.status).toBe(404);

    const missingPatch = await agent.patch("/task-cards/missing-card-id").send({
      title: "Should not write",
    });
    expect(missingPatch.status).toBe(404);

    const missingReviews = await agent.get(
      "/task-cards/missing-card-id/reviews",
    );
    expect(missingReviews.status).toBe(404);

    const missingComplete = await agent.post(
      "/reviews/missing-review-id/complete",
    );
    expect(missingComplete.status).toBe(404);

    const listed = await agent.get(`/task-cards/${cardId}/reviews`);
    expect(listed.status).toBe(200);
    expect(listed.body.reviews).toHaveLength(8);
    expect(
      listed.body.reviews.every(
        (review: { status: string }) => review.status === "Pending",
      ),
    ).toBe(true);
  });
});
