# 구독상회 — 1년치 구독 영수증

> 매달 조금씩, 1년이면 영수증 한 장.

지금 쓰는 구독을 주문서에 적으면 앞으로 1년 동안 낼 돈을 감열지 영수증으로 뽑아주는 웹앱.

## 화면 구성

| 단계 | 내용 |
| --- | --- |
| 01 주문서 작성 | 품목·금액(원/USD)·주기·분류·결제 기준일·구독 시작일, 여러 서비스 한 번에 추가 |
| 02 영수증 | '앞으로 1년' / '지금까지(누적)' 전환, 마트·편의점·카페·다방 테마, ✂ 해지 시뮬레이션, 계산 제외·삭제 시 상태 도장. 품목 클릭 시 수정 |
| 공유 | 구독 목록 포함/합계만 선택, 이미지 저장(PNG), 링크 복사, 결산 카드(9:16), 인쇄·PDF |
| 03 결제 일정표 | 탁상 달력 형태의 월별 결제일, 월 결제 요약, 30일 이내 D-day 목록, **캘린더 내보내기(.ics)** |
| 04 계산대 서랍 | 환율, 환산 기준가(예시값, 직접 수정), JSON 백업·복원, 앱 설치 안내 |

- 메인 화면은 데스크톱에서 주문서·영수증·결제 일정을 한 페이지에 표시함. 모바일에서는 같은 페이지 안에서 입력·영수증·결제 일정을 탭으로 전환함
- 첫 화면의 영수증은 저장되지 않는 예시이며, 구독을 입력하면 실제 1년 합계 미리보기로 바뀜
- 주문서는 품목·금액·주기를 먼저 보여주고, 분류·날짜는 필요할 때 펼침. 서비스 여러 개를 고른 뒤 실제 결제 금액을 입력해 한 번에 추가할 수 있음
- 추가 후 이전 항목의 통화·주기·분류·날짜가 다음 입력에 남지 않음
- 결제일 기준 반복 계산. 31일 결제는 짧은 달에 말일로 처리함
- 결제 기준일과 구독 시작일은 별도 입력임. 미래 일정은 결제 기준일(없으면 시작일), 누적 추정은 시작일을 사용함. 이전 저장 데이터의 결제일을 시작일로 추정하지 않음
- 두 날짜 모두 미입력인 구독은 1년 계산에 주기별 기본 횟수(주 52 / 월 12 / 연 1)를 적용함. 시작일 미입력 구독은 누적 모드에서 제외함
- 브라우저 저장 실패 시 경고함. 구독 3개 이상이면 입력 화면에 백업 파일 버튼을 표시함
- 첫 방문 예시는 실제 가격이 아닌 어림값이며, 예시 항목만 한 번에 지우고 내 구독을 입력할 수 있음
- 영수증 화면과 저장 이미지는 같은 줄 데이터(`src/receiptRows.ts`)로 그림
- 공유 기본값은 '합계만'. 화면의 상세 영수증과 공유 범위는 별도임. 목록 포함 공유 링크는 URL 해시(`#s=...`)에 구독 상세 정보를 담고, 공유 실행 시 확인함. 합계만 공유 링크(`#sum=...`)와 이미지는 합계·구독 수·기간·테마만 담음. 해시는 서버로 전송되지 않음
- 공유 링크를 가진 사람은 누구나 담긴 내용을 볼 수 있음. 해시 길이 제한을 넘는 상세 목록은 링크 복사를 막고 이미지·인쇄를 안내함
- 서버 없음. 데이터는 브라우저 `localStorage`에만 저장됨
- PWA: `manifest.webmanifest`, `sw.js`(프로덕션 빌드에서만 등록). 홈과 개인정보 처리방침은 오프라인에서도 열리도록 캐시함
- 캘린더 내보내기(`src/ics.ts`): RFC 5545 종일 일정 + 전날 오전 9시 알림(VALARM). 29~31일 월 결제·2월 29일 연 결제는 RRULE이 해당 달을 건너뛰므로 말일 보정 날짜 24회를 개별 일정으로 생성. 알림 표시 여부는 캘린더 앱 설정을 따름
- 로딩: 이미지 생성·결산 카드·캘린더 코드는 별도 청크로 분리 후 유휴 시간에 미리 받음. 폰트는 woff2만 사용(`vite.config.ts`의 `woff2Only`)
- 기본은 밝은 화면이며, 계산대 서랍에서 어두운 화면으로 전환할 수 있음. 모바일 대응, `prefers-reduced-motion` 대응

