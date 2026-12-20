import { toCivilDate } from "./civil-date";

describe("browser civil dates across the date line", () => {
  it("places the same instant on different civil days in Kiritimati and Pago Pago", () => {
    // 14 January 12:00 UTC is already 15 January in Kiritimati
    // and still 14 January in Pago Pago.
    const instant = new Date("2026-01-14T12:00:00.000Z");

    expect(toCivilDate(instant, "Pacific/Kiritimati")).toBe("2026-01-15");
    expect(toCivilDate(instant, "Pacific/Pago_Pago")).toBe("2026-01-14");
    expect(toCivilDate(instant, "UTC")).toBe("2026-01-14");
  });

  it("keeps the last second before Kiritimati midnight on the previous civil day", () => {
    expect(
      toCivilDate(new Date("2026-01-14T09:59:59.000Z"), "Pacific/Kiritimati"),
    ).toBe("2026-01-14");
    expect(
      toCivilDate(new Date("2026-01-14T10:00:00.000Z"), "Pacific/Kiritimati"),
    ).toBe("2026-01-15");
  });
});
