import { ReviewsService } from "./reviews.service";

const userId = "user-1";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("review queries for Chicago, Denver, Los Angeles, and Paris days", () => {
  it("asks only for pending reviews inside the Chicago March spring-forward window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.dueForUser(
      userId,
      "America/Chicago",
      "2026-03-08",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-03-08T06:00:00.000Z"),
          lt: new Date("2026-03-09T05:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result).toEqual({
      timezone: "America/Chicago",
      on: "2026-03-08",
      reviews: [],
    });
  });

  it("places both Chicago fall-back 1:00 readings on 1 November", async () => {
    const firstRepeated = {
      id: "chicago-first",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-11-01T06:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Chicago card" },
    };
    const secondRepeated = {
      id: "chicago-second",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-11-01T07:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 3,
      taskCard: { title: "Chicago card" },
    };
    const findMany = jest
      .fn()
      .mockResolvedValue([firstRepeated, secondRepeated]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-11-01",
      "2026-11-01",
      "America/Chicago",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-11-01T05:00:00.000Z"),
          lt: new Date("2026-11-02T06:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-11-01"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "chicago-first",
      "chicago-second",
    ]);
  });

  it("asks only for pending reviews inside the Denver November fall-back window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    await service.dueForUser(userId, "America/Denver", "2026-11-01");

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-11-01T06:00:00.000Z"),
          lt: new Date("2026-11-02T07:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });

  it("places both Los Angeles fall-back 1:00 readings on 1 November", async () => {
    const firstRepeated = {
      id: "los-angeles-first",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-11-01T08:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Los Angeles card" },
    };
    const secondRepeated = {
      id: "los-angeles-second",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-11-01T09:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 3,
      taskCard: { title: "Los Angeles card" },
    };
    const findMany = jest
      .fn()
      .mockResolvedValue([firstRepeated, secondRepeated]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-11-01",
      "2026-11-01",
      "America/Los_Angeles",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-11-01T07:00:00.000Z"),
          lt: new Date("2026-11-02T08:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-11-01"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "los-angeles-first",
      "los-angeles-second",
    ]);
  });

  it("asks only for pending reviews inside the Paris March spring-forward window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    await service.dueForUser(userId, "Europe/Paris", "2026-03-29");

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-03-28T23:00:00.000Z"),
          lt: new Date("2026-03-29T22:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });

  it("asks only for pending reviews inside the Los Angeles March spring-forward window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    await service.dueForUser(userId, "America/Los_Angeles", "2026-03-08");

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-03-08T08:00:00.000Z"),
          lt: new Date("2026-03-09T07:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });
});
