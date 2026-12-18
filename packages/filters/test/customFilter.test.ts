import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { type Codec, customFilter, type Filter, type FilterValue } from "@upsrt/filters";

interface Letters {
  readonly from: string;
  readonly to: string;
}

const lettersCodec: Codec<Letters> = {
  encode: ({ from, to }) => `${from}-${to}`,
  decode: (raw) => {
    const match = /^([A-Z])-([A-Z])$/.exec(raw);
    if (!match) throw new Error("not a letter range");
    return { from: match[1]!, to: match[2]! };
  },
};

describe("customFilter", () => {
  it("is linked to the column with the same id by default", () => {
    const filter = customFilter({ id: "lastName", codec: lettersCodec });
    expect(filter.kind).toBe("custom");
    expect(filter.id).toBe("lastName");
    expect(filter.columnId).toBe("lastName");
  });

  it("can be linked to another column", () => {
    expect(customFilter({ id: "initials", column: "lastName", codec: lettersCodec }).columnId).toBe("lastName");
  });

  it("saves and restores through the codec it is given", () => {
    const { codec } = customFilter({ id: "lastName", codec: lettersCodec });
    expect(codec).toBe(lettersCodec);
  });

  it("takes its value type from its codec", () => {
    const filter = customFilter({ id: "lastName", codec: lettersCodec });
    expectTypeOf(filter).toEqualTypeOf<Filter<"lastName", Letters>>();
    expectTypeOf<FilterValue<typeof filter>>().toEqualTypeOf<Letters>();
  });

  it("requires a codec", () => {
    // @ts-expect-error a custom Filter has no built-in codec
    expect(() => customFilter({ id: "lastName" })).toThrow();
  });

  describe("parse", () => {
    const { parse } = customFilter({ id: "lastName", codec: lettersCodec });

    it("keeps any value set on the column", () => {
      const value = { from: "A", to: "M" };
      expect(parse(value)).toBe(value);
      expect(parse(0)).toBe(0);
      expect(parse(false)).toBe(false);
    });

    it("treats undefined and null as no value", () => {
      expect(parse(undefined)).toBeUndefined();
      expect(parse(null)).toBeUndefined();
    });
  });
});
