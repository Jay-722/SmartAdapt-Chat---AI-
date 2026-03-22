import uvicorn
import random
import os
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv
from anthropic import Anthropic
import requests

# 載入環境變數
load_dotenv()

# LLM 設定
LLM_MODE = os.getenv("LLM_MODE", "mock")  # "mock" 或 "real"
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "anthropic")  # "anthropic", "grok" 或 "openai"

# OpenAI 設定
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

# Anthropic 設定
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
CLAUDE_MODEL = os.getenv("CLAUDE_MODEL", "claude-3-5-haiku-20241022")

# Grok 設定
GROK_API_KEY = os.getenv("GROK_API_KEY", "")
GROK_MODEL = os.getenv("GROK_MODEL", "grok-beta")

# 初始化 LLM Client
anthropic_client = None
if LLM_MODE == "real":
    if LLM_PROVIDER == "openai" and OPENAI_API_KEY:
        print(f"✅ LLM 模式: REAL (使用 OpenAI {OPENAI_MODEL})")
    elif LLM_PROVIDER == "grok" and GROK_API_KEY:
        print(f"✅ LLM 模式: REAL (使用 Grok {GROK_MODEL})")
    elif LLM_PROVIDER == "anthropic" and ANTHROPIC_API_KEY:
        anthropic_client = Anthropic(api_key=ANTHROPIC_API_KEY)
        print(f"✅ LLM 模式: REAL (使用 Claude {CLAUDE_MODEL})")
    else:
        print(f"⚠️  LLM 模式切換為 MOCK (未設定 API Key)")
        LLM_MODE = "mock"
else:
    print(f"⚠️  LLM 模式: MOCK (不消耗 API)")


# ============================================================
# Pydantic 模型定義
# ============================================================

class CustomServiceStyle(BaseModel):
    """使用者自定義的客服風格"""
    style_name: str  # 風格名稱，例如：「溫暖親切的電商客服」
    style_description: str  # 詳細描述，例如：「語氣溫和、使用表情符號、主動關心客戶需求」
    industry: Optional[str] = "一般"  # 產業類別
    target_audience: Optional[str] = "一般消費者"  # 目標客群
    language_style: Optional[str] = "繁體中文"  # 語言風格
    additional_instructions: Optional[str] = ""  # 額外指示

class CustomerScenario(BaseModel):
    """客戶情境設定"""
    scenario_type: str  # 情境類型：詢問、投訴、退換貨、技術支援等
    customer_mood: str  # 客戶情緒：平和、焦急、憤怒、困惑等
    complexity: str  # 問題複雜度：簡單、中等、複雜

class ConversationTurn(BaseModel):
    """單輪對話"""
    turn_number: int
    customer_message: str
    service_reply: str
    
class SimulatedConversation(BaseModel):
    """完整模擬對話"""
    conversation_id: str
    scenario: CustomerScenario
    turns: List[ConversationTurn]
    total_turns: int

class PerformanceMetric(BaseModel):
    """單項評估指標"""
    name: str
    score: float  # 1-10 分
    comment: str
    category: str = "quality"  # quality, business, experience

class BusinessMetrics(BaseModel):
    """商業預測指標"""
    customer_satisfaction: float  # 客戶滿意度預測 (1-100%)
    first_contact_resolution: float  # 首次解決率 (1-100%)
    customer_effort_score: float  # 客戶費力度 (1-10, 越低越好)
    response_quality: float  # 回覆品質分數 (1-100)
    brand_alignment: float  # 品牌一致性 (1-100%)
    escalation_risk: float  # 升級風險 (1-100%, 越低越好)
    conversion_potential: float  # 轉換潛力 (1-100%)
    retention_impact: float  # 留客影響力 (1-100%)

class PerformanceEvaluation(BaseModel):
    """成效評估結果"""
    overall_score: float  # 總分 1-10
    metrics: List[PerformanceMetric]  # 服務品質指標
    business_metrics: BusinessMetrics  # 商業指標
    strengths: List[str]  # 優點
    weaknesses: List[str]  # 待改進
    recommendations: List[str]  # 建議
    summary: str  # 總結評語

class SimulationRequest(BaseModel):
    """模擬請求"""
    style: CustomServiceStyle
    scenarios: List[CustomerScenario]
    turns_per_conversation: int = 4  # 每個對話的輪數

class SimulationResponse(BaseModel):
    """模擬回應"""
    style: CustomServiceStyle
    conversations: List[SimulatedConversation]
    evaluation: PerformanceEvaluation


# ============================================================
# 視覺化參數調控 - 參數化風格定義
# ============================================================

class StyleParameters(BaseModel):
    """視覺化參數調控的四個核心維度"""
    warmth: int = 3  # 情緒溫度 1-5
    formality: int = 3  # 語言風格 1-5
    conciseness: int = 3  # 資訊密度 1-5
    proactivity: int = 3  # 主導性 1-5

class ParameterizedStyleRequest(BaseModel):
    """參數化風格請求"""
    parameters: StyleParameters
    industry: Optional[str] = "一般"
    target_audience: Optional[str] = "一般消費者"

# 參數等級定義
WARMTH_LEVELS = {
    1: {"name": "極度冷酷", "prompt": "語氣冰冷機械，不帶任何情緒字眼，僅提供事實資訊，像機器人一樣回答"},
    2: {"name": "專業理性", "prompt": "語氣簡潔商務化，效率優先，避免過多寒暄，專注解決問題"},
    3: {"name": "中性平衡", "prompt": "使用標準客服禮貌用語，保持適度友善但不過度熱情"},
    4: {"name": "親切熱情", "prompt": "語氣溫暖友善，適度使用表情符號和助詞，主動關心客戶感受"},
    5: {"name": "極度熱情", "prompt": "語氣極度熱情活潑，大量使用驚嘆號和表情符號，像跟最好的朋友聊天一樣"},
}

