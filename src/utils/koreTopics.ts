import type { Post } from '~/types';

export const sections = {
  blog: { section: 'Insights', description: '검색 전략, 실무 사례, 실험과 심층 분석을 기록합니다.' },
  tips: { section: 'Tips', description: 'SEO와 GEO 실무 노하우, 도구 활용법과 문제 해결 방법을 공유합니다.' },
  news: { section: 'Industry News', description: 'SEO와 GEO 업계 동향, 알고리즘과 AI 검색 업데이트를 다룹니다.' },
  journal: { section: 'Journal', description: '커리어와 일, 삶에 관한 개인적인 생각을 기록합니다.' },
} as const;

export type SectionKey = keyof typeof sections;
export function sectionForCategory(category?: string): SectionKey {
  const c = (category || '').trim().toLowerCase();
  if (c === 'tips') return 'tips';
  if (c === 'industry news' || c === 'industry-news' || c === 'news') return 'news';
  if (c === 'journal') return 'journal';
  return 'blog';
}
export function filterSectionPosts(all: Post[], key: SectionKey): Post[] {
  return all.filter((post) => sectionForCategory(post.category?.title) === key);
}
