import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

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

function cookieHeaderList(
  value: string | string[] | undefined,
): string[] {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

describe("card list order, description-only updates, and invalid logout (e2e)", () => {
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

  it("returns the signed-in user's cards newest first", async () => {
    const { agent, userId } = await registerAgent("list-order");

    const older = await agent.post("/task-cards").send({
      title: "Older card",
      description: emptyDoc,
    });
    const newer = await agent.post("/task-cards").send({
      title: "Newer card",
      description: emptyDoc,
    });
    expect(older.status).toBe(201);
    expect(newer.status).toBe(201);

    await prisma.taskCard.update({
      where: { id: older.body.taskCard.id as string },
      data: { createdAt: new Date("2026-03-01T00:00:00.000Z") },
    });
    await prisma.taskCard.update({
      where: { id: newer.body.taskCard.id as string },
      data: { createdAt: new Date("2026-03-02T00:00:00.000Z") },
    });

    const list = await agent.get("/task-cards");
    expect(list.status).toBe(200);
    expect(
      (list.body.taskCards as Array<{ id: string; title: string }>).map(
        (card) => card.title,
      ),
    ).toEqual(["Newer card", "Older card"]);
    expect(
      await prisma.taskCard.count({ where: { userId } }),
    ).toBe(2);
  });

  it("updates only the description and leaves the title and eight reviews unchanged", async () => {
    const { agent } = await registerAgent("description-only");
    const created = await agent.post("/task-cards").send({
      title: "Keep this title",
      description: emptyDoc,
    });
    expect(created.status).toBe(201);
    const cardId = created.body.taskCard.id as string;

    const before = await agent.get(`/task-cards/${cardId}/reviews`);
    expect(before.status).toBe(200);
    const originalReviews = before.body.reviews as Array<{
      id: string;
      scheduledFor: string;
    }>;
    expect(originalReviews).toHaveLength(8);

    const patched = await agent.patch(`/task-cards/${cardId}`).send({
      description: updatedDoc,
    });
    expect(patched.status).toBe(200);
    expect(patched.body.taskCard.title).toBe("Keep this title");
    expect(patched.body.taskCard.description).toEqual(updatedDoc);

    const got = await agent.get(`/task-cards/${cardId}`);
    expect(got.status).toBe(200);
    expect(got.body.taskCard.title).toBe("Keep this title");
    expect(got.body.taskCard.description).toEqual(updatedDoc);

    const after = await agent.get(`/task-cards/${cardId}/reviews`);
    expect(after.status).toBe(200);
    expect(
      (after.body.reviews as Array<{ id: string; scheduledFor: string }>).map(
        (review) => ({ id: review.id, scheduledFor: review.scheduledFor }),
      ),
    ).toEqual(
      originalReviews.map((review) => ({
        id: review.id,
        scheduledFor: review.scheduledFor,
      })),
    );
  });

  it("returns 204 and clears cookies when logout receives an invalid refresh cookie", async () => {
    const logout = await request(app.getHttpServer())
      .post("/auth/logout")
      .set("Cookie", ["refresh_token=not-a-valid-refresh-token"]);

    expect(logout.status).toBe(204);
    const cleared = cookieHeaderList(logout.headers["set-cookie"]);
    expect(cleared.some((cookie) => cookie.startsWith("access_token="))).toBe(
      true,
    );
    expect(cleared.some((cookie) => cookie.startsWith("refresh_token="))).toBe(
      true,
    );
  });
});
