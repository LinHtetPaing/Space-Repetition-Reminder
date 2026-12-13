import { ReviewsController } from "./reviews.controller";
import { ReviewsRootController } from "./reviews-root.controller";

const review = {
  id: "review-1",
  taskCardId: "card-1",
  userId: "user-1",
  scheduledFor: "2026-03-16T00:00:00.000Z",
  status: "Pending",
  completedAt: null,
  intervalDays: 1,
};

describe("review HTTP handlers", () => {
  const reviews = {
    listForTaskCard: jest.fn().mockResolvedValue([review]),
    calendarForUser: jest.fn().mockResolvedValue({
      timezone: "Asia/Bangkok",
      days: [],
    }),
    dueForUser: jest.fn().mockResolvedValue({
      timezone: "Asia/Bangkok",
      on: "2026-03-16",
      reviews: [review],
    }),
    completeForUser: jest.fn().mockResolvedValue({
      ...review,
      status: "Completed",
      completedAt: "2026-03-16T15:04:05.000Z",
    }),
  };
  const cardController = new ReviewsController(reviews as never);
  const rootController = new ReviewsRootController(reviews as never);
  const request = { userId: "user-1" } as never;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("lists a card's reviews for the signed-in user and the route id", async () => {
    await expect(cardController.listForCard(request, "card-1")).resolves.toEqual(
      { reviews: [review] },
    );
    expect(reviews.listForTaskCard).toHaveBeenCalledWith("user-1", "card-1");
  });

  it("loads the calendar for the signed-in user and ignores a user id in the query", async () => {
    await rootController.calendar(request, {
      from: "2026-03-01",
      to: "2026-03-31",
      timezone: "Asia/Bangkok",
      userId: "someone-else",
    } as never);

    expect(reviews.calendarForUser).toHaveBeenCalledWith(
      "user-1",
      "2026-03-01",
      "2026-03-31",
      "Asia/Bangkok",
    );
  });

  it("loads the due queue for the signed-in user, including when no date is sent", async () => {
    await rootController.due(request, {
      timezone: "Asia/Bangkok",
      userId: "someone-else",
    } as never);

    expect(reviews.dueForUser).toHaveBeenCalledWith(
      "user-1",
      "Asia/Bangkok",
      undefined,
    );
  });

  it("completes a review for the signed-in user and the route id", async () => {
    const completed = {
      ...review,
      status: "Completed",
      completedAt: "2026-03-16T15:04:05.000Z",
    };
    reviews.completeForUser.mockResolvedValue(completed);

    await expect(
      rootController.complete(request, "review-1"),
    ).resolves.toEqual({ review: completed });
    expect(reviews.completeForUser).toHaveBeenCalledWith("user-1", "review-1");
  });
});
