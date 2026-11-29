# PILSAL NEXT OS 아키텍처 가속화

2026-11-30 · 기준 8b19cfd. 공개 사이트는 정적 HTML·ESM과 가상 데이터용 브라우저 저장소다. 브라우저 기록과 v1 백업을 유지하면서 모듈을 도입하고, 인증이 필요한 운영 환경은 별도의 서버 경계에서 검증한다.

| 분야 | 검토한 운영 프로그램·모듈 | 적용 판단 |
|---|---|---|
| 교육기관·LMS | [Gibbon](https://github.com/GibbonEdu/core), [Moodle](https://github.com/moodle/moodle) | 교육기관·강좌 관리 완성형 프로그램. 코드 결합과 PHP 서비스 운영이 필요해 재배포 조건과 평가 데이터 이전을 선행 검증. |
| 선수·경기력 | [GoldenCheetah](https://github.com/GoldenCheetah/GoldenCheetah) | 기록·추세 분석 구성 참고. 사이클링 기반 지표·데스크톱 구조에서 합기도 데이터 경로로 옮기는 비용을 비교해야 한다. |
| 관리자 시스템 | [Appsmith](https://github.com/appsmithorg/appsmith) | 내부 운영 콘솔 후보. 교육 서비스 화면을 대체하기 전에 커스텀 UI, 모바일, 별도 호스팅의 비용을 확인한다. |
| 인증·DB | [Supabase](https://github.com/supabase/supabase), [Keycloak](https://github.com/keycloak/keycloak), [PocketBase](https://github.com/pocketbase/pocketbase) | PostgreSQL·인증·권한 정책을 묶을 수 있는 Supabase를 운영 구조의 우선 실험 후보로 선정. Keycloak은 독립 인증 대안, PocketBase는 단일 서버 대안이며 기존 GitHub 저장소의 이전 공지를 확인했다. 운영 호스팅과 격리는 미검증. |
| 지식 기반 상담 | [Dify](https://github.com/langgenius/dify), [AnythingLLM](https://github.com/Mintplex-Labs/anything-llm) | 검색·상담 흐름을 제공하는 완성형 도구. 운영 라이선스, 모델과 추론 비용, 도장별 검색 범위 및 검토 절차 검증 필요. |
| 보고서·PDF | [Gotenberg](https://github.com/gotenberg/gotenberg) | 문서 변환 서버 후보. 한글 PDF 품질과 인증된 생성 요청, 호스팅 비용 확인 필요. |
| 사진·포트폴리오 | [Immich](https://github.com/immich-app/immich) | 별도 사진 서비스 후보. 미성년자 자료의 접근·삭제·보존 및 운영비 검증 필요. |
| 일정 | [Cal.com](https://github.com/calcom/cal.com), [FullCalendar](https://github.com/fullcalendar/fullcalendar) | 완성형 예약 서버와 완성형 클라이언트 모듈을 비교. 이번 목적은 수업 일정과 개인 평가·목표 기록의 동시 조회이므로 서버 운영이 없는 FullCalendar Standard를 채택. |
| 게임·스마트TV | [Godot](https://github.com/godotengine/godot), [Jellyfin Web](https://github.com/jellyfin/jellyfin-web) | 게임의 브라우저 내보내기와 TV 리모컨 탐색의 참조 후보. 콘텐츠 재사용이나 TV 실기기 호환은 별도 검증. |
| 백업 | [Kopia](https://github.com/kopia/kopia) | 운영 서버 스냅샷 후보. 저장 위치 비용과 업무 DB 시점 복원은 별도 설계. |

후보 목록은 GitHub 공개 저장소 조회에 기반한다. FullCalendar 외 후보는 채택·실행 완료 상태가 아니다. FullCalendar는 npm 정식 배포물과 GitHub 릴리스 식별자, MIT 원문, 공식 배포 조건과 공개 취약점 데이터베이스를 확인했다. [공식 라이선스](https://fullcalendar.io/license) · [코어 패키지 조회](https://security.snyk.io/package/npm/%40fullcalendar%2Fcore/6.1.20)

## 통합한 운영 흐름

수련·평가 예정·선수팀 훈련 등록과 수정, 월간·목록 탐색, 기록 유형 필터, 선택 수련생의 완료 평가 및 목표 기한을 한 화면에 연결했다. 달력에서 날짜를 선택하면 등록 폼에 적용되며 일정 항목을 클릭하면 수정할 수 있다. 기존 v1 백업에 일정 컬렉션이 없으면 빈 일정으로 읽고 나머지 자료를 보존한다. 개인 기록은 선택한 수련생만 달력에 보이며, 이는 표시 범위 제어다. 운영 권한 검증에는 인증된 서버가 필요하다.

달력 날짜 계산, 월간·목록 렌더링, 이동, 이벤트 클릭 처리에는 검증된 모듈을 사용했다. 도메인 매핑과 로컬 백업 호환에 개발을 집중했으며, 동일 기능을 직접 구현하는 데 필요한 시간은 실측하지 않았다.

## 운영 전환 순서

1. 가상 v1 백업으로 서버 적재를 별도로 시험하고 원본·적재·재내보내기를 대조한다.
2. 도장 내 역할, 다른 도장 접근 거부, 충돌, 복원을 통과한 후 공개 검증 경로와 별도로 운영 API를 연결한다.
3. 선수팀 일정에 훈련 계획과 평가를 연결한다. 이후 AI 상담과 게임·TV를 독립 모듈로 검증한다.
