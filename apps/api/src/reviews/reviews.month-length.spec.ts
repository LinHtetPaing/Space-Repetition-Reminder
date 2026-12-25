import { BadRequestException } from "@nestjs/common";
import { ReviewsService } from "./reviews.service";

describe("review queries for impossible month lengths", () => {
  const findMany = jest.fn();
  const service = new ReviewsService({
    reviewSchedule: { findMany },
  } as never);

  beforeEach(() => {
    findMany.mockReset();
  });

  it("rejects 31 April and 29 February 2100 on the calendar before querying", async () => {
    await expect(
      service.calendarForUser("user-1", "2026-04-01", "2026-04-31", "UTC"),
    ).rejects.toEqual(
      new BadRequestException("to must be a valid YYYY-MM-DD date"),
    );
    await expect(
      service.calendarForUser("user-1", "2100-02-29", "2100-02-29", "UTC"),
    ).rejects.toEqual(
      new BadRequestException("from must be a valid YYYY-MM-DD date"),
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it("rejects 31 June on the due query before looking up reviews", async () => {
    await expect(
      service.dueForUser("user-1", "UTC", "2026-06-31"),
    ).rejects.toEqual(
      new BadRequestException("on must be a valid YYYY-MM-DD date"),
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it("queries the Honolulu civil day from 10:00 UTC to the next 10:00 UTC", async () => {
    findMany.mockResolvedValue([]);

    const result = await service.dueForUser(
      "user-1",
      "Pacific/Honolulu",
      "2026-01-15",
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        status: "Pending",
        scheduledFor: {
          gte: new Date("2026-01-15T10:00:00.000Z"),
          lt: new Date("2026-01-16T10:00:00.000Z"),
        },
      },
      include: { taskCard: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
    });
    expect(result).toEqual({
      timezone: "Pacific/Honolulu",
      on: "2026-01-15",
      reviews: [],
    });
  });
});
