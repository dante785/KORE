import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const metadataDefinition = () =>
  z
    .object({
      title: z.string().optional(),
      ignoreTitleTemplate: z.boolean().optional(),

      canonical: z.url().optional(),

      robots: z
        .object({
          index: z.boolean().optional(),
          follow: z.boolean().optional(),
        })
        .optional(),

      description: z.string().optional(),

      openGraph: z
        .object({
          url: z.string().optional(),
          siteName: z.string().optional(),
          images: z
            .array(
              z.object({
                url: z.string(),
                width: z.number().optional(),
                height: z.number().optional(),
              })
            )
            .optional(),
          locale: z.string().optional(),
          type: z.string().optional(),
        })
        .optional(),

      twitter: z
        .object({
          handle: z.string().optional(),
          site: z.string().optional(),
          cardType: z.string().optional(),
        })
        .optional(),
    })
    .optional();

const postCollection = defineCollection({
  loader: glob({ pattern: ['*.md', '*.mdx'], base: 'src/data/post' }),
  schema: z
    .object({
      publishDate: z.preprocess(
        (value) => (value === '' || value === null ? undefined : value),
        z.coerce.date().optional()
      ),
      updateDate: z.preprocess(
        (value) => (value === '' || value === null ? undefined : value),
        z.coerce.date().optional()
      ),
      draft: z.boolean().optional(),
      featuredSlot: z.number().int().min(1).max(5).optional(),

      title: z.string(),
      excerpt: z.string().optional(),
      image: z.string().optional(),
      /** Alternative text for the cover image. Leave empty for decorative stock photos. */
      imageAlt: z.string().optional(),

      category: z.string().optional(),
      tags: z.array(z.string()).optional(),
      author: z.string().optional(),

      metadata: metadataDefinition(),
    })
    .superRefine((post, ctx) => {
      if (post.draft) return;
      if (!post.title.trim()) {
        ctx.addIssue({ code: 'custom', path: ['title'], message: 'Published posts require a title.' });
      }
      if (!post.publishDate) {
        ctx.addIssue({ code: 'custom', path: ['publishDate'], message: 'Published posts require a publication date.' });
      }
      if (!post.excerpt?.trim()) {
        ctx.addIssue({ code: 'custom', path: ['excerpt'], message: 'Published posts require an excerpt.' });
      }
      if (!post.category?.trim()) {
        ctx.addIssue({ code: 'custom', path: ['category'], message: 'Published posts require a category.' });
      }
      if (post.publishDate && post.updateDate && post.updateDate < post.publishDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['updateDate'],
          message: 'Update date must not precede publication date.',
        });
      }
    }),
});

export const collections = {
  post: postCollection,
};