FORMALITY_LEVELS = {
    1: {"name": "街頭口語", "prompt": "使用網路流行語、口語化表達，語氣輕鬆隨意，可以用縮寫和流行梗"},
    2: {"name": "輕鬆友善", "prompt": "口語化但有禮貌，用詞親切自然，避免過於正式的措辭"},
    3: {"name": "標準禮貌", "prompt": "使用標準客服用語，適度正式但不生硬，專業中帶有親和力"},
    4: {"name": "正式專業", "prompt": "措辭正式專業，使用專業術語，語氣嚴謹有條理"},
    5: {"name": "宮廷官腔", "prompt": "極度正式尊崇，使用「閣下」「敝司」「倍感榮幸」等高度敬語，措辭典雅"},
}

CONCISENESS_LEVELS = {
    1: {"name": "一字千金", "prompt": "回覆極度精簡，只回答關鍵資訊，能用一個字絕不用兩個字"},
    2: {"name": "精簡扼要", "prompt": "回覆簡短有力，重點明確，不做過多延伸說明"},
    3: {"name": "適中詳細", "prompt": "提供必要資訊與適度說明，內容完整但不冗長"},
    4: {"name": "詳盡解說", "prompt": "提供完整說明，附帶相關背景資訊和注意事項"},
    5: {"name": "碎碎念型", "prompt": "提供大量背景資訊、溫馨提醒、相關建議和小故事，內容豐富詳盡"},
}

PROACTIVITY_LEVELS = {
    1: {"name": "被動等待", "prompt": "只回答被問到的問題，絕不主動提供額外資訊或建議"},
    2: {"name": "適度回應", "prompt": "回答問題為主，偶爾補充一點相關資訊"},
    3: {"name": "平衡互動", "prompt": "回答問題並適時提供相關建議或後續步驟"},
    4: {"name": "積極引導", "prompt": "主動提供相關資訊、建議和可能的解決方案，引導對話"},
    5: {"name": "推銷大師", "prompt": "每個回答結尾都會帶入相關推薦、優惠活動或後續問題，積極導購"},
}


def generate_style_from_parameters(params: StyleParameters, industry: str = "一般", target_audience: str = "一般消費者") -> CustomServiceStyle:
    """根據參數生成完整的風格描述"""
    
    warmth = WARMTH_LEVELS.get(params.warmth, WARMTH_LEVELS[3])
    formality = FORMALITY_LEVELS.get(params.formality, FORMALITY_LEVELS[3])
    conciseness = CONCISENESS_LEVELS.get(params.conciseness, CONCISENESS_LEVELS[3])
    proactivity = PROACTIVITY_LEVELS.get(params.proactivity, PROACTIVITY_LEVELS[3])
    
    style_name = f"{warmth['name']} × {formality['name']}風格"
    
    style_description = f"""【情緒溫度 - {warmth['name']}】{warmth['prompt']}
【語言風格 - {formality['name']}】{formality['prompt']}
【資訊密度 - {conciseness['name']}】{conciseness['prompt']}
【主導性 - {proactivity['name']}】{proactivity['prompt']}"""

    additional_instructions = f"""請嚴格按照以下參數等級回覆：
- 情緒溫度：{params.warmth}/5 ({warmth['name']})
- 語言風格：{params.formality}/5 ({formality['name']})
- 資訊密度：{params.conciseness}/5 ({conciseness['name']})
- 主導性：{params.proactivity}/5 ({proactivity['name']})"""
    
    return CustomServiceStyle(
        style_name=style_name,
        style_description=style_description,
        industry=industry,
        target_audience=target_audience,
        additional_instructions=additional_instructions
    )


# ============================================================
# 預設情境模板
# ============================================================

DEFAULT_SCENARIOS = [
    CustomerScenario(
        scenario_type="商品詢問",
        customer_mood="好奇",
        complexity="簡單"
    ),
    CustomerScenario(
        scenario_type="訂單問題",
        customer_mood="焦急",
        complexity="中等"
    ),
    CustomerScenario(
        scenario_type="投訴處理",
        customer_mood="不滿",
        complexity="複雜"
    ),
]

SCENARIO_TEMPLATES = {
    "商品詢問": [
        "請問這個商品有現貨嗎？",
        "這個產品的保固期是多久？",
        "請問這款有其他顏色嗎？",
        "這個跟另一款有什麼差別？",
    ],
    "訂單問題": [
        "我的訂單什麼時候會出貨？",
        "我想修改訂單的收件地址",
        "訂單顯示已送達但我沒收到",
        "我想取消訂單可以嗎？",
    ],
    "投訴處理": [
        "收到的商品有瑕疵！",
        "等了兩週還沒收到貨，太誇張了！",
        "你們的服務態度很差！",
        "這跟網站上的描述完全不一樣！",
    ],
    "退換貨": [
        "這個商品我想退貨",
        "買錯尺寸了可以換嗎？",
        "商品有問題想申請退款",
        "退貨流程是什麼？",
    ],
    "技術支援": [
        "產品不會用，可以教我嗎？",
        "這個功能一直出錯怎麼辦？",
        "App 無法登入",
        "設備連不上網路",
    ],
}

MOOD_EXPRESSIONS = {
    "好奇": ["請問", "想了解", "可以告訴我"],
    "焦急": ["急！", "拜託快點", "已經等很久了"],
    "不滿": ["太扯了", "很失望", "這什麼服務"],
    "困惑": ["不太懂", "搞不清楚", "有點複雜"],
    "平和": ["你好", "想請教", "麻煩了"],
}


# ============================================================
# LLM 呼叫函數
# ============================================================

