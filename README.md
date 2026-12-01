<div align="center">

# 📚 암기준섹 (Amgi Junsuk)

**준섹이와 함께 즐겁게 단어를 암기하고 공유하는 지능형 단어장 플랫폼**

[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.3-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_DB-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)

</div>

---

## 🌟 주요 기능 (Key Features)

### 1. 🧠 다양한 AI 및 인터랙티브 학습 모드
- **객관식 / 주관식 / 짝짓기 / 문장 작성 / AI 출제** 등 6가지 이상의 다채로운 퀴즈 유형
- **AI 자동 단어장 추출**: 이미지 파일이나 텍스트에서 단어·뜻·예문·파생어를 자동으로 추출
- **세션 복구**: 사이트가 꺼지거나 새로고침되어도 진행 중이던 퀴즈 및 학습률이 그대로 유지됨

### 2. 🔗 Google Docs 스타일의 정교한 공유 & 권한 제어
- **공개 / 링크 공유 / 비공개 링크**:
  - **공개 단어장**: 전체 공유 단어장 목록에 노출
  - **비공개 링크 공유**: 링크를 아는 사용자에게만 공유하며, **링크 보유자 전체 허용** 또는 **이메일 초대된 사용자만 접근** (Google Docs 스타일 액세스 제어) 선택 가능
- **3단계 공유 허용 단계 (Share Permission Levels)**:
  1. **일반 단계 (Standard)**: 공유 단어장 화면에서 보기·학습·퀴즈만 가능 (내 단어장으로 가져오기, 수정, 다운로드 불가)
  2. **제한적 허용 단계 (Restricted Copy)**: 내 단어장으로 가져오기(`'내 단어장으로 옮기기'`) 가능, 단 가져온 후 수정 및 엑셀 다운로드·프린트는 제한
  3. **완전 허용 단계 (Full)**: 내 단어장으로 가져와서 수정, 엑셀(`xlsx`) 다운로드, 단어장 프린트 및 시험지 내보내기 모두 허용

### 3. 👁️ 실시간 조회수 및 방문자 분석
- **중복 방지 조회수**: 같은 계정 또는 같은 기기당 1회만 집계 (소유자 본인 조회 제외)
- **방문자 상세 기록**: 조회수가 10회 미만인 경우 방문한 사용자의 이름(비공개 설정 시 관리자 열람 가능), 기기 정보, 한국 시간(KST) 첫 방문 시각 표시
- **관리자 대시보드**: 오늘/어제 사이트 방문자 수 및 전체 공유 단어장 통계 실시간 제공

### 4. 📱 PWA & 오프라인 지원
- 서비스 워커 및 웹 앱 매니페스트(`manifest.webmanifest`)를 통한 PWA 설치 및 오프라인 앱셸 지원
- IndexedDB를 통한 오프라인 단어장 캐싱 및 온라인 복귀 시 자동 동기화

---

## 📷 화면 미리보기 (Screenshots)

<div align="center">
  <img src="/public/assets/aistudio/Screenshot_20261202_081346_Chrome_b7cc1a1c.jpg" alt="조회수 및 공유 설정 화면" width="90%"/>
  <p><em>공유 단어장 실시간 조회수 및 방문자 분석 위젯</em></p>
</div>

---

## 🛠️ 기술 스택 (Tech Stack)

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Radix UI, Lucide Icons, Framer Motion, XLSX
- **Backend**: Express API Server (`server.ts`), Node.js, TypeScript (`tsx`)
- **Database & Auth**: Supabase (PostgreSQL, Row Level Security, Storage, Edge Functions)

---

## 🚀 시작하기 (Getting Started)

### 1. 설치 및 실행
```bash
# 패키지 설치
npm install

# 개발 서버 실행 (Vite 프론트엔드 + Express API 서버 통합 실행)
npm run dev

# 프로덕션 빌드
npm run build
```

### 2. 환경 변수 설정
`.env.example` 파일을 복사하여 `.env` 파일을 생성하고 필요한 Supabase 및 AI API 키를 설정하세요.

---

## 📂 디렉터리 구조 (Directory Structure)

```text
src/
  components/     공통 UI 및 레이아웃 컴포넌트 (ShareSettingsCard, PrintWordList 등)
  hooks/          인증 및 네트워크 상태 훅
  lib/            정답 매칭, 퀴즈 세션 스토리지, 시험지 내보내기 등 도메인 로직
  pages/          라우트별 화면 (Dashboard, VocabularyDetail, EditVocabulary, Admin 등)
  services/       Supabase 및 Express API 연동 서비스
  utils/          디바이스 ID 식별, 이미지 업로드, 로컬 단어장 도우미 등
server/
  index.ts        Express 미들웨어 및 API 라우트 등록
  routes/         공유 링크, 조회수 분석, AI 퀴즈 및 아바타 업로드 라우터
  utils/          분석 스토어 JSON 영속성 관리
```

---

## 📄 라이선스 (License)
MIT License
