// Money is handled in integer kopecks everywhere except at the UI/API boundary.

export function rubToKopecks(rub) {
  return Math.round(Number(rub) * 100);
}

export function kopecksToRub(kopecks) {
  return kopecks / 100;
}

export function formatRub(kopecks) {
  const rub = kopecks / 100;
  return Number.isInteger(rub) ? `${rub} ₽` : `${rub.toFixed(2)} ₽`;
}