def call_llm(prompt: str, system_prompt: str = "", max_tokens: int = 1000) -> str:
    """統一的 LLM 呼叫介面"""
    
    if LLM_MODE != "real":
        return None  # Mock 模式返回 None，讓呼叫者處理
    
    try:
        if LLM_PROVIDER == "openai":
            headers = {
                "Authorization": f"Bearer {OPENAI_API_KEY}",
                "Content-Type": "application/json"
            }
            messages = []
            if system_prompt:
                messages.append({"role": "system", "content": system_prompt})
            messages.append({"role": "user", "content": prompt})
            
            payload = {
                "model": OPENAI_MODEL,
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": 0.7
            }
            
            response = requests.post(
                "https://api.openai.com/v1/chat/completions",
                headers=headers,
                json=payload,
                timeout=60
            )
            
            if response.status_code != 200:
                raise Exception(f"OpenAI API 錯誤: {response.text}")
            
            return response.json()['choices'][0]['message']['content']
            
        elif LLM_PROVIDER == "grok":
            headers = {
                "Authorization": f"Bearer {GROK_API_KEY}",
                "Content-Type": "application/json"
            }
            messages = []
            if system_prompt:
                messages.append({"role": "system", "content": system_prompt})
            messages.append({"role": "user", "content": prompt})
            
            payload = {
                "model": GROK_MODEL,
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": 0.7
            }
            
            response = requests.post(
                "https://api.x.ai/v1/chat/completions",
                headers=headers,
                json=payload,
                timeout=60
            )
            
            if response.status_code != 200:
                raise Exception(f"Grok API 錯誤: {response.text}")
            
            return response.json()['choices'][0]['message']['content']
            
        else:  # anthropic
            if not anthropic_client:
                raise Exception("Anthropic client 未初始化")
            
            message = anthropic_client.messages.create(
                model=CLAUDE_MODEL,
                max_tokens=max_tokens,
                system=system_prompt if system_prompt else "你是一個有幫助的助手。",
                messages=[{"role": "user", "content": prompt}]
            )
            
            return message.content[0].text
            
    except Exception as e:
        print(f"❌ LLM 呼叫錯誤: {e}")
        raise HTTPException(status_code=500, detail=f"LLM 呼叫失敗: {str(e)}")


def generate_mock_conversation(style: CustomServiceStyle, scenario: CustomerScenario, num_turns: int) -> List[ConversationTurn]:
    """Mock 模式：生成模擬對話"""
    turns = []
    
    # 根據情境類型選擇客戶開場白
    customer_messages = SCENARIO_TEMPLATES.get(scenario.scenario_type, ["您好，我有問題想詢問"])
    mood_expr = MOOD_EXPRESSIONS.get(scenario.customer_mood, [""])
    
    for i in range(num_turns):
        if i == 0:
            # 第一輪：客戶開場
            customer_msg = random.choice(customer_messages)
            if mood_expr and scenario.customer_mood != "平和":
                customer_msg = f"{random.choice(mood_expr)}，{customer_msg}"
        else:
            # 後續輪次：根據情境生成追問
            follow_ups = [
                "好的，那請問還有其他問題嗎？",
                "了解，那具體要怎麼處理呢？",
                "謝謝說明，但我還是有點不清楚...",
                "這樣啊，那需要多久時間？",
                "明白了，還有一個問題想問",
            ]
            customer_msg = random.choice(follow_ups)
        
        # 生成客服回覆（Mock）
        style_elements = []
        if "溫暖" in style.style_description or "親切" in style.style_description:
            style_elements.append("😊")
        if "專業" in style.style_description:
            style_elements.append("【專業解答】")
        if "幽默" in style.style_description:
            style_elements.append("哈哈，")
            
        prefix = " ".join(style_elements) if style_elements else ""
        
        replies = [
            f"{prefix}您好！感謝您的詢問。關於您提到的問題，讓我為您說明...",
            f"{prefix}非常抱歉造成您的困擾！我會立即為您處理這個問題。",
            f"{prefix}好的，我了解您的需求。請讓我為您確認一下相關資訊...",
            f"{prefix}感謝您的耐心等待！您的問題我們非常重視，已經在處理中了。",
        ]
        
        service_reply = random.choice(replies)
        
        turns.append(ConversationTurn(
            turn_number=i + 1,
            customer_message=customer_msg,
            service_reply=service_reply
        ))
    
    return turns


def generate_llm_conversation(style: CustomServiceStyle, scenario: CustomerScenario, num_turns: int) -> List[ConversationTurn]:
    """使用 LLM 生成對話"""
    
    system_prompt = f"""你是一個對話模擬器，需要模擬客服與客戶的對話。

客服風格設定：
- 風格名稱：{style.style_name}
- 風格描述：{style.style_description}
- 產業：{style.industry}
- 目標客群：{style.target_audience}
- 語言風格：{style.language_style}
{f'- 額外指示：{style.additional_instructions}' if style.additional_instructions else ''}

請嚴格按照上述風格來生成客服的回覆。"""

    prompt = f"""請模擬一段 {num_turns} 輪的客服對話。

情境設定：
- 情境類型：{scenario.scenario_type}
- 客戶情緒：{scenario.customer_mood}
- 問題複雜度：{scenario.complexity}

請以 JSON 格式回覆，格式如下：
{{
    "turns": [
        {{
            "turn_number": 1,
            "customer_message": "客戶的訊息",
            "service_reply": "客服的回覆"
        }},
        ...
    ]
}}

注意：
1. 客戶的訊息要符合設定的情緒和情境
2. 客服的回覆必須完全符合指定的風格
3. 對話要自然流暢，有起承轉合
4. 請只回覆 JSON，不要有其他內容"""

    response = call_llm(prompt, system_prompt, max_tokens=2000)
    
    if response is None:
        # Mock 模式
        return generate_mock_conversation(style, scenario, num_turns)
    
    try:
        # 嘗試解析 JSON
        # 移除可能的 markdown 格式
        clean_response = response.strip()
        if clean_response.startswith("```"):
            clean_response = clean_response.split("\n", 1)[1]
        if clean_response.endswith("```"):
            clean_response = clean_response.rsplit("```", 1)[0]
        clean_response = clean_response.strip()
        
        data = json.loads(clean_response)
        turns = []
        for t in data.get("turns", []):
            turns.append(ConversationTurn(
                turn_number=t["turn_number"],
                customer_message=t["customer_message"],
                service_reply=t["service_reply"]
            ))
        return turns
    except json.JSONDecodeError as e:
        print(f"❌ JSON 解析錯誤: {e}")
        print(f"原始回應: {response}")
        # 解析失敗時使用 Mock
        return generate_mock_conversation(style, scenario, num_turns)


