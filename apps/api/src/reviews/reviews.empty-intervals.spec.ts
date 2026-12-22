import { ReviewsService } from "./reviews.service";

describe("review generation with an empty interval list", () => {
  it("creates no reviews and does not write a schedule", async () => {
    const createMany = jest.fn();
    const tx = {
      retentionPolicy: {
        findUnique: jest.fn().mockResolvedValue({
          userId: "user-1",
          horizonMonths: 6,
          intervalsDays: [],
        }),
        create: jest.fn(),
      },
      reviewSchedule: { createMany },
    };

    const reviews = new ReviewsService({} as never);
    await reviews.generateForNewCard(tx as never, {
      id: "card-1",
      userId: "user-1",
      createdAt: new Date("2026-03-01T12:00:00.000Z"),
    });

    expect(tx.retentionPolicy.create).not.toHaveBeenCalled();
    expect(createMany).not.toHaveBeenCalled();
  });
});
