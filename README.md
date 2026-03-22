# 🤖 SmartAdapt Chat - AI 客服風格模擬器

> **智適對話：基於視覺化參數調控之客製化 AI 客服生成與成效模擬平台**
>
> SmartAdapt Chat: Customized AI Customer Service Generation and Performance Simulation Platform

[![Python](https://img.shields.io/badge/Python-3.11+-blue.svg)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-green.svg)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19.0-61DAFB.svg)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5.0-646CFF.svg)](https://vitejs.dev)

---

## 📋 目錄

- [專案簡介](#-專案簡介)
- [核心功能](#-核心功能)
- [系統架構](#-系統架構)
- [快速開始](#-快速開始)
- [專案結構](#-專案結構)
- [API 文件](#-api-文件)
- [技術棧](#-技術棧)
- [環境變數設定](#-環境變數設定)
- [開發指南](#-開發指南)
- [團隊成員](#-團隊成員)

---

## 🎯 專案簡介

### 使用情境

本系統主要針對**缺乏 AI 技術團隊的中小企業 (SME)**、醫療照護機構或電商平台業者。使用者（如行銷經理或診所行政人員）登入平台後，無需撰寫任何程式碼，即可透過「視覺化儀表板」設定：

- 🎨 **目標客群**：銀髮族、Z 世代、商務人士等
- 🎭 **AI 人格特質**：溫暖、專業、幽默、簡潔等 8 種風格
- 💬 **回覆風格**：語氣、用詞、互動模式

系統隨即進行「模擬測試」，生成對應的客服對話樣本，並自動預測該風格在目標客群中的「互動率」與「品牌信任度」。

### 痛點與解決方案

| 痛點 | 解決方案 |
|------|----------|
| 缺乏 AI 技術團隊 | 🔧 **No-Code 友善介面**，無需工程背景 |
| 導入成本過高 | 💰 降低 AI 客服導入門檻 |
| 風格難以控制 | 🎭 **8 種風格模板** + 自訂風格 |
| 無法預測成效 | 📊 **A/B 測試**，快速測試不同風格 |
| 試錯成本高 | 🎯 **精準模擬**，部署前預測對話成效 |

---

## ✨ 核心功能

### 1. 客服風格設定

**8 種預設風格模板**

| 代碼 | 風格名稱 | 特色描述 |
|------|----------|----------|
| WRM | 溫暖親切型 | 語氣溫和友善，充滿人情味 |
| PRO | 專業嚴謹型 | 用語精準，條理分明 |
| HMR | 幽默風趣型 | 輕鬆活潑，化解緊張 |
| EFC | 簡潔高效型 | 直切重點，快速解決 |
| EMP | 同理關懷型 | 理解情緒，給予支持 |
| FML | 正式禮貌型 | 措辭得體，專業形象 |
| YTH | 年輕活潑型 | 貼近年輕族群 |
| CST | 顧問諮詢型 | 深入分析，專業建議 |

**自訂風格功能**
- 風格名稱與詳細描述
- 產業類別選擇（電商、金融、醫療、科技等）
- 目標客群設定

### 2. 對話場景模擬

**6 種場景類型**

| 代碼 | 場景 | 說明 |
|------|------|------|
| INQ | 商品詢問 | 客戶對產品有疑問 |
| ORD | 訂單問題 | 訂單狀態、配送問題 |
| CMP | 投訴處理 | 客戶不滿意需妥善處理 |
| RFD | 退換貨 | 退款、換貨請求 |
| TEC | 技術支援 | 技術問題需專業協助 |
| FBK | 意見回饋 | 客戶提供建議或分享心得 |

- **對話輪數設定**：2-8 輪可調

### 3. 成效評估分析

- **雷達圖視覺化**：多維度評分展示
- **LLM-as-a-Judge 智能評分**：使用 LLM 扮演資深行銷顧問進行評分
- **評分維度**：
  - 語氣適配度 (Tone Score)
  - 客群友善度 (Segment Fit)
  - 專業可信度 (Professionalism)
  - 互動吸引力 (Engagement)
- **商業指標預測**：客戶滿意度、首次解決率、品牌一致性等

---

## 🏗 系統架構

```
┌─────────────────────────────────────────────────────────────┐
│                      Frontend (React + Vite)                 │
│                     http://localhost:5173                    │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ 風格設定面板 │  │ 場景選擇器  │  │   結果展示區域      │  │
│  │ - 8種模板   │  │ - 6種場景   │  │ - 對話模擬         │  │
│  │ - 自訂風格  │  │ - 輪數設定  │  │ - 雷達圖           │  │
│  │ - 產業/客群 │  │             │  │ - 商業指標         │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└──────────────────────────┬──────────────────────────────────┘
                           │ REST API
┌──────────────────────────▼──────────────────────────────────┐
│                    Backend (FastAPI)                         │
│                    http://localhost:8000                     │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐  ┌─────────────────┐                   │
│  │  /simulate      │  │  LLM 整合       │                   │
│  │  主要模擬端點    │  │  - Anthropic    │                   │
│  │                 │  │  - Mock Mode    │                   │
│  │  /health        │  │                 │                   │
│  │  健康檢查       │  │                 │                   │
│  └─────────────────┘  └─────────────────┘                   │
└─────────────────────────────────────────────────────────────┘
```

### 資料流程

```
使用者設定風格參數
        ↓
    選擇對話場景
        ↓
    送出模擬請求
        ↓
  ┌─────────────────┐
  │ 後端處理流程    │
  │ 1. 解析風格參數 │
  │ 2. 建構 Prompt  │
  │ 3. 呼叫 LLM API │
  │ 4. 生成對話     │
  │ 5. 評估成效     │
  └─────────────────┘
        ↓
    返回結果至前端
        ↓
    視覺化呈現
```

---

## 🚀 快速開始

### 前置需求

- **Python** 3.11+
- **Node.js** 20.19+ 或 22.12+
- **npm**

### 安裝步驟

#### 1. Clone 專案

```bash
git clone <your-repo-url>
cd WebFinal
```

#### 2. 設定環境變數

```bash
cp .env.example .env
# 編輯 .env 設定你的 API Key
```

```env
# Anthropic API Key
ANTHROPIC_API_KEY=your_api_key_here

# 模式設定: "mock" 或 "real"
# mock = 使用 Mock 回覆 (不消耗 API)
# real = 使用真實 LLM (需要 API Key)
LLM_MODE=mock

# Claude 模型選擇
CLAUDE_MODEL=claude-3-5-haiku-20241022
```

#### 3. 啟動後端

```bash
# 建立虛擬環境 (選擇一種方式)

# 方式 A: 使用 uv (推薦)
uv sync
uv run python main.py

# 方式 B: 使用 pip
python -m venv .venv
source .venv/bin/activate  # Linux/Mac
# .venv\Scripts\activate   # Windows
pip install fastapi uvicorn pydantic anthropic python-dotenv
python main.py
```

後端將在 `http://localhost:8000` 啟動

#### 4. 啟動前端

```bash
cd persona-simulator-fe
npm install
npm run dev
```

前端將在 `http://localhost:5173` 啟動

#### 5. 開始使用

1. 開啟瀏覽器訪問 `http://localhost:5173`
2. 選擇風格模板或自訂風格
3. 選擇要模擬的對話場景
4. 點擊「開始模擬」
5. 查看對話結果與成效分析

---

## 📁 專案結構

```
WebFinal/
├── main.py                    # FastAPI 後端主程式
├── pyproject.toml            # Python 專案設定與依賴
├── .env.example              # 環境變數範例
├── README.md                 # 本文件
│
└── persona-simulator-fe/     # React 前端
    ├── src/
    │   ├── App.jsx          # 主要應用元件
    │   ├── main.jsx         # React 進入點
    │   └── index.css        # 全域樣式
    ├── package.json
    ├── vite.config.js
    └── index.html
```

---

## 📚 API 文件

### 主要端點

| 方法 | 路徑 | 說明 |
|------|------|------|
| GET | `/personas` | 取得所有 Persona |
| GET | `/user-segments` | 取得所有用戶分群 |
| POST | `/reply/generate` | 生成 AI 回覆 |
| POST | `/simulate/round` | 執行模擬輪次 |
| GET | `/metrics/summary` | 取得指標摘要 |
| GET | `/health` | 健康檢查 |
| GET | `/docs` | Swagger API 文件 |

### POST `/simulate` 範例

**Request Body:**
```json
{
  "style": {
    "style_name": "溫暖親切的客服風格",
    "style_description": "語氣溫和友善，使用親切的稱呼...",
    "industry": "電子商務",
    "target_audience": "一般消費者"
  },
  "scenarios": [
    {
      "scenario_type": "商品詢問",
      "customer_mood": "好奇",
      "complexity": "簡單"
    }
  ],
  "turns_per_conversation": 4
}
```

**Response:**
```json
{
  "conversations": [...],
  "evaluation": {
    "overall_score": 8.5,
    "metrics": [...],
    "business_metrics": {...},
    "strengths": [...],
    "weaknesses": [...],
    "recommendations": [...]
  }
}
```

---

## 🛠 技術棧

### 後端

| 技術 | 用途 |
|-----|------|
| **FastAPI** | 高效能 Python Web 框架 |
| **Pydantic** | 資料驗證與序列化 |
| **Uvicorn** | ASGI 伺服器 |
| **Anthropic API** | Claude 模型對話生成 |

### 前端

| 技術 | 用途 |
|-----|------|
| **React 19** | UI 框架 |
| **Vite 5** | 建置工具與開發伺服器 |
| **TailwindCSS 4** | Utility-first CSS 框架 |
| **Recharts** | 資料視覺化（雷達圖） |

---

## ⚙️ 環境變數設定

| 變數 | 說明 | 預設值 |
|-----|------|--------|
| `LLM_MODE` | LLM 模式 (`mock`/`real`) | `mock` |
| `ANTHROPIC_API_KEY` | Anthropic API Key | - |
| `CLAUDE_MODEL` | Claude 模型 | `claude-3-5-haiku-20241022` |

---

## 💻 開發指南

### 本地開發

```bash
# 後端 (從專案根目錄)
uv run python main.py

# 前端
cd persona-simulator-fe
npm run dev
```

### Mock 模式

開發時可使用 Mock 模式避免 API 費用：

```env
LLM_MODE=mock
```

Mock 模式會返回預設的模擬回應，不消耗 API 額度。

### 完整應用啟動

1. 啟動後端: `python main.py` (從專案根目錄)
2. 啟動前端: `cd persona-simulator-fe && npm run dev`
3. 訪問 http://localhost:5173

---

## 👥 團隊成員

| 成員 | 角色 | 負責模組 |
|------|------|----------|
| 周恩傑 | Project Manager | AI 客服參數調整模組 |
| 曹斯涵 | 後端開發 | 企業端後台管理系統 |
| 呂學宇 | 後端開發 | 客服回應生成與模型引擎 |
| 劉浩倫 | 後端開發 | 反饋收集與評分機制 |
| 孔德瑋 | DevOps | 部署模組 & 資安規劃 |
| 劉鎮維 | 前端開發 / QA | 前端 UI/UX 設計 |

---

## 📦 繳交/部署注意事項

### 應繳交的檔案
- `main.py` - 後端主程式
- `persona-simulator-fe/` - 前端程式碼（整個資料夾）
- `pyproject.toml` - Python 依賴配置
- `.env.example` - 環境變數範例
- `README.md` - 本文件

### 不應繳交的檔案
- `.venv/` - Python 虛擬環境
- `node_modules/` - npm 套件
- `.env` - 包含 API Key，不要外洩
- `.git/` - 版本控制資料夾

### 打包指令

```bash
zip -r WebFinal.zip . -x ".venv/*" -x "node_modules/*" -x ".git/*" -x ".env" -x "backups/*" -x "*.log"
```

---

## 📄 授權

MIT License

---

<div align="center">

**🚀 SmartAdapt Chat - 讓 AI 客服更智慧、更人性化**

Made with ❤️ by Team SmartAdapt

</div>