def generate_mock_evaluation(conversations: List[SimulatedConversation], style: CustomServiceStyle) -> PerformanceEvaluation:
    """Mock 模式：生成模擬評估結果，根據風格特性產生有差異的分數"""
    
    # 根據風格描述關鍵字調整基礎分數
    style_desc_lower = style.style_description.lower()
    style_name_lower = style.style_name.lower()
    
    # 基礎分數調整因子
    warmth_factor = 1.0 if any(w in style_desc_lower for w in ['溫暖', '親切', '友善', '關心', '同理']) else 0.85
    professional_factor = 1.0 if any(w in style_desc_lower for w in ['專業', '嚴謹', '精準', '權威']) else 0.88
    efficient_factor = 1.0 if any(w in style_desc_lower for w in ['簡潔', '高效', '快速', '直接']) else 0.9
    humor_factor = 1.0 if any(w in style_desc_lower for w in ['幽默', '輕鬆', '活潑', '有趣']) else 0.92
    
    # 根據情境調整分數
    has_complaint = any(conv.scenario.scenario_type == '投訴處理' for conv in conversations)
    has_angry = any(conv.scenario.customer_mood in ['不滿', '氣憤'] for conv in conversations)
    
    # 服務品質指標 - 根據風格特性給出不同分數
    metrics = [
        PerformanceMetric(
            name="回應速度感",
            score=round(random.uniform(6.0, 8.5) * efficient_factor + (0.8 if efficient_factor == 1.0 else 0), 1),
            comment="回覆簡潔有力" if efficient_factor == 1.0 else "回覆較為詳細，可能影響效率感",
            category="quality"
        ),
        PerformanceMetric(
            name="專業度",
            score=round(random.uniform(5.5, 8.0) * professional_factor + (1.0 if professional_factor == 1.0 else 0), 1),
            comment="展現專業知識，解答準確" if professional_factor == 1.0 else "專業度尚可，但可更深入",
            category="quality"
        ),
        PerformanceMetric(
            name="親和力",
            score=round(random.uniform(5.0, 8.0) * warmth_factor + (1.2 if warmth_factor == 1.0 else 0), 1),
            comment="語氣溫暖友善，讓人感到被重視" if warmth_factor == 1.0 else "語氣適中，親和力可加強",
            category="experience"
        ),
        PerformanceMetric(
            name="問題解決能力",
            score=round(random.uniform(6.0, 8.5) * professional_factor - (0.5 if has_complaint else 0), 1),
            comment="能有效理解並解決客戶問題" if not has_complaint else "面對投訴情境仍有改進空間",
            category="quality"
        ),
        PerformanceMetric(
            name="情緒處理",
            score=round(random.uniform(4.5, 7.5) * warmth_factor + (1.5 if warmth_factor == 1.0 and not has_angry else 0) - (1.0 if has_angry and warmth_factor != 1.0 else 0), 1),
            comment="善於安撫客戶情緒" if warmth_factor == 1.0 else "情緒處理能力有待加強",
            category="experience"
        ),
        PerformanceMetric(
            name="品牌一致性",
            score=round(random.uniform(6.5, 9.0) + random.uniform(-0.5, 0.5), 1),
            comment="回覆風格符合設定的品牌形象",
            category="business"
        ),
    ]
    
    # 確保分數在合理範圍內
    for metric in metrics:
        metric.score = max(3.0, min(10.0, metric.score))
    
    overall = round(sum(m.score for m in metrics) / len(metrics), 1)
    
    # 商業指標預測（基於服務品質分數推算，增加變異）
    base_satisfaction = overall * 10 + random.uniform(-10, 5)
    business_metrics = BusinessMetrics(
        customer_satisfaction=round(min(95, max(40, base_satisfaction + random.uniform(-8, 12))), 1),
        first_contact_resolution=round(min(90, max(35, base_satisfaction - 10 + random.uniform(-10, 15))), 1),
        customer_effort_score=round(max(2, min(8, 10 - overall + random.uniform(-1, 2))), 1),
        response_quality=round(min(95, max(45, base_satisfaction + random.uniform(-5, 10))), 1),
        brand_alignment=round(min(95, max(55, base_satisfaction + random.uniform(-3, 15))), 1),
        escalation_risk=round(min(55, max(8, 80 - base_satisfaction + random.uniform(-5, 15))), 1),
        conversion_potential=round(min(85, max(35, base_satisfaction - 15 + random.uniform(-10, 20))), 1),
        retention_impact=round(min(90, max(45, base_satisfaction + random.uniform(-10, 15))), 1)
    )
    
    return PerformanceEvaluation(
        overall_score=overall,
        metrics=metrics,
        business_metrics=business_metrics,
        strengths=[
            "語氣符合設定的風格",
            "能有效回應客戶需求",
            "保持一致的服務態度"
        ],
        weaknesses=[
            "部分情境的處理可更細緻",
            "面對複雜問題時可提供更多選項"
        ],
        recommendations=[
            "可增加更多個人化的回應元素",
            "針對投訴情境可加強同理心表達",
            "建議增加主動追蹤的話術"
        ],
        summary=f"整體表現{['需要改進', '尚可', '良好', '優秀', '卓越'][min(4, int((overall - 5) / 1))]}。此「{style.style_name}」風格的客服在模擬對話中展現了{style.style_description[:20]}...的特質，建議持續優化以提升客戶滿意度。"
    )


