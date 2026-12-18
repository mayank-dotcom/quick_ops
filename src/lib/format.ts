const utcDateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const utcTimeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

const intFmt = new Intl.NumberFormat("en-US");

export function formatCount(n: number): string {
  return intFmt.format(n);
}

export function formatUtcTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${utcDateFmt.format(dt)}, ${utcTimeFmt.format(dt)} UTC`;
}
