import { SITE } from 'astrowind:config';

export const authorName = 'Korea Choi';
export const authorKoreanName = '최고려';
export const authorRole = 'Technical SEO & GEO Specialist';
export const authorDescription =
  '검색엔진과 AI 검색의 작동 방식을 분석하고, 데이터와 실험을 바탕으로 검색 가시성을 개선하는 일을 합니다. 실무에서 마주한 문제와 해결 과정, 그리고 일과 삶에 대한 생각을 기록합니다.';
export const authorUrl = new URL('/about', SITE.site).toString();
export const authorId = authorUrl + '#person';

export const authorEntity = {
  '@type': 'Person',
  '@id': authorId,
  name: authorName,
  alternateName: authorKoreanName,
  jobTitle: authorRole,
  description: authorDescription,
  url: authorUrl,
  knowsAbout: ['Technical SEO', 'Generative Engine Optimization', 'AI Search', 'Search Analytics'],
};
