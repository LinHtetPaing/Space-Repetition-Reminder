import { BadRequestException } from "@nestjs/common";
import { ReviewsService } from "./reviews.service";

const userId = "user-1";
const taskCardId = "card-1";
const lordHowe = "Australia/Lord_Howe";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("review days in a 30-minute daylight-saving zone", () => {
  it("queries the 23.5 hour Lord Howe spring-forward day and only pending reviews", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.dueForUser(userId, lordHowe, "2026-10-04");

    expect(result).toEqual({
      timezone: lordHowe,
      on: "2026-10-04",
      reviews: [],
    });
    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-10-03T13:30:00.000Z"),
          lt: new Date("2026-10-04T13:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    const window = findMany.mock.calls[0][0].where.scheduledFor;
    expect(window.lt.getTime() - window.gte.getTime()).toBe(
      23.5 * 60 * 60 * 1000,
    );
  });

  it("keeps both Lord Howe 1:30 reviews on the 24.5 hour fall-back day", async () => {
    const beforeChange = {
      id: "before-change",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-04-04T14:30:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Before the clock change" },
    };
    const afterChange = {
      id: "after-change",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-04-04T15:00:00.000Z"),
      status: "Completed" as const,
      completedAt: new Date("2026-04-05T01:00:00.000Z"),
      intervalDays: 1,
      taskCard: { title: "After the clock change" },
    };
    const findMany = jest.fn().mockResolvedValue([beforeChange, afterChange]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-04-05",
      "2026-04-05",
      lordHowe,
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-04-04T13:00:00.000Z"),
          lt: new Date("2026-04-05T13:30:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    const window = findMany.mock.calls[0][0].where.scheduledFor;
    expect(window.lt.getTime() - window.gte.getTime()).toBe(
      24.5 * 60 * 60 * 1000,
    );
    expect(result.days.map((day) => day.date)).toEqual(["2026-04-05"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "before-change",
      "after-change",
    ]);
    expect(result.days[0]?.reviews.map((review) => review.status)).toEqual([
      "Pending",
      "Completed",
    ]);
  });

  it("rejects an empty due date instead of treating it as today", async () => {
    const findMany = jest.fn();
    const service = serviceWith({ reviewSchedule: { findMany } });

    await expect(service.dueForUser(userId, "UTC", "")).rejects.toThrow(
      new BadRequestException("on must be a valid YYYY-MM-DD date"),
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it("rejects an impossible calendar end date before querying", async () => {
    const findMany = jest.fn();
    const service = serviceWith({ reviewSchedule: { findMany } });

    await expect(
      service.calendarForUser(userId, "2026-02-01", "2026-02-30", "UTC"),
    ).rejects.toThrow(
      new BadRequestException("to must be a valid YYYY-MM-DD date"),
    );
    expect(findMany).not.toHaveBeenCalled();
  });
});
