const codes = new Set('ko en ja zh fr de es pt ar id'.split(' '));
export function preferredLanguage(headers, country) {
  // Explicit language paths bypass negotiation. In Korea, keep the original
  // URLs in Korean even when a previous visit saved a different language.
  if (country === 'KR') return 'ko';
  const saved = headers.get('cookie')?.match(/(?:^|;\s*)kore_language=([a-z]{2})(?:;|$)/)?.[1];
  if (codes.has(saved)) return saved;
  const header = headers.get('accept-language');
  if (!header || header.trim() === '*') return 'ko';
  const prefs = header
    .toLowerCase()
    .split(',')
    .map((entry) => {
      const [tag, weight] = entry.trim().split(/;\s*q=/);
      return { lang: tag.split('-')[0], q: Number(weight ?? 1) };
    })
    .filter(({ q }) => q > 0 && q <= 1)
    .sort((a, b) => b.q - a.q);
  return prefs.find(({ lang }) => codes.has(lang))?.lang ?? 'en';
}
export async function localizedAsset(request, assets) {
  const url = new URL(request.url);
  if (
    !['GET', 'HEAD'].includes(request.method) ||
    !/^\/(?:about|contact|tips|journal|news|blog|search|tag(?:\/[^/]+)?|articles\/[^/]+)?$/.test(url.pathname)
  )
    return assets.fetch(request);
  const lang = preferredLanguage(request.headers, request.cf?.country ?? request.headers.get('CF-IPCountry'));
  const path = url.pathname;
  if (lang !== 'ko') url.pathname = '/' + lang + (path === '/' ? '' : path);
  const variant = await assets.fetch(new Request(url, request));
  if (![200, 304].includes(variant.status)) return lang === 'ko' ? variant : assets.fetch(request);
  const response = new Response(variant.body, variant);
  response.headers.append('Vary', 'Accept-Language, Cookie');
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('Content-Language', lang);
  return response;
}
