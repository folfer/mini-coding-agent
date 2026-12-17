/**
 * Validates a Brazilian CPF. Accepts "529.982.247-25" or "52998224725".
 * Must have exactly 11 digits (only the dots and dash are allowed as punctuation), must not be all the same
 * digit, and both check digits (standard mod-11 algorithm) must match.
 */
export function isValidCpf(cpf: string): boolean {
  if (!/^(\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})$/.test(cpf)) return false;
  const d = cpf.replace(/\D/g, '').split('').map(Number);
  if (d.every((x) => x === d[0])) return false;
  const check = (len: number) => {
    const sum = d.slice(0, len).reduce((acc, x, i) => acc + x * (len + 1 - i), 0);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return check(9) === d[9] && check(10) === d[10];
}