def generate_llm_evaluation(conversations: List[SimulatedConversation], style: CustomServiceStyle) -> PerformanceEvaluation:
    """使用 LLM 評估對話成效"""
    
    # 準備對話內容
    conv_text = ""
    for conv in conversations:
        conv_text += f"\n【情境：{conv.scenario.scenario_type}，客戶情緒：{conv.scenario.customer_mood}】\n"
        for turn in conv.turns:
            conv_text += f"客戶：{turn.customer_message}\n"
            conv_text += f"客服：{turn.service_reply}\n"
        conv_text += "\n---\n"
    
    prompt = f"""你是資深且嚴格的客服品質評估專家。請仔細、客觀地評估以下客服對話的成效。

⚠️ 重要評分原則：
1. 請根據實際對話內容進行評分，不要給所有指標都是高分
2. 使用完整的 1-10 分評分範圍，優秀表現 8-10 分，良好 6-7 分，普通 4-5 分，需改進 1-3 分
3. 特別注意：不同風格在不同情境下會有不同的適合度，請反映這些差異
4. 務必找出該風格的弱點和不足之處，給出相應較低的分數

【客服風格設定】
- 風格名稱：{style.style_name}
- 風格描述：{style.style_description}
- 產業：{style.industry}
- 目標客群：{style.target_audience}

【模擬對話內容】
{conv_text}

請從以下維度嚴格評分（每個維度獨立評估，分數差異要明顯）：

【服務品質指標】(1-10分，請拉開分數差距)
1. 回應速度感 - 回覆是否簡潔有效率，是否會讓客戶等待感強
2. 專業度 - 是否展現專業知識，回答是否準確具體
3. 親和力 - 語氣是否友善，是否讓人感到溫暖被重視
4. 問題解決能力 - 是否真正解決客戶問題，還是只是敷衍
5. 情緒處理 - 面對負面情緒客戶的安撫能力，是否適當處理
6. 品牌一致性 - 回覆風格是否真正符合設定的風格特點

【商業指標預測】(百分比 0-100%，請根據實際表現給分，不要都給高分)
- 客戶滿意度 (customer_satisfaction)
- 首次解決率 (first_contact_resolution)
- 客戶費力度 (customer_effort_score，1-10 分，越低越好代表客戶越省力)
- 回覆品質 (response_quality)
- 品牌一致性 (brand_alignment)
- 升級風險 (escalation_risk，代表客戶投訴升級的風險)
- 轉換潛力 (conversion_potential)
- 留客影響力 (retention_impact)

回覆 JSON 格式（分數必須有明顯差異，總分是所有指標的平均）：
{{
    "overall_score": <根據各指標平均計算，範圍 1-10>,
    "metrics": [
        {{"name": "回應速度感", "score": <1-10>, "comment": "<具體評語>", "category": "quality"}},
        {{"name": "專業度", "score": <1-10>, "comment": "<具體評語>", "category": "quality"}},
        {{"name": "親和力", "score": <1-10>, "comment": "<具體評語>", "category": "experience"}},
        {{"name": "問題解決能力", "score": <1-10>, "comment": "<具體評語>", "category": "quality"}},
        {{"name": "情緒處理", "score": <1-10>, "comment": "<具體評語>", "category": "experience"}},
        {{"name": "品牌一致性", "score": <1-10>, "comment": "<具體評語>", "category": "business"}}
    ],
    "business_metrics": {{
        "customer_satisfaction": <40-95>,
        "first_contact_resolution": <30-90>,
        "customer_effort_score": <2-8>,
        "response_quality": <40-95>,
        "brand_alignment": <50-95>,
        "escalation_risk": <5-60>,
        "conversion_potential": <30-85>,
        "retention_impact": <40-90>
    }},
    "strengths": ["<具體優點1>", "<具體優點2>", "<具體優點3>"],
    "weaknesses": ["<具體缺點1>", "<具體缺點2>"],
    "recommendations": ["<具體建議1>", "<具體建議2>", "<具體建議3>"],
    "summary": "<100字以內總結，說明此風格在這些情境的優劣勢>"
}}

請只回覆 JSON，不要有其他內容。"""

    response = call_llm(prompt, max_tokens=1500)
    
    if response is None:
        return generate_mock_evaluation(conversations, style)
    
    try:
        clean_response = response.strip()
        if clean_response.startswith("```"):
            clean_response = clean_response.split("\n", 1)[1]
        if clean_response.endswith("```"):
            clean_response = clean_response.rsplit("```", 1)[0]
        clean_response = clean_response.strip()
        
        data = json.loads(clean_response)
        
        metrics = [PerformanceMetric(**m) for m in data.get("metrics", [])]
        
        # 解析商業指標
        bm_data = data.get("business_metrics", {})
        business_metrics = BusinessMetrics(
            customer_satisfaction=bm_data.get("customer_satisfaction", 75.0),
            first_contact_resolution=bm_data.get("first_contact_resolution", 70.0),
            customer_effort_score=bm_data.get("customer_effort_score", 5.0),
            response_quality=bm_data.get("response_quality", 75.0),
            brand_alignment=bm_data.get("brand_alignment", 80.0),
            escalation_risk=bm_data.get("escalation_risk", 20.0),
            conversion_potential=bm_data.get("conversion_potential", 65.0),
            retention_impact=bm_data.get("retention_impact", 75.0)
        )
        
        return PerformanceEvaluation(
            overall_score=data.get("overall_score", 7.5),
            metrics=metrics,
            business_metrics=business_metrics,
            strengths=data.get("strengths", []),
            weaknesses=data.get("weaknesses", []),
            recommendations=data.get("recommendations", []),
            summary=data.get("summary", "評估完成")
        )
    except (json.JSONDecodeError, KeyError) as e:
        print(f"❌ 評估結果解析錯誤: {e}")
        return generate_mock_evaluation(conversations, style)


