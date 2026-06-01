export const PAY_DAY = 7;
export const HOLD_FIRST_DAYS = 7;

const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

/**
 * Convert Date/ISO to Vietnam business date key YYYY-MM-DD (UTC+7).
 */
export const getVietnamDateKey = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid date');
  }
  return d.toLocaleDateString('en-CA', { timeZone: VN_TIMEZONE });
};

export const isFirstHoldDays = (dateKey) => {
  const day = parseInt(dateKey.split('-')[2], 10);
  return day >= 1 && day <= HOLD_FIRST_DAYS;
};

export const getPayrollMonthRange = (month, year) => {
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  if (!Number.isFinite(m) || !Number.isFinite(y) || m < 1 || m > 12) {
    throw new Error('Invalid month/year');
  }

  const startKey = `${y}-${String(m).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const endKey = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  // Wide UTC window, filter by Vietnam dateKey in application code
  const startDate = new Date(Date.UTC(y, m - 2, 28, 0, 0, 0, 0));
  const endDate = new Date(Date.UTC(y, m, 2, 23, 59, 59, 999));

  return { startDate, endDate, startKey, endKey, month: m, year: y };
};

export const isDateKeyInMonth = (dateKey, month, year) => {
  const [y, mo] = dateKey.split('-').map(Number);
  return y === parseInt(year, 10) && mo === parseInt(month, 10);
};

export const filterAttendancesForMonth = (attendances, month, year) =>
  attendances.filter((a) => isDateKeyInMonth(getVietnamDateKey(a.date), month, year));

const roundMoney = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const calculateAttendanceSummary = (attendances, hourlyRate) => {
  const rate = Number(hourlyRate) || 0;
  const eligible = attendances.filter((a) => !a.isLocked);

  const completed = eligible.filter((a) => a.status === 'completed');
  const workingDayKeys = new Set();
  const completedDayKeys = new Set();

  let totalHours = 0;
  let lateCount = 0;
  let lateMinutes = 0;
  let missingCheckoutDays = 0;
  let baseSalary = 0;
  let heldCurrentAmount = 0;
  const attendanceIds = [];

  for (const att of eligible) {
    const dateKey = getVietnamDateKey(att.date);
    workingDayKeys.add(dateKey);

    if (att.lateMinutes > 0) {
      lateCount += 1;
      lateMinutes += att.lateMinutes || 0;
    }
    if (att.status === 'missing_checkout') {
      missingCheckoutDays += 1;
    }
  }

  for (const att of completed) {
    const dateKey = getVietnamDateKey(att.date);
    completedDayKeys.add(dateKey);
    const hours = Number(att.totalHours) || 0;
    totalHours += hours;
    const dayPay = hours * rate;
    baseSalary += dayPay;
    if (isFirstHoldDays(dateKey)) {
      heldCurrentAmount += dayPay;
    }
    attendanceIds.push(att._id);
  }

  return {
    totalHours: roundMoney(totalHours),
    workingDays: workingDayKeys.size,
    completedDays: completedDayKeys.size,
    lateCount,
    lateMinutes,
    missingCheckoutDays,
    baseSalary: roundMoney(baseSalary),
    heldCurrentAmount: roundMoney(heldCurrentAmount),
    attendanceIds,
  };
};

export const calculatePayrollAmount = ({
  baseSalary,
  heldCurrentAmount,
  carryInHeldAmount,
  adjustments = [],
}) => {
  const active = adjustments.filter((a) => a.isActive !== false);

  const totalPenalty = active
    .filter((a) => a.type === 'penalty')
    .reduce((s, a) => s + (Number(a.amount) || 0), 0);

  const totalFixedDeduction = active
    .filter((a) => a.type === 'fixed_deduction')
    .reduce((s, a) => s + (Number(a.amount) || 0), 0);

  const totalOtherDeduction = active
    .filter((a) => a.type === 'other_deduction')
    .reduce((s, a) => s + (Number(a.amount) || 0), 0);

  const totalBonus = active
    .filter((a) => a.type === 'bonus')
    .reduce((s, a) => s + (Number(a.amount) || 0), 0);

  const totalDeductions = roundMoney(totalPenalty + totalFixedDeduction + totalOtherDeduction);
  const grossSalary = roundMoney(
    (Number(baseSalary) || 0) + totalBonus - totalDeductions
  );

  const payableAmount = roundMoney(
    (Number(baseSalary) || 0) -
      (Number(heldCurrentAmount) || 0) +
      (Number(carryInHeldAmount) || 0) -
      totalDeductions +
      totalBonus
  );

  return {
    totalPenalty: roundMoney(totalPenalty),
    totalFixedDeduction: roundMoney(totalFixedDeduction),
    totalOtherDeduction: roundMoney(totalOtherDeduction),
    totalBonus: roundMoney(totalBonus),
    totalDeductions,
    grossSalary,
    payableAmount,
  };
};

/**
 * MVP: payDate = mùng 7 tháng sau (payroll tháng 5/2026 → 2026-06-07).
 */
export const getPayDate = (month, year) => {
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  let payMonth = m + 1;
  let payYear = y;
  if (payMonth > 12) {
    payMonth = 1;
    payYear += 1;
  }
  return new Date(Date.UTC(payYear, payMonth - 1, PAY_DAY, 12, 0, 0, 0));
};

export const getPreviousMonthYear = (month, year) => {
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  if (m === 1) return { month: 12, year: y - 1 };
  return { month: m - 1, year: y };
};
