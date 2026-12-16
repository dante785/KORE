---
title: '동적 필터 페이지의 Technical SEO 진단: URL과 DOM은 왜 따로 검증해야 할까?'
publishDate: 2026-12-16T03:00:00.000Z
draft: false
excerpt: 동적 필터 페이지의 URL 수집 및 DOM 검증
category: Tips
tags:
  - Technical SEO
  - JavaScript SEO
  - Crawling
  - Rendering
author: Choi Korea
updateDate: '2026-12-16T07:05:48.685Z'
image: /uploads/04429762-5f7a-4344-9bef-0726fa29f70d.png
imageAlt: ''
---

동적 필터가 적용된 페이지의 Technical SEO를 진단할 때에는

URL 수집과 콘텐츠 검증을 분리할 필요가 있습니다.

<div class="kore-blank-line" aria-hidden="true"></div>

브라우저에 콘텐츠가 표시되는 것,

검색엔진이 해당 콘텐츠의 URL을 발견하는 것,

URL에 직접 접근했을 때 올바른 응답을 받는 것은 서로 다른 문제이기 때문입니다.

<div class="kore-blank-line" aria-hidden="true"></div>

이 글에서는 특정 고객사나 실제 진단 수치를 공개하는 대신,

일반화한 예시를 통해 진단 과정에서 어떤 데이터를 확인해야 하는지 설명합니다.

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

## 필터를 적용했는데 URL은 그대로라면

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

콘텐츠 목록에서 특정 서비스나 주제의 필터를 선택한다고 가정해 보겠습니다.

화면에는 선택한 조건에 해당하는 콘텐츠만 표시되지만,

주소창에는 여전히 `/resources`가 표시될 수 있습니다.

<div class="kore-blank-line" aria-hidden="true"></div>

반대로 `/resources?category=seo`처럼 URL은 변경되더라도

새로고침하거나 해당 주소로 직접 접근하면 필터가 해제되는 경우도 있습니다.

<div class="kore-blank-line" aria-hidden="true"></div>

두 상황 모두 사용자에게는 정상적인 필터 기능처럼 보일 수 있습니다.

그러나 검색 관점에서는 필터 결과에 독립적인 접근 경로가 있는지,

URL이 실제로 동일한 콘텐츠 상태를 재현하는지 구분해야 합니다.

<div class="kore-blank-line" aria-hidden="true"></div>

| 확인 대상 | 확인하는 이유 |
| --- | --- |
| 주소창 URL | 필터 상태별 접근 경로 존재 여부 |
| 초기 HTML | 서버가 최초 응답에서 제공하는 콘텐츠와 링크 |
| 렌더링 DOM | JavaScript 실행 후 실제로 노출되는 콘텐츠와 링크 |
| 직접 접근 결과 | 새 세션에서도 동일한 필터 상태가 재현되는지 |

<div class="kore-blank-line" aria-hidden="true"></div>

Google은 초기 HTML뿐 아니라 JavaScript 실행 후

렌더링된 HTML에서도 링크와 콘텐츠를 처리합니다.

따라서 초기 HTML에 링크가 없다는 사실만으로 색인 불가를 단정할 수는 없습니다.

반대로 브라우저에서 링크를 확인했다는 사실만으로

검색엔진의 발견과 색인이 보장되는 것도 아닙니다.

<div class="kore-blank-line" aria-hidden="true"></div>

## 크롤링 결과에서 누락된 URL을 찾는 방법

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

일반적인 크롤링은 발견한 링크를 따라가면서 다음 URL을 수집합니다.

필터 조작이 필요한 콘텐츠라면

최초 크롤링에서 발견된 URL의 범위가 실제 콘텐츠의 범위와 다를 수 있습니다.

<div class="kore-blank-line" aria-hidden="true"></div>

우선 브라우저에서 필터를 적용하고,

렌더링된 목록 영역의 링크를 별도로 확인합니다.

개발자 도구 콘솔에서 다음과 같이 현재 DOM의 링크를 추출할 수 있습니다.

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

~~~javascript
const links = [...document.querySelectorAll('main a[href]')]
  .map(link => link.href)
  .filter(url => {
    const parsed = new URL(url);
    return parsed.origin === location.origin &&
      /^https?:$/.test(parsed.protocol);
  });

