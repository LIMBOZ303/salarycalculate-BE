export const normalizeDateOnly = (dateInput) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid date');
  }
  const normalized = new Date(d);
  normalized.setHours(0, 0, 0, 0);
  return normalized;
};

export const toDateKey = (input) => {
  if (!input) return null;

  if (typeof input === 'string') {
    const s = input.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      return s.slice(0, 10);
    }
  }

  const d = new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid date');
  }
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const getDayRange = (dateInput) => {
  const startDate = normalizeDateOnly(dateInput);
  const endDate = new Date(startDate);
  endDate.setHours(23, 59, 59, 999);
  return { startDate, endDate };
};

export const getMonthDateKeyRange = (month, year) => {
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  if (!Number.isFinite(m) || !Number.isFinite(y) || m < 1 || m > 12) {
    throw new Error('Invalid month/year');
  }
  const startKey = `${y}-${String(m).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const endKey = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { startKey, endKey };
};

export const getMonthRange = (month, year) => {
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  const startDate = new Date(y, m - 1, 1);
  startDate.setHours(0, 0, 0, 0);
  const endDate = new Date(y, m, 0, 23, 59, 59, 999);
  return { startDate, endDate };
};

export const getQuarterDateKeyRange = (quarter, year) => {
  const q = parseInt(quarter, 10);
  const y = parseInt(year, 10);
  if (!Number.isFinite(q) || !Number.isFinite(y) || q < 1 || q > 4) {
    throw new Error('Invalid quarter/year');
  }
  const startMonth = (q - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  const { startKey } = getMonthDateKeyRange(startMonth, y);
  const { endKey } = getMonthDateKeyRange(endMonth, y);
  return { startKey, endKey };
};

export const getQuarterRange = (quarter, year) => {
  const q = parseInt(quarter, 10);
  const y = parseInt(year, 10);
  if (q < 1 || q > 4) {
    throw new Error('Quarter must be between 1 and 4');
  }
  const startMonth = (q - 1) * 3;
  const startDate = new Date(y, startMonth, 1);
  startDate.setHours(0, 0, 0, 0);
  const endDate = new Date(y, startMonth + 3, 0, 23, 59, 59, 999);
  return { startDate, endDate };
};

export const getYearRange = (year) => {
  const y = parseInt(year, 10);
  const startDate = new Date(y, 0, 1);
  startDate.setHours(0, 0, 0, 0);
  const endDate = new Date(y, 11, 31, 23, 59, 59, 999);
  return { startDate, endDate };
};

export const getYearDateKeyRange = (year) => {
  const y = parseInt(year, 10);
  if (!Number.isFinite(y)) {
    throw new Error('Invalid year');
  }
  return { startKey: `${y}-01-01`, endKey: `${y}-12-31` };
};