## 링크 미리보기(OG)

`index.html`과 `privacy.html`의 `__SITE_URL__`을 빌드 시 `https://gudok.woosday.com`으로 치환함 (`vite.config.ts`). 같은 주소로 `robots.txt`와 `sitemap.xml`을 생성함. 다른 주소로 빌드할 때만 `SITE_URL` 환경변수 지정.

## 검색 노출

- 홈(`/`)과 개인정보 처리방침(`/privacy`)만 사이트맵에 포함함. 공유 링크의 `#s=`·`#sum=` 내용은 사이트맵에 포함되지 않음
- 두 페이지의 canonical은 `gudok.woosday.com`을 가리킴. `subscription-mart.pages.dev`는 Cloudflare Bulk Redirect로 대표 주소에 301 이동하도록 설정함
- `https://gudok.woosday.com/robots.txt`와 `/sitemap.xml` 공개 응답 확인. Google Search Console의 `gudok.woosday.com` 도메인 속성은 Cloudflare DNS의 전용 CNAME으로 소유권을 확인했고, 사이트맵을 제출해 페이지 2개 처리 완료를 확인함. 인증용 CNAME을 삭제하면 소유권 확인이 풀릴 수 있음
- 네이버 서치어드바이저에서 사이트 소유 확인 후 `/sitemap.xml` 제출 완료. `index.html`의 `naver-site-verification` 태그를 유지해야 소유 확인이 지속됨
- Bing Webmaster Tools에서 사이트 소유 확인 후 `/sitemap.xml` 제출 완료. 메타 태그 확인이 대기 상태로 남아 `public/BingSiteAuth.xml`로 확인했으므로, 확인 파일을 유지해야 함. 제출 직후 사이트맵 상태는 `Processing`이었음
- 홈과 `/privacy`의 색인 생성을 요청함. 실제 Google 검색 결과 반영 여부는 Search Console의 URL 검사에서 추후 확인함
- 사이트맵 제출과 canonical은 검색 결과 노출을 보장하지 않음. 실제 색인 상태는 Search Console의 URL 검사에서 확인함

아이콘·OG 이미지 재생성 (Windows, Edge 필요):

```bash
powershell -ExecutionPolicy Bypass -File scripts/build-brand.ps1
```

## 기술 스택

| 항목 | 버전 |
| --- | --- |
| Vite | 8.4.x |
| React | 19.x |
| TypeScript | 6.0.x |
| 폰트 | Nanum Gothic Coding · Gowun Dodum (`@fontsource`, OFL-1.1, 자체 호스팅) |
| Vitest | 5.0.x |
| Node.js | 22.12+ (Vite 8·Vitest 5 요구사항) |

## 실행

```bash
npm install
npm run dev
```

## 검증

```bash
npm run check
```

lint → 테스트 → 빌드 → `npm audit --audit-level=high` 순서로 실행함. GitHub Actions(`.github/workflows/ci.yml`)도 같은 단계 실행함.

`npm run preview`는 `public/_headers`의 전역 보안 헤더를 적용하므로 CSP 위반을 배포 전에 확인할 수 있음. 경로별 캐시 헤더는 Cloudflare Pages 배포 후 확인.

## 보안

서버·DB·로그인이 없는 정적 사이트. 사용자 데이터는 브라우저 `localStorage`와 공유 링크 해시(`#s=`)에만 존재함.

