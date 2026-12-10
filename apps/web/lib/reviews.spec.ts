import type { ReviewSchedulePublic } from "@srr/shared-types";
import { completeReview, fetchCalendar, fetchDue, reviewsByDate } from "./reviews";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  };
}

describe("review requests", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("asks for today by sending the time zone and no date", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({
        timezone: "Asia/Bangkok",
        on: "2026-03-16",
        reviews: [],
      }),
    );
    global.fetch = fetchMock as typeof fetch;

    await expect(fetchDue("Asia/Bangkok")).resolves.toEqual({
      timezone: "Asia/Bangkok",
      on: "2026-03-16",
      reviews: [],
    });
    await fetchDue("Asia/Bangkok", "");

    const params = new URLSearchParams({ timezone: "Asia/Bangkok" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const call of fetchMock.mock.calls) {
      expect(call[0]).toBe(`${apiUrl}/reviews/due?${params}`);
      expect(String(call[0])).not.toContain("on=");
      expect(call[1]).toEqual(
        expect.objectContaining({ credentials: "include" }),
      );
    }
  });

  it("sends an explicit due date when the caller provides one", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({ timezone: "UTC", on: "2026-03-16", reviews: [] }),
    );
    global.fetch = fetchMock as typeof fetch;

    await fetchDue("UTC", "2026-03-16");

    const params = new URLSearchParams({
      timezone: "UTC",
      on: "2026-03-16",
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${apiUrl}/reviews/due?${params}`);
  });

  it("requests the calendar range with the viewer time zone", async () => {
    const day = {
      date: "2026-10-04",
      reviews: [],
    };
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({ timezone: "Australia/Lord_Howe", days: [day] }),
    );
    global.fetch = fetchMock as typeof fetch;

    await expect(
      fetchCalendar("2026-10-01", "2026-10-31", "Australia/Lord_Howe"),
    ).resolves.toEqual({
      timezone: "Australia/Lord_Howe",
      days: [day],
    });

    const params = new URLSearchParams({
      from: "2026-10-01",
      to: "2026-10-31",
      timezone: "Australia/Lord_Howe",
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${apiUrl}/reviews/calendar?${params}`,
    );
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("completes a review with the session cookie and no request body", async () => {
    const review = {
      id: "review-1",
      taskCardId: "card-1",
      userId: "user-1",
      scheduledFor: "2026-04-05T14:30:00.000Z",
      status: "Completed",
      completedAt: "2026-04-05T01:00:00.000Z",
      intervalDays: 1,
    };
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({ review }),
    );
    global.fetch = fetchMock as typeof fetch;

    await expect(completeReview("review-1")).resolves.toEqual({ review });

    const [, init] = fetchMock.mock.calls[0]!;
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${apiUrl}/reviews/review-1/complete`,
    );
    expect(init).toEqual(
      expect.objectContaining({
        method: "POST",
        credentials: "include",
      }),
    );
    expect(init?.body).toBeUndefined();
    expect(new Headers(init?.headers).has("Content-Type")).toBe(false);
  });
});

describe("reviewsByDate", () => {
  it("keeps each civil day and the review order inside that day", () => {
    const first = {
      id: "before-change",
      taskCardId: "card-1",
      userId: "user-1",
      scheduledFor: "2026-04-04T14:30:00.000Z",
      status: "Pending",
      completedAt: null,
      intervalDays: 1,
    } as ReviewSchedulePublic;
    const second = {
      id: "after-change",
      taskCardId: "card-1",
      userId: "user-1",
      scheduledFor: "2026-04-04T15:00:00.000Z",
      status: "Completed",
      completedAt: "2026-04-05T01:00:00.000Z",
      intervalDays: 1,
    } as ReviewSchedulePublic;

    const byDate = reviewsByDate([
      { date: "2026-04-06", reviews: [] },
      { date: "2026-04-05", reviews: [first, second] },
    ]);

    expect(byDate.get("2026-04-05")).toEqual([first, second]);
    expect(byDate.get("2026-04-06")).toEqual([]);
    expect(byDate.get("2026-04-04")).toBeUndefined();
  });
});
