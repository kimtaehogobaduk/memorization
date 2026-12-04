<div align="center">

<img src="public/icons/app-icon-192.png" alt="암기준섹 로고" width="110" />

# 📚 암기준섹 (Amgi Junsuk) — 완전 통합 기술 명세서 및 사용자 매뉴얼

**준섹이와 함께하는 차세대 지능형 단어 암기 · Excel/PDF AI 파싱 · Google Docs 스타일 정밀 공유 · 실시간 그룹 스터디 · PWA 오프라인 플랫폼**

<p>
  <img src="https://img.shields.io/badge/React-18.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.8.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-5.4.19-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4.17-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Express-5.2.1-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Supabase-17_Tables_%26_10_Edge_Fns-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Gemini_2.5_Flash_%2B_Cerebras-AI_Engine-4285F4?style=for-the-badge&logo=google&logoColor=white" alt="AI Engine" />
  <img src="https://img.shields.io/badge/PWA-Offline_IndexedDB-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA" />
</p>

> 본 문서는 **암기준섹** 애플리케이션의 **전체 44개 라우트(43개 기능 경로 + 404 폴백), 17개 데이터베이스 테이블, 28개 Express REST API, 10개 Supabase Edge Functions, 12열 Excel 파싱 명세, 6종 퀴즈 엔진, Google Docs형 3단계 공유 제어, KST 방문자 분석, 오프라인 IndexedDB 동기화 및 실제 구동 화면 캡처(48장)**를 빠짐없이 수록한 공식 통합 기술 백서이자 사용자 매뉴얼입니다.

</div>

---

## 📑 목차 (Table of Contents)

