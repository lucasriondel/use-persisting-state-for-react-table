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
