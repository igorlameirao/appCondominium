const TAG_NAO_PERMITIDA =
  /<\/?(?!p\b|br\b|strong\b|b\b|em\b|i\b|ul\b|ol\b|li\b)[a-zA-Z][^>]*>/gi;
const TAG_PERMITIDA_COM_ATRIBUTOS = /<(p|strong|b|em|i|ul|ol|li)(\s[^>]*)?>/gi;
const BR_TAG = /<br\s*\/?>/gi;

/** Espelha AppBannerHtmlSanitizer do backend — remove atributos só dentro de tags permitidas. */
export function sanitizarHtmlBanner(html: string | null | undefined): string | null {
  if (html == null || !html.trim()) return null;
  let texto = html.trim();
  texto = texto.replace(TAG_NAO_PERMITIDA, '');
  texto = texto.replace(TAG_PERMITIDA_COM_ATRIBUTOS, (_m, tag: string) => `<${tag.toLowerCase()}>`);
  texto = texto.replace(BR_TAG, '<br>');
  return texto.length === 0 ? null : texto;
}