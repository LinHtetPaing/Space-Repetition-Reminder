import { ReviewsService } from "./reviews.service";

const userId = "user-1";
const taskCardId = "card-1";

function serviceWith(prisma: object): ReviewsService {
  return new ReviewsService(prisma as never);
}

describe("listing reviews for a task card", () => {
  it("returns the owner's reviews in scheduled order and leaves out the card title", async () => {
    const pending = {
      id: "review-early",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-03-16T00:00:00.250Z"),
      status: "Pending" as const,
      completedAt: null,
      intervalDays: 1,
    };
    const completed = {
      id: "review-later",
      taskCardId,
      userId,
      scheduledFor: new Date("2026-03-18T00:00:00.000Z"),
      status: "Completed" as const,
      completedAt: new Date("2026-03-18T15:04:05.250Z"),
      intervalDays: 3,
    };
    const findMany = jest.fn().mockResolvedValue([pending, completed]);
    const findFirst = jest.fn().mockResolvedValue({ id: taskCardId });
    const service = serviceWith({
      taskCard: { findFirst },
      reviewSchedule: { findMany },
    });

    const reviews = await service.listForTaskCard(userId, taskCardId);

    expect(findFirst).toHaveBeenCalledWith({
      where: { id: taskCardId, userId },
      select: { id: true },
    });
    expect(findMany).toHaveBeenCalledWith({
      where: { taskCardId, userId },
      orderBy: { scheduledFor: "asc" },
    });
    expect(reviews).toEqual([
      {
        id: "review-early",
        taskCardId,
        userId,
        scheduledFor: "2026-03-16T00:00:00.250Z",
        status: "Pending",
        completedAt: null,
        intervalDays: 1,
      },
      {
        id: "review-later",
        taskCardId,
        userId,
        scheduledFor: "2026-03-18T00:00:00.000Z",
        status: "Completed",
        completedAt: "2026-03-18T15:04:05.250Z",
        intervalDays: 3,
      },
    ]);
    expect(reviews.every((review) => !("taskCardTitle" in review))).toBe(true);
  });

  it("returns an empty schedule when the card exists and has no reviews", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const findFirst = jest.fn().mockResolvedValue({ id: taskCardId });
    const service = serviceWith({
      taskCard: { findFirst },
      reviewSchedule: { findMany },
    });

    await expect(service.listForTaskCard(userId, taskCardId)).resolves.toEqual(
      [],
    );
    expect(findMany).toHaveBeenCalledWith({
      where: { taskCardId, userId },
      orderBy: { scheduledFor: "asc" },
    });
  });
});
