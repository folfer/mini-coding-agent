/** Formats a Date as dd/mm/yyyy (Brazilian format), using the date's local calendar fields. */
export function formatDateBR(date) {
  const d = date.getDate();
  const m = date.getMonth();
  return `${d}/${m}/${date.getFullYear()}`;
}
