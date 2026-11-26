import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import {
  DEFAULT_HORIZON_MONTHS,
  DEFAULT_INTERVALS_DAYS,
} from "./defaults";
import { ReviewsService } from "./reviews.service";

const userId = "user-1";
const taskCardId = "card-1";

type ReviewWrite = {
  taskCardId: string;
  userId: string;
  scheduledFor: Date;
  status: "Pending";
  completedAt: null;
  intervalDays: number;
};

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("ReviewsService", () => {
  describe("generateForNewCard", () => {
    it("writes the eight default reviews when the user has no retention policy", async () => {
      const createdPolicy = {
        userId,
        horizonMonths: DEFAULT_HORIZON_MONTHS,
        intervalsDays: [...DEFAULT_INTERVALS_DAYS],
      };
      const createMany = jest.fn().mockResolvedValue({ count: 8 });
      const tx = {
        retentionPolicy: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue(createdPolicy),
        },
        reviewSchedule: { createMany },
      };
      const createdAt = new Date(Date.UTC(2025, 7, 15, 12, 0, 0));
      const service = serviceWith({});

      await service.generateForNewCard(tx as never, {
        id: taskCardId,
        userId,
        createdAt,
      });

      expect(tx.retentionPolicy.create).toHaveBeenCalledWith({
        data: {
          userId,
          horizonMonths: 6,
          intervalsDays: [1, 3, 7, 14, 30, 60, 90, 180],
        },
      });
      const rows = createMany.mock.calls[0][0].data as ReviewWrite[];
      expect(rows.map((row) => row.intervalDays)).toEqual([
        1, 3, 7, 14, 30, 60, 90, 180,
      ]);
      expect(rows.every((row) => row.status === "Pending")).toBe(true);
      expect(rows.every((row) => row.completedAt === null)).toBe(true);
      expect(rows.every((row) => row.userId === userId)).toBe(true);
      expect(rows.every((row) => row.taskCardId === taskCardId)).toBe(true);
      expect(rows[0].scheduledFor.toISOString()).toBe(
        "2025-08-16T12:00:00.000Z",
      );
      expect(rows[7].scheduledFor.toISOString()).toBe(
        "2026-02-11T12:00:00.000Z",
      );
    });

    it("keeps the interval inside the horizon and drops the one past it", async () => {
      const createMany = jest.fn().mockResolvedValue({ count: 1 });
      const tx = {
        retentionPolicy: {
          findUnique: jest.fn().mockResolvedValue({
            userId,
            horizonMonths: 1,
            intervalsDays: [31, 32],
          }),
          create: jest.fn(),
        },
        reviewSchedule: { createMany },
      };
      const service = serviceWith({});

      await service.generateForNewCard(tx as never, {
        id: taskCardId,
        userId,
        createdAt: new Date(Date.UTC(2025, 11, 31, 8, 0, 0)),
      });

      expect(tx.retentionPolicy.create).not.toHaveBeenCalled();
      const rows = createMany.mock.calls[0][0].data as ReviewWrite[];
      expect(rows).toEqual([
        {
          taskCardId,
          userId,
          scheduledFor: new Date("2026-01-31T08:00:00.000Z"),
          status: "Pending",
          completedAt: null,
          intervalDays: 31,
        },
      ]);
    });

    it("does not insert reviews when every interval is past the horizon", async () => {
      const createMany = jest.fn();
      const tx = {
        retentionPolicy: {
          findUnique: jest.fn().mockResolvedValue({
            userId,
            horizonMonths: 1,
            intervalsDays: [400],
          }),
          create: jest.fn(),
        },
        reviewSchedule: { createMany },
      };
      const service = serviceWith({});

      await service.generateForNewCard(tx as never, {
        id: taskCardId,
        userId,
        createdAt: new Date(Date.UTC(2025, 11, 31, 8, 0, 0)),
      });

      expect(createMany).not.toHaveBeenCalled();
    });

    it("does not insert reviews when the stored intervals are not numbers", async () => {
      const createMany = jest.fn();
      const tx = {
        retentionPolicy: {
          findUnique: jest.fn().mockResolvedValue({
            userId,
            horizonMonths: 6,
            intervalsDays: "1,3,7",
          }),
          create: jest.fn(),
        },
        reviewSchedule: { createMany },
      };
      const service = serviceWith({});

      await expect(
        service.generateForNewCard(tx as never, {
          id: taskCardId,
          userId,
          createdAt: new Date(Date.UTC(2025, 7, 15, 12, 0, 0)),
        }),
      ).rejects.toThrow("intervalsDays must be a number array");
      expect(createMany).not.toHaveBeenCalled();
    });

    it("keeps two reviews when the same interval is listed twice", async () => {
      const createMany = jest.fn().mockResolvedValue({ count: 2 });
      const tx = {
        retentionPolicy: {
          findUnique: jest.fn().mockResolvedValue({
            userId,
            horizonMonths: 6,
            intervalsDays: [7, 7],
          }),
          create: jest.fn(),
        },
        reviewSchedule: { createMany },
      };
      const service = serviceWith({});

      await service.generateForNewCard(tx as never, {
        id: taskCardId,
        userId,
        createdAt: new Date(Date.UTC(2025, 7, 15, 12, 0, 0)),
      });

      const rows = createMany.mock.calls[0][0].data as ReviewWrite[];
      expect(rows).toHaveLength(2);
      expect(rows.map((row) => row.intervalDays)).toEqual([7, 7]);
      expect(rows.map((row) => row.scheduledFor.toISOString())).toEqual([
        "2025-08-22T12:00:00.000Z",
        "2025-08-22T12:00:00.000Z",
      ]);
    });
  });

  describe("calendarForUser", () => {
    it("rejects a range that starts after it ends and does not query", async () => {
      const findMany = jest.fn();
      const service = serviceWith({ reviewSchedule: { findMany } });

      await expect(
        service.calendarForUser(userId, "2026-03-20", "2026-03-01", "UTC"),
      ).rejects.toThrow(new BadRequestException("from must be on or before to"));
      expect(findMany).not.toHaveBeenCalled();
    });

    it("rejects an unknown timezone and an impossible date before querying", async () => {
      const findMany = jest.fn();
      const service = serviceWith({ reviewSchedule: { findMany } });

      await expect(
        service.calendarForUser(userId, "2026-03-01", "2026-03-02", "Not/AZone"),
      ).rejects.toThrow(new BadRequestException("Invalid timezone: Not/AZone"));
      await expect(
        service.calendarForUser(userId, "2026-02-30", "2026-03-01", "UTC"),
      ).rejects.toThrow(
        new BadRequestException("from must be a valid YYYY-MM-DD date"),
      );
      expect(findMany).not.toHaveBeenCalled();
    });

    it("queries the Bangkok civil day and groups the review onto that day", async () => {
      const findMany = jest.fn().mockResolvedValue([
        {
          id: "review-1",
          taskCardId,
          userId,
          scheduledFor: new Date("2026-03-15T17:00:00.000Z"),
          status: "Pending",
          completedAt: null,
          intervalDays: 1,
          taskCard: { title: "Mitochondria" },
        },
      ]);
      const service = serviceWith({ reviewSchedule: { findMany } });

      const result = await service.calendarForUser(
        userId,
        "2026-03-16",
        "2026-03-16",
        "Asia/Bangkok",
      );

      expect(findMany).toHaveBeenCalledWith({
        where: {
          userId,
          scheduledFor: {
            gte: new Date("2026-03-15T17:00:00.000Z"),
            lt: new Date("2026-03-16T17:00:00.000Z"),
          },
        },
        include: { taskCard: { select: { title: true } } },
        orderBy: { scheduledFor: "asc" },
      });
      expect(result).toEqual({
        timezone: "Asia/Bangkok",
        days: [
          {
            date: "2026-03-16",
            reviews: [
              {
                id: "review-1",
                taskCardId,
                userId,
                scheduledFor: "2026-03-15T17:00:00.000Z",
                status: "Pending",
                completedAt: null,
                intervalDays: 1,
                taskCardTitle: "Mitochondria",
              },
            ],
          },
        ],
      });
    });
  });

  describe("dueForUser", () => {
    it("rejects an unknown timezone and does not query", async () => {
      const findMany = jest.fn();
      const service = serviceWith({ reviewSchedule: { findMany } });

      await expect(
        service.dueForUser(userId, "Not/AZone", "2026-03-16"),
      ).rejects.toThrow(new BadRequestException("Invalid timezone: Not/AZone"));
      expect(findMany).not.toHaveBeenCalled();
    });

    it("loads only pending reviews inside the requested civil day", async () => {
      const findMany = jest.fn().mockResolvedValue([]);
      const service = serviceWith({ reviewSchedule: { findMany } });

      const result = await service.dueForUser(
        userId,
        "Asia/Bangkok",
        "2026-03-16",
      );

      expect(findMany).toHaveBeenCalledWith({
        where: {
          userId,
          status: "Pending",
          scheduledFor: {
            gte: new Date("2026-03-15T17:00:00.000Z"),
            lt: new Date("2026-03-16T17:00:00.000Z"),
          },
        },
        include: { taskCard: { select: { title: true } } },
        orderBy: { scheduledFor: "asc" },
      });
      expect(result).toEqual({
        timezone: "Asia/Bangkok",
        on: "2026-03-16",
        reviews: [],
      });
    });
  });

  describe("listForTaskCard", () => {
    it("hides reviews when the card does not belong to the user", async () => {
      const findMany = jest.fn();
      const findFirst = jest.fn().mockResolvedValue(null);
      const service = serviceWith({
        taskCard: { findFirst },
        reviewSchedule: { findMany },
      });

      await expect(
        service.listForTaskCard(userId, taskCardId),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(findFirst).toHaveBeenCalledWith({
        where: { id: taskCardId, userId },
        select: { id: true },
      });
      expect(findMany).not.toHaveBeenCalled();
    });
  });

  describe("completeForUser", () => {
    const pending = {
      id: "review-1",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-03-16T00:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 7,
    };

    it("does not update a review the user does not own", async () => {
      const update = jest.fn();
      const findFirst = jest.fn().mockResolvedValue(null);
      const service = serviceWith({
        reviewSchedule: { findFirst, update },
      });

      await expect(
        service.completeForUser(userId, pending.id),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(findFirst).toHaveBeenCalledWith({
        where: { id: pending.id, userId },
      });
      expect(update).not.toHaveBeenCalled();
    });

    it("does not complete a review that is already completed", async () => {
      const update = jest.fn();
      const findFirst = jest.fn().mockResolvedValue({
        ...pending,
        status: "Completed",
        completedAt: new Date("2026-03-01T00:00:00.000Z"),
      });
      const service = serviceWith({
        reviewSchedule: { findFirst, update },
      });

      await expect(service.completeForUser(userId, pending.id)).rejects.toThrow(
        new ConflictException("review already completed"),
      );
      expect(update).not.toHaveBeenCalled();
    });

    it("marks a pending review completed at the current time", async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date("2026-04-01T12:00:00.000Z"));
      const update = jest.fn().mockImplementation(async ({ data }) => ({
        ...pending,
        ...data,
      }));
      const findFirst = jest.fn().mockResolvedValue(pending);
      const service = serviceWith({
        reviewSchedule: { findFirst, update },
      });

      try {
        const result = await service.completeForUser(userId, pending.id);
        expect(update).toHaveBeenCalledWith({
          where: { id: pending.id },
          data: {
            status: "Completed",
            completedAt: new Date("2026-04-01T12:00:00.000Z"),
          },
        });
        expect(result).toEqual({
          id: pending.id,
          taskCardId,
          userId,
          scheduledFor: "2026-03-16T00:00:00.000Z",
          status: "Completed",
          completedAt: "2026-04-01T12:00:00.000Z",
          intervalDays: 7,
        });
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
