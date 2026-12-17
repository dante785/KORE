import { SITE } from 'astrowind:config';

export const authorName = 'Choi Korea';
export const authorKoreanName = '최 고려';
export const authorDisplayName = authorKoreanName + ' (' + authorName + ')';
export const authorRole = 'SEO & GEO Specialist';
export const authorEmail = 'phileschoco@naver.com';
export const authorDescription =
  '매드코퍼레이션에서 SEO와 GEO를 담당하고 있으며, 아티언스 SEO 컨설턴트와 KindaGrowth SEO Lead를 거쳤습니다. Google 및 Naver 검색엔진 최적화, 검색 전략 수립과 프로젝트 운영 경험을 보유하고 있습니다.';
export const authorCareer = [
  { company: '매드코퍼레이션', role: 'Technical SEO / GEO', status: '현' },
  { company: '아티언스', role: 'SEO Consultant', status: '전' },
  { company: 'KindaGrowth', role: 'SEO Lead', status: '전' },
];

export const authorProjects = [
  { name: '삼성전자', description: '글로벌 Monitor / Display SEO / GEO' },
  { name: '직방 / 호갱노노', description: 'Naver SEO 전략 및 운영' },
  { name: '프리윌린', description: 'Naver SEO 전략 및 운영' },
  { name: '파고다어학원', description: 'Naver SEO' },
];
export const authorUrl = new URL('/about', SITE.site).toString();
export const authorId = authorUrl + '#person';

export const isSiteAuthor = (name?: string) =>
  [
    authorName,
    authorKoreanName,
    authorDisplayName,
    'Korea Choi',
    '최고려',
    '최고려(Choi Korea)',
    '최고려 (Choi Korea)',
  ].includes(name || '');

export const authorEntity = {
  '@type': 'Person',
  '@id': authorId,
  name: '최고려',
  alternateName: [authorKoreanName, authorName, 'Korea Choi', authorDisplayName],
  familyName: 'Choi',
  givenName: 'Korea',
  jobTitle: authorRole,
  description: authorDescription,
  url: authorUrl,
  knowsAbout: ['Technical SEO', 'Content SEO', 'Generative Engine Optimization', 'AI Search', 'Search Analytics'],
};
