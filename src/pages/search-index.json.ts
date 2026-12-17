import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { fetchPosts } from '~/utils/blog';
import { getPermalink } from '~/utils/permalinks';

export const prerender = true;

export const GET: APIRoute = async () => {
  const posts = await fetchPosts();
  const entries = await getCollection('post', ({ data }) => !data.draft);
  const bodies = new Map(
    entries.map((entry) => [
      entry.id,
      (entry.body || '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\]\([^)]*\)/g, ']'),
    ])
  );
  return new Response(
    JSON.stringify(
      posts.map((post) => ({
        title: post.title,
        href: getPermalink(post.permalink, 'post'),
        category: post.category?.title || 'Insights',
        excerpt: post.excerpt || '',
        tags: (post.tags || []).map((tag) => tag.title),
        body: bodies.get(post.id) || '',
      }))
    ),
    { headers: { 'Content-Type': 'application/json; charset=utf-8' } }
  );
};
