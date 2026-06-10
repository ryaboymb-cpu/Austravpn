// All prices are stored in KOPECKS (1 RUB = 100 kopecks) to avoid floating-point errors.
// `days` is the subscription length granted by the plan.
export const PLANS = [
  { id: 'trial',   title: 'Пробный',  days: 1,   priceKopecks: 0,     isTrial: true },
  { id: 'week',    title: 'Неделя',   days: 7,   priceKopecks: 15000 }, // 150 ₽
  { id: 'month',   title: 'Месяц',    days: 30,  priceKopecks: 22900 }, // 229 ₽
  { id: 'quarter', title: '90 дней',  days: 90,  priceKopecks: 45000 }, // 450 ₽
  { id: 'year',    title: 'Год',      days: 360, priceKopecks: 89000 }, // 890 ₽
];

export function getPlan(id) {
  return PLANS.find((plan) => plan.id === id) || null;
}
