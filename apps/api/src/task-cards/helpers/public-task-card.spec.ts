import { toPublicTaskCard } from "./public-task-card";

const description = {
  type: "doc" as const,
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: "Adenosine triphosphate" }],
    },
  ],
};

describe("toPublicTaskCard", () => {
  it("returns only the public fields and keeps fractional timestamps", () => {
    const row = {
      id: "card-1",
      userId: "user-1",
      title: "Mitochondria",
      description,
      createdAt: new Date("2026-12-31T23:59:59.250Z"),
      updatedAt: new Date("2027-01-01T00:00:00.500Z"),
      internalNote: "do not send this to the client",
    };
    const card = toPublicTaskCard(row);

    expect(card).toEqual({
      id: "card-1",
      userId: "user-1",
      title: "Mitochondria",
      description,
      createdAt: "2026-12-31T23:59:59.250Z",
      updatedAt: "2027-01-01T00:00:00.500Z",
    });
    expect(Object.keys(card).sort()).toEqual([
      "createdAt",
      "description",
      "id",
      "title",
      "updatedAt",
      "userId",
    ]);
  });
});
