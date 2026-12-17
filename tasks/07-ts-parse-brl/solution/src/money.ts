/** Parses Brazilian currency text such as "R$ 1.234,56", "1.234,5" or "-R$ 10,00" into a number. */
export function parseBRL(text: string): number {
  const cleaned = text.replace('R$', '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
  return Number(cleaned);
}

/** Formats a number as "R$ 1.234,56". */
export function formatBRL(value: number): string {
  const sign = value < 0 ? '-' : '';
  const [int, dec] = Math.abs(value).toFixed(2).split('.');
  return `${sign}R$ ${int!.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec}`;
}
