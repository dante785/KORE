import slugify from 'limax';

import { SITE, APP_BLOG } from 'astrowind:config';

import { trim } from '~/utils/utils';

export const trimSlash = (s: string) => trim(trim(s, '/'));
const createPath = (...params: string[]) => {
  const paths = params
    .map((el) => trimSlash(el))
    .filter((el) => !!el)
    .join('/');
  return '/' + paths + (SITE.trailingSlash && paths ? '/' : '');
};

const BASE_PATHNAME = SITE.base || '/';

export const cleanSlug = (text = '') =>
  trimSlash(text)
    .split('/')
    .map((slug) => slugify(slug))
    .join('/');

// Keep existing English tag URLs stable, with readable Korean slugs.
const koreanTagSlugs: Readonly<Record<string, string>> = {
  '음악': 'music',
  '가치관': 'values',
  '일과 삶': 'work-and-life',
  '전략적 사고': 'strategic-thinking',
};
export const cleanTagSlug = (text: string): string => {
  const normalized = text.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (!normalized) return '';
  if (Object.prototype.hasOwnProperty.call(koreanTagSlugs, normalized)) return koreanTagSlugs[normalized];
  if (Array.from(normalized).some(char => char.codePointAt(0)! > 127)) {
    return 'u-' + Array.from(normalized.toLowerCase(), char => char.codePointAt(0)!.toString(16)).join('-');
  }
  return slugify(normalized);
};

export const BLOG_BASE = cleanSlug(APP_BLOG?.list?.pathname);
export const CATEGORY_BASE = cleanSlug(APP_BLOG?.category?.pathname);
export const TAG_BASE = cleanSlug(APP_BLOG?.tag?.pathname) || 'tag';

export const POST_PERMALINK_PATTERN = trimSlash(APP_BLOG?.post?.permalink || `${BLOG_BASE}/%slug%`);

/** */
export const getCanonical = (path = ''): string => {
  const url = new URL(path, SITE.site);
  url.search = '';
  url.hash = '';
  if (url.pathname !== '/') {
    url.pathname = SITE.trailingSlash
      ? url.pathname.replace(/\/+$/, '') + '/'
      : url.pathname.replace(/\/+$/, '');
  }
  return url.toString();
};

/** */
export const getPermalink = (slug = '', type = 'page'): string => {
  let permalink: string;

  if (
    slug.startsWith('https://') ||
    slug.startsWith('http://') ||
    slug.startsWith('://') ||
    slug.startsWith('#') ||
    slug.startsWith('javascript:')
  ) {
    return slug;
  }

  switch (type) {
    case 'home':
      permalink = getHomePermalink();
      break;

    case 'blog':
      permalink = getBlogPermalink();
      break;

    case 'asset':
      permalink = getAsset(slug);
      break;

    case 'category':
      permalink = createPath(CATEGORY_BASE, trimSlash(slug));
      break;

    case 'tag':
      permalink = createPath(TAG_BASE, trimSlash(slug));
      break;

    case 'post':
      permalink = createPath(trimSlash(slug));
      break;

    case 'page':
    default:
      permalink = createPath(slug);
      break;
  }

  return definitivePermalink(permalink);
};

/** */
export const getHomePermalink = (): string => getPermalink('/home');

/** */
export const getBlogPermalink = (): string => getPermalink(BLOG_BASE);

/** */
export const getAsset = (path: string): string =>
  '/' +
  [BASE_PATHNAME, path]
    .map((el) => trimSlash(el))
    .filter((el) => !!el)
    .join('/');

/** */
const definitivePermalink = (permalink: string): string => createPath(BASE_PATHNAME, permalink);
