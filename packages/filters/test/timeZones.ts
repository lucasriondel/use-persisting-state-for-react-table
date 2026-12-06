import { afterAll, beforeAll, describe } from "@effect/vitest";

/**
 * Time zones dates are checked in: far east and west of UTC, a half-hour
 * offset, and zones with daylight saving changes in both hemispheres.
 */
export const timeZones = [
  "UTC",
  "Pacific/Kiritimati",
  "Pacific/Auckland",
  "Asia/Kolkata",
  "Europe/Paris",
  "America/Sao_Paulo",
  "America/New_York",
  "America/Los_Angeles",
  "Pacific/Pago_Pago",
] as const;

/** Declares the same tests once per time zone, with `TZ` set while they run. */
export const inTimeZones = (tests: (timeZone: string) => void): void => {
  for (const timeZone of timeZones) {
    describe(`in ${timeZone}`, () => {
      let previous: string | undefined;
      beforeAll(() => {
        previous = process.env.TZ;
        process.env.TZ = timeZone;
      });
      afterAll(() => {
        if (previous === undefined) delete process.env.TZ;
        else process.env.TZ = previous;
      });
      tests(timeZone);
    });
  }
};
