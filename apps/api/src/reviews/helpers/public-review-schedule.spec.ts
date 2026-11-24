import { toPublicReviewSchedule } from "./public-review-schedule";

const row = {
  id: "review-1",
  taskCardId: "card-1",
  userId: "user-1",
  scheduledFor: new Date("2026-03-08T05:00:00.000Z"),
  status: "Pending" as const,
  completedAt: null,
  intervalDays: 7,
};

describe("toPublicReviewSchedule", () => {
  it("omits the card title unless the card was joined", () => {
    const withoutCard = toPublicReviewSchedule(row);
    expect(withoutCard.taskCardTitle).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(withoutCard, "taskCardTitle")).toBe(
      false,
    );

    const joined = toPublicReviewSchedule({
      ...row,
      taskCard: { title: "Mitochondria" },
    });
    expect(joined.taskCardTitle).toBe("Mitochondria");

    const emptyJoin = toPublicReviewSchedule({
      ...row,
      taskCard: null,
    });
    expect(
      Object.prototype.hasOwnProperty.call(emptyJoin, "taskCardTitle"),
    ).toBe(false);
  });
});
