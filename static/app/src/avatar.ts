const PALETTE = ['#0052cc', '#00875a', '#de350b', '#6554c0', '#0065ff', '#8777d9', '#ff7452', '#00a3bf'];

export const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

/** A stable color for an avatar, hashed from a person's id or name. */
export const colorFor = (key: string) => {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
};
