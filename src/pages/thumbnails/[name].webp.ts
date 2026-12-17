import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { coverSourceName, coverWidths } from '~/utils/cover';

export const prerender = true;

export const getStaticPaths = (async () => {
  const entries = await getCollection('post', ({ data }) => !data.draft);
  const names = [
    ...new Set(
      entries.map((entry) => coverSourceName(entry.data.image)).filter((name): name is string => Boolean(name))
    ),
  ];
  return names.flatMap((name) =>
    coverWidths.map((width) => ({
      params: { name: name + '-' + width },
      props: { name, width },
    }))
  );
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { name, width } = props as { name: string; width: number };
  const source = await readFile(resolve(process.cwd(), 'public/uploads', name));
  const bytes = await sharp(source)
    .rotate()
    .resize({ width, height: Math.round((width * 9) / 16), fit: 'cover', position: 'centre' })
    .webp({ quality: 78, effort: 5 })
    .toBuffer();
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/webp' } });
};
