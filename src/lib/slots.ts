import type { FreeBusyResult } from './google';

export interface TimeSlot {
  start: Date;
  end: Date;
}

/**
 * Find common available slots for all participants.
 * Takes busy times and finds gaps where all participants are free.
 */
export function findCommonSlots(
  busyTimes: FreeBusyResult,
  rangeStart: Date,
  rangeEnd: Date,
  durationMinutes: number
): TimeSlot[] {
  const emails = Object.keys(busyTimes);
  if (emails.length === 0) return [];

  // Merge all busy times into a single sorted list
  const allBusy: TimeSlot[] = [];
  for (const email of emails) {
    for (const slot of busyTimes[email]) {
      allBusy.push({
        start: new Date(slot.start),
        end: new Date(slot.end),
      });
    }
  }

  // Sort by start time
  allBusy.sort((a, b) => a.start.getTime() - b.start.getTime());

  // Merge overlapping busy slots
  const mergedBusy: TimeSlot[] = [];
  for (const slot of allBusy) {
    if (
      mergedBusy.length > 0 &&
      slot.start <= mergedBusy[mergedBusy.length - 1].end
    ) {
      mergedBusy[mergedBusy.length - 1].end = new Date(
        Math.max(
          mergedBusy[mergedBusy.length - 1].end.getTime(),
          slot.end.getTime()
        )
      );
    } else {
      mergedBusy.push({ ...slot });
    }
  }

  // Find free slots between busy periods
  const freeSlots: TimeSlot[] = [];
  let current = new Date(rangeStart);

  for (const busy of mergedBusy) {
    if (busy.start > current) {
      freeSlots.push({
        start: new Date(current),
        end: new Date(busy.start),
      });
    }
    if (busy.end > current) {
      current = new Date(busy.end);
    }
  }

  // Add remaining time after last busy period
  if (current < rangeEnd) {
    freeSlots.push({
      start: new Date(current),
      end: new Date(rangeEnd),
    });
  }

  // Split free slots into duration-sized candidate slots
  // Only include slots during business hours (9:00-18:00 JST)
  const durationMs = durationMinutes * 60 * 1000;
  const candidates: TimeSlot[] = [];

  for (const free of freeSlots) {
    let slotStart = new Date(free.start);

    // Align to next 30-minute boundary
    const minutes = slotStart.getMinutes();
    if (minutes % 30 !== 0) {
      slotStart.setMinutes(Math.ceil(minutes / 30) * 30, 0, 0);
    }

    while (slotStart.getTime() + durationMs <= free.end.getTime()) {
      const slotEnd = new Date(slotStart.getTime() + durationMs);

      // Check if within business hours (9:00-18:00)
      const hour = slotStart.getHours();
      const endHour = slotEnd.getHours();
      const endMinute = slotEnd.getMinutes();

      const startsInBusiness = hour >= 9 && hour < 18;
      const endsInBusiness =
        endHour < 18 || (endHour === 18 && endMinute === 0);

      // Skip weekends
      const dayOfWeek = slotStart.getDay();
      const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;

      if (startsInBusiness && endsInBusiness && isWeekday) {
        candidates.push({
          start: new Date(slotStart),
          end: new Date(slotEnd),
        });
      }

      // Move to next 30-minute slot
      slotStart = new Date(slotStart.getTime() + 30 * 60 * 1000);
    }
  }

  return candidates;
}

/**
 * Generate formatted text for candidate slots (F-04)
 */
export function generateCandidateText(
  title: string,
  slots: TimeSlot[]
): string {
  const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
  const circledNumbers = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

  const lines = [`【日程調整】${title}`, '', '以下の候補からご都合の良い日時をお知らせください。', ''];

  slots.forEach((slot, index) => {
    const start = slot.start;
    const end = slot.end;
    const month = start.getMonth() + 1;
    const day = start.getDate();
    const dayName = dayNames[start.getDay()];
    const startTime = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`;
    const endTime = `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;
    const num = circledNumbers[index] || `(${index + 1})`;

    lines.push(`${num} ${month}/${day} (${dayName}) ${startTime}〜${endTime}`);
  });

  lines.push('', 'ご確認よろしくお願いいたします。');

  return lines.join('\n');
}