console.table([...new Set(links)]);
~~~

<div class="kore-blank-line" aria-hidden="true"></div>

예시는 `main` 영역의 동일 출처 링크를 수집합니다.

실제 진단에서는 콘텐츠 목록을 감싸는 요소의 선택자로 범위를 좁히고,

각 필터와 페이지네이션 상태를 별도로 확인하는 것이 좋습니다.

<div class="kore-blank-line" aria-hidden="true"></div>

이 코드는 현재 DOM을 읽기만 합니다.

페이지를 순회하거나 HTTP 응답을 확인하지 않으므로,

추출한 URL 목록을 별도의 크롤링 입력값으로 활용해야 합니다.

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

## URL 발견 여부와 HTTP 응답을 분리하기

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

특정 URL이 기존 크롤링 결과에서 누락됐다면,

누락 자체를 링크 오류로 분류해서는 안 됩니다.

먼저 렌더링 DOM에서 추출한 목록과 기존 크롤링 목록을 비교한 후,

누락된 URL에 직접 GET 요청을 보내 응답을 확인합니다.

<div class="kore-blank-line" aria-hidden="true"></div>

| 결과 | 추가 확인 사항 |
| --- | --- |
| 200 | 기대한 콘텐츠가 제공되는지, 오류 화면이 아닌지 |
| 301 / 308 | 리디렉션 목적지가 올바른지 |
| 302 / 307 | 임시 리디렉션이 의도된 것인지 |
| 403 | 접근 제한의 원인과 진단 환경의 권한 |
| 404 | 삭제 또는 잘못된 링크인지 |
| 미수집 | 요청이 실제로 수행됐는지 |

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

Screaming Frog를 사용한다면 추출한 URL을 List 모드에 입력해 별도로 점검할 수 있습니다.

기존 크롤링과 비교할 때에는

User-Agent, 요청 속도, 인증 여부 등 진단 조건을 함께 기록해야 결과의 차이를 해석할 수 있습니다.

<div class="kore-blank-line" aria-hidden="true"></div>

특히 403은 접근 거부 응답이므로 URL이 존재하지 않는다는 의미로 해석할 수 없습니다.

200 역시 정상 콘텐츠가 제공되거나 색인이 보장된다는 의미는 아닙니다.

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

## 개선 방향은 필터의 역할에 따라 달라진다

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

모든 필터 조합을 검색 결과에 노출할 필요는 없습니다.

검색 수요와 독립적인 콘텐츠 가치를 갖는 분류라면

안정적인 URL, 직접 접근 시 재현 가능한 콘텐츠, 적절한 내부 링크와 canonical을 검토할 수 있습니다.

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

단순 정렬이나 중복 조합처럼 독립적인 검색 페이지로서의 가치가 낮은 상태라면

크롤링 및 색인 정책을 별도로 설계하는 편이 적절합니다.

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

Google 의 링크 가이드에서도 URL 발견을 위해

유효한 `href`를 가진 앵커 요소를 사용할 것을 안내하고 있습니다.

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

다만 URL을 추가하는 결정에 앞서

어떤 필터 상태를 실제 검색 진입점으로 운영할 것인지 정해야 합니다.

결국 중요한 것은 크롤러가 수집한 URL 개수보다 진단 대상의 범위가 명확한지,

각 URL의 콘텐츠 상태와 HTTP 응답이 검증됐는지입니다.

<div class="kore-blank-line" aria-hidden="true"></div>

<div class="kore-blank-line" aria-hidden="true"></div>

수집되지 않은 URL과 접근할 수 없는 URL을 구분하는 것만으로도 진단 결과의 정확도를 높일 수 있습니다.

<div class="kore-blank-line" aria-hidden="true"></div>

2026.12.16.

## 참고 자료

- [Google Search Central: JavaScript SEO 기본사항](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [Google Search Central: 크롤링 가능한 링크](https://developers.google.com/search/docs/crawling-indexing/links-crawlable)
- [Google 크롤링 인프라: HTTP 상태 코드](https://developers.google.com/crawling/docs/troubleshooting/http-status-codes)
