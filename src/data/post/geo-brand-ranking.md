---
title: 'AI의 답변을 단 한 글자도 바꾸지 않고 추천 브랜드 1위를 바꾸는 방법'
publishDate: '2026-12-29T16:03:31+09:00'
draft: false
excerpt: 'GEO 성과 측정에서 질문 선정과 가중치가 브랜드 추천 순위에 미치는 영향'
category: Insights
tags:
  - GEO
  - AI Search
  - GSC
author: Choi Korea
image: /uploads/geo-brand-ranking-peec-visibility.jpg
imageAlt: 'Peec AI의 브랜드별 가시성 순위에서 Jira가 62%로 표시된 화면'
metadata:
  description: '동일한 AI 답변 20개에서 질문별 가중치에 따라 추천 1위가 바뀌는 이유와 자사 노출수를 기준으로 GEO 성과를 평가할 때의 한계를 살펴봅니다.'
---

<link rel="stylesheet" href="/geo-brand-ranking.css" />

노트북을 판매하는 두 회사의 마케팅 담당자가 동일한 AI 답변 20개를 받아 각자 보고서를 작성했다고 가정해 보겠습니다.

A사 담당자는 자사 브랜드가 60%의 추천 비중으로 1위를 차지했다고 보고했습니다.

B사 담당자 역시 자사 브랜드가 55%로 1위를 차지했다고 보고했습니다.

두 사람의 계산은 모두 맞았습니다.

**두 사람은 소비자들이 어떤 질문을 더 자주 하는지에 대해 서로 다른 가정을 세웠습니다.**

## AI 답변 100개와 소비자 100명

GEO 성과를 측정할 때는 잠재 고객이 AI에 입력할 만한 질문을 선정하고, 답변에서 자사와 경쟁사 브랜드가 얼마나 자주 언급되는지 비교합니다.

<figure class="geo-results"><a class="geo-screen" href="/uploads/geo-brand-ranking-peec-visibility.jpg" rel="noopener noreferrer" target="_blank"><img alt="Peec AI의 브랜드별 가시성 순위에서 Jira가 62%로 표시된 화면" decoding="async" height="1534" loading="eager" src="/uploads/geo-brand-ranking-peec-visibility.jpg" width="2908"/></a><figcaption><a href="https://docs.peec.ai/metrics/brand-metrics/visibility" rel="noopener noreferrer" target="_blank">Peec AI</a>의 브랜드 가시성 보고서 예시</figcaption></figure>

위 화면에서 Jira의 가시성(Visibility)은 62%입니다.

Peec AI는 전체 분석 대상 답변 중 해당 브랜드가 언급된 답변의 비율을 가시성으로 정의합니다. 답변이 100개라면 그중 62개에 Jira가 등장했다는 의미입니다.

> 그렇다면 AI에 업무 관리 도구를 물어본 사람 100명 중 62명이 Jira를 접했다고 봐도 될까요?

이 질문에 답하려면 어떤 사람들이 몇 번씩 질문했는지, 수집한 답변이 그들의 질문을 얼마나 잘 대표하는지 알아야 합니다.

## 질문을 10개씩 선정하는 순간

앞서 두 회사가 선정한 노트북 구매 관련 질문을 살펴보겠습니다.

> “문서 작업과 화상 회의에 쓸 노트북을 80만 원 이내로 추천해 줄 수 있을까?”
>
> “매일 노트북을 들고 출퇴근하는데, 충전기까지 합쳐서 가장 가벼운 제품은 뭘까?”

두 유형의 질문을 10개씩 선정하고, AI가 각 질문에 대해 A와 B 중 한 브랜드만 최종 추천했다고 가정하겠습니다.

<figure><a class="geo-screen" href="/uploads/geo-brand-ranking-sample-responses.png" rel="noopener noreferrer" target="_blank"><img alt="노트북 추천 결과 20건 중 가격 질문은 A 9건과 B 1건, 휴대성 질문은 A 3건과 B 7건" decoding="async" height="1028" loading="lazy" src="/uploads/geo-brand-ranking-sample-responses.png" width="1456"/></a><figcaption>KORE. 가상 추천 데이터 20건</figcaption></figure>

가격을 중심으로 질문했을 때는 A가 10번 중 9번, 휴대성을 중심으로 질문했을 때는 B가 10번 중 7번 추천됐습니다.

전체 답변 20개 중 A가 추천된 횟수는 12회입니다. A사 담당자가 보고한 60%는 이렇게 산출됐습니다.

> 그런데 왜 하필 10개씩이었을까요?

