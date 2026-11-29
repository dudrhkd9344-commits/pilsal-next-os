# PILSAL NEXT OS UI/UX 개편

2026-11-30 · 비교 기준 73d3f27. 가상 데이터만 사용했다.

## 비교 및 설계

| 참조 | 화면에서 살핀 요소 | PILSAL 적용 |
|---|---|---|
| [Nike Training Club](https://www.nike.com/ntc-app), [Apple Fitness+](https://www.apple.com/apple-fitness-plus/) | 큰 제목, 운동 시작 동선, 작은 화면의 우선 행동 | 교육 관리 진입 버튼을 첫 화면에 배치. 제목·수치·보조 설명의 크기 차를 명확히 설정. |
| [WHOOP](https://www.whoop.com/us/en/thelocker/), [Garmin Connect](https://connect.garmin.com/), [Strava](https://support.strava.com/en-us/articles/15401900-how-do-i-view-my-segment-results-on-strava) | 요약에서 기록 비교로 내려가는 순서, 기간과 이전 결과 확인 | 평균과 개인별 이전·현재 막대를 분리하고 수치를 함께 표시. |
| [TeamBuildr](https://www.teambuildr.com/load-monitoring-dashboard) | 팀 현황과 개인 상태를 이어서 파악하는 코칭 흐름 | 가상 전체 평가 현황에서 개인 기록·일정·목표로 이동. |
| [Linear](https://linear.app/method), [Vercel](https://vercel.com/changelog/dashboard-navigation-redesign-rollout) | 제품 내 작업 우선순위와 일관된 탐색 | PC 사이드바, 모바일 상단 탐색, 동작별 바로가기. |

자료 범위는 공식 공개 화면 및 자료다. 로그인 후 상용 화면의 직접 비교는 포함하지 않는다.

| 오픈소스 후보 | 검토 결과 |
|---|---|
| [TailAdmin HTML](https://github.com/TailAdmin/tailadmin-free-tailwind-dashboard-template) | 공개 데모와 저장소 MIT 표기, Alpine/Tailwind/Webpack 구조 검토. 현재 ESM 폼과 스타일 이관 범위가 크다. |
| [Tabler](https://github.com/tabler/tabler) | MIT. npm 1.4.0 자산을 로컬 Chromium에 올려 카드·표·접기 버튼 실행 확인. 완성형 탐색 구조는 참고하되 Bootstrap 전체 도입은 보류. |
| [CoreUI](https://github.com/coreui/coreui-free-bootstrap-admin-template) | Bootstrap 무료 템플릿과 Pro 제품의 배포 경계 검토. 기존 폼과 FullCalendar 스타일을 교체해야 하는 범위가 크다. |
| [shadcn 대시보드 블록](https://ui.shadcn.com/blocks) | 목록·탐색 구조를 참고. 현재 화면을 React로 옮기거나 새 빌드 체계를 도입하는 경로는 보류. |

완성형 대시보드 코드는 제품에 포함하지 않았다. 기존에 적용한 Lucide 1.84.0(ISC 및 적용되는 MIT 고지), FullCalendar Standard 6.1.20(MIT)을 유지했다. 디자인 토큰과 화면 조합은 PILSAL 자체 코드다. 일정을 그리는 FullCalendar의 내장 폰트를 위해 교육 화면 CSP에 데이터 URI 폰트만 허용하고 스크립트 출처는 같은 사이트로 유지했다.

## 제품 반영

- 대시보드에 오늘 기기 일정과 바로가기, 수련생 행별 이전·현재 숙련도 비교를 배치했다. 저장된 데이터가 없으면 빈 상태를 보여준다.
- 교육 관리의 수련생 검색·선택을 작업 경로에 분리하고, 프로필·평가·교육 목표·결과지·일정의 시각적 계층을 정리했다. 교육 관리와 대시보드에 저장되는 라이트/다크 전환을 적용했다.
- 학부모용 공개 검토 결과지는 심사 전 초안 상태를 표시하며 A4 레이아웃과 모바일 읽기 흐름을 제공한다. 운영용 공유 권한은 별도 개발 대상이다.
- 선수 관리 및 TV의 전용 화면은 이번 범위에서 출시하지 않았다.

## 검증

- Node 회귀 테스트 138개 통과. Chromium 1440px·820px·390px 화면에서 가로 넘침, 테마 유지, 수련생 등록, 평가 저장, 목표 달성, 일정 저장, 백업·복원 동선을 확인했다.
- axe-core 4.10.3의 WCAG 2/2.1 A·AA 규칙으로 데스크톱 라이트 및 모바일 폭 다크의 대시보드·교육 관리·결과지를 검사했다. 6개 조합에서 자동 감지된 위반은 0개다.
- Chromium PDF를 생성하고 A4 한 페이지로 확인했다. 실물 기기와 종이 인쇄, 보조기기 사용자 테스트는 남아 있다.
- 내부 검토 잠정 점수 90/100. 브랜드 14/15, 시각 18/20, 가독성 14/15, 동선 13/15, 모바일 13/15, 일관성 9/10, 데이터 시각화 9/10. 브라우저와 동선 결과에 근거한 내부 평가이며 실사용자 또는 외부 평가 점수가 아니다.
