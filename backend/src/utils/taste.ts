// How much each action says about liking a song. Old actions count for less.
const HALF_LIFE_DAYS = 30;

export const decay = (date: Date, now = Date.now()) =>
  0.5 ** (Math.max(0, now - date.getTime()) / 86_400_000 / HALF_LIFE_DAYS);

export const playScore = (listened: number, duration: number) => {
  const share = duration > 0 ? listened / duration : 0;
  if (share >= 0.5 || listened >= 240) return 1;
  return listened < 30 ? -2 : 0;
};

export const WEIGHT = { favorite: 5, playlist: 3, download: 3 };