| 항목 | 적용 내용 |
| --- | --- |
| CSP | 스크립트·스타일·폰트·이미지 모두 자기 출처만 허용. 인라인 스크립트·`eval` 불가. 인라인 style 속성만 허용(테마 색 변수용) |
| 클릭재킹 | `frame-ancestors 'none'`, `X-Frame-Options: DENY` |
| 기타 헤더 | `nosniff`, `Referrer-Policy: no-referrer`, `COOP: same-origin`, 불필요 브라우저 기능 `Permissions-Policy`로 차단 |
| HTTPS | Cloudflare Pages와 커스텀 도메인의 HTTPS 사용. 인증서·리다이렉트는 배포 후 실제 응답으로 확인 |
| 외부 입력 검증 | 공유 링크·백업 파일·저장소 값은 `parseData`로 형식·범위 검증. 이름 50자, 항목 200개, 해시 16,000자, 파일 1MB 상한. 프로토타입 키(`toString` 등) 차단 |
| XSS | 사용자 문자열은 React 텍스트로만 출력(`dangerouslySetInnerHTML` 미사용) |
| 장애 복구 | 렌더링 오류 시 `ErrorBoundary`가 백업·초기화 화면 표시 |
| 의존성 | `npm audit` CI 검사, Dependabot 주간 업데이트 |
| 보안 문의 | `/.well-known/security.txt` (RFC 9116). 빌드 시 생성, `Expires`는 빌드 시점 +1년이므로 1년 안에 재배포 필요 |
| 개인정보 처리방침 | `/privacy` (`privacy.html`). 브라우저 저장 항목, 공유 링크, 문의 메일, 호스팅 사업자(Cloudflare) 처리 내용 명시 |

잔여 위험

- 공유 링크에는 구독 이름·금액·결제일이 그대로 담김(암호화 아님). 링크를 받은 사람은 내용 확인 가능함
- `localStorage`는 같은 기기·브라우저 사용자가 열람 가능함
- 서비스 워커는 로컬 미리보기 창에서 등록 검증 불가. 배포 후 DevTools → Application에서 확인 필요함
- 서비스 워커 문제 발생 시: `public/sw.js`를 등록 해제 코드로 교체 후 재배포
- 문의 메일은 처리 완료 후 삭제한다는 개인정보 처리방침의 운영 약속을 실제 메일함에서도 지켜야 함

재검토 시점: 외부 스크립트·API·분석 도구 추가 시, 또는 의존성 major 업데이트 시

## Cloudflare Pages 배포 (무료 플랜, GitHub 자동 배포)

현재 `subscription-mart` Pages 프로젝트가 GitHub `master`에 연결되어 있음. `master`에 push하면 자동 배포되므로, 로컬 수정만 요청받은 작업은 push하지 않음.

1. GitHub `master` 브랜치에 최신 내용을 push
2. Cloudflare 대시보드 → Workers & Pages → Create application → Pages → Import an existing Git repository
3. GitHub 저장소 `wooseok50/subscription-mart` 연결. 프로덕션 브랜치 `master` 선택
4. 빌드 명령 `npm run build`, 출력 디렉터리 `dist`, 루트 디렉터리 저장소 루트 선택
5. 첫 배포 후 `*.pages.dev` 주소에서 동작 확인
6. Pages 프로젝트 → Custom domains → `gudok.woosday.com` 추가. 같은 Cloudflare 계정의 DNS 영역이면 확인 후 CNAME 자동 생성
7. 도메인 활성화와 HTTPS 응답 확인. 이후 `master` push마다 Pages가 자동 배포

배포 후 확인

- 보안 헤더: 브라우저 DevTools → Network → 문서 응답 헤더 (`public/_headers`)
- 링크 미리보기: 카카오톡 대화창에 주소 붙여넣기 (캐시 갱신은 카카오 개발자 사이트의 공유 디버거 사용)
- 서비스 워커: DevTools → Application → Service workers

Cloudflare Pages 무료 플랜 빌드 한도와 기능은 공식 문서에서 배포 전에 확인.