두 조건에서 각 브랜드의 경쟁력을 고르게 살펴보기 위해서라면 합리적인 선택입니다.

이 결과를 그대로 합산해 시장 전체의 추천 비중을 추정하면, 소비자들이 가격과 휴대성에 관해 똑같은 빈도로 질문한다고 가정하게 됩니다.

**질문을 10개씩 선정하는 순간, 이미 두 조건에 50%씩의 가중치를 부여한 것입니다.**

## 추천 1위가 바뀌는 지점

B사 담당자는 가격에 관한 질문이 한 번 나올 때 휴대성에 관한 질문은 세 번 나온다고 가정했습니다.

기존 답변 20개는 그대로 두고 가격에 25%, 휴대성에 75%의 가중치를 적용하면 다음과 같은 결과가 나옵니다.

<figure><a class="geo-screen" href="/uploads/geo-brand-ranking-question-weights.png" rel="noopener noreferrer" target="_blank"><img alt="가격 질문의 가중치를 50%에서 25%로 조정하면 A의 추천 비중이 60%에서 45%로 하락하는 계산 시트" decoding="async" height="714" loading="lazy" src="/uploads/geo-brand-ranking-question-weights.png" width="1680"/></a><figcaption>KORE. 질문 유형별 가중치와 브랜드 추천 순위</figcaption></figure>

<ul><li>브랜드 A　<span>90% × 25% + 30% × 75% = <strong>45%</strong></span></li><li>브랜드 B　<span>10% × 25% + 70% × 75% = <strong>55%</strong></span></li></ul>

AI의 답변은 20개 모두 그대로인데, 이번에는 B가 1위를 차지했습니다.

여기서 제가 주목한 숫자는 <strong>3분의 1</strong>입니다.

가격에 관한 질문이 전체의 3분의 1일 때 두 브랜드의 추천 비중은 정확히 50%로 같아집니다.

가격 질문의 비중이 이보다 높으면 A가, 낮으면 B가 앞섭니다.

> 우리 고객이 노트북 추천을 요청할 때, 가격을 우선하는 질문이 전체의 3분의 1을 넘을까?

가격 질문의 비중이 40%일 때나 45%일 때나 A가 1위입니다. 반면 30%일 때는 B가, 35%일 때는 A가 1위입니다.

**고객 조사에서 가격 관련 질문의 비중이 30~35%로 나왔다면, 어느 값을 적용하느냐에 따라 1위가 달라집니다.**

## 자사 노출수를 가중치로 사용한다면

질문별 비중을 정할 때 참고할 만한 자료 중 하나가 지난 글에서 소개한 <a href="/articles/google-ai-search-performance-geo" rel="noopener noreferrer" target="_blank">Google Search Console의 생성형 AI 검색 실적</a>입니다.

<figure><a class="geo-screen" href="/uploads/geo-brand-ranking-gsc-query-groups.png" rel="noopener noreferrer" target="_blank"><img alt="Google Search Console의 생성형 AI 검색어 그룹별 노출 점유율과 노출수. 첫 두 그룹은 각각 342K, 248K" decoding="async" height="1634" loading="lazy" src="/uploads/geo-brand-ranking-gsc-query-groups.png" width="1952"/></a><figcaption><a href="https://developers.google.com/search/blog/2026/12/search-generative-ai-insights?hl=ko" rel="noopener noreferrer" target="_blank">Google Search Central</a>이 공개한 검색어 그룹별 노출 점유율과 노출수</figcaption></figure>

Google이 공개한 화면에서 상위 두 검색어 그룹의 노출수를 살펴보겠습니다.

<ul class="data-pairs">
<li>tixdestination　<strong>34만 2천 회</strong></li>
<li>imax movie showtimes　<strong>24만 8천 회</strong></li>
</ul>

> 그렇다면 첫 번째 검색어 그룹에 더 많은 질문을 배정하는 것이 적절할까요?

노출수 왼쪽의 <strong>노출 점유율(Impression Share)</strong>을 함께 살펴볼 필요가 있습니다.

해당 검색어 그룹에서 생성된 전체 AI 답변 중 자사 웹사이트의 링크가 포함된 답변의 비율입니다.

첫 번째 그룹은 5칸 중 4칸, 두 번째 그룹은 2칸이 채워져 있습니다.

**사용자들이 같은 횟수로 질문하더라도 자사 웹사이트의 노출 점유율에 따라 노출수는 달라질 수 있습니다.**

### 추천 비중이 9%p 상승한 이유

A사가 가격 비교 콘텐츠를 개선한 다음 달, 가격 관련 검색에서만 노출수가 늘었다고 가정해 보겠습니다.

