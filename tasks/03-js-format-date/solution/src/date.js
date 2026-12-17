/** Formats a Date as dd/mm/yyyy (Brazilian format), using the date's local calendar fields. */
export function formatDateBR(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}
