export interface DayHours {
  dayIndex: number; // 0 = Sunday, 1 = Monday ... 6 = Saturday
  dayName: string;
  openHour: number;
  closeHour: number;
  label: string;
}

export const SHOP_HOURS: DayHours[] = [
  { dayIndex: 0, dayName: 'Sunday', openHour: 10, closeHour: 20, label: '10:00 AM - 8:00 PM' },
  { dayIndex: 1, dayName: 'Monday', openHour: 10, closeHour: 21, label: '10:00 AM - 9:00 PM' },
  { dayIndex: 2, dayName: 'Tuesday', openHour: 10, closeHour: 21, label: '10:00 AM - 9:00 PM' },
  { dayIndex: 3, dayName: 'Wednesday', openHour: 10, closeHour: 21, label: '10:00 AM - 9:00 PM' },
  { dayIndex: 4, dayName: 'Thursday', openHour: 10, closeHour: 21, label: '10:00 AM - 9:00 PM' },
  { dayIndex: 5, dayName: 'Friday', openHour: 10, closeHour: 21, label: '10:00 AM - 9:00 PM' },
  { dayIndex: 6, dayName: 'Saturday', openHour: 10, closeHour: 21, label: '10:00 AM - 9:00 PM' },
];

export interface ShopStatus {
  isOpen: boolean;
  label: string;
  detail: string;
  todayHours: string;
}

function formatHour(hour24: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const h = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${h}:00 ${period}`;
}

export function getShopStatus(date: Date = new Date()): ShopStatus {
  // Compute IST (UTC+5:30) time accurately regardless of browser timezone
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60_000;
  const ist = new Date(utcMs + 5.5 * 3600_000);
  const day = ist.getDay();
  const hourDecimal = ist.getHours() + ist.getMinutes() / 60;
  const today = SHOP_HOURS[day];
  const nextDay = SHOP_HOURS[(day + 1) % 7];

  if (hourDecimal >= today.openHour && hourDecimal < today.closeHour) {
    return {
      isOpen: true,
      label: 'Open Now',
      detail: `Closes ${formatHour(today.closeHour)} IST`,
      todayHours: today.label,
    };
  }

  if (hourDecimal < today.openHour) {
    return {
      isOpen: false,
      label: 'Closed Now',
      detail: `Opens today at ${formatHour(today.openHour)} IST`,
      todayHours: today.label,
    };
  }

  return {
    isOpen: false,
    label: 'Closed Now',
    detail: `Opens ${nextDay.dayName} at ${formatHour(nextDay.openHour)} IST`,
    todayHours: today.label,
  };
}
