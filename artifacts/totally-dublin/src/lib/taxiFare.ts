const DAY_BASE_FARE = 4.20;
const NIGHT_BASE_FARE = 4.80;
const DAY_PER_KM = 1.14;
const NIGHT_PER_KM = 1.44;
const BOOKING_FEE = 2.00;

export function isNightRate(date: Date = new Date()): boolean {
  const hour = date.getHours();
  const day = date.getDay();
  const isWeekend = day === 0 || day === 6;
  if (isWeekend) {
    return hour < 8 || hour >= 20;
  }
  return hour < 8 || hour >= 20;
}

export function estimateTaxiFare(distanceKm: number, date: Date = new Date()): number {
  const night = isNightRate(date);
  const baseFare = night ? NIGHT_BASE_FARE : DAY_BASE_FARE;
  const perKm = night ? NIGHT_PER_KM : DAY_PER_KM;
  return baseFare + BOOKING_FEE + perKm * distanceKm;
}

export function formatTaxiFare(distanceKm: number, date: Date = new Date()): string {
  const fare = estimateTaxiFare(distanceKm, date);
  return `~€${fare.toFixed(0)}`;
}
