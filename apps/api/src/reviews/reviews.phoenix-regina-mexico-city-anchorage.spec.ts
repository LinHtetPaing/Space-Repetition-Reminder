import { ReviewsService } from "./reviews.service";

const userId = "user-1";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("review queries for Phoenix, Regina, Mexico City, Anchorage, and Halifax days", () => {
  it("asks only for pending reviews inside the Phoenix 8 March window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.dueForUser(
      userId,
      "America/Phoenix",
      "2026-03-08",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-03-08T07:00:00.000Z"),
          lt: new Date("2026-03-09T07:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result).toEqual({
      timezone: "America/Phoenix",
      on: "2026-03-08",
      reviews: [],
    });
  });

  it("keeps a 06:30 UTC review on Phoenix 8 March and places it on Denver 9 March", async () => {
    const latePhoenixReview = {
      id: "phoenix-late",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-03-09T06:30:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Phoenix card" },
    };
    const findMany = jest.fn().mockResolvedValue([latePhoenixReview]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const phoenix = await service.calendarForUser(
      userId,
      "2026-03-08",
      "2026-03-09",
      "America/Phoenix",
    );
    const denver = await service.calendarForUser(
      userId,
      "2026-03-08",
      "2026-03-09",
      "America/Denver",
    );

    expect(findMany).toHaveBeenNthCalledWith(1, {
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-03-08T07:00:00.000Z"),
          lt: new Date("2026-03-10T07:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(findMany).toHaveBeenNthCalledWith(2, {
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-03-08T07:00:00.000Z"),
          lt: new Date("2026-03-10T06:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(phoenix.days.map((day) => day.date)).toEqual(["2026-03-08"]);
    expect(denver.days.map((day) => day.date)).toEqual(["2026-03-09"]);
  });

  it("asks only for pending reviews inside the Regina and Mexico City 8 March windows", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    await service.dueForUser(userId, "America/Regina", "2026-03-08");
    await service.dueForUser(userId, "America/Mexico_City", "2026-03-08");

    expect(findMany).toHaveBeenNthCalledWith(1, {
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-03-08T06:00:00.000Z"),
          lt: new Date("2026-03-09T06:00:00.000Z"),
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
          gte: new Date("2026-03-08T06:00:00.000Z"),
          lt: new Date("2026-03-09T06:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });

  it("asks only for pending reviews inside the Anchorage March spring-forward window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    await service.dueForUser(userId, "America/Anchorage", "2026-03-08");

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-03-08T09:00:00.000Z"),
          lt: new Date("2026-03-09T08:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });

  it("places both Halifax fall-back 1:00 readings on 1 November", async () => {
    const firstRepeated = {
      id: "halifax-first",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-11-01T04:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Halifax card" },
    };
    const secondRepeated = {
      id: "halifax-second",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-11-01T05:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 3,
      taskCard: { title: "Halifax card" },
    };
    const findMany = jest
      .fn()
      .mockResolvedValue([firstRepeated, secondRepeated]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-11-01",
      "2026-11-01",
      "America/Halifax",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-11-01T03:00:00.000Z"),
          lt: new Date("2026-11-02T04:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-11-01"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "halifax-first",
      "halifax-second",
    ]);
  });
});
