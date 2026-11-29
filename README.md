# 🏡 우리집: 우리 가족만의 공간

아빠 · 엄마 · 아들(초4)이 **PC와 휴대폰 어디서든** 함께 쓰는 비공개 가족 웹사이트예요.

| 메뉴 | 할 수 있는 것 |
|---|---|
| 🏠 **홈** | 인사말, **아들의 오늘** 타임라인(학교→학원, 지금/다음 표시), 오늘·내일 일정, D-day, 공지, 최근 사진 |
| 🗓️ **캘린더** | TimeTree처럼 셋이 함께 쓰는 월간/주간 달력. 사람별 색깔, 여러 날 일정 막대, 공휴일, 준비물 체크리스트, 댓글, 이모지 반응, 사람별 필터 |
| 🔁 **주간 루틴** | 매주 반복되는 학교·학원·운동을 **캘린더와 따로** 시간표로 관리. 픽업 담당·선생님 연락처·준비물, **이번 주만 휴강/시간 변경**, 휴대폰에서는 하루씩 타임라인 |
| 📢 **공지** | 맨 위 고정, 중요 표시, 누가 확인했는지(읽음), 댓글 |
| 💬 **대화** | 실시간 가족 단톡방, 사진 전송, 큰 이모지 스티커, 안 읽은 사람 수 표시 |
| 📸 **앨범** | 앨범별 표지, 여러 장 한꺼번에 올리기, 월별 묶음, 전체 화면 넘겨보기, 하트, 사진 설명 |
| ⚙️ **설정** | 내 이름·색깔·캐릭터, 가족 이메일 관리, 다크 모드, 비밀번호 변경, 앱 설치 안내 |

- 🔒 **가족만 접근**: 등록된 이메일 + 이메일 인증을 마친 사람만 데이터를 읽고 쓸 수 있어요 (`firestore.rules`).
- ✉️ **어떤 이메일로든 가입**: 네이버·다음·카카오·회사 메일 등. 구글 로그인도 지원해요.
- 📱 **앱처럼 설치(PWA)**: 홈 화면에 추가하면 앱처럼 열리고, 인터넷이 잠깐 끊겨도 마지막 내용이 보여요.
- 🌙 다크 모드, 아이도 쓰기 쉬운 큰 버튼과 쉬운 말

- 🔔 **휴대폰 알림**: 일정·학원 루틴 시작 전, 픽업 담당 알림, 아침 7시 요약, 새 공지·대화 (GitHub Actions가 10분마다 무료로 보내요)
- 🚀 **자동 배포**: GitHub에 코드가 올라가면 자동으로 사이트에 반영돼요

👉 **PC 없이 설치하기: [`아이패드로-설치하기.md`](./아이패드로-설치하기.md) (추천)**
👉 PC로 설치하기: [`SETUP-가이드.md`](./SETUP-가이드.md)

## 개발자용
```bash
npm install
npm run demo      # Firebase 없이 샘플 데이터로 실행 (데모 모드)
npm run dev       # .env 설정 후 실제 Firebase 연결
npm run build     # 타입 검사 + 빌드
npm run deploy    # Firebase Hosting + Firestore 규칙 배포
npm test          # 알림 계산 로직 테스트
DRY_RUN=1 npm run notify   # 알림 시험 실행 (보내지 않고 목록만)
```
- `.github/workflows/deploy.yml`: main에 push하면 빌드하고 배포 (`firebase.env` + 비밀값 `FIREBASE_SERVICE_ACCOUNT`)
- `.github/workflows/notify.yml`: 10분마다 `scripts/notify.mjs` 실행 → FCM 웹 푸시 (`public/push-sw.js`가 표시)
- 기술: React 18, TypeScript, Vite, Tailwind CSS, Firebase (Auth · Firestore · Hosting), vite-plugin-pwa
- `src/data/backend.ts`: 데이터 계층 인터페이스 (`firebaseBackend.ts`와 데모용 `demoBackend.ts`가 같은 인터페이스를 구현)
- `src/lib/photoStore.ts`: 사진 압축 후 Firestore 저장(무료) 또는 Storage 저장(선택)
- `src/lib/recurrence.ts`: 주간 루틴 계산 (이번 주 예외 반영)
- `.env`에 `VITE_USE_EMULATOR=true`를 넣으면 로컬 Firebase 에뮬레이터(auth 9099, firestore 8089)에 연결돼요.
