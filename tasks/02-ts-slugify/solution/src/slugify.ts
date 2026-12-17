/**
 * Turns a title into a URL slug: lowercase ASCII, accents removed, words joined by "-".
 * Example: "Promoção de Verão 2026!" -> "promocao-de-verao-2026"
 */
export function slugify(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
