import { BadRequestException } from "@nestjs/common";
import { ReviewsService } from "./reviews.service";

const userId = "user-1";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("review queries for year-end and impossible civil dates", () => {
  it("queries 31 December through the first instant of the next year", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.dueForUser(userId, "UTC", "2026-12-31");

    expect(result).toEqual({
      timezone: "UTC",
      on: "2026-12-31",
      reviews: [],
    });
    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-12-31T00:00:00.000Z"),
          lt: new Date("2027-01-01T00:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });

  it("queries only pending reviews inside the Kiritimati civil day", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    await service.dueForUser(userId, "Pacific/Kiritimati", "2026-01-15");

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-01-14T10:00:00.000Z"),
          lt: new Date("2026-01-15T10:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });

  it("rejects month 13 and month 00 before querying the calendar", async () => {
    const findMany = jest.fn();
    const service = serviceWith({ reviewSchedule: { findMany } });

    await expect(
      service.calendarForUser(userId, "2026-13-01", "2026-13-02", "UTC"),
    ).rejects.toThrow(
      new BadRequestException("from must be a valid YYYY-MM-DD date"),
    );
    await expect(
      service.calendarForUser(userId, "2026-03-01", "2026-00-31", "UTC"),
    ).rejects.toThrow(
      new BadRequestException("to must be a valid YYYY-MM-DD date"),
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it("rejects day 00 on the due query before looking up reviews", async () => {
    const findMany = jest.fn();
    const service = serviceWith({ reviewSchedule: { findMany } });

    await expect(
      service.dueForUser(userId, "UTC", "2026-01-00"),
    ).rejects.toThrow(
      new BadRequestException("on must be a valid YYYY-MM-DD date"),
    );
    expect(findMany).not.toHaveBeenCalled();
  });
});
