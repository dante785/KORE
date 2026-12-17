---
title: Google이 공개한 AI 검색 데이터, GEO 성과 측정의 전환점
publishDate: 2026-12-17T04:28:00.000Z
draft: false
excerpt: Google Search Console의 생성형 AI 실적 보고서와 노출 점유율, API 개방이 GEO 성과 측정에 가져올 변화
category: Industry News
tags:
  - Google
  - SEO
  - GEO
  - GSC
  - GA4
  - AI Search
author: Choi Korea
image: https://developers.google.com/static/search/blog/images/san-genai-web-fullnav.png
imageAlt: Google Search Console의 생성형 AI 검색 클릭수, 노출수, CTR 보고서
metadata:
  description: Google의 생성형 AI 검색 클릭수, CTR, 검색어 그룹별 노출 점유율 및 Search Console API 업데이트와 GEO 성과 측정의 변화.
featuredSlot: 2
updateDate: '2026-12-17T05:36:24.631Z'
---

2026년 12월, Google이 생성형 AI 검색 성과 측정 기능을 대폭 확대했습니다.

Google Search Console(GSC)에서 AI 검색의 클릭수와 CTR을 확인할 수 있게 됐으며, <br />
검색어 그룹별 노출 점유율이라는 새로운 지표도 추가됐습니다. 

Search Console API와 Google Analytics 4(GA4)에서도 생성형 AI 실적 데이터를 활용할 수 있게 됐습니다.

**이번 업데이트의 핵심은 실제 사용자의 검색 활동을 기반으로 GEO 성과를 분석할 수 있는 범위가 확대됐다는 점입니다.**

## 실제 사용자의 AI 검색 성과를 측정하다

