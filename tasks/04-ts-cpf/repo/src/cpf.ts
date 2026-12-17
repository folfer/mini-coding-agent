/**
 * Validates a Brazilian CPF. Accepts "529.982.247-25" or "52998224725".
 * Must have exactly 11 digits (only the dots and dash are allowed as punctuation), must not be all the same
 * digit, and both check digits (standard mod-11 algorithm) must match.
 */
export function isValidCpf(cpf: string): boolean {
  throw new Error('not implemented');
}