<ul class="data-pairs">
<li><strong>개선 전</strong>　가격 100회, 휴대성 300회</li>
<li><strong>개선 후</strong>　가격 200회, 휴대성 300회</li>
</ul>

전체 노출수에서 가격 관련 검색이 차지하는 비중은 25%에서 40%로 높아졌습니다.

같은 답변 20개에 새 가중치를 적용하면 A의 추천 비중은 45%에서 54%로 오릅니다. 이번에도 1위가 바뀌었습니다.

A가 이미 10번 중 9번 추천되던 가격 관련 질문에 더 큰 비중을 두게 된 것입니다.

**이 경우 추천 비중 상승분 9%p는 전부 가중치를 변경한 데서 비롯됐습니다.**

### 월별 성과를 비교할 때는

저는 매월 동일한 질문과 가중치를 적용해 추천 비중을 비교하는 방식을 권합니다.

가중치를 조정하는 달에는 같은 답변에 기존 가중치와 새 가중치를 각각 적용해 봅니다.

두 결과의 차이를 보면 가중치 변경이 해당 월의 성과에 미친 영향을 구분할 수 있습니다.

> 그렇다면 처음에 가중치는 어떻게 정하면 좋을까요?

가령 노트북 구매를 검토하는 고객이 가장 먼저 고려하는 조건을 알고 싶다면,

최근 노트북을 구매하기 위해 AI를 활용한 고객에게 처음 입력한 질문을 한 건씩 받아볼 수 있습니다.

한 고객이 10번을 묻고 다른 고객이 1번만 물었더라도, 첫 질문을 기준으로 하면 두 고객의 의견이 같은 비중으로 반영됩니다.

## 한 번 더 추천받을 수 있다면

이제 A사 담당자에게는 다음 달에 제작할 콘텐츠 한 편의 주제를 정하는 일이 남았습니다.

앞서 B사가 가정한 대로 고객의 첫 질문 중 25%는 가격, 75%는 휴대성에 관한 질문이라고 해 보겠습니다.

> B가 추천된 답변 중 한 건에서 A가 대신 추천될 수 있다면, 어느 쪽에 투자하는 것이 유리할까요?

<figure><a class="geo-screen" href="/uploads/geo-brand-ranking-one-recommendation.png" rel="noopener noreferrer" target="_blank"><img alt="추천 한 건이 B에서 A로 바뀔 때 가격 질문에서는 A가 47.5%, 휴대성 질문에서는 52.5%를 차지하는 계산 시트" decoding="async" height="714" loading="lazy" src="/uploads/geo-brand-ranking-one-recommendation.png" width="1608"/></a><figcaption>KORE. 질문 유형별 추천 1건의 영향</figcaption></figure>

가격에 관한 나머지 한 건까지 확보하면 A는 가격 관련 질문 10개 모두에서 추천됩니다. 전체 추천 비중은 45%에서 47.5%로 오릅니다.

반면 휴대성에 관한 추천을 한 건 더 확보하더라도 이 분야에서는 A가 4회, B가 6회로 여전히 B가 앞섭니다.

**전체 추천 비중은 52.5%로 올라 A가 1위를 차지합니다.**

같은 한 건인데 가격은 2.5%p, 휴대성은 7.5%p입니다. 전체 추천 비중에 미치는 영향이 세 배 차이 납니다.

비용과 성공 가능성이 같다면 저는 휴대성에 관한 콘텐츠를 먼저 기획하겠습니다.

앞서 살펴본 휴대성 관련 질문을 다시 보겠습니다.

> “매일 노트북을 들고 출퇴근하는데, 충전기까지 합쳐서 가장 가벼운 제품은 뭘까?”

저라면 노트북 본체와 기본 충전기, 케이블을 함께 저울에 올려보겠습니다.

본체 무게만으로 비교했을 때와 충전기까지 포함했을 때, 모델별 순위가 어떻게 달라지는지 보여주기 위해서입니다.

<p class="closing">이렇게, 같은 AI 답변을 놓고도 어느 고객층의 질문에 더 큰 비중을 두느냐에 따라 추천 1위는 달라질 수 있습니다.</p>

---

**Reference**

<ul>
<li><a href="https://docs.peec.ai/metrics/brand-metrics/visibility" rel="noopener noreferrer" target="_blank">Peec AI - Visibility</a></li>
<li><a href="https://developers.google.com/search/blog/2026/12/search-generative-ai-insights?hl=ko" rel="noopener noreferrer" target="_blank">Google Search Central - 생성형 AI 검색 실적 및 인사이트 확대</a></li>
</ul>
