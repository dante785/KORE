# KORE 콘텐츠 발행 가이드

## 게시물 작성

`src/data/post/`에 영문 소문자와 하이픈으로 구성한 파일명의 Markdown 파일을 추가합니다.

```yaml
---
title: '게시물 제목'
publishDate: 2026-12-16T09:00:00+09:00
draft: true
excerpt: '검색 결과와 게시물 카드에 표시할 요약'
category: 'Technical SEO'
tags:
  - Technical SEO
  - Crawling
---
```

- Insights: Technical SEO, GEO, AI Search, Analytics 등 주제명
- Research: `Research`
- Journal: `Journal`
- 공개 전에 제목, 요약, 발행일, 분류를 입력하고 검토한 후 `draft: false`로 전환합니다.
- 실제 발행일을 입력합니다. 예시 날짜를 그대로 사용하지 않습니다.
- 수정 시 URL은 유지하고 `updateDate`를 추가합니다.
- 저자 기본값은 사이트 저자입니다. 공개할 권한이 있는 사례와 자료만 사용합니다.
- 이미지 사용 시 `image`와 필요한 `imageAlt`를 함께 입력합니다.
- 제목은 본문에서 H1으로 다시 작성하지 않습니다. 본문은 H2부터 시작합니다.
- 실제 고객사 데이터, 미공개 운영 정보, 내부 자료는 공개 승인을 받거나 익명화합니다.

## 자동 생성

게시물 URL: `/articles/<filename>`. 제목, 메타 설명, canonical, Open Graph, BlogPosting, BreadcrumbList, 저자 정보, 카테고리, RSS와 사이트맵은 빌드에서 생성됩니다.

초안은 공개 경로와 RSS에서 제외됩니다. 저장소가 공개 상태이므로 초안 파일도 GitHub에서 볼 수 있습니다. 비공개 내용은 저장소에 넣지 않습니다.

## 측정 환경

`src/config.yaml`에 다음 값을 입력합니다.

- `analytics.vendors.googleAnalytics.id`: GA4 웹 스트림 측정 ID (G-...)
- `site.googleSiteVerificationId`: Search Console HTML 메타 태그의 content
- `site.bingSiteVerificationId`: Bing Webmaster Tools HTML 메타 태그의 content

GA4는 Astro ClientRouter의 History API 이동을 향상된 측정으로 수집하도록 구성합니다. GA4에서 페이지 조회의 브라우저 방문 기록 변경을 활성화하고 DebugView에서 최초 및 내부 페이지 이동을 검증합니다. 수집 시작 전 관련 개인정보 안내와 동의 요건을 확인합니다.

Search Console은 현재 URL 접두어 속성으로 등록합니다. Bing은 소유권 인증 또는 Search Console 가져오기를 이용합니다. 정식 오픈 후 `/sitemap-index.xml`을 제출합니다.

## 오픈 체크리스트

- `npm run check` 및 `npm run build`
- Cloudflare 배포 성공
- 홈, About, 게시물, 모바일, 404, canonical, 구조화 데이터 및 sitemap 실제 응답 확인
- 개인정보 및 분석 도구 설정 검토
- `src/config.yaml`의 기본 robots.index를 true로 변경
- `public/_headers`의 사이트 전체 X-Robots-Tag: noindex 제거
- 검색 도구에서 URL 검사 및 사이트맵 제출

## KORE 편집 및 가독성 기준 (필수)

- 모든 신규 게시물은 초안 검토 및 사용자의 명시적 게시 승인 후 공개합니다. 기존 글의 내용 수정도 요청 범위 내에서만 수행합니다.
- PC와 모바일 모두에서 읽기 편하도록 문장을 짧고 간결하게 작성합니다. 긴 문장은 조건과 결론, 대조되는 절, 관점의 전환 등 의미가 나뉘는 위치에서 줄바꿈합니다. 긴 문장을 하나의 덩어리로 두거나 화면 너비에 맞춰 기계적으로 끊지 않습니다.
- 긴 문장 내부의 의미 단위와 새로운 논점은 의도적인 문단 구분으로 나누고, 본문에서 동일한 줄 간격을 유지합니다. 일반 자동 줄바꿈은 문장 내 줄 간격을 따릅니다. 조사와 단어 중간을 강제로 끊지 않습니다.
- 병렬로 나열하는 내용은 문장 안에서 쉼표로 연결하거나 하나의 목록 또는 인용 구좌로 묶습니다. 나열 항목을 마침표로 끝내며 일반 문단으로 반복 배치하지 않습니다. 수사적 질문은 인용 구좌로 묶고 물음표를 사용합니다.
- Journal의 본문 최하단에 최초 발행일을 `YYYY.MM.DD.` 형식으로 표시합니다. 공통 템플릿에서 자동으로 출력하므로 본문에 날짜를 중복 입력하지 않습니다. Insights, Tips, Industry News에는 본문 날짜를 추가하지 않습니다.
- 이미지 뒤 본문은 충분한 여백을 둡니다. 대표 이미지와 일반 사진은 가로형을 사용하고, 불필요한 캡션은 생략합니다. 설명이 필요한 자료만 간결하게 설명합니다. 접근성을 위한 ALT는 유지합니다.
- 발행 전 원고 전체를 검토하고 실제 PC 및 모바일 화면의 줄바꿈, 사진 비율, 강조 문법, 간격을 확인합니다. 소스 수정과 배포 화면 검증을 구분하여 보고합니다.