![Google Search Console 생성형 AI 실적 보고서](https://developers.google.com/static/search/blog/images/san-genai-web-fullnav.png)

<p style="text-align: right;"><em><span style="font-size: 13px;">Google Search Console 생성형 AI 실적 보고서. 출처: Google Search Central</span></em></p>

기존 GEO 성과 측정은 주로 사전에 정의한 프롬프트를 AI에 입력하고, <br />
답변 내 브랜드 언급 여부와 출처 인용 여부를 확인하는 방식으로 이루어졌습니다.

경쟁사 대비 가시성을 비교하는 데 효과적인 방식이지만, <br />
실제 사용자들이 해당 콘텐츠를 얼마나 자주 접하고 클릭했는지까지 파악하기에는 한계가 있었습니다.

이번 업데이트를 통해 Google의 AI Overviews와 AI Mode에서 다음과 같은 데이터를 확인할 수 있게 됐습니다.

- 생성형 AI 검색 노출수, 클릭수, CTR
- 페이지, 국가, 기기, 날짜별 검색 실적

이제 어떤 콘텐츠가 AI 검색에서 지속적으로 노출되는지, <br />
그 노출이 실제 클릭으로 이어지는지를 구분하여 분석할 수 있습니다.

## 가장 주목할 만한 지표, 노출 점유율

![Google Search Console 검색어 그룹별 노출 점유율](https://developers.google.com/static/search/blog/images/query-groups-closeup.png?hl=ko)

<p style="text-align: right;"><em><span style="font-size: 13px;">생성형 AI 검색어 그룹 및 노출 점유율. 출처: Google Search Central</span></em></p>

이번 업데이트에서 특히 주목할 만한 지표는 <strong>Impression Share(노출 점유율)</strong>입니다.

특정 검색어 그룹에서 생성된 전체 AI 답변 중 자사 속성으로 연결되는 링크가 하나 이상 포함된 답변의 비율입니다.

가령 '러닝화 추천'과 관련된 검색어 그룹의 노출 점유율이 60–80%라면,

해당 그룹에서 생성된 AI 답변의 60–80%에 자사 웹사이트 링크가 포함됐다는 의미입니다.

Google은 의미적으로 유사한 검색어를 하나의 그룹으로 묶고, <br />
노출 점유율을 20% 단위의 다섯 구간으로 제공합니다.

노출수 100회 이상인 그룹이 대상이며, 현재 일부 속성부터 순차적으로 적용하고 있습니다.

이를 활용하면 노출수가 많은 핵심 주제 가운데 자사 콘텐츠의 점유율이 낮은 영역을 파악하고, 개선 우선순위를 설정할 수 있습니다.

다만 구간 단위 지표인 만큼, 동일 구간 내에서 발생한 세부적인 성과 변화까지 확인하기는 어렵습니다.

또한 노출 점유율은 웹사이트 링크의 노출을 기준으로 하므로 브랜드 자체의 언급률과는 구분해야 합니다.

## 웹사이트를 넘어 소셜 미디어까지

Google은 YouTube, Instagram, TikTok, X의 인증된 플랫폼 속성에도 생성형 AI 실적 보고서를 제공합니다.

브랜드가 운영하는 소셜 및 영상 콘텐츠의 Google AI 검색 성과까지 확인할 수 있는 것입니다.

관련 웹사이트와 플랫폼 속성을 하나의 보고서에서 확인하는 속성 그룹 기능도 도입했습니다.

향후 GEO 전략에서는 웹사이트의 기술적 최적화와 콘텐츠 개선뿐만 아니라, <br />
다양한 콘텐츠 유통 채널의 검색 가시성을 함께 고려할 필요성이 높아질 것으로 예상됩니다.

## GA4에서도 확인할 수 있지만, 주의할 부분이 있습니다

GA4의 생성형 AI 보고서는 GSC와 연동하여 Google AI 검색의 노출수, 클릭수, CTR을 제공합니다.

중요한 것은 해당 보고서가 GSC 데이터를 기반으로 한다는 점입니다.

GA4의 세션, 활성 사용자, 주요 이벤트와 직접 결합된 형태로 제공되지는 않습니다.

따라서 AI 검색에서 특정 페이지가 1,000회의 클릭을 확보했더라도, <br />
해당 클릭이 얼마나 많은 전환을 발생시켰는지 새로운 보고서만으로 확인할 수는 없습니다.

GA4의 AI Assistant 유입 측정과 GSC의 생성형 AI 실적 측정 역시 구분하여 이해할 필요가 있습니다.

## 앞으로의 GEO 성과 측정

이번 업데이트를 계기로 GEO 성과 측정 체계를 크게 세 가지 영역으로 구분할 수 있습니다.

- **Visibility:** 브랜드 언급률, 출처 인용률, 경쟁사 대비 가시성
- **Search Performance:** AI 검색 노출수, 노출 점유율, 클릭수, CTR
- **Business Performance:** 웹사이트 유입, 사용자 행동, 전환

Search Console API에서도 생성형 AI 실적 데이터를 지원하기 시작했습니다.

기존 Search Analytics API 요청에 `scope: generativeAi`를 지정하면 페이지, 국가, 기기, 날짜별 데이터를 수집할 수 있으며, 2026년 5월 18일 이후의 과거 데이터도 활용할 수 있습니다.

다만 개별 검색어와 평균 게재순위는 지원하지 않습니다.

이러한 데이터를 활용하면 콘텐츠 개선 전후의 성과를 비교하거나 여러 웹사이트의 AI 검색 실적을 통합 관리하는 환경을 구축하기 수월해집니다.

Google의 데이터는 Google 검색 생태계에 한정되므로 <br />
ChatGPT, Gemini, Perplexity 등 독립형 AI 서비스에서의 가시성 측정은 여전히 병행해야 합니다.

<strong>SEO가 검색 순위를 넘어 실제 유입과 전환을 중심으로 발전해 왔듯,<br />
GEO 역시 브랜드 언급과 출처 인용을 넘어<br />
실제 검색 활동과 비즈니스 기여도를 평가하는 방향으로 발전할 것으로 예상됩니다.</strong>

---

**Reference**

- [Google Search Central - 생성형 AI 검색 실적 및 인사이트 확대](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights?hl=ko)
- [Google Search Central - Search Console API의 생성형 AI 실적 데이터](https://developers.google.com/search/blog/2026/12/search-console-api-ai-platforms?hl=ko)
- [Google Analytics - Generative AI Report](https://support.google.com/analytics/answer/19061024)