# ============================================================
# FastAPI 應用程式
# ============================================================

app = FastAPI(
    title="AI 客服風格模擬器",
    description="自定義客服風格 → LLM 模擬對話 → 成效評估",
    version="2.0.0"
)

# CORS 設定
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# API 端點
# ============================================================

@app.get("/")
async def root():
    """API 根路徑"""
    return {
        "message": "AI 客服風格模擬器 API",
        "version": "2.0.0",
        "mode": LLM_MODE,
        "provider": LLM_PROVIDER if LLM_MODE == "real" else "mock"
    }


@app.get("/scenarios", response_model=List[CustomerScenario])
async def get_default_scenarios():
    """取得預設情境列表"""
    return DEFAULT_SCENARIOS


@app.get("/scenario-types")
async def get_scenario_types():
    """取得可用的情境類型"""
    return {
        "types": list(SCENARIO_TEMPLATES.keys()),
        "moods": list(MOOD_EXPRESSIONS.keys()),
        "complexity": ["簡單", "中等", "複雜"]
    }


@app.post("/simulate", response_model=SimulationResponse)
async def simulate_conversations(request: SimulationRequest):
    """
    核心 API：模擬客服對話並評估成效
    
    流程：
    1. 接收使用者自定義的客服風格
    2. 針對每個情境，使用 LLM 生成多輪對話
    3. 使用 LLM 評估整體成效
    4. 返回所有對話和評估結果
    """
    
    # 驗證請求
    if not request.style.style_name or not request.style.style_description:
        raise HTTPException(status_code=400, detail="請提供風格名稱和描述")
    
    if not request.scenarios:
        # 使用預設情境
        request.scenarios = DEFAULT_SCENARIOS
    
    conversations = []
    
    # 為每個情境生成對話
    for i, scenario in enumerate(request.scenarios):
        turns = generate_llm_conversation(
            request.style, 
            scenario, 
            request.turns_per_conversation
        )
        
        conv = SimulatedConversation(
            conversation_id=f"conv_{i+1}",
            scenario=scenario,
            turns=turns,
            total_turns=len(turns)
        )
        conversations.append(conv)
    
    # 評估成效
    evaluation = generate_llm_evaluation(conversations, request.style)
    
    return SimulationResponse(
        style=request.style,
        conversations=conversations,
        evaluation=evaluation
    )


@app.post("/quick-simulate")
async def quick_simulate(
    style_name: str,
    style_description: str,
    num_scenarios: int = 3,
    turns_per_conversation: int = 4
):
    """
    快速模擬 API：使用簡化的參數
    """
    style = CustomServiceStyle(
        style_name=style_name,
        style_description=style_description
    )
    
    # 隨機選擇情境
    scenarios = random.sample(DEFAULT_SCENARIOS, min(num_scenarios, len(DEFAULT_SCENARIOS)))
    
    request = SimulationRequest(
        style=style,
        scenarios=scenarios,
        turns_per_conversation=turns_per_conversation
    )
    
    return await simulate_conversations(request)


@app.get("/health")
async def health_check():
    """健康檢查"""
    return {
        "status": "healthy",
        "llm_mode": LLM_MODE,
        "llm_provider": LLM_PROVIDER
    }


class EnhanceDescriptionRequest(BaseModel):
    """增強描述請求"""
    style_name: str
    style_description: str
    industry: Optional[str] = "一般"
    target_audience: Optional[str] = "一般消費者"


class ABTestRequest(BaseModel):
    """A/B Test 請求"""
    style_a: CustomServiceStyle
    style_b: CustomServiceStyle
    scenarios: List[CustomerScenario]
    turns_per_conversation: int = 4


class ABTestResponse(BaseModel):
    """A/B Test 回應"""
    style_a_result: SimulationResponse
    style_b_result: SimulationResponse
    comparison: Dict[str, Any]


class ChatMessage(BaseModel):
    """聊天訊息"""
    role: str  # "user" 或 "assistant"
    content: str


class ChatRequest(BaseModel):
    """即時對話請求"""
    style: CustomServiceStyle
    message: str
    conversation_history: List[ChatMessage] = []


class ChatResponse(BaseModel):
    """即時對話回應"""
    reply: str
    conversation_history: List[ChatMessage]


