# 오픈소스 검토 및 통합 기록

2026-11-30. 기준 코드는 d0bedf4. 현재 Node HTTP와 정적 HTML/CSS/ESM, 가상 기록용 브라우저 저장소를 사용한다.

## 적용 판단

| 선택지 | 비교 결과 |
|---|---|
| A. 기존 프로그램 기반 | Gibbon이나 Frappe Education의 교육 모델 이전은 화면·저장 구조를 바꾸고 재배포 의무 검토가 필요하다. Tabler 전체 적용도 기본 스타일과 기존 페이지 이관 비용이 든다. |
| B. 컴포넌트 통합 | Lucide 원본 SVG 5개를 저장소에 포함하면 기존 HTML과 함께 배포하고, 한글 레이블과 키보드 탐색을 그대로 사용할 수 있다. 신규 실행 코드·CDN·설치 과정이 없다. |
| C. 직접 개발 | 기존 계산 결과의 세 지표는 브라우저 기본 meter가 적합하다. 데이터 점이 여러 개인 장기 차트가 필요해지면 Chart.js를 프린트·접근성 요구와 비교한다. |

B와 C를 함께 적용했다. 숙련도 계산과 목표 판정 로직은 기존 코드를 호출한다. 도입 파일과 라이선스 고지는 [THIRD_PARTY.md](../THIRD_PARTY.md)에 기록했다.

## 기능별 후보

각 행은 GitHub 원본 저장소의 예비 검토다. Lucide 외 후보에는 해당 버전의 이슈·보안·실행·비용·기기 호환성 검증이 남아 있다. 날짜는 이번 조회에서 확인된 기본 브랜치 최신 커밋의 UTC 날짜이며 릴리스 날짜와 다를 수 있다.

| 분야 | 후보와 확인 근거 | 적용 판단 |
|---|---|---|
| 교육기관·수련생 성장 | [Gibbon](https://github.com/GibbonEdu/core), 11-27, GPL-3.0 원문 · [Frappe Education](https://github.com/frappe/education), 11-23, 저장소 GPL v3 표기 | 학적·평가 흐름 참고. 합기도 평가와 장기 성장 규칙은 기존 도메인 유지. |
| 선수 육성·경기력 분석 | [OpenFootball](https://github.com/openfootball/football.json), 09-22 · [Chart.js](https://github.com/chartjs/Chart.js), 11-29, MIT | 경기 데이터 구조 참고. 선수별 훈련·경기 기록과 기술 지표는 종목에 맞춰 설계. 데이터 이용 조건은 별도 확인. |
| 프리미엄 UI·시각화 | [Tabler](https://github.com/tabler/tabler), 11-28, MIT · [Lucide](https://github.com/lucide-icons/lucide), 11-28, ISC 및 일부 Feather MIT | Lucide만 실제 적용. 고밀도 추세 차트는 Chart.js 후보. |
| 인증·권한·DB | [Supabase](https://github.com/supabase/supabase), 11-28 · [Supabase Auth](https://github.com/supabase/auth), 11-25, MIT · [PostgreSQL](https://github.com/postgres/postgres), 11-29, PostgreSQL License | 무료 운영 한도와 도장별 정책, 키 관리, 복원, 테넌트 격리 검증 후 결정. |
| PDF·성장 결과지 | [pdf-lib](https://github.com/Hopding/pdf-lib), 기본 브랜치 확인 커밋 2021-11-12, MIT | 기존 인쇄 CSS 유지. 직접 PDF 생성은 한글 폰트 권리·임베딩·A4 출력과 유지보수 검토가 선행. |
| AI 상담·추천·피드백 | [Transformers.js](https://github.com/huggingface/transformers.js), 11-23 · [TRL](https://github.com/huggingface/trl), 11-27, 모두 Apache-2.0 | 전자는 브라우저 추론 후보, 후자는 연구용 학습 후보. 모델 권리·메모리·한국어 근거 일치와 학습 비용 별도 검증. |
| 스포츠 영상·동작 | [MediaPipe](https://github.com/google-ai-edge/mediapipe), 11-26, Apache-2.0 | 기기 성능과 가상 영상으로 검증할 후보. 모델 조건 별도 확인. |
| 레크리에이션·TV | [Phaser](https://github.com/phaserjs/phaser), 08-21, MIT · [Norigin Spatial Navigation](https://github.com/NoriginMedia/Norigin-Spatial-Navigation), 11-17, MIT | 게임은 엔진 사용 후보. TV 리모컨 포커스는 현 구조와 라이브러리 의존성, 더함TV 실기기 비교 필요. |
| 사진·성장 앨범 | [PhotoSwipe](https://github.com/dimsemenov/PhotoSwipe), 확인 커밋 2025-12-04, MIT | 갤러리 UI 후보. 사진 저장·접근 권한은 별도 설계. |
| 일정 | [FullCalendar](https://github.com/fullcalendar/fullcalendar), 11-12, 저장소 MIT 원문 | 표준 플러그인 후보. 사용 플러그인별 라이선스와 모바일 편의성 별도 확인. |
| 백업·복원 | [Litestream](https://github.com/benbjohnson/litestream), Apache-2.0 원문 | SQLite 운영 선택 시 후보. PostgreSQL 적용 시 해당 DB 백업 체계와 비교. |
| 자동 테스트 | [Playwright](https://github.com/microsoft/playwright), 11-27, Apache-2.0 | 브라우저 회귀 자동화 후보. 기존 Node 테스트와 가상 코호트는 계속 실행. |

## 실행 검증

`npm test` 전체 131개 통과. 기존 성장 시뮬레이션 70개와 교육 관리 코호트 7개 포함. `node scripts/build-pages.mjs` 성공. 도입한 5개 SVG는 같은 출처에서 제공하며 CSP에 이미지 허용 출처를 추가했다. 정적 배포물에 라이선스 전문을 포함했다. 데이터 저장 스키마와 백업 형식은 변경하지 않았다.
