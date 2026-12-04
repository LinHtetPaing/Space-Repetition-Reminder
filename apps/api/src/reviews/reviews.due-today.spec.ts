import { BadRequestException } from "@nestjs/common";
import { ReviewsService } from "./reviews.service";

const userId = "user-1";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("due reviews when the client omits a date", () => {
  it("uses the current civil day in the requested time zone", async () => {
    // 17:00 UTC is still 15 March in UTC and already 16 March in Bangkok.
    // The reminders page sends the time zone and no date.
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-15T17:00:00.000Z"));
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    try {
      const bangkok = await service.dueForUser(userId, "Asia/Bangkok");
      const utc = await service.dueForUser(userId, "UTC");

      expect(bangkok).toEqual({
        timezone: "Asia/Bangkok",
        on: "2026-03-16",
        reviews: [],
      });
      expect(utc).toEqual({
        timezone: "UTC",
        on: "2026-03-15",
        reviews: [],
      });
      expect(findMany).toHaveBeenNthCalledWith(1, {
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
      expect(findMany).toHaveBeenNthCalledWith(2, {
        where: {
          userId,
          status: "Pending",
          scheduledFor: {
            gte: new Date("2026-03-15T00:00:00.000Z"),
            lt: new Date("2026-03-16T00:00:00.000Z"),
          },
        },
        include: { taskCard: { select: { title: true } } },
        orderBy: { scheduledFor: "asc" },
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it("rejects an impossible due date before querying", async () => {
    const findMany = jest.fn();
    const service = serviceWith({ reviewSchedule: { findMany } });

    await expect(
      service.dueForUser(userId, "Asia/Bangkok", "2026-02-30"),
    ).rejects.toThrow(
      new BadRequestException("on must be a valid YYYY-MM-DD date"),
    );
    expect(findMany).not.toHaveBeenCalled();
  });
});
