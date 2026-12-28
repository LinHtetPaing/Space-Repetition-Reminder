import { ReviewsService } from "./reviews.service";

const userId = "user-1";
const taskCardId = "card-1";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("review windows for Eucla and Troll", () => {
  it("queries only pending reviews inside the Eucla civil day", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.dueForUser(
      userId,
      "Australia/Eucla",
      "2026-01-15",
    );

    expect(result).toEqual({
      timezone: "Australia/Eucla",
      on: "2026-01-15",
      reviews: [],
    });
    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-01-14T15:15:00.000Z"),
          lt: new Date("2026-01-15T15:15:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
  });

  it("places the first Troll instant of the 22 hour spring-forward day on that calendar day", async () => {
    const firstInstant = {
      id: "troll-start",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-03-29T00:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Troll card" },
    };
    const findMany = jest.fn().mockResolvedValue([firstInstant]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-03-29",
      "2026-03-29",
      "Antarctica/Troll",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-03-29T00:00:00.000Z"),
          lt: new Date("2026-03-29T22:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days).toHaveLength(1);
    expect(result.days[0]?.date).toBe("2026-03-29");
    expect(result.days[0]?.reviews[0]?.id).toBe("troll-start");
    expect(result.days[0]?.reviews[0]?.taskCardTitle).toBe("Troll card");
  });

  it("keeps both Troll repeated readings on the 26 hour fall-back calendar day", async () => {
    const firstRepeated = {
      id: "first-repeated",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-10-25T00:30:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Before the clock change" },
    };
    const secondRepeated = {
      id: "second-repeated",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-10-25T01:30:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "After the clock change" },
    };
    const findMany = jest
      .fn()
      .mockResolvedValue([firstRepeated, secondRepeated]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-10-25",
      "2026-10-25",
      "Antarctica/Troll",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-10-24T22:00:00.000Z"),
          lt: new Date("2026-10-26T00:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-10-25"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "first-repeated",
      "second-repeated",
    ]);
  });
});
