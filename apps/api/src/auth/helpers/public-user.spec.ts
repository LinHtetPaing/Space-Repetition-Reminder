import { toPublicUser } from "./public-user";

describe("toPublicUser", () => {
  it("returns only the public profile fields and never copies a password hash", () => {
    const createdAt = new Date("2026-12-31T23:59:59.250Z");
    const user = toPublicUser({
      id: "user-1",
      email: "alex@example.com",
      createdAt,
      passwordHash: "argon2-hash-must-not-leave-the-server",
      updatedAt: new Date("2027-01-01T00:00:00.000Z"),
    } as {
      id: string;
      email: string;
      createdAt: Date;
      passwordHash: string;
      updatedAt: Date;
    });

    expect(user).toEqual({
      id: "user-1",
      email: "alex@example.com",
      createdAt: "2026-12-31T23:59:59.250Z",
    });
    expect(Object.keys(user).sort()).toEqual(["createdAt", "email", "id"]);
    expect(user).not.toHaveProperty("passwordHash");
    expect(user).not.toHaveProperty("updatedAt");
  });
});
