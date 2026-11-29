# 운영 데이터 이전 리허설

이 디렉터리는 공개 Pages 배포 경로 밖에 있다. PGlite 0.3.15(로컬 검증 의존성, Apache-2.0 패키지 라이선스)에서 PostgreSQL 행 수준 정책과 브라우저 백업 호환성을 재현한다. 실제 데이터, 서버 주소, 사용자 자격 증명은 사용하지 않는다.

```sh
npm pack @electric-sql/pglite@0.3.15 --pack-destination /tmp
mkdir -p /tmp/pilsal-pglite
tar -xzf /tmp/electric-sql-pglite-0.3.15.tgz -C /tmp/pilsal-pglite
node backend/rehearsal/check.mjs /tmp/pilsal-pglite/package/dist/index.js
```

실행 결과는 구형 v1 가상 수련생 1,000명의 JSON 왕복 일치, 일정이 있는 백업 왕복 일치, 두 도장의 교차 쓰기·읽기 제한, 읽기 전용 역할의 쓰기 거부, 오래된 리비전 갱신 거부를 통과했다. 리비전 확인은 검증된 쿼리의 조건이며 현재 SQL 정책 자체의 의무가 아니다. 운영에서는 제한된 RPC 또는 서비스 경계에서 이 조건을 강제해야 한다. 이 실험의 고정 DB 역할은 테스트용이며 실제 로그인과 토큰 수명, 개인정보 처리, 관리 계정의 접근은 검증 범위 밖이다. 실제 인증 서비스 연결 전 운영 권한 정책과 보존·복원 검증이 필요하다.
