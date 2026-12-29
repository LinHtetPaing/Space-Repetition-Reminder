import { ReviewsService } from "./reviews.service";

const userId = "user-1";
const taskCardId = "card-1";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("review windows for Jerusalem and Adelaide", () => {
  it("queries only pending reviews inside the 23 hour Jerusalem spring-forward day", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.dueForUser(
      userId,
      "Asia/Jerusalem",
      "2026-03-27",
    );

    expect(result).toEqual({
      timezone: "Asia/Jerusalem",
      on: "2026-03-27",
      reviews: [],
    });
    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-03-26T22:00:00.000Z"),
          lt: new Date("2026-03-27T21:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    const window = findMany.mock.calls[0][0].where.scheduledFor;
    expect(window.lt.getTime() - window.gte.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
  });

  it("places the first Jerusalem instant of the spring-forward day on that calendar day", async () => {
    const firstInstant = {
      id: "jerusalem-start",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-03-26T22:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Jerusalem card" },
    };
    const findMany = jest.fn().mockResolvedValue([firstInstant]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-03-27",
      "2026-03-27",
      "Asia/Jerusalem",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-03-26T22:00:00.000Z"),
          lt: new Date("2026-03-27T21:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-03-27"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "jerusalem-start",
    ]);
  });

  it("queries only pending reviews inside the 25 hour Adelaide fall-back day", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.dueForUser(
      userId,
      "Australia/Adelaide",
      "2026-04-05",
    );

    expect(result).toEqual({
      timezone: "Australia/Adelaide",
      on: "2026-04-05",
      reviews: [],
    });
    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-04-04T13:30:00.000Z"),
          lt: new Date("2026-04-05T14:30:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    const window = findMany.mock.calls[0][0].where.scheduledFor;
    expect(window.lt.getTime() - window.gte.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
  });

  it("keeps both repeated Adelaide 2:30 readings on the fall-back calendar day", async () => {
    const firstRepeated = {
      id: "adelaide-first",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-04-04T16:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Adelaide card" },
    };
    const secondRepeated = {
      id: "adelaide-second",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-04-04T17:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 3,
      taskCard: { title: "Adelaide card" },
    };
    const findMany = jest
      .fn()
      .mockResolvedValue([firstRepeated, secondRepeated]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-04-05",
      "2026-04-05",
      "Australia/Adelaide",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-04-04T13:30:00.000Z"),
          lt: new Date("2026-04-05T14:30:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-04-05"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "adelaide-first",
      "adelaide-second",
    ]);
  });
});