1. [프로젝트 개요 및 시스템 아키텍처](#1-프로젝트-개요-및-시스템-아키텍처)
2. [전체 페이지 라우트 및 내비게이션 총람 (44개 라우트)](#2-전체-페이지-라우트-및-내비게이션-총람-44개-라우트)
3. [시작하기: 스플래시, 랜딩, 인증(OTP·신뢰 기기) 및 인터랙티브 튜토리얼](#3-시작하기-스플래시-랜딩-인증otp신뢰-기기-및-인터랙티브-튜토리얼)
4. [Excel · CSV 단어장 제작 완전 가이드 (챕터 자동 상속 · 12열 규격 · 분류 체계)](#4-excel--csv-단어장-제작-완전-가이드-챕터-자동-상속--12열-규격--분류-체계)
5. [단어장 생성 4대 파이프라인 (직접 입력 · 단어 리스트 · PDF/이미지 AI 추출 · 100개 AI 자동 생성)](#5-단어장-생성-4대-파이프라인-직접-입력--단어-리스트--pdf이미지-ai-추출--100개-ai-자동-생성)
6. [단어장 상세 관리, 챕터 편집, 인라인 확장 편집기 및 팝업 플래시카드](#6-단어장-상세-관리-챕터-편집-인라인-확장-편집기-및-팝업-플래시카드)
7. [단어 리스트 프린트, 32색 컬러 커스터마이징 및 PDF 시험지 내보내기](#7-단어-리스트-프린트-32색-컬러-커스터마이징-및-pdf-시험지-내보내기)
8. [플래시카드 암기 모드, 예문 학습 및 IPA 발음 기호 가이드](#8-플래시카드-암기-모드-예문-학습-및-ipa-발음-기호-가이드)
9. [6종 지능형 퀴즈 엔진, AI 맞춤 출제, 스마트 복습 및 세션 복구 아키텍처](#9-6종-지능형-퀴즈-엔진-ai-맞춤-출제-스마트-복습-및-세션-복구-아키텍처)
10. [Google Docs 스타일 정밀 공유, 초대 액세스 제어 및 3단계 권한 모델](#10-google-docs-스타일-정밀-공유-초대-액세스-제어-및-3단계-권한-모델)
11. [실시간 조회수 집계, 방문자 상세 분석(KST) 및 프라이버시 제어](#11-실시간-조회수-집계-방문자-상세-분석kst-및-프라이버시-제어)
12. [소셜 스터디 그룹, 진도 랭킹, 가입 코드 및 실시간 그룹 채팅](#12-소셜-스터디-그룹-진도-랭킹-가입-코드-및-실시간-그룹-채팅)
13. [관리자 대시보드 및 플랫폼 운영 거버넌스](#13-관리자-대시보드-및-플랫폼-운영-거버넌스)
14. [오프라인 PWA, IndexedDB 동기화, PostgreSQL 스키마 및 API·Edge Function 전체 명세](#14-오프라인-pwa-indexeddb-동기화-postgresql-스키마-및-apiedge-function-전체-명세)
15. [개인 설정, 환경 변수, 빌드·테스트 가이드 및 문제 해결 FAQ](#15-개인-설정-환경-변수-빌드테스트-가이드-및-문제-해결-faq)

---

## 1. 프로젝트 개요 및 시스템 아키텍처

### 1.1 플랫폼 비전과 6대 핵심 가치

**암기준섹(Amgi Junsuk)**은 단순한 영단어 암기장을 넘어, **대용량 엑셀/PDF 자료의 구조화된 단어장 변환 → 다차원 암기 및 AI 기반 적응형 평가 → 세분화된 접근 권한을 갖춘 협업 공유 → 오프라인 환경 무중단 학습**까지 한 번에 연결하는 올인원 어휘·학습 플랫폼입니다.

| 핵심 축 | 구현 특징 및 기술적 차별점 |
| :--- | :--- |
| **1. 제로 허들 게스트 · 오프라인 우선** | 회원가입 없이도 `localStorage` 기반으로 단어장 생성·Excel 업로드·학습·일반 퀴즈·통계·설정을 즉시 이용할 수 있으며, 로그인 시 로컬 데이터를 클라우드로 자동 병합(`syncLocalDataToSupabase`)합니다. |
| **2. 지능형 Excel & AI 멀티모달 파싱** | **챕터 하향 상속(Fill-Down)**이 적용된 12열 Excel/CSV 템플릿, 단어 목록 일괄 입력 + AI 뜻 자동 완성, PDF(`pdfjs-dist`)·이미지 기반 **Gemini 2.5 Flash** 어휘 추출까지 지원합니다. |
| **3. 6종 퀴즈 & 정규화/AI 하이브리드 채점** | 객관식, 주관식, 동적 짝짓기, 랜덤 종합, 영작 문장 평가, AI 4단계 난이도 출제를 제공하며 오프라인 주관식 정규화(`answerMatching.ts`)와 AI 의미 유사도 판정을 결합했습니다. |
| **4. Google Docs형 3단계 공유 거버넌스** | 공개 단어장 외에 비공개 전용 링크(`/share/:token`), 이메일 초대 화이트리스트(`invitedEmails`), **일반 / 제한적 허용 / 완전 허용** 3단계 권한을 복제본까지 추적·강제합니다. |
| **5. 중복 없는 KST 실시간 조회 분석** | 계정·기기 기반 24시간 중복 차단, 소유자 본인 제외, 조회수 10회 미만 방문자 상세 기록 공개, 사용자 프라이버시(공유자 화면 내 이름 비공개, 관리자 예외 열람)를 구현했습니다. |
| **6. 스터디 그룹 & 실시간 Realtime 채팅** | 그룹별 목표 단어장 연동, 구성원 외운 단어·정답률 대시보드, 8자리 가입 코드 초대, `group_messages` 실시간 채팅, 리더/공동 리더 권한 관리를 제공합니다. |

---

### 1.2 전체 시스템 아키텍처 (3-Tier Hybrid Architecture)

```text
╔════════════════════════════════════════════════════════════════════════════════════════╗
║                            CLIENT LAYER (Browser / PWA App)                            ║
║  React 18.3 + TypeScript 5.8 + Vite 5.4 + Tailwind CSS + Radix UI + Framer Motion     ║
║                                                                                        ║
║  ┌──────────────────────┐  ┌──────────────────────┐  ┌──────────────────────────────┐  ║
║  │   State & Storage    │  │   Quiz & Learning    │  │    Network & PWA Shell       │  ║
║  │ • localStorage(Guest)│  │ • answerMatching.ts  │  │ • vite-plugin-pwa(generateSW)│  ║
║  │ • IndexedDB(Per-User)│  │ • quizSessionStorage │  │ • src/register-sw.ts         │  ║
║  │ • LogoProvider       │  │ • studyNotes.ts      │  │ • NetworkStatusBanner        │  ║
║  └──────────┬───────────┘  └──────────┬───────────┘  └──────────────┬───────────────┘  ║
╚═════════════╪═════════════════════════╪═════════════════════════════╪══════════════════╝
              │ HTTPS / REST (Bearer)   │ Supabase Client SDK         │ Web Speech / PDF
              ▼                         ▼                             ▼
╔═══════════════════════════════════════╗   ╔════════════════════════════════════════════╗
║      EXPRESS SERVER LAYER (:3000)     ║   ║      SUPABASE CLOUD LAYER (PostgreSQL)     ║
║      server/index.ts (Node/tsx)       ║   ║                                            ║
║                                       ║   ║ • Auth (Email/PW + OTP 2FA + Trusted Dev)  ║
║ • 27 REST Endpoints (/api/*)          ║◄──┤ • 17 Tables + RLS Policies + 7 SQL RPCs    ║
║ • Atomic JSON Store:                  ║   ║ • Realtime (group_messages WebSocket)      ║
║   data/app-analytics.json             ║   ║ • Storage Buckets (avatars, word/group img)║
║ • Local Avatar Store (data/avatars/)  ║   ║ • 10 Edge Functions (Deno Runtime):        ║
║ • AI Endpoints:                       ║   ║   admin-users, delete-user, extract-vocab, ║
║   - Gemini 2.5 Flash (PDF/Image OCR)  ║   ║   generate-ai-quiz, generate-vocabularies, ║
║   - Cerebras gpt-oss-120b (Quiz/Grade)║   ║   get-word-meaning, grade-sentence,        ║
║ • Dev: vite.middlewares / Prod: dist/ ║   ║   send-otp, verify-otp, validate-meaning   ║
╚═══════════════════════════════════════╝   ╚════════════════════════════════════════════╝
```

---

### 1.3 기술 스택 상세 매트릭스

| 계층 | 기술 / 라이브러리 | 버전 | 용도 및 적용 위치 |
| :--- | :--- | :--- | :--- |
| **Core UI** | React, React Router DOM, TypeScript | `18.3.1`, `6.30.1`, `5.8.3` | SPA 라우팅 (`src/App.tsx`), 전체 페이지 및 컴포넌트 |
| **Styling & Motion** | Tailwind CSS, tailwindcss-animate, Framer Motion, Lucide React | `3.4.17`, `12.23.24`, `0.462.0` | 다크/라이트/시스템 테마(`index.css`), 카드 플립·전환 애니메이션, SVG 아이콘 |
| **UI Primitives** | Radix UI (`dialog`, `tabs`, `select`, `slider`, `switch`, `alert-dialog`, `scroll-area` 등), Sonner | 최신 Radix + `1.7.4` | 접근성 준수 모달·탭·드롭다운 및 토스트 알림 |
| **State & Cache** | `@tanstack/react-query`, IndexedDB(Custom), `localStorage` | `5.83.0` | 서버/오프라인 단어장 스냅샷 및 게스트 상태 관리 |
| **Document & Print** | SheetJS (`xlsx`), `pdfjs-dist`, `html2pdf.js` | `0.18.5`, `6.1.200`, `0.14.0` | `.xlsx`/`.xls`/`.csv` 읽기·생성, PDF 텍스트 추출, A4 PDF 다운로드 |
| **Backend Server** | Express, CORS, Multer, tsx | `5.2.1`, `2.8.6`, `2.2.0`, `4.21.0` | 통합 서버 (`server/index.ts`), 분석·링크 공유·아바타·AI 프록시 라우트 |
| **Database & Auth** | `@supabase/supabase-js` | `2.110.0` | PostgreSQL CRUD, RLS 권한, Realtime 채팅, Storage 업로드, OTP 인증 |
| **PWA** | `vite-plugin-pwa` (`generateSW`) | `2.0.0` | 프로덕션 오프라인 앱 셸 캐싱 (`src/register-sw.ts` 경유 등록) |
| **AI Providers** | Google Gemini (`gemini-2.5-flash` / `2.0-flash`), Cerebras (`gpt-oss-120b`), Edge Functions | REST / Deno | 파일 어휘 추출, 뜻 자동 입력, AI 퀴즈 출제, 문장/주관식 의미 채점 |

---

### 1.4 프로젝트 디렉터리 구조

```text
amgi-junsuk/
├── docs/
│   └── screenshots/                # README 내장용 라이브 고해상도 캡처 PNG 48장
├── public/
│   ├── icons/                      # PWA 아이콘(192, 512), apple-touch-icon, favicon
│   ├── templates/
│   │   └── vocabulary-template.xlsx # 모든 기기 동일 제공용 사전 빌드 12열 표준 Excel 템플릿
│   └── manifest.webmanifest        # PWA 웹 앱 매니페스트
├── data/
│   ├── app-analytics.json          # 공유 링크, 권한 정책, 복제 맵, 조회수/방문자, 일일 사이트 방문 저장소
│   └── avatars/                    # 로컬 Express 폴백 업로드 아바타 이미지 저장소
├── server/
│   ├── config.ts                   # 환경 변수 로더 및 플레이스홀더 필터
│   ├── index.ts                    # Express 진입점 (28개 /api/* 라우트 + Vite/dist 서빙)
│   ├── routes/
│   │   ├── admin.ts                # /api/admin/users, /api/delete-user
│   │   ├── analytics.ts            # 공유 링크, 3단계 권한, 복제 추적, 조회수·프라이버시·사이트 방문
│   │   ├── extractVocabulary.ts    # PDF(pdfjs-dist) 및 이미지 -> Gemini 2.5 Flash 추출
│   │   ├── generateAiQuiz.ts       # AI 맞춤 퀴즈 생성 (Cerebras gpt-oss-120b)
│   │   ├── generateVocabularies.ts # 100개 공개 단어장 대량 생성 핸들러
│   │   ├── gradeSentence.ts        # 단어로 영작 문장 AI 채점
│   │   ├── profile.ts              # Base64 프로필 아바타 업로드/서빙 폴백
│   │   ├── validateMeaning.ts      # 주관식 뜻 유사도 AI 채점
│   │   └── wordMeaning.ts          # 단일 단어 뜻/예문/품사/유의어/반의어/파생어 자동 조회
│   └── utils/
│       ├── analyticsStore.ts       # Atomic Temp-Rename 파일 JSON 스토어 + KST 날짜 유틸
│       ├── json.ts                 # LLM JSON 복구 파서 (repairAndParseJSON)
│       └── supabase.ts             # 서버 측 Supabase Auth 토큰 검증 및 Admin REST 클라이언트
├── supabase/
│   ├── migrations/                 # PostgreSQL 스키마 및 RLS 마이그레이션 SQL (36개 파일)
│   └── functions/                  # Deno Edge Functions (10종)
├── src/
│   ├── assets/                     # 준섹 마스코트 PNG 14종 + splash-screen.jpg + .asset.json 포인터
│   ├── components/
│   │   ├── KaistNoticePopup.tsx    # 시즌 안내 모달 컴포넌트 (독립 모듈, App.tsx 미마운트)
│   │   ├── NetworkStatusBanner.tsx # 오프라인 감지 및 대기 중인 변경사항 동기화 배너
│   │   ├── OnlineOnly.tsx          # 오프라인 시 온라인 전용 기능 차단 안내 카드
│   │   ├── PrintWordList.tsx       # 32색 컬러·시험 모드·PDF 내보내기 모달
│   │   ├── ShareSettingsCard.tsx   # Google Docs형 공유 설정(링크·초대 이메일·3단계 권한) 다이얼로그
│   │   ├── WordManager.tsx         # 단어 인라인 편집/확장("더보기")/AI 자동입력/이미지 업로드 컴포넌트
│   │   ├── group/GroupChat.tsx     # 그룹 실시간 채팅 UI (Supabase Realtime)
│   │   ├── layout/                 # Header, BottomNav, LogoProvider, RotatingLogo
│   │   ├── tutorial/TutorialOverlay.tsx # 8단계 인터랙티브 앱 투어 모달
│   │   └── ui/                     # Radix 기반 shadcn 스타일 디자인 시스템 컴포넌트
│   ├── hooks/                      # useAuth, useOnlineStatus, useQuizSound, useTutorial
│   ├── integrations/supabase/      # client.ts, previewAuthStorage.ts, types.ts(17개 테이블 타입)
│   ├── lib/
│   │   ├── answerMatching.ts       # 오프라인/온라인 공통 타이핑 정답 정규화 엔진
│   │   ├── excelParser.ts          # 12열 Excel/CSV + 챕터 자동 상속 + 파생어 파서
│   │   ├── quizSessionStorage.ts   # 진행 중 퀴즈 자동 스냅샷 & 이어풀기 복원 엔진
│   │   ├── quizTestPaper.ts        # 문제집/정답지/해설 HTML 시험지 인쇄 생성기
│   │   └── studyNotes.ts           # 전역 및 단어장 스코프 즐겨찾기(Star) 스토리지 엔진
│   ├── pages/                      # 32개 라우트 페이지 컴포넌트 + NotFound
│   ├── services/
│   │   ├── analyticsApi.ts         # Express 분석·공유·권한 클라이언트 + 복제본 로컬 캐시
│   │   ├── api.ts                  # Supabase Edge Function 래퍼 (AI 추출/퀴즈/채점/관리자)
│   │   ├── localStorageService.ts  # 비로그인 게스트 단어장/단어 localStorage CRUD
│   │   └── offlineVocabularyService.ts # 로그인 사용자별 IndexedDB 스냅샷 & 오프라인 뮤테이션 큐
│   └── utils/                      # deviceId.ts, imageUpload.ts, localVocabHelper.ts, syncLocalData.ts
└── tests/
    ├── answerMatching.test.ts      # 정답 정규화 단위 테스트
    └── excelParser.test.ts         # 12열 Excel/CSV 및 챕터 상속 테스트 (102 assertions)
```

---

### 1.5 로고 로테이션 (`LogoProvider`) & 준섹(Junsuk) 마스코트 시스템

`src/components/layout/LogoProvider.tsx`와 `RotatingLogo.tsx`는 앱 전역 최상위(`App.tsx`)에서 단일 인터벌로 로고 회전 상태를 유지하여 브라우저 파비콘(`link[rel="icon"]`, `apple-touch-icon`)과 각 페이지 `<Header>` 왼쪽의 원형 로고 배지를 동기화합니다.
- `prefers-reduced-motion: reduce` 미디어 쿼리를 감지하여 모션 최소화 환경에서는 전환 애니메이션을 억제합니다.
- 외부 asset CDN 경로(`/__l5e/assets-v1/...`) 접근이 불가능한 로컬·셀프호스팅 환경에서도 깨진 이미지가 표시되지 않도록 `<RotatingLogo>`에 `onError` 폴백(`/icons/app-icon-192.png`)이 내장되어 있습니다.
- 학습 동기 부여를 위해 `src/assets/` 내 **14종의 준섹(Junsuk) 캐릭터 일러스트**가 상황별로 배치됩니다(예: 랜딩 환영, 학습 격려, 관리자 충성 경례 `junsuk-11.png`, AI 퀴즈 생각 중 `junsuk-08.png`, 점수 구간별 결과 리액션 6종 `junsuk-15/30/01/27/04/13.png`).

---

## 2. 전체 페이지 라우트 및 내비게이션 총람 (44개 라우트)

`src/App.tsx`는 총 **44개 `<Route>`**(기능 경로 43개 + 와일드카드 `NotFound` 1개)로 구성되어 있습니다. 일부 라우트는 `onlineOnly(...)` 래퍼(`<OnlineOnly>`)로 감싸져 오프라인 상태에서는 안내 카드로 자동 보호됩니다.

### 2.1 전체 44개 라우트 명세표

| # | 경로 (Path) | 페이지 컴포넌트 | 오프라인 지원 | 로그인 필수 여부 | 핵심 기능 요약 |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 1 | `/` | `Index` | O | 선택 | 랜딩 홈, 핵심 기능 소개, 앱 설치(`InstallAppButton`), 대시보드 진입 |
| 2 | `/dashboard` | `Dashboard` | O | 선택 | 4대 빠른 실행 카드, 학습 중 이어풀기(최대 3개), 하단 내비게이션 |
| 3 | `/auth` | `Auth` | X (`OnlineOnly`) | - | 로그인, 회원가입(OTP 인증), 비밀번호 재설정, 게스트 바로 시작 |
| 4 | `/vocabularies` | `Vocabularies` | O | 선택 | 내 단어장 목록, 책장(Bookshelf) 분류, 다중 선택 통합 퀴즈 진입 |
| 5 | `/vocabularies/new` | `CreateVocabulary` | O | 선택 | 단어장 수동 생성(이름·설명·언어·공개 여부) 및 초기 단어 추가 |
| 6 | `/vocabularies/excel` | `ExcelUpload` | O | 선택 | 업그레이드 12열 Excel/CSV 템플릿 다운로드 및 챕터 상속 업로드 |
| 7 | `/vocabularies/public` | `PublicVocabularies` | X (`OnlineOnly`) | X | 공개(`is_public = true`) 단어장 검색 및 둘러보기 |
| 8 | `/vocabularies/generate` | `GenerateVocabularies` | X (`OnlineOnly`) | 권장 | AI를 이용한 대규모 주제별 공개 단어장(100세트) 일괄 자동 생성 |
| 9 | `/vocabularies/word-list` | `WordListUpload` | X (`OnlineOnly`) | 권장 | 단어만 빠르게 입력/붙여넣기 후 AI 자동 뜻·예문·품사 생성 업로드 |
| 10 | `/vocabularies/file-upload` | `FileVocabularyUpload` | X (`OnlineOnly`) | 권장 | PDF/PNG/JPG 이미지 업로드 → `Gemini 2.5 Flash` OCR & 구조화 추출 |
| 11 | `/vocabularies/:id` | `VocabularyDetail` | O | 조건부 | 단어장 상세, All List/Quiz/Play, 챕터·즐겨찾기, 프린트, 공유 설정, 조회 분석 |
| 12 | `/vocabularies/:id/edit` | `EditVocabulary` | O | 소유자 | 단어장 메타데이터(제목·설명·언어·공개) 및 일괄 단어/챕터 관리 |
| 13 | `/share/:id` | `ShareVocabulary` | X (`OnlineOnly`) | 조건부 | 공개 `share_code` 또는 비공개 24자리 토큰 검증 및 단어장 리디렉트 |
| 14 | `/study/:id` | `Study` | O | 선택 | 3D 플래시카드, 예문 학습 모드, Web Speech 발음, `?word=` 딥링크 |
| 15 | `/quiz/multi` | `QuizMultiVocab` | O | 선택 | 2개 이상 다중 단어장 선택 통합 퀴즈 유형 허브 |
| 16 | `/quiz/multi/multiple` | `QuizMultipleChoice` | O | 선택 | 다중 단어장 통합 객관식 퀴즈 |
| 17 | `/quiz/multi/writing` | `QuizWriting` | O | 선택 | 다중 단어장 통합 주관식 타이핑 퀴즈 |
| 18 | `/quiz/multi/matching` | `QuizMatching` | O | 선택 | 다중 단어장 통합 단어–뜻 짝짓기 게임 |
| 19 | `/quiz/multi/random` | `QuizRandom` | O | 선택 | 다중 단어장 통합 모든 유형 랜덤 혼합 퀴즈 |
| 20 | `/quiz/multi/ai` | `QuizAI` | X (`OnlineOnly`) | 로그인 | 다중 단어장 통합 AI 난이도별 맞춤 퀴즈 |
| 21 | `/quiz/multi/ai-result` | `QuizAIResult` | X (`OnlineOnly`) | 로그인 | 다중 단어장 AI 퀴즈 점수·해설지·프린트 결과 화면 |
| 22 | `/quiz/multi/sentence` | `QuizSentence` | X (`OnlineOnly`) | 선택 | 다중 단어장 통합 단어로 영어 문장 작성 + AI 채점 |
| 23 | `/quiz/multi/result` | `QuizResult` | O | 선택 | 다중 단어장 일반 퀴즈 결과 및 오답 즐겨찾기 저장 |
| 24 | `/quiz/result` | `QuizResult` | O | 선택 | 범용 퀴즈 결과 폴백 뷰 |
| 25 | `/quiz/:id` | `Quiz` | O | 선택 | 단일 단어장(또는 `favorites` 가상 단어장) 퀴즈 설정 및 6종 유형 선택 허브 |
| 26 | `/quiz/:id/multiple` | `QuizMultipleChoice` | O | 선택 | 단일 단어장 객관식 퀴즈 (3~6개 보기, 방향 전환) |
| 27 | `/quiz/:id/writing` | `QuizWriting` | O | 선택 | 단일 단어장 주관식 퀴즈 (정규화 매칭 + AI 의미 검증 옵션) |
| 28 | `/quiz/:id/matching` | `QuizMatching` | O | 선택 | 단일 단어장 4x2 짝짓기 (동적 교체 모드 / 고정 4쌍 모드) |
| 29 | `/quiz/:id/random` | `QuizRandom` | O | 선택 | 단일 단어장 객관식+주관식 혼합 랜덤 퀴즈 |
| 30 | `/quiz/:id/sentence` | `QuizSentence` | X (`OnlineOnly`) | 선택 | 단어로 문장 작성 후 AI 실시간 문법·의미 피드백 채점 |
| 31 | `/quiz/:id/result` | `QuizResult` | O | 선택 | 점수·소요시간·평균응답시간·오답 목록·즐겨찾기 저장 결과 화면 |
| 32 | `/quiz/:id/ai` | `QuizAI` | X (`OnlineOnly`) | 로그인 | AI 맞춤 퀴즈 진행 화면 (`fill_blank`, `best_fit`, `synonym_trap`, `context_meaning`) |
| 33 | `/quiz/:id/ai-result` | `QuizAIResult` | X (`OnlineOnly`) | 로그인 | AI 퀴즈 결과, 문항별 해설 아코디언 및 해설지 프린트 |
| 34 | `/groups` | `Groups` | X (`OnlineOnly`) | 로그인 | 내가 가입/생성한 스터디 그룹 목록 |
| 35 | `/groups/new` | `CreateGroup` | X (`OnlineOnly`) | 로그인 | 새 스터디 그룹 생성 (대표 단어장, 공개 여부, 가입 승인제) |
| 36 | `/groups/join` | `JoinGroup` | X (`OnlineOnly`) | 로그인 | 8자리 가입 코드로 비공개/공개 그룹 즉시 참여 |
| 37 | `/groups/public` | `PublicGroups` | X (`OnlineOnly`) | X | 공개 스터디 그룹 검색, 멤버 수 확인 및 원클릭 가입 |
| 38 | `/groups/:id` | `GroupDetail` | X (`OnlineOnly`) | 조건부 | 그룹 4탭 (대시보드·구성원 랭킹·공유 단어장·실시간 채팅) |
| 39 | `/groups/:id/settings` | `GroupSettings` | X (`OnlineOnly`) | 그룹 리더 | 그룹 커버 이미지, 이름·설명, 대표 단어장, 공동 리더 지정, 권한 이양, 삭제 |
| 40 | `/settings` | `Settings` | O | 선택 | 프로필·아바타·비밀번호·새 기기 보안·공유 이름 비공개(로그인 시), 학습 통계, 퀴즈 설정 |
| 41 | `/statistics` | `Statistics` | O | 선택 | 즐겨찾기 단어 수 카운터, 단어별 뜻 개별/전체 가리기, 발음 듣기, 퀵 퀴즈 |
| 42 | `/admin` | `Admin` | X (`OnlineOnly`) | `admin` 역할 | KST 사이트 조회수, 7대 KPI, 사용자 역할/삭제, 단어장 조회 상세 모달, 그룹 관리 |
| 43 | `/phonetic-guide` | `PhoneticGuide` | O | X | IPA 모음·이중모음·자음 발음 기호 표 및 음성 듣기 학습 |
| 44 | `*` | `NotFound` | O | X | 존재하지 않는 경로 접근 시 404 안내 및 홈 복귀 링크 |

> *(참고: 위 표 `#1~#44`는 `src/App.tsx`의 `<Route>` 44개 전체 매핑입니다.)*

---

### 2.2 하단 내비게이션 (`BottomNav`) 동적 구성

`src/components/layout/BottomNav.tsx`는 로그인 사용자의 `user_roles` 권한(`isAdmin`)에 따라 하단 고정 바의 탭 구성을 **5개 또는 6개**로 자동 조정합니다.

| 탭 아이콘 | 라벨 | 이동 경로 | 노출 조건 |
| :---: | :--- | :--- | :--- |
| 🏠 | **홈** | `/` | 모든 사용자 |
| 📖 | **단어장** | `/vocabularies` | 모든 사용자 |
| 🔗 | **공유** | `/vocabularies/public` | 모든 사용자 |
| 👥 | **그룹** | `/groups` | 모든 사용자 |
| 🛡️ | **관리** | `/admin` | `user_roles.role === 'admin'`인 관리자 전용 |
| ⚙️ | **설정** | `/settings` | 모든 사용자 |

---

### 2.3 대시보드 & 네트워킹 UI 실제 화면

<div align="center">

| 대시보드 (데스크톱 1280×860) | 대시보드 (모바일 390×844) |
| :---: | :---: |
| <img src="docs/screenshots/16_dashboard_desktop.png" alt="대시보드 데스크톱" width="100%" /> | <img src="docs/screenshots/17_dashboard_mobile.png" alt="대시보드 모바일" width="240" /> |
| **빠른 실행 4대 카드(단어장 만들기 · 단어 학습하기 · 그룹 활동 · Excel 업로드)와 상단 PWA 앱 설치 버튼** | **모바일 세로 화면에 최적화된 반응형 그리드 및 하단 내비게이션 바** |

</div>

---

## 3. 시작하기: 스플래시, 랜딩, 인증(OTP·신뢰 기기) 및 인터랙티브 튜토리얼

### 3.1 스플래시 스크린 & 랜딩 홈 (`/`)

앱 최초 진입 시 `App.tsx`가 1.75초간 준섹 마스코트와 브랜드 슬로건(`"준섹이와 즐겁게 단어 암기"`)을 표시한 뒤 부드러운 페이드 전환(`AnimatePresence`)으로 랜딩 페이지(`Index.tsx`) 또는 요청 경로로 진입합니다.

<div align="center">

| 초기 스플래시 화면 | 랜딩 홈 (데스크톱) | 랜딩 홈 (모바일) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/01_splash_desktop.png" alt="스플래시 화면" width="100%" /> | <img src="docs/screenshots/03_landing_desktop.png" alt="랜딩 데스크톱" width="100%" /> | <img src="docs/screenshots/04_landing_mobile.png" alt="랜딩 모바일" width="210" /> |

</div>

랜딩 페이지(`Index.tsx`)에서 사용자는 다음 두 가지 시작 경로를 선택할 수 있습니다.
- **로그인 후 시작 (`/auth`)**: 클라우드 동기화, 그룹, 공유 링크 관리, AI 퀴즈 등 전체 기능 활성화
- **로그인 없이 바로 시작 (`/dashboard`)**: 즉시 로컬 단어장 제작, Excel 업로드, 플래시카드·일반 퀴즈 이용 가능

---

### 3.2 인증 시스템 (`/auth`): 로그인 · OTP 회원가입 · 신뢰 기기 · 비밀번호 찾기

`src/pages/Auth.tsx`는 단일 페이지 내 상태 전환(`view: "login" | "signup" | "otp" | "reset" | "new-device-otp"`)을 통해 안전하고 매끄러운 인증 흐름을 제공합니다.

<div align="center">

| 로그인 화면 | 회원가입 (OTP 인증코드 발송) | 비밀번호 재설정 요청 |
| :---: | :---: | :---: |
| <img src="docs/screenshots/05_auth_login.png" alt="로그인 화면" width="100%" /> | <img src="docs/screenshots/06_auth_signup.png" alt="회원가입 화면" width="100%" /> | <img src="docs/screenshots/07_auth_reset.png" alt="비밀번호 찾기 화면" width="100%" /> |

</div>

#### 🔐 단계별 보안 인증 및 데이터 병합 매커니즘

1. **회원가입 6자리 OTP 이메일 인증 (`send-otp` → `verify-otp`)**:
   - 이름, 이메일, 비밀번호(6자 이상) 입력 후 `인증코드 받기` 클릭 시 Supabase Edge Function `send-otp`가 `otp_codes` 테이블에 인증 코드를 생성하고 이메일을 발송합니다.
   - `verify-otp` 검증 성공 시 계정이 확정 생성됩니다.
2. **새 기기 로그인 보안 (`trusted_devices` + 2단계 OTP)**:
   - 사용자가 설정에서 `새 기기 로그인 시 인증하기(new_device_verify_enabled)`를 켠 경우(기본값 `true`), `deviceId.ts`가 생성한 기기 식별자가 `trusted_devices` 테이블에 없으면 자동으로 `new-device-otp` 2차 인증 단계를 요구합니다.
   - `새 기기 로그인 시 이메일 알림(new_device_email_notify)`이 켜져 있으면 새로운 기기 접속 시 알림 이메일을 발송합니다.
3. **로그인 시 게스트 데이터 자동 클라우드 마이그레이션 (`src/utils/syncLocalData.ts`)**:
   - 비로그인 상태에서 만든 `local_vocabularies`와 `local_words`는 로그인 직후 `useAuth.tsx`에 의해 감지되어 Supabase `vocabularies` 및 `words` 테이블로 자동 업로드된 뒤 로컬 임시 저장소를 정리하여 데이터 유실을 방지합니다.

---

### 3.3 8단계 인터랙티브 튜토리얼 (`TutorialOverlay.tsx`)

최초 접속 시(또는 `설정 > 퀴즈 설정 > 튜토리얼 다시 보기`) 실행되는 `TutorialOverlay`는 암기준섹의 핵심 워크플로우를 8개의 카드로 안내하며, 게스트는 `localStorage("tutorial_completed")`, 로그인 사용자는 DB `user_settings.has_completed_tutorial`에 완료 상태가 영구 기록됩니다.

<div align="center">
<img src="docs/screenshots/15_tutorial_overlay.png" alt="8단계 튜토리얼 오버레이" width="80%" />
<br/><sub>▲ 최초 방문 시 제공되는 준섹 인터랙티브 튜토리얼 오버레이</sub>
</div>

> **💡 개발 아키텍처 메모 (`KaistNoticePopup.tsx`)**: 코드베이스 내 `src/components/KaistNoticePopup.tsx`는 시즌별 모집 안내 팝업(5초 카운트다운 포함) 컴포넌트 모듈로 작성되어 있으나, 현재 `src/App.tsx`나 어느 라우트에도 마운트되어 있지 않아 서비스 실행 중 자동으로 팝업되지 않습니다. 필요 시 `App.tsx`에 마운트하여 활성화할 수 있습니다.

---

## 4. Excel · CSV 단어장 제작 완전 가이드 (챕터 자동 상속 · 12열 규격 · 분류 체계)

`/vocabularies/excel` (`src/pages/ExcelUpload.tsx` + `src/lib/excelParser.ts`)은 대량의 단어집·시험 대비 문제집·빈칸 암기 노트를 단 몇 초 만에 구조화된 단어장으로 변환하는 핵심 엔진입니다.

<div align="center">

| 단어장 Excel 템플릿 다운로드 & 작성 가이드 | 퀴즈형/빈칸형 선택 시 과목 입력 전환 |
| :---: | :---: |
| <img src="docs/screenshots/08_excel_upload_guide.png" alt="Excel 업로드 및 작성 가이드" width="100%" /> | <img src="docs/screenshots/09_excel_quiz_type.png" alt="퀴즈형 과목 분류 UI" width="100%" /> |

</div>

---

### 4.1 12열 표준 Excel 템플릿 (`단어장_템플릿.xlsx`) 정밀 명세

상단의 **`단어장 Excel 템플릿 다운로드 (.xlsx)`** 버튼을 누르면 저장소에 사전 빌드되어 포함된 정적 OOXML 통합 문서(`public/templates/vocabulary-template.xlsx`)를 `/api/templates/vocabulary.xlsx` 및 `/templates/vocabulary-template.xlsx` 경로에서 직접 내려받아 데스크톱(Windows/macOS), 모바일(iOS/Android), PWA 환경 모두에서 동일한 `단어장_템플릿.xlsx` 파일을 제공합니다. 첫 행은 헤더로 자동 감지되며, 헤더명이 다소 다르더라도 한국어/영어 키워드 매핑(`detectColumns`)을 통해 유연하게 열 위치를 찾습니다.

| 열 순서 (Index) | 기본 헤더명 | 별칭 자동 인식 (대소문자 무관) | 필수 여부 | 허용 값 / 작성 규칙 | 기본값 (미입력 시) |
| :-: | :--- | :--- | :---: | :--- | :--- |
| **1열 (0)** | `챕터` | `chapter`, `단원`, `unit` | **선택** | **단원이 시작되는 행에만 입력** (아래 빈칸은 위 챕터로 자동 상속) | 첫 행 빈칸 시 `"전체 단어"` |
| **2열 (1)** | `단어` | `word`, `질문`, `문제` | **🔴 필수** | 암기할 외국어 단어, 용어 또는 퀴즈 질문 (공백 시 해당 행 건너뜀) | *(빈 행 무시)* |
| **3열 (2)** | `뜻` | `meaning`, `정답`, `뜻 / 정답` | **🔴 필수** | 한국어 뜻 또는 퀴즈 정답 (공백 시 해당 행 건너뜀) | *(빈 행 무시)* |
| **4열 (3)** | `예문` | `example`, `해설` | 선택 | 단어 활용 예문 또는 퀴즈 해설 텍스트 | `null` |
| **5열 (4)** | `발음` | `pronunciation`, `발음기호` | 선택 | IPA 발음 기호(예: `həˈloʊ`) 또는 한글 독음 | `null` |
| **6열 (5)** | `유의어` | `synonyms`, `유의어` | 선택 | 쉼표(`,`)로 구분된 유의어 목록 (예: `hi,greet`) | `null` |
| **7열 (6)** | `반의어` | `antonyms`, `반의어` | 선택 | 쉼표(`,`)로 구분된 반의어 목록 | `null` |
| **8열 (7)** | `파생어` | `derivatives`, `파생어` | 선택 | **`단어:뜻`** 쉼표 구분 형식(예: `help:돕다, helpful:도움이 되는`) 또는 JSON 배열 문자열 | `null` |
| **9열 (8)** | `품사` | `part_of_speech`, `품사` | 선택 | `noun`, `명사`, `verb`, `형용사` 등 품사 표기 | `null` |
| **10열 (9)** | `메모` | `note`, `메모` | 선택 | 암기 팁, 어원 설명, 오답 주의사항 등 | `null` |
| **11열 (10)** | `빈도` | `frequency`, `빈도`, `출제빈도` | 선택 | **`1` ~ `5` 사이의 정수** (범위 밖 숫자는 1~5로 자동 클램핑) | `0` |
| **12열 (11)** | `난이도` | `difficulty`, `난이도` | 선택 | **`1` ~ `5` 사이의 정수** (범위 밖 숫자는 1~5로 자동 클램핑) | `0` |

---

### 4.2 챕터 하향 자동 상속(Downward Fill-Down Inheritance) 규칙

수백·수천 개 단어를 입력할 때 매 행마다 같은 챕터 이름을 복사-붙여넣기할 필요가 없습니다. `excelParser.ts`의 상태 머신은 위에서 아래로 행을 읽으며 `currentChapter`를 유지합니다.

```text
[엑셀 입력 표]                                [파싱 후 실제 챕터 그룹 결과]
행 1 (헤더): 챕터       | 단어         | 뜻
─────────────────────────────────────────     ┌─ 📁 Unit 1 (총 3개 단어)
행 2:        Unit 1    | ubiquitous   | 어디에나 있는 ─┤    • ubiquitous
행 3:        (빈칸)    | ephemeral    | 덧없는       │    • ephemeral
행 4:        (빈칸)    | resilient    | 회복력 있는  ─┘    • resilient
행 5:        Unit 2    | serendipity  | 뜻밖의 행운  ─┐
행 6:        (빈칸)    | pragmatic    | 실용적인     ├─ 📁 Unit 2 (총 2개 단어)
행 7:        (빈칸)    | eloquent     | 유창한       ─┘    • eloquent (예시는 3번째)
```

- **구현 세부 사항**:
  1. 첫 데이터 행(행 2)의 `챕터` 칸이 비어 있으면 단일 시트는 `"Chapter 1"`, 여러 시트(Sheet)로 구성된 `.xlsx`/`.xls` 파일은 각 시트 이름이 기본 챕터명으로 적용됩니다.
  2. 특정 행에 새로운 챕터 문자열(예: `"Unit 2"` 또는 숫자 `"3"`, `"9"`)이 발견되면 그 즉시 `currentChapter`가 갱신되며, 이후 `챕터` 열이 빈 행들은 모두 새 챕터가 등장할 때까지 해당 챕터로 묶입니다.
  3. **로그인(클라우드) 모드**: 감지된 고유 챕터명 순서대로 DB `chapters` 테이블에 챕터 레코드가 자동 생성되고, 각 단어의 `chapter_id`가 정확히 연결됩니다.
  4. **게스트(로컬) 모드**: `localStorageService`의 `local_chapters` 저장소에 동일한 챕터 구조가 생성·유지되어 상세 보기·학습·퀴즈·로그인 시 클라우드 동기화까지 그대로 보존되며, **내 단어장 목록의 Excel 내보내기(`.xlsx`)** 또한 템플릿과 동일한 **12열 표준 형식**으로 출력되어 무손실 재업로드가 가능합니다.

---

### 4.3 파생어(`derivatives`) 및 CSV(RFC-4180) 파싱 엔진

`src/lib/excelParser.ts`는 단순 `split(",")` 대신 따옴표 내부 쉼표를 보호하는 **RFC-4180 상태 기반 `splitCsvRow()` 파서**를 사용합니다.
- **CSV 내 쉼표 포함 셀 처리**: `"hello, world"`나 `"help:돕다, helpful:도움이 되는"`처럼 셀 값 안에 쉼표가 포함되어도 열이 어긋나지 않고 하나의 셀로 정확히 추출됩니다.
- **파생어 멀티 포맷 지원**:
  1. `JSON 배열`: `[{"word":"help","meaning":"돕다"}]` 형태 직접 파싱
  2. `콜론 구분 리스트` *(권장)*: `"help:돕다, helpful:도움이 되는"` → `[{word: "help", meaning: "돕다"}, {word: "helpful", meaning: "도움이 되는"}]` 객체 배열로 정규화 변환

---

### 4.4 단어장 종류 3대 분류 (`단어형` · `퀴즈형` · `빈칸형`)

업로드 설정 카드에서 단어장의 성격에 따라 3가지 유형 중 하나를 지정할 수 있습니다.

| 분류 | DB 저장 `language` 값 | 추가 입력 필드 | 적합한 활용 예시 |
| :--- | :--- | :--- | :--- |
| 📖 **단어형** (`word`) | `"english"` / `"chinese"` / `"japanese"` / `"korean"` | **언어 선택 드롭다운** | 수능 영단어, 토플/토익, JLPT 일본어, HSK 중국어, 한국어 어휘 |
| 🧠 **퀴즈형** (`quiz`) | `"quiz"` | **과목 직접 입력** (`description`에 `[과목: ...]` 자동 기록) | 한국사, 과학 탐구, IT 자격증, 전공 개념 Q&A (`단어`=문제, `뜻`=정답) |
| ❓ **빈칸형** (`blank`) | `"blank"` | **과목 직접 입력** (`description`에 `[과목: ...]` 자동 기록) | 핵심 조항/정의 빈칸 뚫기, 연표 암기, 법학·의학 핵심 키워드 테스트 |

---

## 5. 단어장 생성 4대 파이프라인 (직접 입력 · 단어 리스트 · PDF/이미지 AI 추출 · 100개 AI 자동 생성)

암기준섹은 Excel 외에도 사용자의 자료 형태에 맞춰 4가지 추가 제작 경로를 제공합니다.

<div align="center">

| 1. 직접 단어장 만들기 (`/vocabularies/new`) | 2. 단어 리스트 AI 일괄 생성 (`/vocabularies/word-list`) |
| :---: | :---: |
| <img src="docs/screenshots/18_create_vocab_step.png" alt="직접 단어장 만들기" width="100%" /> | <img src="docs/screenshots/19_wordlist_upload.png" alt="단어 리스트 업로드" width="100%" /> |
| **3. PDF/이미지 AI 추출 (`/vocabularies/file-upload`)** | **4. 100개 주제별 AI 자동 생성 (`/vocabularies/generate`)** |
| <img src="docs/screenshots/20_file_upload.png" alt="PDF 이미지 파일 업로드" width="100%" /> | <img src="docs/screenshots/20b_generate_vocabularies.png" alt="AI 단어장 100개 자동 생성" width="100%" /> |

</div>

### 5.1 각 파이프라인별 기술 동작 방식

1. **직접 단어장 만들기 (`/vocabularies/new`, `CreateVocabulary.tsx`)**:
   - 단계형 폼에서 단어장 이름, 설명, 언어(영어/중국어/일본어/한국어), 공개 여부를 설정하고 단어를 1개씩(또는 CSV·단어 리스트 전환으로) 즉시 추가할 수 있습니다.
   - `ai_auto_meaning` 설정이 켜져 있으면 단어 입력 1.5초 후 디바운스(`WordManager.tsx`)로 `get-word-meaning`을 호출해 뜻·예문·품사·유의어·반의어·파생어·빈도·난이도를 자동 채워줍니다.
2. **단어 리스트 업로드 (`/vocabularies/word-list`, `WordListUpload.tsx`)**:
   - 단어만 줄바꿈으로 나열하여 붙여넣으면 각 단어에 대해 AI(`apiGetWordMeaning`)가 한국어 뜻과 부가 정보를 자동으로 붙여 단어장을 생성합니다. *(온라인 전용)*
3. **PDF / 이미지 파일 AI 추출 (`/vocabularies/file-upload`, `FileVocabularyUpload.tsx`)**:
   - **PDF 파일**: 클라이언트 또는 서버(`pdfjs-dist/legacy/build/pdf.mjs`)가 페이지별 텍스트를 추출한 뒤 최대 60,000자까지 **Google Gemini (`gemini-2.5-flash` → 폴백 `gemini-2.0-flash`)**에 전달해 `"Day 1"`, `"Chapter 1"` 같은 단원 구조와 각 단어·뜻·예문·발음·유의어·반의어·파생어를 JSON으로 구조화합니다.
   - **이미지(PNG/JPG/WEBP)**: Base64 인코딩 후 **Gemini Vision 멀티모달 (`gemini-2.5-flash` → `2.0-flash` → `2.0-flash-lite`)**이 사진 속 단어표를 인식하여 자동 변환합니다.
   - `include_details` 옵션을 통해 뜻/예문 포함 여부와 추출 속도를 선택할 수 있습니다.
4. **AI 단어장 100개 자동 생성 (`/vocabularies/generate`, `GenerateVocabularies.tsx`)**:
   - TOEIC, TOEFL, 일상회화, 비즈니스, 여행 등 다양한 주제의 공개 단어장 100세트(각 100단어)를 배치 단위로 자동 생성해 공개 데이터베이스를 구축합니다.
5. **공개 단어장 탐색 (`/vocabularies/public`, `PublicVocabularies.tsx`)**:
   - 다른 사용자가 공개(`is_public = true`)로 공유한 모든 단어장을 실시간 검색해 바로 학습하거나(허용 단계에 따라) 내 단어장으로 가져올 수 있습니다.

<div align="center">
<img src="docs/screenshots/21_public_vocabularies.png" alt="공개 단어장 탐색 화면" width="85%" />
<br/><sub>▲ 공개 단어장 목록(/vocabularies/public): 언어·단어 수 표시 및 실시간 검색</sub>
</div>

---

## 6. 단어장 상세 관리, 챕터 편집, 인라인 확장 편집기 및 팝업 플래시카드

`/vocabularies` (`Vocabularies.tsx`)에서는 내가 만든 단어장·가져온 단어장·**책장(Bookshelves)**을 관리하며, `선택` 버튼을 누르면 여러 단어장을 체크해 한 번에 **통합 퀴즈(`/quiz/multi`)**로 넘길 수 있습니다.

<div align="center">

| 내 단어장 목록 (`/vocabularies`) | 단어장 상세 메인 (`/vocabularies/:id`) |
| :---: | :---: |
| <img src="docs/screenshots/14_my_vocabularies.png" alt="내 단어장 목록" width="100%" /> | <img src="docs/screenshots/10_vocab_detail.png" alt="단어장 상세 화면" width="100%" /> |

</div>

### 6.1 단어장 상세 (`VocabularyDetail.tsx`) 핵심 컨트롤

- **상단 3대 핵심 버튼**:
  - `All List`: 전체 또는 선택된 챕터의 단어 목록 보기
  - `All Quiz`: 이 단어장의 전체(또는 선택된 챕터/즐겨찾기만) 퀴즈 허브(`/quiz/:id`)로 진입
  - `All Play`: 플래시카드 암기 모드(`/study/:id`) 즉시 시작
- **즐겨찾기 필터 & 전용 학습**:
  - 단어 옆 별(★) 아이콘을 클릭하거나 퀴즈 결과에서 "틀린단어 즐겨찾기 저장"을 누르면 해당 단어가 `studyNotes.ts`의 전역 키(`study_favorites`)와 단어장별 버킷(`study_favorites_vocab_<id>`)에 동시 기록됩니다.
  - 상단 `즐겨찾기 (N)` 칩을 활성화하면 즐겨찾기된 단어만 필터링되며, 노란 배너의 **`즐겨찾기만 학습`** · **`즐겨찾기만 퀴즈`** 버튼으로 집중 복습을 바로 시작할 수 있습니다.
- **챕터 탭 관리 & 다중 선택 이동/복사**:
  - 소유자(`canEdit`)는 `+ 챕터 추가`, 챕터 이름 인라인 수정/삭제, `단어 선택` 모드 후 선택한 단어들을 다른 챕터로 **복사 또는 이동**할 수 있습니다.
- **오프라인 상태 및 제한된 복사본 보호**:
  - `restricted_copy` 권한으로 가져온 단어장은 편집·추가·삭제·공유 설정·프린트 버튼이 자동으로 숨겨지고 상단에 제한 안내 배너가 표시됩니다.

<div align="center">

| 즐겨찾기 필터 & 집중 학습 배너 | 단어 인라인 편집기(`WordManager`) 확장 뷰 |
| :---: | :---: |
| <img src="docs/screenshots/11_vocab_favorites_starred.png" alt="즐겨찾기 필터 활성화" width="100%" /> | <img src="docs/screenshots/11b_vocab_word_manager_expanded.png" alt="WordManager 확장 편집기" width="100%" /> |
| **단어 제목 클릭 시 즉시 열리는 팝업 플래시카드 모달** | **단어장 정보 & 전체 단어 일괄 편집(`/vocabularies/:id/edit`)** |
| <img src="docs/screenshots/11c_vocab_flashcard_modal.png" alt="팝업 플래시카드 모달" width="100%" /> | <img src="docs/screenshots/13_vocab_edit.png" alt="단어장 편집 화면" width="100%" /> |

</div>

- **인라인 `WordManager` 확장(`더보기`)**: 단어 카드 우측 연필 아이콘을 누르고 `더보기`를 펼치면 **단어 이미지 업로드(`src/utils/imageUpload.ts`, 클라이언트 Canvas 기반 자동 리사이징·압축 후 Storage 업로드), 단어/뜻(AI 자동 완성 지원), 예문, 발음, 품사, 유의어, 반의어, 파생어 다중 행(+추가/-삭제), 메모, 빈도(1~5)·난이도(1~5)**까지 한 자리에서 편집할 수 있습니다.
- **즉석 팝업 플래시카드**: 목록에서 단어 제목(`<h3>`)을 클릭하면 별도 페이지 이동 없이 모달 형태로 단어 카드(앞면: 단어·품사·음성 재생 ↔ 뒷면: 뜻·예문·유의어/반의어)가 열려 클릭이나 `Space` 키로 뒤집어 확인할 수 있습니다.

### 6.2 책장(Bookshelves) 분류 및 다중 단어장 통합 퀴즈 (`/vocabularies` → `/quiz/multi`)

- **책장 폴더링 (`bookshelves` & `bookshelf_vocabularies`)**: 단어장이 많아졌을 때 시험 대비/토익/전공 등 주제별 책장을 생성하고 각 책장에 색상 배지를 부여해 필터링할 수 있습니다.
- **다중 단어장 통합 퀴즈 워크플로우**:
  1. `/vocabularies` 우측 상단 `선택` 토글 활성화 후 2개 이상의 단어장을 체크
  2. 하단 액션 바의 `선택한 N개로 퀴즈 풀기` 클릭 → `/quiz/multi?vocabs=id1,id2,...` 이동
  3. 선택된 모든 단어장의 단어를 하나의 풀(Pool)로 합쳐 객관식·주관식·짝짓기·랜덤·문장작성·AI 퀴즈를 동일하게 수행합니다.

---

## 7. 단어 리스트 프린트, 32색 컬러 커스터마이징 및 PDF 시험지 내보내기

`src/components/PrintWordList.tsx`는 종이 단어장·시험지 제작 수요를 완벽히 충족하기 위해 **모달 내 실시간 커스터마이징 → 인쇄(`window.print()`) 및 원클릭 PDF 다운로드(`html2pdf.js`)** 엔진을 내장하고 있습니다.

<div align="center">
<img src="docs/screenshots/12_print_modal.png" alt="단어 리스트 프린트 및 PDF 설정 모달" width="75%" />
<br/><sub>▲ 단어 리스트 프린트 모달: 8개 출력 열, 32색 컬러 팔레트, 표 스타일, 시험용 가리기 옵션</sub>
</div>

### 7.1 프린트/PDF 엔진 지원 옵션 명세

| 설정 영역 | 세부 옵션 및 지원 범위 | 기술 구현 특징 |
| :--- | :--- | :--- |
| **출력 항목 (8열 체크박스)** | `단어`, `뜻`, `품사`, `발음`, `예문`, `유의어`, `반의어`, `노트` | 체크한 항목만 동적 열(Column)로 HTML 테이블 생성 |
| **글자 크기** | `10px ~ 24px` (기본 `14px`) 슬라이더 제어 | 본문 셀 및 헤더 비례 스케일링 |
| **표 스타일 (4종)** | `bordered`(테두리 있음), `striped`(줄무늬), `minimal`(최소 선), `borderless`(테두리 없음) | 스타일별 CSS 동적 인라인 컴파일 |
| **32색 컬러 팔레트** | **8열 × 4행 총 32색 팔레트** (`#000000` ~ 파스텔 톤 `#c7d2fe`) | **선 색상(borderColor)**, **헤더 배경색(headerBg)**, **줄무늬 색(stripeColor)** 개별 지정 |
| **용지 방향** | `세로 (Portrait)` / `가로 (Landscape)` | `@page { size: A4 portrait/landscape }` 자동 삽입 |
| **시험지 전용 옵션** | `헤더 표시`, `번호 표시`, `뜻 숨기기 (시험용)`, `단어 숨기기`, `단어 순서 섞기(Shuffle)` | 즉석 셀프/수업용 백지 시험지 인쇄 지원 |
| **설정 영구 저장 & 초기화** | `설정 저장` / `기본값 초기화` | `localStorage("print_word_list_settings_v2")` 영구 보존 |

> **🔒 권한 연동**: 다른 사용자의 공개/링크 공유 단어장을 열람할 때는 소유자가 허용 단계를 **`완전 허용(full)`**으로 설정한 경우에만 프린트 버튼이 노출됩니다. (`일반` 및 `제한적 허용` 단계에서는 무단 복제 방지를 위해 차단됨)

### 7.2 퀴즈 시험지 전용 인쇄 엔진 (`src/lib/quizTestPaper.ts` & `quizTestPaperStyles.ts`)

`PrintWordList`가 표 형태의 암기장 인쇄를 담당한다면, 퀴즈 허브(`Quiz.tsx`) 내 **"시험지로 인쇄"** 버튼은 실제 시험지와 정답지·해설지를 분리 인쇄하는 `exportQuizTestPaper()` 엔진을 실행합니다.

| 지원 시험지 유형 | 출제 및 인쇄 구성 |
| :--- | :--- |
| **`multiple` / `random` / `writing` / `matching`** | 선택한 챕터·문항 수·랜덤 순서·출제 방향(`word-to-meaning` / `meaning-to-word`)·보기 개수(`3~6`지선다) 그대로 문제지와 정답 그리드를 분리 출력 |
| **`ai`** | 온라인 상태에서 `apiGenerateAIQuiz`로 최대 20문항(`fill_blank`·`best_fit`·`synonym_trap`·`context_meaning`)을 즉시 생성해 문제지 + 정답 + 한국어 해설지까지 인쇄 |

---

## 8. 플래시카드 암기 모드, 예문 학습 및 IPA 발음 기호 가이드

### 8.1 플래시카드 암기 (`Study.tsx`, `/study/:id`)

<div align="center">

| 기본 플래시카드 (3D Flip) | 예문 학습 모드 전환 |
| :---: | :---: |
| <img src="docs/screenshots/22_study_flashcard.png" alt="플래시카드 학습 화면" width="100%" /> | <img src="docs/screenshots/23_study_example_mode.png" alt="예문 학습 모드 화면" width="100%" /> |

</div>

- **지원 모드 및 동작**:
  - **카드 뒤집기**: 카드 클릭 또는 키보드 `Space` / `Enter` 키로 앞면(단어·품사·음성 버튼) ↔ 뒷면(뜻·예문·메모·유의어/반의어) 3D 플립 전환.
  - **예문 학습 모드**: 상단 `예문` 토글 시 문장 맥락 중심 카드로 전환되어 실전 독해 감각을 훈련합니다.
  - **스마트 복습 & 셔플**: 순서 섞기, 즐겨찾기(`?favoritesOnly=true`)만 모아 보기, 챕터 필터링(`?chapter=<id>`), 설정의 `자동 음성 재생` 연동.
  - **단어장 딥링크 (`?word=<id>`)**: 학습 중 상세 편집이나 위치 확인이 필요하면 "단어장에서 보기" 버튼을 눌러 `/vocabularies/:id?word=<id>`로 점프하며, 해당 단어 카드가 자동 스크롤되어 강조 하이라이트됩니다.

---

### 8.2 IPA 발음 기호 가이드 (`/phonetic-guide`, `PhoneticGuide.tsx`)

외국어 발음 기호(IPA) 읽기가 익숙하지 않은 학습자를 위해 단모음·장모음·이중모음·자음별 **기호, 조음 팁, 한국어 유사 발음, 대표 예시 단어 및 Web Speech 실제 발음 재생 버튼**을 체계적으로 정리해 제공합니다. (`설정 > 퀴즈 설정 > 발음 기호 가이드`에서도 바로 이동 가능)

<div align="center">
<img src="docs/screenshots/24_phonetic_guide.png" alt="발음 기호 가이드 화면" width="85%" />
<br/><sub>▲ IPA 발음 기호 가이드(/phonetic-guide): 모음·자음별 발음 예시 및 즉시 듣기</sub>
</div>

---

## 9. 6종 지능형 퀴즈 엔진, AI 맞춤 출제, 스마트 복습 및 세션 복구 아키텍처

### 9.1 퀴즈 허브 (`/quiz/:id`, `/quiz/multi`) & 공통 설정

단일 단어장 허브(`Quiz.tsx`) 또는 다중 단어장 선택 허브(`QuizMultiVocab.tsx`)에서 퀴즈 시작 전 다음 학습 파라미터를 세부적으로 조합할 수 있습니다.

<div align="center">

| 퀴즈 허브 (6종 유형 선택) | AI 퀴즈 난이도 & 커스텀 프롬프트 설정 |
| :---: | :---: |
| <img src="docs/screenshots/25_quiz_hub.png" alt="퀴즈 허브 화면" width="100%" /> | <img src="docs/screenshots/26_quiz_hub_ai_difficulty.png" alt="AI 퀴즈 난이도 설정" width="100%" /> |

</div>

- **퀴즈 허브 공통 옵션**:
  - **출제 범위**: 전체 단어 / 특정 챕터 / 즐겨찾기 단어만(`favoritesOnly`) / `favorites` 가상 단어장(전체 즐겨찾기 통합 퀴즈)
  - **출제 방향**: `뜻 → 단어` / `단어 → 뜻` / `혼합(Mixed)`
  - **보기 개수 (객관식)**: 3개 ~ 6개 조절
  - **스마트 반복 복습 (`smart_review`)**: `study_progress` 데이터를 기반으로 오답률이 높은 단어를 더 높은 가중치로 자주 출제하고, 이미 외운 단어(`is_memorized`)는 빈도를 낮춤
  - **공유 단어장 기본 추천값 저장**: 단어장 소유자는 자신이 추천하는 퀴즈 설정을 기본값으로 저장해 방문자가 곧바로 최적화된 설정으로 퀴즈를 풀도록 안내 가능

---

### 9.2 6종 퀴즈 모드 상세 비교 및 실제 화면

| 퀴즈 모드 | 라우트 | 핵심 학습 메커니즘 | 오답 판정 & 기술 엔진 |
| :--- | :--- | :--- | :--- |
| **1. 객관식** | `/quiz/:id/multiple` | 지정된 보기 개수 중 정답 선택, 키보드 숫자 `1~6` 단축키 지원 | 오답 시 설정된 `answer_reveal_delay`(1~5초) 동안 정답 하이라이트 후 자동 진행 |
| **2. 주관식** | `/quiz/:id/writing` | 키보드 직접 타이핑 암기 | 로컬 정규화(`src/lib/answerMatching.ts`) 우선 검사 + 온라인 시 `validate-meaning` AI 의미 유사도 보조 채점 |
| **3. 단어 짝짓기** | `/quiz/:id/matching` | 왼쪽 단어 ↔ 오른쪽 뜻 쌍 매칭 | **동적 교체 모드**(맞춘 슬롯이 즉시 새 단어로 리필됨)와 **고정 그리드 모드**(4쌍 모두 완료 후 다음 라운드) 지원 |
| **4. 랜덤 혼합** | `/quiz/:id/random` | 매 문항 객관식·주관식 유형을 무작위 교차 출제 | 단조로움 방지 및 즉각적 인출 전환 훈련 |
| **5. 문장 작성** | `/quiz/:id/sentence` *(Online)* | 제시 단어를 활용해 직접 영어 문장 영작 | `grade-sentence` (Cerebras `gpt-oss-120b` / Edge Function)가 문맥 적절성·문법을 판정하고 한국어 교정 이유 제공 |
| **6. AI 맞춤 출제** | `/quiz/:id/ai` *(Online)* | **난이도 4단계(하/중/상/극상)** + 사용자 커스텀 요청사항 반영 | `fill_blank`(빈칸 채우기), `best_fit`(최적 어휘), `synonym_trap`(유의어/반의어 함정), `context_meaning`(문맥 의미) 4종 혼합 출제 + 한국어 해설 생성 |

<div align="center">

| 1. 객관식 (`QuizMultipleChoice`) | 2. 주관식 (`QuizWriting`) | 3. 단어 짝짓기 (`QuizMatching`) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/27_quiz_multiple.png" alt="객관식 퀴즈" width="100%" /> | <img src="docs/screenshots/28_quiz_writing.png" alt="주관식 퀴즈" width="100%" /> | <img src="docs/screenshots/29_quiz_matching.png" alt="단어 짝짓기 퀴즈" width="100%" /> |
| **4. 랜덤 혼합 (`QuizRandom`)** | **5. 단어로 문장 작성 (`QuizSentence`)** | **6. AI 맞춤 퀴즈 (`QuizAI`)** |
| <img src="docs/screenshots/30_quiz_random.png" alt="랜덤 퀴즈" width="100%" /> | <img src="docs/screenshots/31_quiz_sentence.png" alt="문장 작성 AI 퀴즈" width="100%" /> | <img src="docs/screenshots/39_quiz_ai.png" alt="AI 맞춤 퀴즈 화면" width="100%" /> |

</div>

---

### 9.3 로컬 정답 정규화 엔진 (`src/lib/answerMatching.ts`)

`AGENTS.md` 아키텍처 표준에 따라 주관식(`QuizWriting`)과 랜덤(`QuizRandom`) 퀴즈는 오프라인과 온라인 모두에서 일관된 채점 결과를 보장하기 위해 `src/lib/answerMatching.ts`를 사용합니다.
- 영단어 및 한국어 뜻 내부의 앞뒤 공백, 마침표/쉼표/물음표/느낌표/세미콜론/괄호 등 구두점, 다중 공백, 대소문자 차이를 정규화합니다.
- 쉼표(`/`, `,`, `;`)로 구분된 복수 한국어 뜻 중 하나만 정확히 입력해도 정답으로 인정하며, 괄호 부연 설명(예: `(명사) 사과`)은 선택적으로 생략하고 입력해도 일치 처리합니다.

---

### 9.4 퀴즈 세션 자동 스냅샷 & "이어풀기" (`quizSessionStorage.ts`)

사용자가 퀴즈 도중 실수로 브라우저 탭을 닫거나 뒤로가기/새로고침을 하더라도 진행 상태가 소실되지 않습니다.
- `pagehide`, `beforeunload`, `visibilitychange` 이벤트와 매 문항 응답 직후 `saveActiveQuizSession()`이 실행되어 **현재 문항 인덱스, 출제 순서, 누적 점수, 경과 시간, 오답 단어 목록, AI 출제 문항 배열**을 `localStorage`의 사용자별 키(`userKey`)에 저장합니다.
- 이후 대시보드(`/dashboard`)에 접속하면 **"진행 중인 학습 이어풀기"** 섹션이 최대 3개까지 표시되며, 클릭 시 정확히 중단했던 문항 번호와 남은 문제로 즉시 복귀합니다.

---

### 9.5 퀴즈 결과 리포트, AI 해설지 프린트 & 학습 통계 (`/statistics`)

<div align="center">

| 대시보드 "이어풀기" 배너 | 일반 퀴즈 결과 & 오답 즐겨찾기 저장 |
| :---: | :---: |
| <img src="docs/screenshots/32_dashboard_resume_quiz.png" alt="대시보드 이어풀기" width="100%" /> | <img src="docs/screenshots/33_quiz_result.png" alt="일반 퀴즈 결과 화면" width="100%" /> |
| **AI 퀴즈 결과 & 문항별 해설 토글** | **학습 통계 & 즐겨찾기 목록 (`/statistics`)** |
| <img src="docs/screenshots/40_quiz_ai_result.png" alt="AI 퀴즈 결과 및 해설" width="100%" /> | <img src="docs/screenshots/34_statistics_favorites.png" alt="학습 통계 및 즐겨찾기" width="100%" /> |

</div>

- **점수대별 준섹 리액션**: 100% (`junsuk-15`), 90%+ (`junsuk-30`), 70%+ (`junsuk-01`), 50%+ (`junsuk-27`), 30%+ (`junsuk-04`), 30% 미만 (`junsuk-13`)으로 캐릭터 피드백이 동적 변화합니다.
- **틀린 단어 원클릭 복습**: 일반/AI 퀴즈 결과 하단의 **`틀린단어 즐겨찾기 저장 (N개)`** 버튼을 누르면 오답만 즐겨찾기 버킷에 일괄 저장되며, 즉시 `?favorites=true` 필터 뷰로 이동해 재도전할 수 있습니다.
- **AI 해설지 포함 프린트 (`QuizAIResult.tsx`)**: `"해설지도 같이 프린트하기"` 스위치를 켜면 A4 용지 기준 문제지 + 정답 하이라이트 + 페이지 나누기(`page-break-before: always`)가 적용된 **전용 해설지**까지 깔끔하게 인쇄됩니다.
- **학습 통계 (`/statistics`, `Statistics.tsx`)**: 즐겨찾기 단어 총 개수, 개별/전체 `뜻 숨기기` 토글(셀프 테스트용), 발음 재생, 원본 단어장으로 이동하기 링크를 제공합니다. *(즐겨찾기가 존재할 때 Quick Quiz(`/quiz/favorites/multiple`) 진입 경로가 지원됩니다.)*

---

## 10. Google Docs 스타일 정밀 공유, 초대 액세스 제어 및 3단계 권한 모델

단어장을 타인에게 공유할 때 발생할 수 있는 무단 복제·재배포·유출을 막기 위해 **접근 범위(Access Scope)**와 **허용 단계(Share Permission)**를 이중으로 설계했습니다. (`ShareSettingsCard.tsx` + `ShareVocabulary.tsx` + `server/routes/analytics.ts`)

<div align="center">
<img src="docs/screenshots/37_share_settings_dialog.png" alt="Google Docs 스타일 공유 설정 모달" width="75%" />
<br/><sub>▲ 단어장 공유 설정 모달: 비공개 링크 온/오프, 초대 이메일 제한, 3단계 허용 단계 선택</sub>
</div>

### 10.1 일반 액세스 범위 (`accessScope`)

비공개 단어장(`is_public = false`)에서도 **"비공개 링크로 공유"** 스위치를 켜면 24자리 고유 토큰(`/share/shr_...`)이 발급되며, 두 가지 접근 범위를 선택할 수 있습니다.

| 액세스 모드 | 영문 코드 | 동작 방식 및 검증 절차 |
| :--- | :--- | :--- |
| 🌐 **링크가 있는 모든 사용자** | `anyone` | 로그인 여부와 무관하게 링크 URL만 알면 `GET /api/share-links/vocab/:vocabId?token=...` 스냅샷 번들을 통해 즉시 열람·학습·퀴즈 가능 |
| 🔒 **초대된 사용자만** | `invited` | 소유자가 쉼표·줄바꿈으로 등록한 **`invitedEmails` 화이트리스트**와 로그인 사용자의 JWT 이메일(대소문자 무시 소문자 정규화)을 대조합니다.<br>• 비로그인 접근 → `AUTH_REQUIRED (401)` 반환 → 로그인 페이지 유도<br>• 미초대 계정 접근 → `NOT_INVITED (403)` 접근 거부 화면 표시 |

> **🔄 스냅샷 자동 동기화**: 단어장 소유자가 비공개 링크가 켜진 상태에서 단어나 챕터를 추가·수정·삭제하면 `syncShareLinkIfActive(vocabId)`가 자동으로 최신 단어 목록 스냅샷을 서버 공유 링크 데이터에 반영하여 초대된 사용자가 항상 최신 단어장을 보게 됩니다.

---

### 10.2 3단계 공유 허용 단계 (`sharePermission`) 및 3×6 권한 매트릭스

공개 단어장(`is_public = true`)과 비공개 링크 공유 단어장 모두 아래 3단계 권한 중 하나를 적용받습니다.

| 기능 / 권한 | 1️⃣ 일반 단계 (`standard` - 기본) | 2️⃣ 제한적 허용 (`restricted_copy`) | 3️⃣ 완전 허용 (`full`) |
| :--- | :---: | :---: | :---: |
| 공유 단어장 내 단어 목록 보기 | ✅ 허용 | ✅ 허용 | ✅ 허용 |
| 공유 단어장 내 학습 / 6종 퀴즈 | ✅ 허용 | ✅ 허용 | ✅ 허용 |
| **내 단어장으로 옮기기 (가져오기)** | ❌ **차단** | ✅ **허용** | ✅ **허용** |
| 가져온 후 **단어/단어장 수정·추가·삭제** | - | ❌ **영구 차단** | ✅ **허용** |
| **Excel(`.xlsx`) / 프린트 / PDF 내보내기** | ❌ **차단** | ❌ **영구 차단** | ✅ **허용** |
| 타인에게 재공유 (`공유 설정`) | ❌ **차단** | ❌ **차단** | ✅ **허용** |

#### 🛡️ 복제본 우회 방지(Clone Lineage Tracking) 매커니즘
`"제한적 허용(restricted_copy)"` 단어장을 내 단어장으로 가져간 뒤 편법으로 수정·엑셀 다운로드·프린트를 시도하는 것을 막기 위해, 복제 시점에 Express API `POST /api/vocabularies/register-clone`이 `clonedVocabs[clonedVocabId] = { ownerId, sourceVocabId, permission: "restricted_copy" }` 계보를 영구 기록합니다.
- 클라이언트에서는 `amgi_cloned_restrictions_v1` 캐시와 `/api/vocabularies/restrictions` 서버 응답을 이중 교차 검증하여, 클론된 단어장이 오프라인 상태이거나 페이지가 바뀌어도 수정·삭제·공유·프린트·엑셀 내보내기 UI와 기능을 완벽히 차단합니다.

### 10.3 전용 공유 링크 검증 상태 머신 (`/share/:id`, `ShareVocabulary.tsx`)

외부에서 공유 URL로 진입하면 `ShareVocabulary.tsx`가 토큰 형식(`shr_` 접두어) 또는 DB `share_code`를 판별해 다음 순서로 검증합니다.
1. **비공개 링크 토큰 (`shr_*`)**: `GET /api/share-links/resolve/:token` 호출 → 링크 활성화 여부 확인 → `accessScope === "invited"`일 경우 로그인 상태(`AUTH_REQUIRED`) 및 JWT 이메일 화이트리스트(`NOT_INVITED`) 검증.
2. **검증 통과 시**: `saveActiveShareToken(vocabId, token)`으로 세션 내 토큰을 바인딩하고 `/vocabularies/:vocabId?shareToken=...` 경로로 자동 리디렉트하여 조회수 집계 및 열람 화면을 엽니다.
3. **공개 공유 코드 (`share_code`)**: Supabase `vocabularies.share_code` 일치 레코드를 조회해 공개 단어장 상세 화면으로 연결합니다.

---

## 11. 실시간 조회수 집계, 방문자 상세 분석(KST) 및 프라이버시 제어

단어장을 공유한 소유자(및 관리자)는 자신의 단어장이 실제로 몇 명에게 학습되고 있는지 정확히 파악할 수 있습니다. (`server/routes/analytics.ts` + `VocabularyDetail.tsx`)

<div align="center">
<img src="docs/screenshots/38_shared_vocab_visitor_analytics.png" alt="공유 단어장 실시간 조회수 및 방문자 상세 카드" width="85%" />
<br/><sub>▲ 조회수 10회 미만 시 표시되는 방문자 상세 이력(이름, 이메일, 기기, 한국 시간(KST) 첫 방문 시각)</sub>
</div>

### 11.1 중복 없는 조회수 집계 알고리즘 (`POST /api/analytics/vocab-view`)

1. **소유자 자가 조회 제외**: 요청의 Bearer JWT가 단어장 소유자(`user_id === viewerId`)와 일치하면 조회수로 집계하지 않습니다.
2. **이중 고유 식별자 중복 차단**:
   - **로그인 사용자**: `user:<userId>` 키와 `device:<deviceId>` 키 기준 기존 방문 이력이 있으면 `counted: false` 처리(단, 같은 계정·기기는 1회만 집계).
   - **비회원(게스트)**: `getDeviceId()`로 브라우저에 영구 발급된 기기 UUID 기준 1회만 집계.
3. **비공개 링크 토큰 이중 검증**: 비공개 링크(`is_public = false`)로 공유된 단어장에 유효하지 않은 `token`으로 조회수 기록 요청이 들어오면 거부(`not_shared`)하여 어뷰징을 차단합니다.

---

### 11.2 조회수 `< 10` vs `>= 10` 방문자 상세 공개 정책 & 프라이버시 옵션

| 조건 | 단어장 소유자 화면 | 관리자(`/admin`) 화면 |
| :--- | :--- | :--- |
| **조회수 `< 10회`** | 총 조회수 + 방문자 상세 목록(이름·이메일·기기명·`KST` 첫 방문 시각) 표시 (`showVisitorDetails: true`) | 동일하게 상세 목록 표시 + 프라이버시 숨김 사용자도 **`[이름 비공개 설정 사용자]` 배지와 함께 실명·이메일 열람 가능** |
| **조회수 `>= 10회`** | 총 조회수 숫자만 표시되며, 방문자 상세 기록 목록은 개인정보 및 UI 밀도 보호를 위해 자동 숨김 (`"조회수가 10회 이상이므로 방문자 상세 기록은 표시되지 않습니다."`) | 동일한 규칙 적용 (`showVisitorDetails: false`) |
| **방문자가 `이름 숨기기` ON (`Settings > 프로필`)** | 소유자에게는 `"비공개 사용자"`(이메일 숨김)로 마스킹 표시 | 관리자 권한으로 접속 시 실명·이메일 확인 가능 (투명 감사 목적) |

---

## 12. 소셜 스터디 그룹, 진도 랭킹, 가입 코드 및 실시간 그룹 채팅

스터디원들과 함께 목표 단어장을 지정해 서로의 암기 진도를 비교하고 소통할 수 있는 협업 학습 공간입니다.

<div align="center">

| 공개 그룹 찾기 (`/groups/public`) | 그룹 대시보드 & 가입 코드 (`/groups/:id`) |
| :---: | :---: |
| <img src="docs/screenshots/36_public_groups.png" alt="공개 그룹 찾기" width="100%" /> | <img src="docs/screenshots/41_group_detail_dashboard.png" alt="그룹 대시보드 화면" width="100%" /> |
| **실시간 그룹 채팅 탭 (`GroupChat`)** | **그룹 설정 & 권한 이양 (`/groups/:id/settings`)** |
| <img src="docs/screenshots/42_group_detail_chat.png" alt="그룹 실시간 채팅 화면" width="100%" /> | <img src="docs/screenshots/43_group_settings.png" alt="그룹 설정 화면" width="100%" /> |

</div>

### 12.1 그룹 생애주기 및 주요 기능

- **그룹 생성 (`/groups/new`)**: 그룹 이름, 설명, 대표 단어장, 커버 이미지(자동 리사이징 업로드), 공개 여부(`is_public`), 가입 승인제(`requires_approval`)를 지정하며 SQL 함수 `generate_join_code()`가 8자리 고유 가입 코드를 생성합니다.
- **그룹 참여 (`/groups/join` · `/groups/public`)**: 공개 그룹 목록에서 검색 후 `가입하기` 버튼을 누르거나, `find_group_by_join_code` RPC로 8자리 코드(`예: AMGI-2026`)를 조회해 비공개 그룹에도 참여할 수 있습니다.
- **그룹 상세 4개 탭 (`GroupDetail.tsx`)**:
  1. **대시보드**: 그룹 평균 외운 단어 수, 대표 단어장 대비 전체 진도율 프로그레스 바, 총 구성원 수, 리더 전용 가입 코드 복사 위젯
  2. **구성원**: 멤버별 **학습한 단어 수, 외운 단어 수, 퀴즈 정답률(%)** 실시간 집계 및 리더의 구성원 추방 권한
  3. **단어장**: 멤버가 자신의 단어장을 그룹에 공유(`group_vocabularies`)하고, 다른 멤버가 **`내 단어장으로 복사`** 버튼을 통해 단어를 가져와 학습
  4. **채팅 (`GroupChat.tsx`)**: Supabase Realtime WebSocket 구독을 통해 새 메시지가 즉시 스트리밍되며, 메시지·프로필 아바타·발신 시각을 말풍선 형태로 렌더링
- **그룹 설정 (`/groups/:id/settings`)**: 커버 이미지 변경, 기본 정보·공개 범위 수정, 특정 멤버를 **공동 리더(`co-owner`)**로 승격/해제, **리더 권한 완전 이양**, 그룹 삭제 제공.
- **전역 실시간 그룹 알림 (`src/components/NotificationProvider.tsx`)**: 앱 어느 화면에 있든 로그인 사용자는 Supabase Realtime `postgres_changes` 채널(`group_messages` `INSERT`, `group_vocabularies` `INSERT`)을 백그라운드 구독하여, 본인이 속한 그룹에 새 메시지나 새 단어장 공유가 발생하면 즉시 Sonner 토스트 알림을 수신합니다. *(단, 본인이 작성/공유한 이벤트는 자동 제외)*

---

## 13. 관리자 대시보드 및 플랫폼 운영 거버넌스

`user_roles.role === 'admin'` 계정에만 하단 `관리` 탭과 `/admin` (`src/pages/Admin.tsx`) 라우트가 활성화됩니다.

<div align="center">

| 관리자 대시보드 KPI & 사용자 관리 | 단어장 조회 상세 모달 (프라이버시 예외 열람 포함) |
| :---: | :---: |
| <img src="docs/screenshots/44_admin_dashboard_users.png" alt="관리자 대시보드 및 사용자 관리" width="100%" /> | <img src="docs/screenshots/45_admin_vocabs_visitor_modal.png" alt="관리자 단어장 조회 상세 모달" width="100%" /> |

</div>

### 13.1 관리자 전용 기능 4대 모듈

1. **7대 실시간 KPI 대시보드**:
   - **오늘 / 어제 사이트 조회수 (KST)**: 한국 표준시 자정(`00:00 KST`) 기준으로 날짜를 자동 롤오버하며 계정·기기당 1일 1회 고유 방문 집계
   - 전체 사용자 수, 전체 단어장 수, 전체 단어 수, 전체 그룹 수, 공개 공유 단어장 수, 공개 그룹 수
2. **사용자 탭 (Edge Function `admin-users` · `delete-user`)**:
   - 모든 가입 사용자의 이름, `@username`, 이메일, UUID, 가입일, 최근 로그인 일시를 검색하고 역할을 **`관리자(admin)` / `장로(elder)` / `사용자(user)`**로 실시간 변경하거나 계정을 영구 삭제할 수 있습니다.
3. **단어장 탭 (링크 공유 배지 & 조회 상세 모달)**:
   - 공개 단어장뿐만 아니라 비공개이지만 `링크 공유`가 활성화된 단어장까지 통합 리스트업하여 각 단어장별 누적 조회수(`vocabViewsById`)와 **조회 상세(📊) 모달**을 열람할 수 있습니다.
4. **그룹 탭**: 플랫폼 내 모든 그룹 목록 검색, 상세 진입 및 부적절한 그룹 삭제.

---

## 14. 오프라인 PWA, IndexedDB 동기화, PostgreSQL 스키마 및 API·Edge Function 전체 명세

### 14.1 PWA 앱 셸 & 오프라인 우선 아키텍처 (`AGENTS.md` 준수)

- **Service Worker 전략**: `vite-plugin-pwa`의 `generateSW` 모드로 빌드 시 정적 자산과 런타임 셸을 프리캐시하며, `src/register-sw.ts`를 통해서만 프로덕션 환경에 등록합니다. 개발 서버 및 프리뷰 호스트에서는 오래된 캐시 충돌을 막기 위해 Service Worker 등록을 자동 건너뛰고, 기존 SW 및 캐시를 정리합니다.
- **이원화된 오프라인 영속성**:
  - **비로그인 게스트**: `localStorageService.ts` (`local_vocabularies`, `local_words`) 사용
  - **로그인 사용자 (`offlineVocabularyService.ts`)**: 브라우저 `IndexedDB` (`amgijunsek-offline`, ObjectStore `snapshots`)에 **사용자 ID(`userId`)별 스냅샷**(`vocabularies`, `chapters`, `words`, `progress`, `settings`, `syncedAt`)과 **대기 중인 클라우드 변경 큐(`pending: OfflineMutation[]`)**를 분리 저장합니다.
  - **지원 오프라인 뮤테이션**: `"vocabularies" | "words" | "chapters" | "study_progress"` 4개 테이블의 `insert` / `update` / `delete` 작업을 로컬 캐시에 즉시 반영하고 `pending` 큐에 적재한 뒤, 네트워크 복구(`window.addEventListener("online")`) 시 `NetworkStatusBanner`와 함께 Supabase로 순차 재동기화(`upsert` / `update` / `delete`)합니다.

---

### 14.2 Supabase PostgreSQL 17개 테이블 & 7개 SQL 함수 스키마 (`types.ts`)

| # | 테이블명 | 주요 컬럼 | 핵심 역할 및 관계 |
| :-: | :--- | :--- | :--- |
| 1 | `profiles` | `id`(PK), `username`, `full_name`, `avatar_url`, `status_message` | 사용자 공개 프로필 |
| 2 | `user_roles` | `id`, `user_id`, `role` (`admin` \| `elder` \| `user`) | RBAC 권한 제어 |
| 3 | `user_settings` | `user_id`, `has_completed_tutorial`, `answer_reveal_delay`, `auto_play_audio`, `quiz_font_size`, `new_device_email_notify`, `new_device_verify_enabled`, `theme` | 사용자별 학습·보안 환경설정 |
| 4 | `vocabularies` | `id`, `user_id`, `name`, `description`, `language`, `is_public`, `share_code` | 단어장 메타데이터 (`language`에 `quiz`/`blank` 분류 포함) |
| 5 | `chapters` | `id`, `vocabulary_id`(FK), `name`, `description`, `order_index` | 단어장 내 챕터/단원 구조 |
| 6 | `words` | `id`, `vocabulary_id`(FK), `chapter_id`(FK), `word`, `meaning`, `example`, `pronunciation`, `synonyms`, `antonyms`, `derivatives`, `part_of_speech`, `note`, `frequency`, `difficulty`, `image_url`, `order_index` | 12열 확장 속성이 모두 매핑되는 핵심 단어 레코드 |
| 7 | `bookshelves` | `id`, `user_id`, `name`, `description`, `color`, `order_index` | 사용자 책장 폴더 분류 |
| 8 | `bookshelf_vocabularies` | `id`, `bookshelf_id`(FK), `vocabulary_id`(FK), `order_index` | 책장 ↔ 단어장 N:M 연결 |
| 9 | `study_progress` | `id`, `user_id`, `word_id`(FK), `correct_count`, `incorrect_count`, `is_memorized`, `last_studied_at` | 단어별 정답/오답 통계 및 스마트 복습 가중치 소스 |
| 10 | `groups` | `id`, `owner_id`, `name`, `description`, `join_code`, `is_public`, `requires_approval`, `cover_image_url`, `vocabulary_id`(FK) | 스터디 그룹 기본 정보 |
| 11 | `group_members` | `id`, `group_id`(FK), `user_id`, `role` (`owner` \| `co-owner` \| `member`), `joined_at` | 그룹 소속 및 역할 |
| 12 | `group_vocabularies` | `id`, `group_id`(FK), `vocabulary_id`(FK), `shared_by` | 그룹 내 공유된 단어장 목록 |
| 13 | `group_messages` | `id`, `group_id`(FK), `user_id`, `content`, `created_at` | 그룹 실시간 채팅 로그 |
| 14 | `otp_codes` | `id`, `email`, `code`, `expires_at`, `used` | 회원가입 및 새 기기 2단계 6자리 OTP 코드 |
| 15 | `trusted_devices` | `id`, `user_id`, `device_id`, `device_name`, `last_used_at` | 2FA 인증을 통과한 신뢰 기기 화이트리스트 |
| 16 | `polls` | `id`, `group_id`(FK), `created_by`, `title`, `options`, `allow_multiple`, `ends_at` | 그룹 투표 스키마 *(DB 마이그레이션/타입 정의 포함)* |
| 17 | `poll_votes` | `id`, `poll_id`(FK), `user_id`, `option_index` | 그룹 투표 참여 이력 *(DB 마이그레이션/타입 정의 포함)* |

- **PostgreSQL RPC Functions (7종)**: `find_group_by_join_code`, `generate_join_code`, `generate_share_code`, `get_group_join_code`, `has_group_access`, `has_role`, `is_group_member`

---

### 14.3 Express REST API 전체 명세 (28개 엔드포인트, `server/index.ts`)

| 도메인 | Method | Endpoint | 기능 상세 |
| :--- | :--- | :--- | :--- |
| **AI 서비스** | `POST` | `/api/get-word-meaning` | 단일 단어 뜻·예문·품사·유의어·반의어·파생어 자동 조회 (Cerebras `gpt-oss-120b`) |
| | `POST` | `/api/validate-meaning` | 주관식 정답 의미 유사도 AI 판정 (Cerebras `gpt-oss-120b`) |
| | `POST` | `/api/grade-sentence` | 단어로 만든 영어 문장 문법·문맥 채점 및 한국어 피드백 |
| | `POST` | `/api/generate-ai-quiz` | 난이도(하/중/상/극상) + 커스텀 요청 기반 객관식 4지선다 출제 |
| | `POST` | `/api/extract-vocabulary` | PDF(`pdfjs-dist`)/이미지(Base64)에서 **Gemini 2.5 Flash** 어휘·챕터 JSON 추출 |
| | `POST` | `/api/generate-vocabularies` | 주제별 단어장 배치 자동 생성 |
| **관리자** | `GET` | `/api/admin/users` | Supabase Service Role을 통한 전체 사용자·역할 목록 조회 |
| | `POST` | `/api/delete-user` | 관리자 권한 검증 후 사용자 영구 삭제 |
| **공유 링크** | `GET` | `/api/share-links/status/:vocabId` | 소유자의 비공개 링크 활성 상태·초대 이메일·권한 조회 |
| | `POST` | `/api/share-links` | 비공개 링크 생성/토글/토큰 재발급/초대 이메일·허용 단계 저장 |
| | `POST` | `/api/share-links/sync` | 단어장 편집 시 비공개 링크 스냅샷(단어·챕터) 최신화 |
| | `GET` | `/api/share-links/resolve/:token` | 토큰으로 `vocabId` 해석 + `anyone`/`invited` 접근 권한 1차 검증 |
| | `GET` | `/api/share-links/vocab/:vocabId` | 비공개 링크로 공유된 단어장 번들(`vocabulary` + `chapters` + `words`) 반환 |
| **권한·복제** | `GET` | `/api/share-policy/:vocabId` | 단어장 3단계 허용 정책(`standard`/`restricted_copy`/`full`) 조회 |
| | `POST` | `/api/share-policy/:vocabId` | 소유자의 공개/공유 단어장 허용 단계 변경 |
| | `POST` | `/api/vocabularies/register-clone` | 공유 단어장 복제 시 계보 및 권한 제한 영구 등록 |
| | `GET` | `/api/vocabularies/restrictions` | 로그인 계정 또는 로컬 기기의 클론 제한 맵 일괄 조회 |
| | `GET` | `/api/vocabularies/restriction/:vocabId` | 단일 단어장의 복제 제한 상태 조회 |
| **분석·보안** | `GET` | `/api/analytics/privacy` | `타인 공유 단어장에서 내 이름 숨기기` 설정 조회 |
| | `POST` | `/api/analytics/privacy` | 공유 단어장 내 이름 숨김 여부 저장 |
| | `POST` | `/api/analytics/vocab-view` | 공유 단어장 조회수 기록 (소유자 제외 · 계정/기기 중복 차단 · 토큰 검증) |
| | `GET` | `/api/analytics/vocab-views/:vocabId` | 소유자/관리자용 조회수 및 `< 10`회 방문자 상세 기록 반환 |
| | `POST` | `/api/analytics/site-visit` | KST 일일 사이트 방문 집계 |
| | `GET` | `/api/analytics/admin/site-views` | 관리자용 오늘/어제(KST) 방문 수, 단어장별 조회수 및 링크 공유 요약 |
| **프로필·상태** | `POST` | `/api/profile/avatar` | Storage 폴백용 프로필 이미지 Base64 업로드 (`data/avatars/`) |
| | `GET` | `/api/avatars/:fileName` | 로컬 저장 프로필 아바타 정적 서빙 |
| | `GET` | `/api/templates/vocabulary.xlsx` | 모든 기기 동일 제공용 12열 표준 Excel 템플릿(`.xlsx`) 첨부 다운로드 |
| | `GET` | `/api/health` | 서버 헬스체크 (`{ status: "ok" }`) |

---

### 14.4 Supabase Edge Functions (10종, `supabase/functions/`)

프론트엔드 `src/services/api.ts`, `Auth.tsx`, `Admin.tsx`가 프로덕션 클라우드 환경에서 직접 호출하는 10개 Deno 서버리스 함수입니다.

| 함수명 | 주요 호출 주체 | 입력 / 역할 요약 |
| :--- | :--- | :--- |
| `admin-users` | `Admin.tsx` | 관리자 JWT 검증 후 Supabase Admin API로 전체 사용자 목록·역할 반환 |
| `delete-user` | `Admin.tsx` | 관리자 권한 검증 후 지정된 사용자 계정 및 종속 데이터 영구 삭제 |
| `send-otp` | `Auth.tsx` | 이메일 수신자에게 6자리 OTP 발급·`otp_codes` 저장 및 인증 메일 발송 |
| `verify-otp` | `Auth.tsx` | `otp_codes` 만료 시간·일치 여부 검증 및 `trusted_devices` 등록 연계 |
| `extract-vocabulary` | `FileVocabularyUpload.tsx` | PDF 텍스트 또는 이미지 Base64에서 챕터·단어·예문·파생어 AI 추출 |
| `generate-ai-quiz` | `QuizAI.tsx`, `quizTestPaper.ts` | 난이도(`하`/`중`/`상`/`극상`) + 커스텀 요청 기반 4지선다 AI 문항 생성 |
| `generate-vocabularies` | `GenerateVocabularies.tsx` | 주제 목록 기반 대규모 공개 단어장 배치 생성 |
| `get-word-meaning` | `WordManager.tsx`, `WordListUpload.tsx` | 단일 단어의 한국어 뜻·품사·예문·유의어·반의어·파생어·빈도·난이도 조회 |
| `validate-meaning` | `QuizWriting.tsx`, `QuizRandom.tsx` | 오프라인 정규화 불일치 시 사용자 입력 뜻과 정답 간의 의미 유사도 AI 판정 |
| `grade-sentence` | `QuizSentence.tsx` | 목표 단어가 포함된 영작 문장의 문법·의미 적절성 채점 및 한국어 피드백 |

---

## 15. 개인 설정, 환경 변수, 빌드·테스트 가이드 및 문제 해결 FAQ

### 15.1 설정 페이지 (`/settings`) 3대 탭 완전 가이드

<div align="center">

| 로그인 사용자: 프로필 · 보안 · 프라이버시 탭 | 게스트 / 공통: 퀴즈 & 학습 설정 탭 |
| :---: | :---: |
| <img src="docs/screenshots/35b_settings_profile.png" alt="설정 프로필 및 보안 탭" width="100%" /> | <img src="docs/screenshots/35_settings.png" alt="설정 퀴즈 설정 탭" width="100%" /> |

</div>

- **프로필 탭 (로그인 전용)**: 프로필 사진(자동 800px 압축 + Supabase Storage 및 `/api/profile/avatar` 이중 폴백), 이름·사용자명·상태 메시지 수정, 현재 비밀번호 재인증 기반 비밀번호 변경, **로그인 보안(새 기기 이메일 알림 / 새 기기 6자리 코드 2FA)**, **공유 단어장 개인정보(`타인 공유 단어장에서 내 이름 숨기기`)**, 로그아웃.
- **통계 탭 (로그인 전용)**: 내 단어장, 학습한 단어, 외운 단어, 참여 그룹 요약 카드.
- **퀴즈 설정 탭 (게스트 포함 전체)**: 오답 시 정답 표시 시간(1.0초~5.0초, 0.5초 단위), 퀴즈 글자 크기(작게/보통/크게), 자동 음성 재생, **스마트 반복 복습**, 발음 기호 가이드 바로가기, 튜토리얼 다시 보기.

---

### 15.2 환경 변수 (`.env.example`) 및 설치·실행·테스트 방법

#### 1) 환경 변수 설정
`.env.example`을 참고하여 실행 환경에 필요한 변수를 구성합니다.
```ini
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
VITE_SUPABASE_PROJECT_ID=your-project-id
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```
*(AI 서버 라우트 직접 구동 시 `GEMINI_API_KEY`, `CEREBRAS_API_KEY`를 서버 환경 변수로 추가 설정합니다.)*

#### 2) 설치, 개발 서버, 테스트 및 프로덕션 빌드

```bash
# 1. 의존성 설치
npm install

# 2. 풀스택 개발 서버 실행 (Express 5 :3000 + Vite HMR-disabled 미들웨어)
npm run dev

# 3. 단위 테스트 실행
npx tsx tests/excelParser.test.ts      # 12열 Excel/CSV & 챕터 자동 상속 (102 assertions)
bun test tests/answerMatching.test.ts  # 오프라인/온라인 주관식 정답 정규화 테스트

# 4. 코드 린트 및 프로덕션 빌드
npm run lint
npm run build

# 5. 프로덕션 서버 시작 (dist/ 정적 서빙 + /api/* 통합)
npm start
```

---

### 15.3 키보드 단축키 & 자주 묻는 질문 (FAQ)

#### ⌨️ 학습·퀴즈 주요 단축키
- **플래시카드 (`Study` & 상세 팝업 카드)**: `Space` / `Enter` → 카드 앞뒷면 뒤집기
- **객관식 퀴즈 (`QuizMultipleChoice`)**: 키보드 숫자 `1` ~ `6` → 해당 번호 보기 즉시 선택
- **주관식 / 문장 작성 (`QuizWriting`, `QuizSentence`)**: `Enter` → 답안 제출 및 채점 실행
- **챕터 이름 인라인 수정 (`VocabularyDetail`)**: `Enter` 저장, `Esc` 취소

#### ❓ 자주 묻는 질문 (Troubleshooting FAQ)
- **Q1. Excel 업로드 시 첫 1~2행에만 챕터를 적었는데 중간 단어들이 사라지거나 챕터가 엉킵니다.**
  - **A**: 2열(`단어`)과 3열(`뜻`) 중 하나라도 빈칸이면 유효한 단어 행으로 간주하지 않아 건너뜁니다. 반면 1열(`챕터`)은 의도적으로 비워두면 바로 위 행의 챕터명이 자동으로 상속됩니다. 파생어는 `단어:뜻, 단어2:뜻2` 형식을 지켜주세요.
- **Q2. 다른 사람의 공유 단어장을 "내 단어장으로 가져오기" 했는데 수정이나 Excel 다운로드, 프린트가 안 됩니다.**
  - **A**: 원본 작성자가 공유 허용 단계를 **`제한적 허용(restricted_copy)`**으로 설정한 단어장입니다. 복제본 계보 추적(`clonedVocabs`)이 활성화되어 있어 보기·학습·퀴즈만 가능하며, 수정/프린트/재공유가 필요하면 작성자에게 **`완전 허용(full)`** 단계 변경을 요청하셔야 합니다.
- **Q3. 비공개 공유 링크를 열었는데 `"초대된 계정만 볼 수 있습니다"` 또는 로그인이 뜹니다.**
  - **A**: 작성자가 일반 액세스를 `"초대된 사용자만(invited)"`으로 설정한 링크입니다. 작성자가 등록한 이메일 주소로 정확히 로그인한 뒤 링크를 다시 열어주세요.
- **Q4. 공유 단어장 조회수가 10회가 넘어가니 방문자 이름 목록이 사라졌습니다.**
  - **A**: 방문자 상세 기록은 소규모 스터디·직접 공유 파악 용도로 **조회수 10회 미만**일 때만 노출되도록 설계되어 있습니다. 10회 이상부터는 총 조회수 숫자만 누적 표시됩니다.
- **Q5. 오프라인 비행기 모드에서 단어장을 수정했는데 날아가지 않나요?**
  - **A**: 로그인 상태에서는 모든 수정·추가·삭제 내역이 사용자 전용 `IndexedDB`(`amgijunsek-offline`)의 `pending` 큐에 안전하게 보관되며, 인터넷이 다시 연결되는 즉시 자동으로 Supabase 클라우드에 동기화됩니다.