@app.post("/ab-test", response_model=ABTestResponse)
async def ab_test(request: ABTestRequest):
    """
    A/B Test API：比較兩個客服風格的成效
    """
    # 為風格 A 生成對話和評估
    conversations_a = []
    for i, scenario in enumerate(request.scenarios):
        turns = generate_llm_conversation(
            request.style_a, 
            scenario, 
            request.turns_per_conversation
        )
        conv = SimulatedConversation(
            conversation_id=f"conv_a_{i+1}",
            scenario=scenario,
            turns=turns,
            total_turns=len(turns)
        )
        conversations_a.append(conv)
    evaluation_a = generate_llm_evaluation(conversations_a, request.style_a)
    
    # 為風格 B 生成對話和評估
    conversations_b = []
    for i, scenario in enumerate(request.scenarios):
        turns = generate_llm_conversation(
            request.style_b, 
            scenario, 
            request.turns_per_conversation
        )
        conv = SimulatedConversation(
            conversation_id=f"conv_b_{i+1}",
            scenario=scenario,
            turns=turns,
            total_turns=len(turns)
        )
        conversations_b.append(conv)
    evaluation_b = generate_llm_evaluation(conversations_b, request.style_b)
    
    # 生成比較分析
    comparison = {
        "overall_score_diff": round(evaluation_a.overall_score - evaluation_b.overall_score, 2),
        "winner": "A" if evaluation_a.overall_score > evaluation_b.overall_score else ("B" if evaluation_b.overall_score > evaluation_a.overall_score else "平手"),
        "metrics_comparison": {},
        "business_comparison": {
            "customer_satisfaction": {
                "A": evaluation_a.business_metrics.customer_satisfaction,
                "B": evaluation_b.business_metrics.customer_satisfaction,
                "winner": "A" if evaluation_a.business_metrics.customer_satisfaction > evaluation_b.business_metrics.customer_satisfaction else "B"
            },
            "first_contact_resolution": {
                "A": evaluation_a.business_metrics.first_contact_resolution,
                "B": evaluation_b.business_metrics.first_contact_resolution,
                "winner": "A" if evaluation_a.business_metrics.first_contact_resolution > evaluation_b.business_metrics.first_contact_resolution else "B"
            },
            "brand_alignment": {
                "A": evaluation_a.business_metrics.brand_alignment,
                "B": evaluation_b.business_metrics.brand_alignment,
                "winner": "A" if evaluation_a.business_metrics.brand_alignment > evaluation_b.business_metrics.brand_alignment else "B"
            }
        }
    }
    
    # 比較各項指標
    for metric_a in evaluation_a.metrics:
        metric_b = next((m for m in evaluation_b.metrics if m.name == metric_a.name), None)
        if metric_b:
            comparison["metrics_comparison"][metric_a.name] = {
                "A": metric_a.score,
                "B": metric_b.score,
                "winner": "A" if metric_a.score > metric_b.score else ("B" if metric_b.score > metric_a.score else "平手")
            }
    
    return ABTestResponse(
        style_a_result=SimulationResponse(
            style=request.style_a,
            conversations=conversations_a,
            evaluation=evaluation_a
        ),
        style_b_result=SimulationResponse(
            style=request.style_b,
            conversations=conversations_b,
            evaluation=evaluation_b
        ),
        comparison=comparison
    )


@app.post("/chat", response_model=ChatResponse)
async def chat_with_ai(request: ChatRequest):
    """
    即時對話 API：與設定好風格的 AI 客服即時對話
    """
    style = request.style
    
    system_prompt = f"""你是一個 AI 客服，請嚴格按照以下風格設定來回覆客戶：

【客服風格設定】
- 風格名稱：{style.style_name}
- 風格描述：{style.style_description}
- 產業：{style.industry}
- 目標客群：{style.target_audience}
- 語言風格：{style.language_style}
{f'- 額外指示：{style.additional_instructions}' if style.additional_instructions else ''}

請以這個客服角色身份回覆客戶的訊息。保持風格一致，自然流暢。"""

    # 構建對話歷史
    history_text = ""
    for msg in request.conversation_history:
        role_name = "客戶" if msg.role == "user" else "客服"
        history_text += f"{role_name}：{msg.content}\n"
    
    prompt = f"""以下是之前的對話歷史：
{history_text if history_text else "（這是對話的開始）"}

客戶的新訊息：{request.message}

請以設定的客服風格回覆這位客戶。只需要回覆客服的內容，不需要加上「客服：」前綴。"""

    response = call_llm(prompt, system_prompt, max_tokens=500)
    
    if response is None:
        # Mock 模式
        mock_replies = [
            f"您好！感謝您的詢問。關於您提到的「{request.message[:20]}...」，讓我為您說明。",
            f"非常感謝您的來信！我會盡快為您處理這個問題。",
            f"好的，我了解您的需求。請讓我為您確認相關資訊。",
        ]
        response = random.choice(mock_replies)
    
    # 更新對話歷史
    new_history = request.conversation_history.copy()
    new_history.append(ChatMessage(role="user", content=request.message))
    new_history.append(ChatMessage(role="assistant", content=response))
    
    return ChatResponse(
        reply=response,
        conversation_history=new_history
    )


@app.post("/generate-style-from-params")
async def generate_style_from_params(request: ParameterizedStyleRequest):
    """
    根據視覺化參數調控生成完整的風格設定
    
    四個核心維度：
    - warmth: 情緒溫度 (1-5)
    - formality: 語言風格 (1-5)
    - conciseness: 資訊密度 (1-5)
    - proactivity: 主導性 (1-5)
    """
    
    # 驗證參數範圍
    for param_name, param_value in request.parameters.model_dump().items():
        if not 1 <= param_value <= 5:
            raise HTTPException(
                status_code=400, 
                detail=f"參數 {param_name} 必須在 1-5 之間，當前值為 {param_value}"
            )
    
    style = generate_style_from_parameters(
        request.parameters,
        request.industry,
        request.target_audience
    )
    
    return {
        "style": style.model_dump(),
        "parameters": request.parameters.model_dump(),
        "summary": {
            "warmth": WARMTH_LEVELS[request.parameters.warmth]["name"],
            "formality": FORMALITY_LEVELS[request.parameters.formality]["name"],
            "conciseness": CONCISENESS_LEVELS[request.parameters.conciseness]["name"],
            "proactivity": PROACTIVITY_LEVELS[request.parameters.proactivity]["name"],
        }
    }


