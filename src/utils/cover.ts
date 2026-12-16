// Only locally uploaded static photographs are eligible for build-time thumbnails.
export const coverSourceName = (src?: string | null): string | null => {
  if (typeof src !== 'string') return null;
  const match = /^\/uploads\/([a-zA-Z0-9_-]+\.(?:png|jpe?g|webp))$/i.exec(src);
  return match?.[1] || null;
};
export const coverWidths = [400, 800, 1200] as const;
export const coverVariant = (name: string, width: number) => '/thumbnails/' + name + '-' + width + '.webp';
