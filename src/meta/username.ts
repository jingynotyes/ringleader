/** What a username may look like. Whether it is fit to be seen is decided by the server (server/filter.ts). */
export const NAME_MIN = 3, NAME_MAX = 16, PASS_MIN = 6;
export const validName = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(v);
/** Names that only differ in capitals or underscores count as the same one. */
export const handleOf = (name: string) => name.toLowerCase().replace(/_/g, '');
