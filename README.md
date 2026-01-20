# 🌤️ [With Antigravity] Simple Weather Chatbot (SimpleChatbot)

이 프로젝트는 **LangGraph**와 **Django**를 기반으로 구축된 AI 챗봇 애플리케이션입니다. 사용자의 질문에 따라 서울의 날씨를 조회하고, 날씨에 맞는 옷차림을 추천해주는 스타일리스트 역할을 수행합니다.

## ✨ 주요 기능

- **🤖 LangGraph 에이전트**: 상태 기반(State-based) 워크플로우를 통해 에이전트가 도구(Tool) 사용 여부를 스스로 판단합니다.
- **⚡ 실시간 스트리밍 (SSE)**: Server-Sent Events를 사용하여 답변 생성 과정을 실시간으로 보여줍니다.
  - 단계별 상태 표시: `응답생성중` → `날씨도구호출` → `도구응답` → `답변 완성`
- **🛠️ 도구(Tools) 연동**: OpenWeatherMap API를 사용하여 실시간/예보 날씨 데이터를 조회합니다.
- **💾 대화 기억 (Persistence)**: SQLite를 사용하여 대화 맥락(Context)과 히스토리를 저장하고 관리합니다.
- **🎨 모던 UI**: React + TailwindCSS를 활용한 깔끔한 채팅 인터페이스.

## 🧠 LangGraph 구조

이 챗봇은 다음과 같은 순환형(Cyclic) 그래프 구조를 따릅니다:

```mermaid
graph TD
    START([Start]) --> Agent
    Agent["🤖 Agent Node <br> (System Prompt + LLM)"]
    
    Agent --> Check{"도구 호출? (Tool Call)"}
    
    Check -- Yes --> Tools["🛠️ Tools Node<br>(get_seoul_weather)"]
    Check -- No --> END([End / 답변 완성])
    
    Tools --> Agent
```

1.  **Agent Node**: 사용자 입력을 분석하고, 도구 사용이 필요한지 판단합니다. (System Prompt에 의해 Stylist 역할 수행)
2.  **Conditional Edge**: 모델이 도구 호출(Tool Call)을 반환하면 `Tools Node`로, 그렇지 않으면 종료(답변 반환)합니다.
3.  **Tools Node**: 실제 날씨 API를 호출하고 결과를 반환합니다. 결과는 다시 `Agent Node`로 전달되어 최종 답변 생성에 사용됩니다.

## 🏗️ 기술 스택

### Coding Tool
- antigravity (with skills)
    - react-best-practices
    - web-design-guidelines
### Backend
- **Framework**: Django, Django Channels (ASGI)
- **AI/LLM**: LangChain, LangGraph, OpenAI (gpt-5-mini)
- **Database**: SQLite (AsyncSqliteSaver)
- **Package Manager**: uv

### Frontend
- **Framework**: React, Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Package Manager**: pnpm
- **coding styling** : eslint, prettier

## 🚀 시작 가이드

### 1. 환경 변수 설정 (.env)

`backend/.env` 파일을 생성하고 다음 내용을 추가하세요:

```ini
OPENAI_API_KEY=sk-...
OPENWEATHERMAP_API_KEY=...
```

### 2. 백엔드 (Backend) 실행

백엔드는 `uv` 패키지 매니저를 사용합니다.

```bash
cd backend

# 의존성 설치 및 가상환경 동기화
uv sync

# 마이그레이션 적용
uv run manage.py migrate

# 서버 실행 (개발 모드)
uv run manage.py runserver
# 또는 uvicorn 사용 시
uv run uvicorn config.asgi:application --reload --port 8000
```

### 3. 프론트엔드 (Frontend) 실행

프론트엔드는 `pnpm`을 사용합니다.

```bash
cd frontend

# 의존성 설치
pnpm install

# 개발 서버 실행
pnpm dev
```

브라우저에서 `http://localhost:5173`으로 접속하여 챗봇을 사용할 수 있습니다.

## 📂 프로젝트 구조

```
simplechatbot/
├── backend/            # Django Backend
│   ├── chat/           # Chat App (LangGraph Logic)
│   │   ├── bot/        # Graph, Nodes, State 정의
│   │   ├── tools.py    # Weather Tool 정의
│   │   └── views.py    # SSE Streaming View
│   └── config/         # Django Settings
└── frontend/           # React Frontend
    ├── src/
    │   ├── components/ # UI Components
    │   ├── hooks/      # Custom Hooks (useChatStream)
    │   └── types.ts    # Type Definitions
```
