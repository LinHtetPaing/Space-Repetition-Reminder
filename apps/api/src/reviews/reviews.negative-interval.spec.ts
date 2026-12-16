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

describe("review generation with a negative interval", () => {
  it("stores the day-before review first and labels it with that negative interval", async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 2 });
    const tx = {
      retentionPolicy: {
        findUnique: jest.fn().mockResolvedValue({
          userId,
          horizonMonths: 6,
          intervalsDays: [1, -1],
        }),
        create: jest.fn(),
      },
      reviewSchedule: { createMany },
    };

    const reviews = new ReviewsService({} as never);
    await reviews.generateForNewCard(tx as never, {
      id: taskCardId,
      userId,
      createdAt: new Date("2026-03-15T12:00:00.250Z"),
    });

    expect(tx.retentionPolicy.create).not.toHaveBeenCalled();
    const rows = createMany.mock.calls[0][0].data as ReviewWrite[];
    expect(rows).toEqual([
      {
        taskCardId,
        userId,
        scheduledFor: new Date("2026-03-14T12:00:00.250Z"),
        status: "Pending",
        completedAt: null,
        intervalDays: -1,
      },
      {
        taskCardId,
        userId,
        scheduledFor: new Date("2026-03-16T12:00:00.250Z"),
        status: "Pending",
        completedAt: null,
        intervalDays: 1,
      },
    ]);
  });
});