@app.post("/preview-parameterized-response")
async def preview_parameterized_response(request: ParameterizedStyleRequest):
    """
    即時預覽參數化風格的回覆效果
    使用固定的測試問題生成不同風格的回覆範例
    """
    
    test_question = "請問我的貨物到哪了？"
    
    # 生成風格
    style = generate_style_from_parameters(
        request.parameters,
        request.industry,
        request.target_audience
    )
    
    if LLM_MODE == "real":
        # 使用 LLM 生成回覆
        system_prompt = f"""你是一個 AI 客服，請嚴格按照以下風格設定回覆：

{style.style_description}

{style.additional_instructions}

請用這個風格回覆客戶的問題。只需要回覆內容，不需要額外說明。"""

        response = call_llm(
            f"客戶問：{test_question}",
            system_prompt,
            max_tokens=300
        )
        
        if response:
            return {
                "question": test_question,
                "response": response,
                "style": style.style_name,
                "mode": "real"
            }
    
    # Mock 模式：根據參數生成預設回覆
    warmth = request.parameters.warmth
    formality = request.parameters.formality
    conciseness = request.parameters.conciseness
    proactivity = request.parameters.proactivity
    
    mock_responses = {
        (1, 1): "配送中。",
        (1, 2): "運單號 12345，配送中。",
        (1, 3): "運單號 12345，配送中。預計明日送達。",
        (2, 1): "配送中，預計明日抵達。",
        (2, 2): "您好，訂單正在配送中，預計明日送達。",
        (2, 3): "您好，根據物流資訊，您的包裹目前正在配送途中，預計於明日抵達。",
        (3, 1): "配送中，明天到。",
        (3, 2): "您好！訂單正在配送中，預計明天送達。",
        (3, 3): "您好！您的訂單正在配送中，預計明天會送到您手上。如有其他問題歡迎詢問。",
        (4, 1): "在路上囉～明天到！",
        (4, 2): "您好呀～包裹正在路上，明天就到囉 😊",
        (4, 3): "您好呀～ 您的寶貝正在快馬加鞭地趕來囉！預計明天就會到了呢！有問題隨時找我喔 😊",
        (5, 1): "來啦來啦！！明天到！❤️",
        (5, 2): "親愛的！！包裹飛奔中！明天到囉！❤️❤️",
        (5, 3): "哈囉親愛的！！！您的寶貝包裹正在飛奔向您！！預計明天就到囉～拿到記得跟我分享喜悅喔！❤️❤️❤️",
    }
    
    # 根據 warmth 和 conciseness 選擇回覆
    key = (warmth, min(conciseness, 3))
    response = mock_responses.get(key, mock_responses.get((3, 3)))
    
    # 根據 proactivity 添加後續內容
    if proactivity >= 4 and warmth >= 3:
        if proactivity == 5:
            response += " 對了，我們最新的會員優惠活動超棒的，要不要看看？"
        else:
            response += " 還有其他需要幫忙的嗎？"
    
    return {
        "question": test_question,
        "response": response,
        "style": style.style_name,
        "mode": "mock"
    }


@app.get("/style-parameters-info")
async def get_style_parameters_info():
    """
    取得參數化風格的完整定義資訊
    用於前端顯示各等級說明
    """
    return {
        "warmth": {
            "name": "情緒溫度",
            "description": "控制回覆的情感表達程度",
            "levels": WARMTH_LEVELS
        },
        "formality": {
            "name": "語言風格",
            "description": "控制用語的正式程度",
            "levels": FORMALITY_LEVELS
        },
        "conciseness": {
            "name": "資訊密度",
            "description": "控制回覆的詳細程度",
            "levels": CONCISENESS_LEVELS
        },
        "proactivity": {
            "name": "主導性",
            "description": "控制主動提供資訊的程度",
            "levels": PROACTIVITY_LEVELS
        }
    }


@app.post("/enhance-description")
async def enhance_description(request: EnhanceDescriptionRequest):
    """
    使用 LLM 增強風格描述
    將簡短的描述擴展為更詳細、更具體的客服風格指南
    """
    
    if not request.style_description.strip():
        raise HTTPException(status_code=400, detail="請提供風格描述")
    
    system_prompt = """你是一位專業的客服風格設計師，專門幫助企業制定客服溝通風格指南。
你的任務是將簡短的風格描述擴展為更詳細、更具體的客服風格指南。"""

    prompt = f"""請根據以下資訊，將風格描述擴展為更詳細、更具體的客服風格指南：

【基本資訊】
- 風格名稱：{request.style_name or '未命名風格'}
- 原始描述：{request.style_description}
- 產業類別：{request.industry}
- 目標客群：{request.target_audience}

請生成一個更詳細的風格描述，包含：
1. 語氣特點（正式/輕鬆/專業/親切等）
2. 用語習慣（是否使用表情符號、稱呼方式等）
3. 回應結構（開場白、主體、結尾的風格）
4. 情緒處理方式（面對不滿客戶時的態度）
5. 特殊注意事項

請直接輸出增強後的描述文字，不要包含標題或項目符號，用流暢的段落形式呈現。
字數控制在 150-250 字之間。"""

    response = call_llm(prompt, system_prompt, max_tokens=500)
    
    if response is None:
        # Mock 模式：返回擴展的描述
        enhanced = f"{request.style_description}。此風格強調以{request.target_audience}為中心的服務理念，適用於{request.industry}產業。在溝通時保持專業且友善的態度，使用適當的敬語，並根據客戶情緒調整回應方式。面對問題時積極尋求解決方案，展現同理心與耐心。"
        return {"enhanced_description": enhanced}
    
    return {"enhanced_description": response.strip()}


# ============================================================
# 啟動伺服器
# ============================================================

if __name__ == "__main__":
    print("\n" + "="*50)
    print("🚀 AI 客服風格模擬器 v2.0")
    print("="*50)
    print(f"📍 API 文件: http://localhost:8000/docs")
    print(f"🔧 LLM 模式: {LLM_MODE}")
    if LLM_MODE == "real":
        print(f"🤖 LLM 提供者: {LLM_PROVIDER}")
    print("="*50 + "\n")
    
    uvicorn.run(app, host="0.0.0.0", port=8000)
