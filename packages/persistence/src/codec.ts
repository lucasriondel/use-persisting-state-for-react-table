import { Option } from "effect";

/**
 * Turns one saved value into the string stored in the URL or in local storage,
 * and back. `decode` may throw: the saved value is then ignored.
 */
export type Codec<V> = {
  encode: (value: V) => string;
  decode: (raw: string) => V;
};

/** Per-key codecs. Keys without one are saved as JSON. */
export type Codecs<T> = { [K in keyof T]?: Codec<NonNullable<T[K]>> };

const json: Codec<unknown> = {
  encode: (value) => JSON.stringify(value),
  decode: (raw) => JSON.parse(raw),
};

export const codecFor = <T>(codecs: Codecs<T>, key: string): Codec<unknown> =>
  (codecs as Record<string, Codec<unknown> | undefined>)[key] ?? json;

/** Decodes a raw saved string, or none when the codec rejects it. */
export const decode = (codec: Codec<unknown>, raw: string): Option.Option<unknown> => {
  try {
    return Option.some(codec.decode(raw));
  } catch {
    return Option.none();
  }
};
