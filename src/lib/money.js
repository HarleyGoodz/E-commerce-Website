// Money is stored and calculated in integer cents. Only format at display time.
export const toCents = (value) => Math.round(Number(value) * 100);

export const formatPHP = (cents) =>
  'PHP ' +
  (cents / 100).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });