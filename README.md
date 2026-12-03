<div align="center">

# 📚 암기준섹 (Amgi Junsuk)

**준섹이와 함께하는 차세대 지능형 단어 암기, AI 퀴즈 및 소셜 단어장 플랫폼**

[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_PostgreSQL-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Express](https://img.shields.io/badge/Express-4.18-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)

[핵심 기능](#-핵심-기능-명세) • [화면 갤러리](#-실제-어플리케이션-화면-갤러리) • [공유 및 권한 모델](#-구체적-공유--보안-권한-모델) • [Excel 업그레이드 업로드](#-excel-단어장-대대적-업그레이드) • [아키텍처](#-아키텍처-및-기술-스택) • [시작하기](#-시작하기-getting-started)

</div>

---

## 🚀 프로젝트 개요 (Overview)

**암기준섹**은 개인 맞춤형 단어장 생성부터 **Google Docs 스타일의 정교한 비공개 링크 공유 및 3단계 권한 제어**, **챕터 자동 상속을 지원하는 업그레이드된 Excel 단어장 업로드**, **6가지 맞춤형 학습·퀴즈 모드(객관식, 주관식, 짝짓기, AI 출제 등)**, **실시간 조회수 및 방문자 분석**, **PWA 오프라인 동기화**까지 완벽하게 지원하는 프로덕션 레벨의 지능형 웹 애플리케이션입니다.

---

## 📷 실제 어플리케이션 화면 갤러리 (App Gallery)

<div align="center">

### 1. 🔐 Google Docs 스타일의 정교한 비공개 링크 및 공유 허용 단계 설정
<p><em>링크가 있는 모든 사용자 / 초대된 사용자만 선택 및 3단계 공유 허용 단계(일반, 제한적 허용, 완전 허용) 설정 화면</em></p>
<img src="/public/assets/aistudio/Screenshot_20261202_083143_Chrome_9ccb3425.jpg" alt="Google Docs 스타일 비공개 링크 공유 설정 화면" width="85%" style="border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.1);" />

<br/><br/>

### 2. 🛡️ 공유 허용 단계 선택 카드 (일반·제한적·완전 허용)
<p><em>공유된 단어장에 대해 내 단어장으로의 이동, 수정, 엑셀 다운로드, 프린트 권한을 단계별로 엄격하게 제어합니다.</em></p>
<img src="/public/assets/aistudio/Screenshot_20261202_083200_Chrome_f569e02e.jpg" alt="공유 허용 단계 선택 UI" width="85%" style="border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.1);" />

<br/><br/>

### 3. 👁️ 공유 단어장 실시간 조회수 및 방문자 상세 분석 위젯
<p><em>동일 계정·기기 기준 중복 없는 정확한 조회수 집계 및 10회 미만 방문자 상세 이력(한국 시간 기준) 표시</em></p>
<img src="/public/assets/aistudio/Screenshot_20261202_081346_Chrome_b7cc1a1c.jpg" alt="공유 단어장 실시간 조회수 분석 화면" width="85%" style="border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.1);" />

</div>

---

## 💡 핵심 기능 명세 (Core Features)

### 1. 📊 대대적으로 업그레이드된 Excel & CSV 단어장 업로드
- **챕터 자동 상속(Fill-down) 기능**: 첫 번째 행이나 단원이 바뀔 때만 챕터명을 입력하고 아래 빈칸으로 두면, 새로운 챕터가 나타날 때까지 이전 챕터로 자동으로 상속되어 그룹화됩니다.
- **다양한 상세 속성 파싱**: 단어, 뜻, 예문 뿐만 아니라 **발음기호(Pronunciation)**, **유의어(Synonyms)**, **반의어(Antonyms)**, **파생어(Derivatives - 예: `돕다:help, 도움:helpful`)**, **품사**, **메모**, **사용 빈도(1~5)**, **난이도(1~5)**를 한 번에 업로드할 수 있습니다.
- **단어장 종류 및 분류**:
  - **단어형**: 영어, 중국어, 일본어, 한국어 언어 선택 지원
  - **퀴즈형 / 빈칸형**: 과목명(예: 한국사, 과학, 수능 국어 등) 직접 입력 및 분류 지원

### 2. 🔐 Google Docs 스타일의 정교한 공유 & 3단계 권한 제어
- **일반 액세스 범위**:
  - **링크가 있는 모든 사용자 (`anyone`)**: 전용 링크를 가진 누구나 단어장 접근 가능
  - **초대된 사용자만 (`invited`)**: 이메일 주소(`invitedEmails`)로 초대된 로그인 사용자만 접근 가능 (비로그인 시 로그인 유도, 미초대 시 접근 거부 화면 표시)
- **3단계 공유 허용 단계 (Share Permission Levels)**:
  - **일반 단계 (`standard` - 기본값)**: 공유 단어장 내에서 보기·학습·퀴즈만 가능 (내 단어장으로 가져오기, 수정, 엑셀 다운로드, 프린트 전면 차단)
  - **제한적 허용 단계 (`restricted_copy`)**: 내 단어장으로 옮기기(가져오기)는 가능하나, 가져온 후에도 단어장/단어 수정 및 엑셀 다운로드·프린트는 차단
  - **완전 허용 단계 (`full`)**: 내 단어장으로 옮겨서 수정, 엑셀(`xlsx`) 다운로드, 프린트, 시험지 내보내기를 모두 자유롭게 허용

### 3. 🧠 6가지 지능형 퀴즈 및 AI 학습 시스템
- **6가지 맞춤형 학습 모드**:
  - **객관식**: 뜻 ⇄ 단어 전환, 보기 개수(3~6개) 조절
  - **주관식**: 직접 키보드로 정답 타이핑 입력 암기
  - **단어 짝짓기**: 동적 교체 모드 지원 (맞춘 단어가 사라지고 새로운 단어가 실시간으로 등장)
  - **단어로 문장 작성**: 제시된 단어로 영작 후 Google Gemini AI 실시간 채점 및 피드백
  - **AI 맞춤 출제**: 난이도(하, 중, 상, 극상) 및 커스텀 요청사항 반영 AI 문제 생성
  - **모든 유형 랜덤 풀기 및 통합 퀴즈**: 여러 단어장을 한 번에 묶어 종합 테스트
- **스마트 세션 복구**: 브라우저를 닫거나 새로고침해도 진행 중인 퀴즈의 진도, 오답 노트, 정답 기록이 정확히 복원됩니다.

### 4. 👁️ 실시간 조회수 및 방문자 분석
- **중복 없는 정확한 집계**: 동일 계정(`userId`) 또는 동일 기기(`deviceId`) 기준 24시간 내 중복 방문을 1회로 처리하며, 단어장 소유자 본인의 조회수는 자동으로 제외됩니다.
- **방문자 상세 기록**: 조회수가 10회 미만인 경우에 한해 방문자 이름(비공개 설정 사용자 제외), 접속 기기, 한국 시간(KST) 기준 첫 방문 시각을 투명하게 확인 가능합니다. (10회 이상 시 조회수 자체는 정상 누적되되 방문자 상세 목록만 숨겨집니다.)

---

## 🏗️ 아키텍처 및 기술 스택 (Architecture & Tech Stack)

```text
[Client Layer]
 React 18 + TypeScript + Vite + Tailwind CSS + Radix UI + Framer Motion
      │ (REST API & Supabase Client SDK)
      ▼
[Backend & Middleware Layer]
 Express API Server (Node.js / tsx) ──► 파일 기반 분석 스토어 (data/app-analytics.json)
      │
      ▼
[Database & Cloud Layer]
 Supabase PostgreSQL (RLS 보안 정책, Auth, Storage 버킷)
```

- **Frontend**: React SPA, TypeScript, Tailwind CSS v3, Lucide Icons, SheetJS (`xlsx`)
- **Backend**: Express REST API (`server.ts`) mounted with Vite middleware in development
- **Database**: Supabase PostgreSQL (`vocabularies`, `chapters`, `words`, `bookshelves`, `user_roles`)

---

## 🔌 주요 API 엔드포인트 명세 (API Routes)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/share-links` | 비공개 링크 생성 및 액세스 범위(`anyone`/`invited`), 이메일 목록, 허용 단계 설정 |
| `GET` | `/api/share-links/resolve/:token` | 공유 토큰 검증 및 초대 이메일/권한 확인 |
| `GET` | `/api/share-links/vocab/:vocabId` | 링크 공유된 단어장 번들(단어장+챕터+단어) 로드 |
| `POST` | `/api/vocabularies/register-clone` | 공유 단어장을 내 단어장으로 복제할 때 허용 단계(`restricted_copy`/`full`) 기록 |
| `GET` | `/api/vocabularies/restrictions` | 현재 기기/계정의 클론된 단어장별 권한 제한 여부 조회 |
| `POST` | `/api/analytics/vocab-view` | 공유 단어장 조회수 기록 (중복 및 소유자 필터링 적용) |
| `GET` | `/api/analytics/vocab-views/:vocabId` | 단어장 조회수 및 방문자 상세 목록 조회 |
| `POST` | `/api/analytics/site-visit` | KST 기준 일별 사이트 방문 집계 |

---

## 📂 디렉터리 구조 (Directory Structure)

```text
src/
  components/     공통 UI 및 도메인 컴포넌트 (ShareSettingsCard, PrintWordList, WordManager 등)
  hooks/          인증 상태 및 오프라인 네트워크 훅
  lib/            정답 매칭 정규화(answerMatching), 시험지 생성(quizTestPaper), 세션 스토리지
  pages/          라우트 페이지 (Dashboard, VocabularyDetail, EditVocabulary, ExcelUpload 등)
  services/       Supabase 및 Express 분석/공유 API 통신 클라이언트 (analyticsApi.ts)
  utils/          디바이스 ID 생성, 이미지 압축 업로드, 로컬 단어장 도우미
server/
  index.ts        Express 서버 진입점 및 라우트 마운팅
  routes/         admin, analytics, extractVocabulary, generateAiQuiz 등 엔드포인트 핸들러
  utils/          JSON 기반 원자적 파일 스토어 (analyticsStore.ts)
```

---

## 🛠️ 시작하기 (Getting Started)

### 1. 사전 요구사항
- Node.js 18+ 및 npm

### 2. 설치 및 실행
```bash
# 의존성 패키지 설치
npm install

# 개발 서버 실행 (Vite + Express API 서버 통합 구동)
npm run dev

# 프로덕션 빌드
npm run build
```

---

## 📄 라이선스 (License)
MIT License
