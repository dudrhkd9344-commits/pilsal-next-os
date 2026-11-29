# 제3자 오픈소스 고지

| 자산 | 버전 및 출처 | 라이선스 | 수정 |
|---|---|---|---|
| Lucide SVG 5개 | [1.84.0](https://github.com/lucide-icons/lucide/releases/tag/1.84.0), [44bfe3f3](https://github.com/lucide-icons/lucide/commit/44bfe3f3ba0ec3667e1d282aa639e9f1c9bfb975) | ISC, Feather 파생 아이콘에 적용되는 MIT 고지 포함 | SVG 원본은 수정하지 않음. PILSAL CSS에서 화면 색상만 지정 |

파일은 `src/education/lucide/`의 archive, chart-no-axes-combined, clipboard-check, printer, user-round입니다. [원본 라이선스 전체](src/education/lucide/LICENSE)를 함께 보관하고 정적 배포물에서도 공개합니다. 업스트림의 태그와 커밋에서 각각 파일을 읽어 내용 일치를 확인했습니다.

참고한 [공식 사용 문서](https://lucide.dev/guide/static)와 [Snyk 패키지 현황](https://security.snyk.io/package/npm/lucide-static)은 프로젝트와 관련 패키지 확인에 활용했습니다. 배포물은 패키지 실행 코드를 포함하지 않습니다. 테스트는 도입된 SVG 파일의 응답 형식, 내부 스크립트·외부 참조 유무와 고지 접근을 검사합니다.

## FullCalendar Standard

[GitHub release v6.1.20](https://github.com/fullcalendar/fullcalendar/releases/tag/v6.1.20), npm package `fullcalendar@6.1.20`. The unmodified standard browser bundle and MIT text are included at `src/education/fullcalendar/`. Bundle SHA-256: `b101204ba23e14478e957e284d58bba96fc7311021d0eeaf89fa5e65720c46c8`. The standard bundle supplies calendar views, event rendering and navigation. PILSAL supplies scheduling categories, backup compatibility, selected-student filtering and branded styling. No premium plugin, calendar service, CDN or user data upload is needed. The browser policy permits inline styles on the education route for FullCalendar's injected presentation styles and retains same-origin external scripts.
