# 가상 백업 서버 실행과 복구

Node 22.13 이상. 새 패키지 설치 없이 개인 PC에서 실행한다. 공개 GitHub Pages는 기존 브라우저 저장을 계속 사용하며 이 API에 연결되지 않는다. 실제 정보 입력 및 외부 접속 설정은 운영 보안 검증 후 별도 승인 범위다.

## 로컬 시작

```sh
mkdir -p .pilsal-local
chmod 700 .pilsal-local
(umask 077; node --input-type=module <<'JS' > .pilsal-local/credentials.json
import {randomBytes,createHash} from 'node:crypto';
const token = randomBytes(32).toString('base64url');
console.log(JSON.stringify({token,auth:[{dojo:'dojo-a',role:'owner',tokenHash:createHash('sha256').update(token).digest('hex')}]}));
JS
)
export PILSAL_SYNTHETIC_DB=.pilsal-local/education.sqlite
export PILSAL_SYNTHETIC_AUTH="$(node -p 'JSON.stringify(require("./.pilsal-local/credentials.json").auth)')"
node backend/start.mjs
```

브라우저에서 http://127.0.0.1:3101/ 를 열고 도장 코드 `dojo-a`와 위에서 생성한 접속 토큰으로 접속한다. 가상 교육 백업을 고르면 기록 수를 먼저 확인할 수 있다. 반영 후 최신 버전을 JSON으로 내려받거나 소유자로 이전 버전을 복원할 수 있다. 새로고침하면 접속 토큰을 다시 입력해야 한다.

명령줄에서도 같은 작업을 할 수 있다. 별도 터미널에서 교육 관리 화면의 가상 JSON 백업을 `.pilsal-local/backup.json`에 저장한 경우 아래 명령으로 첫 버전을 가져온다. 인증 파일은 공유하거나 커밋하지 않는다.

```sh
pilsal_token="$(node -p 'require("./.pilsal-local/credentials.json").token')"
pilsal_api=http://127.0.0.1:3101/api/dojos/dojo-a/education
curl -fsS -i -H "Authorization: Bearer $pilsal_token" "$pilsal_api"
curl -fsS -i -X PUT -H "Authorization: Bearer $pilsal_token" -H 'If-Match: "0"' \
  -H 'Content-Type: application/json' --data-binary @.pilsal-local/backup.json "$pilsal_api"
curl -fsS -H "Authorization: Bearer $pilsal_token" "$pilsal_api/revisions"
```

조회 결과의 `document`는 교육 관리 JSON 형식이다. 갱신할 때 조회 응답의 ETag를 If-Match로 사용한다. 소유자가 이전 버전 1로 복원하는 예에서 현재 ETag가 2라면 다음과 같다.

```sh
curl -fsS -i -X POST -H "Authorization: Bearer $pilsal_token" \
  -H 'If-Match: "2"' "$pilsal_api/restore/1"
```

복원 후 최신 버전은 3이며 버전 2는 이력에 남는다. 읽기 전용은 조회만, 지도자는 조회와 전체 스냅샷 교체, 소유자는 복원과 최근 30개 버전 조회를 추가로 사용할 수 있다. 도장 식별자와 권한은 토큰에 연결한 설정에서 얻는다. 409 응답은 최신 데이터를 다시 읽고 충돌을 해결하라는 뜻이다. 자동 덮어쓰기는 하지 않는다.

## 출시에 남은 조건

이 프로그램은 합성 데이터용 루프백 API다. 서버 종료 후 다른 서비스에서 운영하려면 별도 HTTPS·인증 제공자·역할 회수·보안 로깅·스냅샷 보존/삭제 정책·외부 복구 및 실제 기기 동기화 검증이 필요하다. 단일 파일의 스냅샷 이력은 별도 매체의 재해 복구 백업을 대체하지 않는다. 운영 중 DB 파일을 그대로 복사하는 방식의 복원은 검증 범위에 포함하지 않는다. 기능 롤백은 이전 Git 커밋으로 돌아가고, 가상 기록 롤백은 소유자가 승인한 버전 복원으로 수행한다.

## 접속 권한 회수

소유자는 관리 화면에서 같은 도장의 지도자·조회 전용 권한을 회수할 수 있다. 권한 식별자는 원본 토큰과 별개이며 목록에 토큰은 표시되지 않는다. 확인 후 회수된 토큰의 새 요청은 거절된다. 교육 백업 복원과 서버 재시작 후에도 회수 상태는 유지된다. 접근을 다시 발급하려면 기존 설정에서 해당 자격을 새 토큰으로 교체한다. 소유자 토큰은 서버 설정에서 관리한다.

## 교육 업무 연결

동일 로컬 서버에서 소유자와 지도자 토큰은 같은 도장의 최신 데이터를 읽는다. 운영 화면에서 가상 수련생 등록, 기술 평가 저장, 성장 결과지 확인 및 A4 인쇄를 할 수 있다. 다른 창에서 변경한 내용은 ‘최신 버전 조회’로 불러온다. 이전 버전 위에서 편집하려 하면 저장이 거부된다. 현재 로컬 루프백 전용으로 원격 기기 동기화, 사용자 초대 및 운영 로그인은 별도 검증 대상이다.

현장 평가는 수련생 번호로 검색하고, 과정·기술·평가일을 고른다. ‘저장 후 다음 미평가 수련생’은 현재 검색 범위에서 같은 과정·기술·날짜의 평가 기록이 없는 다음 수련생을 연다. 관장 화면은 화면이 열려 있고 확인 대기 중인 작업이 없을 때 10초 간격으로 서버 버전을 조회한다. 충돌이 발생하면 수동으로 최신 버전을 조회한 뒤 재시도한다.
