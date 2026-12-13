import { TaskCardsController } from "./task-cards.controller";

const description = { type: "doc", content: [{ type: "paragraph" }] };
const taskCard = {
  id: "card-1",
  userId: "user-1",
  title: "Mitochondria",
  description,
  createdAt: "2026-03-01T00:00:00.000Z",
  updatedAt: "2026-03-01T00:00:00.000Z",
};

describe("TaskCardsController owner", () => {
  const taskCards = {
    create: jest.fn().mockResolvedValue(taskCard),
    listForUser: jest.fn().mockResolvedValue([taskCard]),
    getForUser: jest.fn().mockResolvedValue(taskCard),
    updateForUser: jest.fn().mockResolvedValue(taskCard),
  };
  const controller = new TaskCardsController(taskCards as never);
  const request = { userId: "user-1" } as never;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates a card for the signed-in user and ignores a user id in the body", async () => {
    const result = await controller.create(request, {
      title: "  Mitochondria  ",
      description,
      userId: "someone-else",
    } as never);

    expect(taskCards.create).toHaveBeenCalledWith(
      "user-1",
      "  Mitochondria  ",
      description,
    );
    expect(result).toEqual({ taskCard });
  });

  it("lists cards for the signed-in user", async () => {
    await expect(controller.list(request)).resolves.toEqual({
      taskCards: [taskCard],
    });
    expect(taskCards.listForUser).toHaveBeenCalledWith("user-1");
  });

  it("loads one card for the signed-in user and the route id", async () => {
    await expect(controller.get(request, "card-1")).resolves.toEqual({
      taskCard,
    });
    expect(taskCards.getForUser).toHaveBeenCalledWith("user-1", "card-1");
  });

  it("updates only the fields that were sent, for the signed-in user", async () => {
    await controller.update(request, "card-1", {
      description,
      userId: "someone-else",
    } as never);

    expect(taskCards.updateForUser).toHaveBeenCalledWith(
      "user-1",
      "card-1",
      undefined,
      description,
    );
  });
});
