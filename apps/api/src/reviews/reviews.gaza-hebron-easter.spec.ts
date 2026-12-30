import { ReviewsService } from "./reviews.service";

const userId = "user-1";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("review queries for Gaza, Hebron, and Easter Island days", () => {
  it("asks only for pending reviews inside the Gaza spring-forward window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.dueForUser(
      userId,
      "Asia/Gaza",
      "2026-03-28",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-03-27T22:00:00.000Z"),
          lt: new Date("2026-03-28T21:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result).toEqual({
      timezone: "Asia/Gaza",
      on: "2026-03-28",
      reviews: [],
    });
  });

  it("places both Hebron fall-back 1:30 readings on 24 October", async () => {
    const firstRepeated = {
      id: "hebron-first",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-10-23T22:30:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Hebron card" },
    };
    const secondRepeated = {
      id: "hebron-second",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-10-23T23:30:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 3,
      taskCard: { title: "Hebron card" },
    };
    const findMany = jest
      .fn()
      .mockResolvedValue([firstRepeated, secondRepeated]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-10-24",
      "2026-10-24",
      "Asia/Hebron",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-10-23T21:00:00.000Z"),
          lt: new Date("2026-10-24T22:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-10-24"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "hebron-first",
      "hebron-second",
    ]);
  });

  it("asks only for pending reviews inside the Easter Island spring-forward window", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    await service.dueForUser(userId, "Pacific/Easter", "2026-09-05");

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-09-05T06:00:00.000Z"),
          lt: new Date("2026-09-06T05:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });

  it("places both Easter Island fall-back 21:00 readings on 4 April", async () => {
    const firstRepeated = {
      id: "easter-first",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-04-05T02:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Easter card" },
    };
    const secondRepeated = {
      id: "easter-second",
      taskCardId: "card-1",
      userId,
      scheduledFor: new Date("2026-04-05T03:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 3,
      taskCard: { title: "Easter card" },
    };
    const findMany = jest
      .fn()
      .mockResolvedValue([firstRepeated, secondRepeated]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-04-04",
      "2026-04-04",
      "Pacific/Easter",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-04-04T05:00:00.000Z"),
          lt: new Date("2026-04-05T06:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-04-04"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "easter-first",
      "easter-second",
    ]);
  });
});
