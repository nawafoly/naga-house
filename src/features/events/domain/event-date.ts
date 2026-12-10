/** Saudi calendar-only event dates do not imply a start time. */
export function isValidEventDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function formatSaudiEventDate(value: string): string {
  if (!isValidEventDate(value)) return value;
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Riyadh",
  }).format(new Date(`${value}T12:00:00+03:00`));
}

/** Flag explicit dates typed only in schedule text so they cannot bypass expiration. */
export function scheduleHasExplicitDate(label: string): boolean {
  const digits = label.replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
  if (/(?:19|20)\d{2}[-/]\d{1,2}[-/]\d{1,2}/.test(digits)) return true;
  if (/\b\d{1,2}[-/]\d{1,2}[-/](?:19|20)\d{2}\b/.test(digits)) return true;
  const months = /(?:يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر)/;
  return months.test(digits) && /(?:^|\s)\d{1,2}\s/.test(digits) &&
    /(?:19|20)\d{2}/.test(digits);
}
