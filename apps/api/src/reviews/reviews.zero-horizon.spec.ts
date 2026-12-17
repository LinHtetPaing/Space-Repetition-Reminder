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

describe("review generation with a zero-month horizon", () => {
  it("stores a review on the creation instant when the interval is zero and drops the next day", async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      retentionPolicy: {
        findUnique: jest.fn().mockResolvedValue({
          userId,
          horizonMonths: 0,
          intervalsDays: [0, 1],
        }),
        create: jest.fn(),
      },
      reviewSchedule: { createMany },
    };

    const reviews = new ReviewsService({} as never);
    const createdAt = new Date("2026-01-31T23:30:00.250Z");
    await reviews.generateForNewCard(tx as never, {
      id: taskCardId,
      userId,
      createdAt,
    });

    expect(tx.retentionPolicy.create).not.toHaveBeenCalled();
    const rows = createMany.mock.calls[0][0].data as ReviewWrite[];
    expect(rows).toEqual([
      {
        taskCardId,
        userId,
        scheduledFor: createdAt,
        status: "Pending",
        completedAt: null,
        intervalDays: 0,
      },
    ]);
  });
});
