import { EMPTY_DOC, createTaskCard, getTaskCard, listTaskCards, updateTaskCard } from "./task-cards";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

const description = {
  type: "doc" as const,
  content: [{ type: "paragraph", content: [{ type: "text", text: "Note" }] }],
};

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  };
}

describe("task card requests", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("starts a new card from an empty document the API accepts", () => {
    expect(EMPTY_DOC).toEqual({
      type: "doc",
      content: [{ type: "paragraph" }],
    });
  });

  it("lists cards with the session cookie and no request body", async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse({ taskCards: [] }));
    global.fetch = fetchMock as typeof fetch;

    await expect(listTaskCards()).resolves.toEqual({ taskCards: [] });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${apiUrl}/task-cards`);
    expect(init.method).toBeUndefined();
    expect(init.credentials).toBe("include");
    expect(init.body).toBeUndefined();
  });

  it("loads one card by its id", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({ taskCard: { id: "card-1" } }),
    );
    global.fetch = fetchMock as typeof fetch;

    await getTaskCard("card-1");

    expect(fetchMock.mock.calls[0][0]).toBe(`${apiUrl}/task-cards/card-1`);
    expect(fetchMock.mock.calls[0][1].credentials).toBe("include");
  });

  it("creates a card with the title and the document together", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({ taskCard: { id: "card-1" } }, 201),
    );
    global.fetch = fetchMock as typeof fetch;

    await createTaskCard("Spaced review", description);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${apiUrl}/task-cards`);
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect((init.headers as Headers).get("Content-Type")).toBe("application/json");
    expect(JSON.parse(init.body as string)).toEqual({
      title: "Spaced review",
      description,
    });
  });

  it("updates only the title when the description is left unchanged", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({ taskCard: { id: "card-1" } }),
    );
    global.fetch = fetchMock as typeof fetch;

    await updateTaskCard("card-1", { title: "Renamed" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${apiUrl}/task-cards/card-1`);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual({ title: "Renamed" });
  });

  it("updates only the document when the title is left unchanged", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({ taskCard: { id: "card-1" } }),
    );
    global.fetch = fetchMock as typeof fetch;

    await updateTaskCard("card-1", { description });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({
      description,
    });
  });
});
