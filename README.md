<div align="center">

# 📚 암기준섹 (Amgi Junsuk)

**준섹이와 함께하는 차세대 지능형 단어 암기 및 소셜 단어장 플랫폼**

[![React](https://img.shields.io/badge/React-18.2-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.3-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_PostgreSQL-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Express](https://img.shields.io/badge/Express-4.18-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)

[기능 소개](#-핵심-기능-명세) • [아키텍처](#-아키텍처-및-기술-스택) • [공유 및 권한 모델](#-구체적-공유--보안-권한-모델) • [시작하기](#-시작하기-getting-started) • [디렉터리 구조](#-디렉터리-구조)

</div>

---

## 🚀 프로젝트 개요

**암기준섹**은 개인 맞춤형 단어장 작성부터 AI 자동 단어 추출, 6가지 멀티 유형 퀴즈(객관식, 주관식, 짝짓기, AI 출제, 문장 작성 등), Google Docs 스타일의 정교한 링크 공유 권한 제어, 실시간 조회수 분석 및 PWA 오프라인 동기화까지 완벽하게 지원하는 프로덕션 레벨의 웹 애플리케이션입니다.

---

## 💡 핵심 기능 명세 (Core Features)

### 1. 🧠 지능형 퀴즈 및 AI 학습 시스템
- **6가지 맞춤형 학습 모드**:
  - **객관식**: 뜻 ⇄ 단어 전환, 보기 개수(3~6개) 조절 가능
  - **주관식**: 직접 키보드로 단어 타이핑 암기
  - **단어 짝짓기**: 동적 교체 모드 지원 (맞춘 단어가 사라지고 새 단어 등장)
  - **단어로 문장 작성**: 주어진 단어로 영작 후 Google Gemini AI 실시간 채점
  - **AI 맞춤 출제**: 난이도(하, 중, 상, 극상) 및 커스텀 요청사항 반영 문제 생성
  - **모든 유형 랜덤 풀기 및 통합 퀴즈**: 여러 단어장을 한 번에 묶어 통합 테스트
- **스마트 세션 복구**: 브라우저를 닫거나 사이트가 꺼져도 진행 중이던 퀴즈의 진행률, 오답률, 정답 기록이 동일하게 복원됩니다.

### 2. 🔐 Google Docs 스타일의 정교한 공유 & 권한 제어
- **공개 및 비공개 링크 액세스 범위**:
  - **링크가 있는 모든 사용자 (`anyone`)**: 링크만 있으면 누구나 접근 가능
  - **초대된 사용자만 (`invited`)**: 등록된 이메일 주소(`invitedEmails`)를 가진 로그인 사용자만 접근 가능 (비로그인 시 자동 로그인 유도, 미초대 시 접근 거부 화면 표시)
- **3단계 공유 허용 정책 (Share Permission Levels)**:
  - **일반 단계 (`standard` - 기본값)**: 공유 단어장 내에서 보기·학습·퀴즈만 가능 (내 단어장으로 가져오기, 수정, 엑셀 다운로드, 프린트 불가)
  - **제한적 허용 단계 (`restricted_copy`)**: 단어장을 `'내 단어장'`으로 가져오기(`클론`) 가능, 단 가져온 후에도 단어장/단어 수정 및 엑셀 다운로드·프린트·시험지 내보내기는 차단
  - **완전 허용 단계 (`full`)**: 내 단어장으로 가져와서 수정, 엑셀(`xlsx`) 다운로드, 프린트, 시험지 내보내기 모두 전면 허용

### 3. 👁️ 실시간 조회수 및 방문자 분석
- **중복 없는 정확한 집계**: 동일한 계정(`userId`) 또는 동일한 기기(`deviceId`) 기준 24시간 내 중복 방문을 1회로 처리하며, 단어장 소유자 본인의 조회는 자동 제외됩니다.
- **방문자 상세 기록**: 조회수가 10회 미만인 경우에 한해 방문자 이름(비공개 설정 사용자 제외), 접속 기기, 한국 시간(KST) 기준 첫 방문 시각을 투명하게 확인 가능합니다.
- **관리자 대시보드 통계**: 오늘 및 어제 KST 기준 사이트 전체 순 방문자 조회수 집계 제공.

### 4. ⚡ 오프라인-우선(Offline-First) 및 PWA
- **IndexedDB & LocalStorage 이중화**: 인터넷 연결이 끊긴 오프라인 환경에서도 로컬 단어장 조회, 단어 추가/수정, 퀴즈 풀이가 가능하며 온라인 복귀 시 Supabase와 자동 동기화됩니다.
- **PWA 설치 지원**: 홈 화면 추가 및 오프라인 앱셸 캐싱 제공.

---

## 📷 화면 미리보기 (Screenshots)

<div align="center">
  <img src="/public/assets/aistudio/Screenshot_20261202_081346_Chrome_b7cc1a1c.jpg" alt="공유 단어장 실시간 조회수 및 방문자 상세 분석 화면" width="90%"/>
  <p><em>공유 단어장 실시간 조회수 및 방문자 상세 분석 위젯 (조회수 10회 미만 방문자 이력 표시)</em></p>
</div>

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
 Supabase PostgreSQL (RLS 보안 정책, Auth, Storage 버킷, Edge Functions)
```

- **Frontend**: React SPA, TypeScript, Tailwind CSS v3, Lucide Icons, SheetJS (`xlsx`)
- **Backend**: Express REST API (`server.ts`) mounted with Vite middleware in development
- **Database**: Supabase PostgreSQL (`vocabularies`, `chapters`, `words`, `bookshelves`, `user_roles`, `trusted_devices`)

---

## 🔌 주요 API 엔드포인트 명세 (API Routes)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/share-links` | 비공개 링크 생성 및 액세스 범위(`anyone`/`invited`), 이메일 목록, 허용 단계 설정 |
| `GET` | `/api/share-link/resolve/:token` | 공유 토큰 검증 및 초대 이메일/권한 확인 |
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
  pages/          라우트 페이지 (Dashboard, VocabularyDetail, EditVocabulary, Admin 등)
  services/       Supabase 및 Express 분석/공유 API 통신 클라이언트 (analyticsApi.ts)
  utils/          디바이스 ID 생성, 이미지 압축 업로드, 로컬 단어장 도우미
server/
  index.ts        Express 서버 진입점 및 라우트 마운팅
  routes/         admin, analytics, extractVocabulary, generateAiQuiz 등 엔드포인트 핸들러
  utils/          JSON 기반 원자적 파일 스토어 (analyticsStore.ts)
supabase/
  functions/      Edge Functions (AI 퀴즈 출제, OTP 이메일 인증 등)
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

### 3. 환경 변수 설정
루트 디렉터리의 `.env.example` 파일을 복사하여 `.env`를 생성하고 Supabase 프로젝트 URL 및 Anon Key를 설정하세요.

---

## 📄 라이선스 (License)
MIT License
