import path from 'path';
import { readdirSync, readFileSync } from 'node:fs';
import { load as loadYaml } from 'js-yaml';
import slugify from 'limax';
import { sectionForCategory } from './src/utils/koreTopics';
import { fileURLToPath } from 'url';

import { defineConfig, fontProviders } from 'astro/config';

import { unified } from '@astrojs/markdown-remark';

import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import partytown from '@astrojs/partytown';
import icon from 'astro-icon';
import type { AstroIntegration } from 'astro';

import astrowind from './vendor/integration';

import { readingTimeRemarkPlugin, responsiveTablesRehypePlugin } from './src/utils/frontmatter';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const sectionPaths = new Set(['/blog', '/tips', '/news', '/journal']);
const populatedSections = new Set<string>();
const excludedPosts = new Set<string>();
// These public pages were materially revised on this date. Change only when their content changes.
const lastmodByPath = new Map<string, string>(['/', '/about', '/contact'].map((pathname) => [pathname, '2026-12-17']));
for (const language of ['', 'contact', 'en', 'ja', 'zh', 'de', 'fr', 'es', 'pt', 'ar', 'id']) {
  lastmodByPath.set('/' + language, '2026-12-18');
}
const recordLastmod = (pathname: string, value: string) => {
  const previous = lastmodByPath.get(pathname);
  if (!previous || value > previous) lastmodByPath.set(pathname, value);
};
const postDir = path.join(__dirname, 'src/data/post');
const siteConfig = loadYaml(readFileSync(path.join(__dirname, 'src/config.yaml'), 'utf8')) as {
  site: { site: string };
};
for (const entry of readdirSync(postDir, { withFileTypes: true })) {
  if (!entry.isFile() || !/\.mdx?$/.test(entry.name)) continue;
  const match = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(
    readFileSync(path.join(postDir, entry.name), 'utf8')
  );
  if (!match) continue;
  const post = loadYaml(match[1]) as
    | {
        draft?: boolean;
        category?: string;
        publishDate?: string | Date;
        updateDate?: string | Date;
        metadata?: { robots?: { index?: boolean }; canonical?: string };
      }
    | undefined;
  if (!post || post.draft) continue;
  const postPath = '/articles/' + slugify(entry.name.replace(/\.mdx?$/, ''));
  const canonical = new URL(postPath, siteConfig.site.site).toString();
  if (
    post.metadata?.robots?.index === false ||
    (post.metadata?.canonical && post.metadata.canonical.replace(/\/$/, '') !== canonical)
  )
    excludedPosts.add(postPath);
  const sectionPath = '/' + sectionForCategory(post.category);
  populatedSections.add(sectionPath);
  const rawDate = post.updateDate || post.publishDate;
  const date = rawDate instanceof Date ? rawDate : new Date(rawDate || '');
  if (Number.isFinite(date.getTime())) {
    const lastmod = date.toISOString();
    recordLastmod(postPath, lastmod);
    recordLastmod('/', lastmod);
    recordLastmod(sectionPath, lastmod);
  }
}

const hasExternalScripts = false;
const whenExternalScripts = (items: (() => AstroIntegration) | (() => AstroIntegration)[] = []) =>
  hasExternalScripts ? (Array.isArray(items) ? items.map((item) => item()) : [items()]) : [];

export default defineConfig({
  output: 'static',
  // Deliver each page with its own complete CSS, independent of asset routing and cached bundles.
  build: { inlineStylesheets: 'always' },

  // Never eagerly fetch the full content hub while the visitor is viewing the intro.
  // Interior links can explicitly opt into hover prefetch.
  prefetch: {
    prefetchAll: false,
    defaultStrategy: 'hover',
  },

  // Native Fonts API: self-hosts + subsets + preloads Inter and generates
  // metric-adjusted fallbacks. Injected via <Font /> in Layout.astro and
  // consumed through the `--font-inter` CSS variable in CustomStyles.astro.
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Inter',
      cssVariable: '--font-inter',
      weights: ['100 900'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
  ],

  integrations: [
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\/+$/, '') || '/';
        return (
          pathname !== '/home' &&
          pathname !== '/404' &&
          pathname !== '/404.html' &&
          pathname !== '/og.png' &&
          pathname !== '/search' &&
          pathname !== '/search-index.json' &&
          pathname !== '/admin' &&
          !pathname.startsWith('/admin/') &&
          pathname !== '/tag' &&
          !pathname.startsWith('/tag/') &&
          !excludedPosts.has(pathname) &&
          (!sectionPaths.has(pathname) || populatedSections.has(pathname))
        );
      },
      serialize: (item) => {
        const url = new URL(item.url);
        if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, '');
        const lastmod = lastmodByPath.get(url.pathname);
        return { ...item, url: url.toString(), ...(lastmod ? { lastmod } : {}) };
      },
    }),
    mdx(),
    icon({
      // Local SVG icons (used as <Icon name="file-name" />) live next to the other assets.
      iconDir: 'src/assets/icons',
      include: {
        tabler: ['*'],
        'flat-color-icons': [
          'template',
          'gallery',
          'approval',
          'document',
          'advertising',
          'currency-exchange',
          'voice-presentation',
          'business-contact',
          'database',
        ],
      },
    }),

    ...whenExternalScripts(() =>
      partytown({
        config: { forward: ['dataLayer.push'] },
      })
    ),

    astrowind({
      config: './src/config.yaml',
    }),
  ],

  image: {
    // Astro's default Sharp service handles local images.
    //
    // Most remote CDN images (Unsplash, Cloudinary, Imgix…) are routed by
    // src/components/common/Image.astro through `unpic`, which rewrites the
    // URL with CDN-side query parameters and serves it straight from the
    // provider — Astro never downloads it, so they don't need to be listed.
    //
    // `domains` only matters for remote URLs that fall through to Astro's
    // native <Image /> (i.e. providers Unpic can't detect, like Pixabay).
    // Listed entries are authorized to be processed by Sharp.
    // Unsplash is listed so post covers can be rendered as real 1200×626 Open Graph images.
    domains: ['cdn.pixabay.com', 'images.unsplash.com', 'developers.google.com'],

    // Emit responsive styles for the native <Image layout=…> used by
    // src/components/common/Image.astro (local images). Utility classes on
    // each usage still win, since these styles use low-specificity selectors.
    responsiveStyles: true,
  },

  markdown: {
    processor: unified({
      remarkPlugins: [readingTimeRemarkPlugin],
      rehypePlugins: [responsiveTablesRehypePlugin],
    }),
    shikiConfig: {
      // Code blocks follow the site theme; see the `.astro-code` rules in tailwind.css.
      themes: { light: 'github-light', dark: 'github-dark' },
    },
  },

  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '~': path.resolve(__dirname, './src'),
      },
    },
  },
});
