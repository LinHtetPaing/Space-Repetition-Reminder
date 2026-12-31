import { ReviewsService } from "./reviews.service";

const userId = "user-1";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("review queries for Santiago, Azores, Nuuk, and Norfolk days", () => {
  it("asks only for pending reviews inside the Santiago April fall-back window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.dueForUser(
      userId,
      "America/Santiago",
      "2026-04-04",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-04-04T03:00:00.000Z"),
          lt: new Date("2026-04-05T04:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result).toEqual({
      timezone: "America/Santiago",
      on: "2026-04-04",
      reviews: [],
    });
  });

  it("places both Azores fall-back midnight readings on 25 October", async () => {
    const firstRepeated = {
      id: "azores-first",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-10-25T00:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Azores card" },
    };
    const secondRepeated = {
      id: "azores-second",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-10-25T01:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 3,
      taskCard: { title: "Azores card" },
    };
    const findMany = jest
      .fn()
      .mockResolvedValue([firstRepeated, secondRepeated]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-10-25",
      "2026-10-25",
      "Atlantic/Azores",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-10-25T00:00:00.000Z"),
          lt: new Date("2026-10-26T01:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-10-25"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "azores-first",
      "azores-second",
    ]);
  });

  it("asks only for pending reviews inside the Nuuk March spring-forward window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    await service.dueForUser(userId, "America/Nuuk", "2026-03-28");

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-03-28T02:00:00.000Z"),
          lt: new Date("2026-03-29T01:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });

  it("places both Nuuk fall-back 23:00 readings on 24 October", async () => {
    const firstRepeated = {
      id: "nuuk-first",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-10-25T00:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Nuuk card" },
    };
    const secondRepeated = {
      id: "nuuk-second",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-10-25T01:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 3,
      taskCard: { title: "Nuuk card" },
    };
    const findMany = jest
      .fn()
      .mockResolvedValue([firstRepeated, secondRepeated]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-10-24",
      "2026-10-24",
      "America/Nuuk",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-10-24T01:00:00.000Z"),
          lt: new Date("2026-10-25T02:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-10-24"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "nuuk-first",
      "nuuk-second",
    ]);
  });

  it("asks only for pending reviews inside the Norfolk April fall-back window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    await service.dueForUser(userId, "Pacific/Norfolk", "2026-04-05");

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-04-04T12:00:00.000Z"),
          lt: new Date("2026-04-05T13:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });

  it("asks only for pending reviews inside the Tehran half-hour civil day", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    await service.dueForUser(userId, "Asia/Tehran", "2026-01-15");

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-01-14T20:30:00.000Z"),
          lt: new Date("2026-01-15T20:30:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });
});
