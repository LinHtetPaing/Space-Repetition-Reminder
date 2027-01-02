import {
  civilDateRangeToUtcBounds,
  groupByCivilDate,
  startOfCivilDateUtc,
  toCivilDate,
} from "./civil-date";

describe("civil-date helpers for Phoenix, Regina, Mexico City, Anchorage, and Halifax", () => {
  it("keeps Phoenix on a 24 hour day when Denver springs forward on 8 March", () => {
    const phoenix = civilDateRangeToUtcBounds(
      "2026-03-08",
      "2026-03-08",
      "America/Phoenix",
    );
    const denver = civilDateRangeToUtcBounds(
      "2026-03-08",
      "2026-03-08",
      "America/Denver",
    );
    const stillPhoenix8March = new Date("2026-03-09T06:30:00.000Z");

    expect(
      startOfCivilDateUtc("2026-03-08", "America/Phoenix").toISOString(),
    ).toBe("2026-03-08T07:00:00.000Z");
    expect(phoenix.startUtc.toISOString()).toBe("2026-03-08T07:00:00.000Z");
    expect(phoenix.endUtcExclusive.toISOString()).toBe(
      "2026-03-09T07:00:00.000Z",
    );
    expect(phoenix.endUtcExclusive.getTime() - phoenix.startUtc.getTime()).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(denver.endUtcExclusive.toISOString()).toBe(
      "2026-03-09T06:00:00.000Z",
    );
    expect(toCivilDate(phoenix.startUtc, "America/Phoenix")).toBe("2026-03-08");
    expect(
      toCivilDate(new Date(phoenix.startUtc.getTime() - 1), "America/Phoenix"),
    ).toBe("2026-03-07");
    expect(toCivilDate(stillPhoenix8March, "America/Phoenix")).toBe(
      "2026-03-08",
    );
    expect(toCivilDate(stillPhoenix8March, "America/Denver")).toBe("2026-03-09");
    expect(toCivilDate(phoenix.endUtcExclusive, "America/Phoenix")).toBe(
      "2026-03-09",
    );
    expect(
      startOfCivilDateUtc("2026-03-09", "America/Phoenix").toISOString(),
    ).toBe("2026-03-09T07:00:00.000Z");
  });

  it("keeps Phoenix on a 24 hour day when Denver falls back on 1 November", () => {
    const phoenix = civilDateRangeToUtcBounds(
      "2026-11-01",
      "2026-11-01",
      "America/Phoenix",
    );
    const denver = civilDateRangeToUtcBounds(
      "2026-11-01",
      "2026-11-01",
      "America/Denver",
    );
    const stillPhoenix31October = new Date("2026-11-01T06:30:00.000Z");

    expect(phoenix.startUtc.toISOString()).toBe("2026-11-01T07:00:00.000Z");
    expect(phoenix.endUtcExclusive.toISOString()).toBe(
      "2026-11-02T07:00:00.000Z",
    );
    expect(phoenix.endUtcExclusive.getTime() - phoenix.startUtc.getTime()).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(denver.startUtc.toISOString()).toBe("2026-11-01T06:00:00.000Z");
    expect(denver.endUtcExclusive.getTime() - denver.startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(stillPhoenix31October, "America/Phoenix")).toBe(
      "2026-10-31",
    );
    expect(toCivilDate(stillPhoenix31October, "America/Denver")).toBe(
      "2026-11-01",
    );
    expect(toCivilDate(phoenix.startUtc, "America/Phoenix")).toBe("2026-11-01");
    expect(toCivilDate(phoenix.endUtcExclusive, "America/Phoenix")).toBe(
      "2026-11-02",
    );
  });

  it("keeps Regina and Mexico City on 24 hour days across the United States clock change", () => {
    const reginaSpring = civilDateRangeToUtcBounds(
      "2026-03-08",
      "2026-03-08",
      "America/Regina",
    );
    const mexicoSpring = civilDateRangeToUtcBounds(
      "2026-03-08",
      "2026-03-08",
      "America/Mexico_City",
    );
    const reginaFall = civilDateRangeToUtcBounds(
      "2026-11-01",
      "2026-11-01",
      "America/Regina",
    );

    expect(reginaSpring.startUtc.toISOString()).toBe(
      "2026-03-08T06:00:00.000Z",
    );
    expect(reginaSpring.endUtcExclusive.toISOString()).toBe(
      "2026-03-09T06:00:00.000Z",
    );
    expect(
      reginaSpring.endUtcExclusive.getTime() - reginaSpring.startUtc.getTime(),
    ).toBe(24 * 60 * 60 * 1000);
    expect(
      startOfCivilDateUtc("2026-03-09", "America/Regina").toISOString(),
    ).toBe("2026-03-09T06:00:00.000Z");
    expect(mexicoSpring.startUtc.toISOString()).toBe(
      "2026-03-08T06:00:00.000Z",
    );
    expect(mexicoSpring.endUtcExclusive.toISOString()).toBe(
      "2026-03-09T06:00:00.000Z",
    );
    expect(
      mexicoSpring.endUtcExclusive.getTime() - mexicoSpring.startUtc.getTime(),
    ).toBe(24 * 60 * 60 * 1000);
    expect(
      startOfCivilDateUtc("2026-03-09", "America/Mexico_City").toISOString(),
    ).toBe("2026-03-09T06:00:00.000Z");
    expect(reginaFall.startUtc.toISOString()).toBe("2026-11-01T06:00:00.000Z");
    expect(reginaFall.endUtcExclusive.toISOString()).toBe(
      "2026-11-02T06:00:00.000Z",
    );
    expect(
      reginaFall.endUtcExclusive.getTime() - reginaFall.startUtc.getTime(),
    ).toBe(24 * 60 * 60 * 1000);
    expect(
      toCivilDate(new Date("2026-03-09T05:30:00.000Z"), "America/Regina"),
    ).toBe("2026-03-08");
    expect(
      toCivilDate(new Date("2026-03-09T05:30:00.000Z"), "America/Chicago"),
    ).toBe("2026-03-09");
  });

  it("uses a 23 hour Anchorage window on 8 March and a 25 hour window on 1 November", () => {
    const spring = civilDateRangeToUtcBounds(
      "2026-03-08",
      "2026-03-08",
      "America/Anchorage",
    );
    const fall = civilDateRangeToUtcBounds(
      "2026-11-01",
      "2026-11-01",
      "America/Anchorage",
    );
    const firstRepeated = new Date("2026-11-01T09:00:00.000Z");
    const secondRepeated = new Date("2026-11-01T10:00:00.000Z");

    expect(spring.startUtc.toISOString()).toBe("2026-03-08T09:00:00.000Z");
    expect(spring.endUtcExclusive.toISOString()).toBe(
      "2026-03-09T08:00:00.000Z",
    );
    expect(spring.endUtcExclusive.getTime() - spring.startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(spring.startUtc, "America/Anchorage")).toBe("2026-03-08");
    expect(
      toCivilDate(new Date(spring.startUtc.getTime() - 1), "America/Anchorage"),
    ).toBe("2026-03-07");
    expect(toCivilDate(spring.endUtcExclusive, "America/Anchorage")).toBe(
      "2026-03-09",
    );

    expect(fall.startUtc.toISOString()).toBe("2026-11-01T08:00:00.000Z");
    expect(fall.endUtcExclusive.toISOString()).toBe("2026-11-02T09:00:00.000Z");
    expect(fall.endUtcExclusive.getTime() - fall.startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "America/Anchorage")).toBe("2026-11-01");
    expect(toCivilDate(secondRepeated, "America/Anchorage")).toBe("2026-11-01");
    expect(toCivilDate(fall.endUtcExclusive, "America/Anchorage")).toBe(
      "2026-11-02",
    );

    const grouped = groupByCivilDate(
      [
        { id: "anchorage-first", scheduledFor: firstRepeated },
        { id: "anchorage-second", scheduledFor: secondRepeated },
      ],
      "America/Anchorage",
    );
    expect(grouped.map((day) => day.date)).toEqual(["2026-11-01"]);
    expect(grouped[0]?.items.map((item) => item.id)).toEqual([
      "anchorage-first",
      "anchorage-second",
    ]);
  });

  it("uses a 23 hour Halifax window on 8 March and a 25 hour window on 1 November", () => {
    const spring = civilDateRangeToUtcBounds(
      "2026-03-08",
      "2026-03-08",
      "America/Halifax",
    );
    const fall = civilDateRangeToUtcBounds(
      "2026-11-01",
      "2026-11-01",
      "America/Halifax",
    );
    const firstRepeated = new Date("2026-11-01T04:00:00.000Z");
    const secondRepeated = new Date("2026-11-01T05:00:00.000Z");

    expect(spring.startUtc.toISOString()).toBe("2026-03-08T04:00:00.000Z");
    expect(spring.endUtcExclusive.toISOString()).toBe(
      "2026-03-09T03:00:00.000Z",
    );
    expect(spring.endUtcExclusive.getTime() - spring.startUtc.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(toCivilDate(spring.startUtc, "America/Halifax")).toBe("2026-03-08");
    expect(
      toCivilDate(new Date(spring.startUtc.getTime() - 1), "America/Halifax"),
    ).toBe("2026-03-07");
    expect(toCivilDate(spring.endUtcExclusive, "America/Halifax")).toBe(
      "2026-03-09",
    );

    expect(fall.startUtc.toISOString()).toBe("2026-11-01T03:00:00.000Z");
    expect(fall.endUtcExclusive.toISOString()).toBe("2026-11-02T04:00:00.000Z");
    expect(fall.endUtcExclusive.getTime() - fall.startUtc.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(toCivilDate(firstRepeated, "America/Halifax")).toBe("2026-11-01");
    expect(toCivilDate(secondRepeated, "America/Halifax")).toBe("2026-11-01");
    expect(toCivilDate(fall.endUtcExclusive, "America/Halifax")).toBe(
      "2026-11-02",
    );
  });
});
