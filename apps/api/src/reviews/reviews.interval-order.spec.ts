import { ReviewsService } from "./reviews.service";

const userId = "user-1";
const taskCardId = "card-1";

type ReviewWrite = {
  taskCardId: string;
  userId: string;
  scheduledFor: Date;
  status: "Pending";
  completedAt: null;
  intervalDays: number;
};

function service(): ReviewsService {
  return new ReviewsService({} as never);
}

describe("ReviewsService review interval labels", () => {
  it("labels each review with the interval that produced that time when the stored list is not in date order", async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 3 });
    const tx = {
      retentionPolicy: {
        findUnique: jest.fn().mockResolvedValue({
          userId,
          horizonMonths: 6,
          intervalsDays: [14, 1, 7],
        }),
        create: jest.fn(),
      },
      reviewSchedule: { createMany },
    };

    await service().generateForNewCard(tx as never, {
      id: taskCardId,
      userId,
      createdAt: new Date("2025-08-15T12:00:00.250Z"),
    });

    expect(tx.retentionPolicy.create).not.toHaveBeenCalled();
    const rows = createMany.mock.calls[0][0].data as ReviewWrite[];
    expect(rows).toEqual([
      {
        taskCardId,
        userId,
        scheduledFor: new Date("2025-08-16T12:00:00.250Z"),
        status: "Pending",
        completedAt: null,
        intervalDays: 1,
      },
      {
        taskCardId,
        userId,
        scheduledFor: new Date("2025-08-22T12:00:00.250Z"),
        status: "Pending",
        completedAt: null,
        intervalDays: 7,
      },
      {
        taskCardId,
        userId,
        scheduledFor: new Date("2025-08-29T12:00:00.250Z"),
        status: "Pending",
        completedAt: null,
        intervalDays: 14,
      },
    ]);
  });

  it("keeps those labels after a later interval falls past the one-month horizon", async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 2 });
    const tx = {
      retentionPolicy: {
        findUnique: jest.fn().mockResolvedValue({
          userId,
          horizonMonths: 1,
          intervalsDays: [40, 1, 31],
        }),
        create: jest.fn(),
      },
      reviewSchedule: { createMany },
    };

    await service().generateForNewCard(tx as never, {
      id: taskCardId,
      userId,
      createdAt: new Date("2025-12-31T08:00:00.000Z"),
    });

    const rows = createMany.mock.calls[0][0].data as ReviewWrite[];
    expect(rows).toEqual([
      {
        taskCardId,
        userId,
        scheduledFor: new Date("2026-01-01T08:00:00.000Z"),
        status: "Pending",
        completedAt: null,
        intervalDays: 1,
      },
      {
        taskCardId,
        userId,
        scheduledFor: new Date("2026-01-31T08:00:00.000Z"),
        status: "Pending",
        completedAt: null,
        intervalDays: 31,
      },
    ]);
  });
});
