// All amounts are integer centavos.
export const PERIODS = { Monthly: 12, Quarterly: 4, Annually: 1 };
export const PENALTY_RATE = 0.03;

function addMonths(start, months) {
  const y = start.getFullYear(), m = start.getMonth() + months;
  const lastDay = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(start.getDate(), lastDay));
}

export function buildSchedule({ financed, frequency, years, start }) {
  const per = PERIODS[frequency];
  if (!per) throw new Error(`Unknown payment frequency: ${frequency}`);
  const count = per * years, step = 12 / per;
  const amount = Math.floor(financed / count);
  return Array.from({ length: count }, (_, i) => ({
    no: i + 1,
    dueDate: addMonths(start, step * (i + 1)),
    // leftover centavos go on the last installment so the schedule sums exactly
    amount: i === count - 1 ? financed - amount * (count - 1) : amount,
    status: 'due',
  }));
}

const dayStart = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function penaltyFor(item, paidOn) {
  return dayStart(paidOn) > dayStart(new Date(item.dueDate)) ? Math.round(item.amount * PENALTY_RATE) : 0;
}

export function dueItems(schedule, upTo) {
  return schedule.filter(i => i.status === 'due' && new Date(i.dueDate) <= upTo);
}
