export interface ShopOpenStatus {
  isOpen: boolean;
  istHour: number;
  istMinute: number;
  openTimeLabel: string;
  closeTimeLabel: string;
}

/**
 * Parse "5:00 AM" / "05:00" or default 5..22 and evaluate against India Standard Time (Asia/Kolkata).
 */
export function getShopOpenStatusIST(
  openHour = 5,
  closeHour = 22
): ShopOpenStatus {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(now);

  const hourPart = parts.find((p) => p.type === 'hour')?.value ?? '12';
  const minutePart = parts.find((p) => p.type === 'minute')?.value ?? '0';
  const istHour = parseInt(hourPart, 10) % 24;
  const istMinute = parseInt(minutePart, 10) % 60;

  const currentMinutes = istHour * 60 + istMinute;
  const openMinutes = openHour * 60;
  const closeMinutes = closeHour * 60;
  const isOpen = currentMinutes >= openMinutes && currentMinutes < closeMinutes;

  return {
    isOpen,
    istHour,
    istMinute,
    openTimeLabel: formatHourLabel(openHour),
    closeTimeLabel: formatHourLabel(closeHour),
  };
}

function formatHourLabel(hour24: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${suffix}`;
}
