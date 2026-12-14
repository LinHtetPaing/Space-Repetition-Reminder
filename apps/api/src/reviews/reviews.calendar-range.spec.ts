import { BadRequestException } from "@nestjs/common";
import { ReviewsService } from "./reviews.service";

describe("calendar range checks", () => {
  it("rejects an impossible end date before querying", async () => {
    const findMany = jest.fn();
    const service = new ReviewsService({
      reviewSchedule: { findMany },
    } as never);

    await expect(
      service.calendarForUser("user-1", "2026-03-01", "2026-02-30", "UTC"),
    ).rejects.toThrow(
      new BadRequestException("to must be a valid YYYY-MM-DD date"),
    );
    expect(findMany).not.toHaveBeenCalled();
  });
});
