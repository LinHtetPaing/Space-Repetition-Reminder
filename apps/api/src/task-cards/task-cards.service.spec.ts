import { BadRequestException, NotFoundException } from "@nestjs/common";
import { TaskCardsService } from "./task-cards.service";

const userId = "user-1";
const description = {
  type: "doc" as const,
  content: [{ type: "paragraph" }],
};

function cardRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "card-1",
    userId,
    title: "Mitochondria",
    description,
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
    updatedAt: new Date("2026-03-02T00:00:00.000Z"),
    ...overrides,
  };
}

describe("TaskCardsService", () => {
  describe("create", () => {
    it("stores the trimmed card and schedules reviews in the same transaction", async () => {
      const card = cardRow();
      const tx = {
        taskCard: {
          create: jest.fn().mockResolvedValue(card),
        },
      };
      const generateForNewCard = jest.fn().mockResolvedValue(undefined);
      const prisma = {
        $transaction: jest.fn(async (run: (client: typeof tx) => unknown) =>
          run(tx),
        ),
      };
      const service = new TaskCardsService(
        prisma as never,
        { generateForNewCard } as never,
      );

      const result = await service.create(userId, "  Mitochondria  ", description);

      expect(tx.taskCard.create).toHaveBeenCalledWith({
        data: {
          userId,
          title: "Mitochondria",
          description,
        },
      });
      expect(generateForNewCard).toHaveBeenCalledTimes(1);
      expect(generateForNewCard).toHaveBeenCalledWith(tx, card);
      expect(result).toEqual({
        id: "card-1",
        userId,
        title: "Mitochondria",
        description,
        createdAt: "2026-03-01T00:00:00.000Z",
        updatedAt: "2026-03-02T00:00:00.000Z",
      });
    });

    it("does not open a transaction when the title or description is invalid", async () => {
      const transaction = jest.fn();
      const generateForNewCard = jest.fn();
      const service = new TaskCardsService(
        { $transaction: transaction } as never,
        { generateForNewCard } as never,
      );

      await expect(service.create(userId, "   ", description)).rejects.toThrow(
        new BadRequestException("title must be non-empty after trim"),
      );
      await expect(
        service.create(userId, "Mitochondria", "<p>nope</p>"),
      ).rejects.toThrow(
        new BadRequestException(
          "description must be a TipTap document object, not a string",
        ),
      );
      expect(transaction).not.toHaveBeenCalled();
      expect(generateForNewCard).not.toHaveBeenCalled();
    });

    it("does not return a card when review generation fails", async () => {
      const card = cardRow();
      const tx = {
        taskCard: {
          create: jest.fn().mockResolvedValue(card),
        },
      };
      const generateForNewCard = jest
        .fn()
        .mockRejectedValue(new Error("intervalsDays must be a number array"));
      const prisma = {
        $transaction: jest.fn(async (run: (client: typeof tx) => unknown) =>
          run(tx),
        ),
      };
      const service = new TaskCardsService(
        prisma as never,
        { generateForNewCard } as never,
      );

      await expect(
        service.create(userId, "Mitochondria", description),
      ).rejects.toThrow("intervalsDays must be a number array");
    });
  });

  describe("listForUser", () => {
    it("loads only that user's cards, newest first", async () => {
      const older = cardRow({
        id: "card-old",
        title: "Older",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      });
      const newer = cardRow({
        id: "card-new",
        title: "Newer",
      });
      const findMany = jest.fn().mockResolvedValue([newer, older]);
      const service = new TaskCardsService(
        { taskCard: { findMany } } as never,
        {} as never,
      );

      const result = await service.listForUser(userId);

      expect(findMany).toHaveBeenCalledWith({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });
      expect(result.map((card) => card.id)).toEqual(["card-new", "card-old"]);
      expect(result[0]).toEqual(
        expect.objectContaining({
          title: "Newer",
          createdAt: "2026-03-01T00:00:00.000Z",
        }),
      );
    });
  });

  describe("getForUser", () => {
    it("hides a card the user does not own", async () => {
      const findFirst = jest.fn().mockResolvedValue(null);
      const service = new TaskCardsService(
        { taskCard: { findFirst } } as never,
        {} as never,
      );

      await expect(service.getForUser(userId, "card-1")).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(findFirst).toHaveBeenCalledWith({
        where: { id: "card-1", userId },
      });
    });
  });

  describe("updateForUser", () => {
    it("rejects an empty patch before writing", async () => {
      const updateMany = jest.fn();
      const service = new TaskCardsService(
        { taskCard: { updateMany } } as never,
        {} as never,
      );

      await expect(
        service.updateForUser(userId, "card-1", undefined, undefined),
      ).rejects.toThrow(
        new BadRequestException(
          "at least one of title or description is required",
        ),
      );
      expect(updateMany).not.toHaveBeenCalled();
    });

    it("rejects an invalid title or description before writing", async () => {
      const updateMany = jest.fn();
      const service = new TaskCardsService(
        { taskCard: { updateMany } } as never,
        {} as never,
      );

      await expect(
        service.updateForUser(userId, "card-1", "   ", undefined),
      ).rejects.toThrow(
        new BadRequestException("title must be non-empty after trim"),
      );
      await expect(
        service.updateForUser(userId, "card-1", undefined, "<p>nope</p>"),
      ).rejects.toThrow(
        new BadRequestException(
          "description must be a TipTap document object, not a string",
        ),
      );
      expect(updateMany).not.toHaveBeenCalled();
    });

    it("does not change a card the user does not own", async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 0 });
      const findFirst = jest.fn();
      const service = new TaskCardsService(
        { taskCard: { updateMany, findFirst } } as never,
        {} as never,
      );

      await expect(
        service.updateForUser(userId, "card-1", "Renamed", undefined),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(updateMany).toHaveBeenCalledWith({
        where: { id: "card-1", userId },
        data: { title: "Renamed" },
      });
      expect(findFirst).not.toHaveBeenCalled();
    });

    it("updates the description and leaves the title unchanged", async () => {
      const updated = cardRow({ title: "Kept" });
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const findFirst = jest.fn().mockResolvedValue(updated);
      const service = new TaskCardsService(
        { taskCard: { updateMany, findFirst } } as never,
        {} as never,
      );

      const result = await service.updateForUser(
        userId,
        "card-1",
        undefined,
        description,
      );

      expect(updateMany).toHaveBeenCalledWith({
        where: { id: "card-1", userId },
        data: { description },
      });
      expect(findFirst).toHaveBeenCalledWith({
        where: { id: "card-1", userId },
      });
      expect(result.title).toBe("Kept");
      expect(result.description).toEqual(description);
      expect(result.updatedAt).toBe("2026-03-02T00:00:00.000Z");
    });

    it("returns not found when the card disappears after the write", async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const findFirst = jest.fn().mockResolvedValue(null);
      const service = new TaskCardsService(
        { taskCard: { updateMany, findFirst } } as never,
        {} as never,
      );

      await expect(
        service.updateForUser(userId, "card-1", "Renamed", undefined),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
