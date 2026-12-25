import "reflect-metadata";
import { BadRequestException, ValidationPipe } from "@nestjs/common";
import { CalendarQueryDto } from "./calendar-query.dto";
import { DueQueryDto } from "./due-query.dto";

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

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

describe("calendar and due query checks", () => {
  it("rejects a calendar query that omits from, to, or timezone", async () => {
    await expectRejected(
      pipe.transform(
        { to: "2026-03-31", timezone: "UTC" },
        { type: "query", metatype: CalendarQueryDto },
      ),
      "from must be YYYY-MM-DD",
    );
    await expectRejected(
      pipe.transform(
        { from: "2026-03-01", timezone: "UTC" },
        { type: "query", metatype: CalendarQueryDto },
      ),
      "to must be YYYY-MM-DD",
    );
    await expectRejected(
      pipe.transform(
        { from: "2026-03-01", to: "2026-03-31" },
        { type: "query", metatype: CalendarQueryDto },
      ),
      "timezone must be a string",
    );
  });

  it("rejects a due query that omits the time zone", async () => {
    await expectRejected(
      pipe.transform({}, { type: "query", metatype: DueQueryDto }),
      "timezone must be a string",
    );
  });
});
