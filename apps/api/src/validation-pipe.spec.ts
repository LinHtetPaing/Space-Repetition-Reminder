import "reflect-metadata";
import { BadRequestException } from "@nestjs/common";
import { RegisterDto } from "./auth/dto/register.dto";
import { LoginDto } from "./auth/dto/login.dto";
import { CreateTaskCardDto } from "./task-cards/dto/create-task-card.dto";
import { UpdateTaskCardDto } from "./task-cards/dto/update-task-card.dto";
import { DueQueryDto } from "./reviews/dto/due-query.dto";
import { CalendarQueryDto } from "./reviews/dto/calendar-query.dto";
import { createValidationPipe } from "./validation-pipe";

const pipe = createValidationPipe();

const description = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

function checkBody(metatype: new () => object, value: object) {
  return pipe.transform(value, { type: "body", metatype });
}

function checkQuery(metatype: new () => object, value: object) {
  return pipe.transform(value, { type: "query", metatype });
}

async function expectRejected(
  pending: Promise<unknown>,
  messagePart: string,
): Promise<void> {
  try {
    await pending;
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    const body = (error as BadRequestException).getResponse() as {
      message: string | string[];
    };
    const text = Array.isArray(body.message)
      ? body.message.join(" ")
      : body.message;
    expect(text).toContain(messagePart);
    return;
  }
  throw new Error(`expected rejection containing "${messagePart}"`);
}

describe("request body checks", () => {
  describe("register", () => {
    const valid = {
      email: "alex@example.com",
      password: "password",
      confirmPassword: "password",
    };

    it("accepts an email and a password of eight characters", async () => {
      const result = await checkBody(RegisterDto, valid);

      expect(result).toEqual(valid);
    });

    it("rejects a password shorter than eight characters", async () => {
      await expectRejected(
        checkBody(RegisterDto, { ...valid, password: "passwor" }),
        "password must be longer than or equal to 8 characters",
      );
    });

    it("rejects a short confirmation when the password is long enough", async () => {
      await expectRejected(
        checkBody(RegisterDto, { ...valid, confirmPassword: "passwor" }),
        "confirmPassword must be longer than or equal to 8 characters",
      );
    });

    it("rejects an address that is not an email", async () => {
      await expectRejected(
        checkBody(RegisterDto, { ...valid, email: "not-an-email" }),
        "email must be an email",
      );
    });

    it("rejects a user id sent with the registration", async () => {
      await expectRejected(
        checkBody(RegisterDto, { ...valid, userId: "someone-else" }),
        "property userId should not exist",
      );
    });
  });

  describe("login", () => {
    it("rejects a password shorter than eight characters", async () => {
      await expectRejected(
        checkBody(LoginDto, {
          email: "alex@example.com",
          password: "passwor",
        }),
        "password must be longer than or equal to 8 characters",
      );
    });

    it("rejects a role sent with the login", async () => {
      await expectRejected(
        checkBody(LoginDto, {
          email: "alex@example.com",
          password: "password",
          role: "admin",
        }),
        "property role should not exist",
      );
    });
  });

  describe("task card create", () => {
    it("accepts a title and a document object", async () => {
      const result = await checkBody(CreateTaskCardDto, {
        title: "Mitochondria",
        description,
      });

      expect(result).toEqual({ title: "Mitochondria", description });
    });

    it("rejects a description that is text or a list", async () => {
      await expectRejected(
        checkBody(CreateTaskCardDto, {
          title: "Mitochondria",
          description: "<p>html</p>",
        }),
        "description must be an object",
      );
      await expectRejected(
        checkBody(CreateTaskCardDto, {
          title: "Mitochondria",
          description: [{ type: "doc" }],
        }),
        "description must be an object",
      );
    });

    it("rejects a user id sent with a new card", async () => {
      await expectRejected(
        checkBody(CreateTaskCardDto, {
          title: "Mitochondria",
          description,
          userId: "someone-else",
        }),
        "property userId should not exist",
      );
    });
  });

  describe("task card update", () => {
    it("accepts a title change without a description", async () => {
      const result = await checkBody(UpdateTaskCardDto, {
        title: "Cell respiration",
      });

      expect(result).toEqual({ title: "Cell respiration" });
    });

    it("rejects a user id sent with an update", async () => {
      await expectRejected(
        checkBody(UpdateTaskCardDto, {
          title: "Cell respiration",
          userId: "someone-else",
        }),
        "property userId should not exist",
      );
    });
  });

  describe("due query", () => {
    it("accepts a time zone when the date is omitted", async () => {
      const result = await checkQuery(DueQueryDto, { timezone: "Asia/Bangkok" });

      expect(result).toEqual({ timezone: "Asia/Bangkok" });
    });

    it("rejects a due date that is not year-month-day", async () => {
      await expectRejected(
        checkQuery(DueQueryDto, {
          timezone: "Asia/Bangkok",
          on: "2026-3-16",
        }),
        "on must be YYYY-MM-DD",
      );
    });

    it("rejects a user id sent with the due query", async () => {
      await expectRejected(
        checkQuery(DueQueryDto, {
          timezone: "UTC",
          userId: "someone-else",
        }),
        "property userId should not exist",
      );
    });
  });

  describe("calendar query", () => {
    it("accepts a year-month-day range and a time zone", async () => {
      const query = {
        from: "2026-03-01",
        to: "2026-03-31",
        timezone: "Asia/Bangkok",
      };

      await expect(checkQuery(CalendarQueryDto, query)).resolves.toEqual(query);
    });

    it("rejects a calendar date that uses slashes", async () => {
      await expectRejected(
        checkQuery(CalendarQueryDto, {
          from: "2026/03/01",
          to: "2026-03-31",
          timezone: "UTC",
        }),
        "from must be YYYY-MM-DD",
      );
    });

    it("rejects a user id sent with the calendar query", async () => {
      await expectRejected(
        checkQuery(CalendarQueryDto, {
          from: "2026-03-01",
          to: "2026-03-31",
          timezone: "UTC",
          userId: "someone-else",
        }),
        "property userId should not exist",
      );
    });
  });
});
