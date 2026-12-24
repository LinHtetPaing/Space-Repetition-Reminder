import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser = require("cookie-parser");
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const emptyDoc = { type: "doc" as const };

function cookieHeaderList(
  value: string | string[] | undefined,
): string[] {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function messageText(body: { message?: string | string[] }): string {
  if (Array.isArray(body.message)) {
    return body.message.join(" ");
  }
  return body.message ?? "";
}

describe("Description and email boundary (e2e)", () => {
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
    return { agent, email };
  }

  async function storedCounts() {
    const [users, cards, reviews, policies] = await Promise.all([
      prisma.user.count(),
      prisma.taskCard.count(),
      prisma.reviewSchedule.count(),
      prisma.retentionPolicy.count(),
    ]);
    return { users, cards, reviews, policies };
  }

  it("rejects a description object that is not a TipTap document and writes nothing", async () => {
    const { agent } = await registerAgent("bad-doc");

    const emptyObject = await agent.post("/task-cards").send({
      title: "Empty object",
      description: {},
    });
    expect(emptyObject.status).toBe(400);
    expect(messageText(emptyObject.body)).toContain(
      'description.type must be "doc"',
    );

    const paragraph = await agent.post("/task-cards").send({
      title: "Paragraph root",
      description: { type: "paragraph" },
    });
    expect(paragraph.status).toBe(400);
    expect(messageText(paragraph.body)).toContain(
      'description.type must be "doc"',
    );

    const badContent = await agent.post("/task-cards").send({
      title: "Bad content",
      description: { type: "doc", content: "nope" },
    });
    expect(badContent.status).toBe(400);
    expect(messageText(badContent.body)).toContain(
      "description.content must be an array when present",
    );

    expect(await storedCounts()).toEqual({
      users: 1,
      cards: 0,
      reviews: 0,
      policies: 0,
    });
  });

  it("rejects a TipTap update that is not a document and leaves the card and reviews unchanged", async () => {
    const { agent } = await registerAgent("bad-patch");
    const created = await agent.post("/task-cards").send({
      title: "Keep me",
      description: emptyDoc,
    });
    expect(created.status).toBe(201);
    const cardId = created.body.taskCard.id as string;
    const before = await storedCounts();
    expect(before.cards).toBe(1);
    expect(before.reviews).toBe(8);

    const patched = await agent.patch(`/task-cards/${cardId}`).send({
      description: { type: "doc", content: "nope" },
    });
    expect(patched.status).toBe(400);
    expect(messageText(patched.body)).toContain(
      "description.content must be an array when present",
    );

    const got = await agent.get(`/task-cards/${cardId}`);
    expect(got.status).toBe(200);
    expect(got.body.taskCard.title).toBe("Keep me");
    expect(got.body.taskCard.description).toEqual(emptyDoc);
    expect(await storedCounts()).toEqual(before);
  });

  it("rejects register and login when the email has surrounding spaces", async () => {
    const email = uniqueEmail("padded");
    const padded = ` ${email} `;

    const register = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email: padded,
        password: "password1",
        confirmPassword: "password1",
      });
    expect(register.status).toBe(400);
    expect(messageText(register.body)).toContain("email must be an email");
    expect(register.body.user).toBeUndefined();
    expect(cookieHeaderList(register.headers["set-cookie"])).toEqual([]);
    expect(await prisma.user.count()).toBe(0);

    const created = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email,
        password: "password1",
        confirmPassword: "password1",
      });
    expect(created.status).toBe(201);

    const login = await request(app.getHttpServer()).post("/auth/login").send({
      email: padded,
      password: "password1",
    });
    expect(login.status).toBe(400);
    expect(messageText(login.body)).toContain("email must be an email");
    expect(login.body.user).toBeUndefined();
    expect(cookieHeaderList(login.headers["set-cookie"])).toEqual([]);
    expect(await prisma.user.count()).toBe(1);
  });

  it("rejects a create with no description and a register with no confirmation password", async () => {
    const missingConfirm = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email: uniqueEmail("noconfirm"),
        password: "password1",
      });
    expect(missingConfirm.status).toBe(400);
    expect(messageText(missingConfirm.body)).toContain("confirmPassword");
    expect(cookieHeaderList(missingConfirm.headers["set-cookie"])).toEqual([]);
    expect(await prisma.user.count()).toBe(0);

    const { agent } = await registerAgent("nodesc");
    const missingDescription = await agent.post("/task-cards").send({
      title: "No body",
    });
    expect(missingDescription.status).toBe(400);
    expect(messageText(missingDescription.body)).toContain("description");
    expect(await storedCounts()).toEqual({
      users: 1,
      cards: 0,
      reviews: 0,
      policies: 0,
    });
  });
});
