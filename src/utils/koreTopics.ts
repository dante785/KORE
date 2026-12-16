import type { Post } from '~/types';

export const sections = {
  blog: { section: 'Insights', description: '검색엔진 최적화와 AI 검색에 관한 실무 경험, 기술적 분석과 해결 과정을 기록합니다.', topics: [
    {slug:'technical-seo',title:'Technical SEO',terms:['Technical SEO','테크니컬 SEO']},
    {slug:'geo-ai-search',title:'GEO / AI Search',terms:['GEO / AI Search','GEO','AI Search','Generative Engine Optimization']},
    {slug:'analytics',title:'Analytics',terms:['Analytics','GA4','데이터 분석','측정']},
    {slug:'case-study',title:'Case Study',terms:['Case Study','사례','실무 사례']},
  ]},
  research: { section: 'Research', description: '검색의 작동 방식에 관한 독립적인 실험과 측정 방법론, 산업 변화를 기록합니다.', topics: [
    {slug:'experiments',title:'검색 실험',terms:['검색 실험','Experiment','실험']},
    {slug:'methodology',title:'방법론',terms:['방법론','Methodology','Framework']},
    {slug:'industry',title:'산업 분석',terms:['산업 분석','Industry','Trend','트렌드']},
  ]},
  journal: { section: 'Journal', description: '커리어와 일, 삶에 관한 개인적인 생각을 기록합니다.', topics: [
    {slug:'career',title:'커리어',terms:['커리어','Career']},
    {slug:'work-life',title:'일과 삶',terms:['일과 삶','Work and Life','Work Life']},
    {slug:'personal',title:'생각과 일상',terms:['생각과 일상','일상','Personal']},
  ]},
} as const;

export type SectionKey = keyof typeof sections;
export const normalizeTopic = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
export function filterSectionPosts(all: Post[], key: SectionKey, topic?: string): Post[] {
  const posts = all.filter(post => {
    const c = post.category?.slug || '';
    return key === 'blog' ? !['research','journal'].includes(c) : c === key;
  });
  if (!topic) return posts;
  const definition = sections[key].topics.find(item => item.slug === topic);
  if (!definition) return [];
  const accepted = new Set([definition.title,definition.slug,...definition.terms].map(normalizeTopic));
  return posts.filter(post => {
    const labels = [post.category?.title,post.category?.slug,...(post.tags || []).flatMap(tag => [tag.title,tag.slug])];
    return labels.some(label => !!label && accepted.has(normalizeTopic(label)));
  });
}
