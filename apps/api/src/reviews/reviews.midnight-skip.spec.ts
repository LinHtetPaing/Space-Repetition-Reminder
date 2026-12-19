import { ReviewsService } from "./reviews.service";

const userId = "user-1";
const taskCardId = "card-1";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("review days that skip local midnight", () => {
  it("queries only pending reviews inside the 23 hour Beirut spring-forward day", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.dueForUser(
      userId,
      "Asia/Beirut",
      "2026-03-29",
    );

    expect(result).toEqual({
      timezone: "Asia/Beirut",
      on: "2026-03-29",
      reviews: [],
    });
    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-03-28T22:00:00.000Z"),
          lt: new Date("2026-03-29T21:00:00.000Z"),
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

  it("places the first Cairo instant of the spring-forward day on that calendar day", async () => {
    const firstInstant = {
      id: "first-instant",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-04-23T22:00:00.000Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
      taskCard: { title: "Starts at 01:00" },
    };
    const findMany = jest.fn().mockResolvedValue([firstInstant]);
    const service = serviceWith({ reviewSchedule: { findMany } });

    const result = await service.calendarForUser(
      userId,
      "2026-04-24",
      "2026-04-24",
      "Africa/Cairo",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId,
        scheduledFor: {
          gte: new Date("2026-04-23T22:00:00.000Z"),
          lt: new Date("2026-04-24T21:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result.days.map((day) => day.date)).toEqual(["2026-04-24"]);
    expect(result.days[0]?.reviews.map((review) => review.id)).toEqual([
      "first-instant",
    ]);
  });
});
