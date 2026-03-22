import { useState, useEffect, useCallback } from 'react';
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// ============================================================
// 視覺化參數調控 - 核心維度定義
// ============================================================

// 四個核心維度的階梯式設定
const STYLE_DIMENSIONS = {
  warmth: {
    name: '情緒溫度',
    icon: { left: '🧊', right: '🔥' },
    levels: [
      { value: 1, label: '極度冷酷', description: '機器人般的回答，不帶任何情緒字眼，僅提供事實', color: '#60a5fa' },
      { value: 2, label: '專業理性', description: '簡潔、商務化、效率優先', color: '#93c5fd' },
      { value: 3, label: '中性平衡', description: '正常的客服禮貌', color: '#fbbf24' },
      { value: 4, label: '親切熱情', description: '加入助詞、適度表情符號', color: '#fb923c' },
      { value: 5, label: '極度熱情', description: '大量驚嘆號、表情符號、疊字，像跟好朋友聊天', color: '#ef4444' },
    ],
  },
  formality: {
    name: '語言風格',
    icon: { left: '😎', right: '🎩' },
    levels: [
      { value: 1, label: '街頭口語', description: '包含流行語、網路用語、輕鬆隨意', color: '#a78bfa' },
      { value: 2, label: '輕鬆友善', description: '口語化但有禮貌', color: '#c4b5fd' },
      { value: 3, label: '標準禮貌', description: '一般客服用語', color: '#fbbf24' },
      { value: 4, label: '正式專業', description: '措辭正式、專業術語', color: '#86efac' },
      { value: 5, label: '宮廷官腔', description: '極度尊崇，使用「閣下、敝司、倍感榮幸」', color: '#22c55e' },
    ],
  },
  conciseness: {
    name: '資訊密度',
    icon: { left: '📝', right: '📚' },
    levels: [
      { value: 1, label: '一字千金', description: '只回關鍵字、Yes/No', color: '#f472b6' },
      { value: 2, label: '精簡扼要', description: '簡短回覆，重點明確', color: '#f9a8d4' },
      { value: 3, label: '適中詳細', description: '提供必要資訊與說明', color: '#fbbf24' },
      { value: 4, label: '詳盡解說', description: '完整說明，附帶相關資訊', color: '#67e8f9' },
      { value: 5, label: '碎碎念型', description: '過多背景資訊、溫馨提醒、小故事', color: '#06b6d4' },
    ],
  },
  proactivity: {
    name: '主導性',
    icon: { left: '🧘', right: '🚀' },
    levels: [
      { value: 1, label: '被動等待', description: '問什麼答什麼，絕不主動', color: '#cbd5e1' },
      { value: 2, label: '適度回應', description: '回答問題，偶爾補充', color: '#94a3b8' },
      { value: 3, label: '平衡互動', description: '適時提供建議', color: '#fbbf24' },
      { value: 4, label: '積極引導', description: '主動提供相關資訊與建議', color: '#fca5a5' },
      { value: 5, label: '推銷大師', description: '每個回答都帶導購或後續問題', color: '#ef4444' },
    ],
  },
};

// 即時預覽範例問題
const PREVIEW_QUESTION = '請問我的貨物到哪了？';

// 根據參數生成預覽回答
const generatePreviewResponse = (warmth, formality, conciseness, proactivity) => {
  const responses = {
    // warmth: 1 (極度冷酷)
    '1-3-3-3': '運單號 12345，配送中。',
    '1-5-1-1': '查詢結果：運單 12345，狀態：配送中。',
    '1-1-1-1': '配送中。',
    // warmth: 2 (專業理性)
    '2-3-3-3': '您好，您的訂單（運單號 12345）目前正在配送中，預計明日送達。',
    '2-4-3-2': '您好，根據物流資訊，您的包裹目前正在配送途中，預計於明日抵達。',
    // warmth: 3 (中性平衡)
    '3-3-3-3': '您好！您的訂單正在配送中，預計明天會送到您手上。如有其他問題歡迎詢問。',
    '3-3-4-4': '您好！您的訂單（運單號 12345）目前正在配送中。根據最新物流資訊，包裹已於今早從台北轉運站出發，預計明日上午送達。建議您保持手機暢通，以便快遞員聯繫。還有其他需要幫忙的嗎？',
    // warmth: 4 (親切熱情)
    '4-3-3-3': '您好呀～ 您的寶貝正在快馬加鞭地趕來囉！預計明天就會到了呢！有問題隨時找我喔 😊',
    '4-2-3-4': '嗨嗨！您的包裹正在路上飛奔啦～預計明天到喔！到時候記得開心收貨！還想知道什麼嗎？我都在～',
    '4-3-4-5': '您好呀！好消息！您的訂單正在配送中！物流顯示今天早上已經從倉庫出發了，預計明天上午就能送到您手上啦 📦✨ 對了，最近天氣變化大，收到包裹記得檢查一下有沒有受潮喔～還有我們最新的會員優惠活動您看過了嗎？超划算的！',
    // warmth: 5 (極度熱情)
    '5-3-3-3': '哈囉親愛的！！！您的寶貝包裹正在飛奔向您！！預計明天就到囉～拿到記得跟我分享喜悅喔！❤️❤️❤️',
    '5-2-4-5': '天啊親愛的寶貝！！！我剛剛用最快的速度幫您查了！您的包裹正在飛奔向您的路上喔～（興奮跳動）！！預計明天就會到囉！！拿到記得跟我分享喜悅喔！話說話說～我們現在有超級無敵棒的優惠活動耶！要不要看看？❤️❤️❤️🎉🎉',
    '5-1-5-5': '寶！！！你的貨要來啦！明天到！！超期待對不對！！我也是！！對了對了～最近上了好多新品你一定會愛～要不要順便看看？還有還有會員積分快到期了記得用掉喔～有問題隨時 cue 我！愛你喔！❤️🔥💕',
  };

  const key = `${warmth}-${formality}-${conciseness}-${proactivity}`;
  
  // 嘗試精確匹配
  if (responses[key]) return responses[key];
  
  // 根據 warmth 主導生成回應
  const warmthResponses = {
    1: [
      '運單號 12345，配送中。',
      '查詢結果：運單 12345，狀態配送中。預計明日送達。',
      '訂單配送中。預計明日抵達。',
    ],
    2: [
      '您好，您的訂單目前正在配送中，預計明日送達。',
      '您好，根據物流資訊顯示，您的包裹正在配送途中。',
      '您好，訂單 12345 目前狀態為配送中，預計明天送達。如需進一步協助請告知。',
    ],
    3: [
      '您好！您的訂單正在配送中，預計明天會送到。如有其他問題歡迎詢問。',
      '您好！查詢到您的包裹正在路上了，預計明日送達。有問題隨時聯繫我們。',
      '您好！訂單已出貨，目前配送中，預計明天抵達。請留意收件通知。',
    ],
    4: [
      '您好呀～ 您的包裹正在路上囉！預計明天就會到了呢 😊 有問題隨時找我！',
      '嗨！好消息～您的寶貝正在快馬加鞭地趕來！明天就到囉，期待嗎？🎁',
      '親～您的訂單正在配送中喔！預計明天送達，記得保持電話暢通呢！有問題找我 💪',
    ],
    5: [
      '哈囉親愛的！！！您的寶貝包裹正在飛奔向您！！預計明天就到囉～❤️❤️❤️',
      '天啊寶貝！！您的包裹在路上啦！！超級期待對不對！！明天就能收到囉！！🎉🎉🔥',
      '親愛的！！！我剛幫您查了！包裹正在飛速前進中！！明天到！拿到要開心喔！❤️💕🌟',
    ],
  };
  
  const variants = warmthResponses[warmth] || warmthResponses[3];
  const index = (formality + conciseness + proactivity) % variants.length;
  return variants[index];
};

// 8 個快速風格模板
const STYLE_TEMPLATES = {
  warm: {
    name: '溫暖親切型',
    code: 'WRM',
    style_name: '溫暖親切的客服風格',
    style_description: '語氣溫和友善，使用親切的稱呼，主動關心客戶需求，讓對話充滿人情味，適時表達理解與同理心',
  },
  professional: {
    name: '專業嚴謹型',
    code: 'PRO',
    style_name: '專業嚴謹的客服風格',
    style_description: '用語精準專業，回覆條理分明，提供詳細的解決方案，展現專業知識與權威感，讓客戶信賴',
  },
  humorous: {
    name: '幽默風趣型',
    code: 'HMR',
    style_name: '幽默風趣的客服風格',
    style_description: '語氣輕鬆活潑，適時加入幽默元素，善用生動比喻，能化解客戶的緊張情緒，讓對話愉快',
  },
  efficient: {
    name: '簡潔高效型',
    code: 'EFC',
    style_name: '簡潔高效的客服風格',
    style_description: '回覆簡潔有力，直接切入問題核心，快速提供解決方案，節省客戶時間，提高處理效率',
  },
  empathetic: {
    name: '同理關懷型',
    code: 'EMP',
    style_name: '同理關懷的客服風格',
    style_description: '善於理解客戶情緒，耐心傾聽問題，給予情感上的支持與安慰，讓客戶感受到被理解和重視',
  },
  formal: {
    name: '正式禮貌型',
    code: 'FML',
    style_name: '正式禮貌的客服風格',
    style_description: '措辭正式得體，禮節周到完善，維持適當的專業距離，展現企業的正規形象與服務水準',
  },
  youthful: {
    name: '年輕活潑型',
    code: 'YTH',
    style_name: '年輕活潑的客服風格',
    style_description: '語氣青春活潑，用語貼近年輕族群，了解流行文化，讓年輕客戶感到親切沒有代溝',
  },
  consultant: {
    name: '顧問諮詢型',
    code: 'CST',
    style_name: '顧問諮詢的客服風格',
    style_description: '深入了解客戶需求，提供專業分析與建議，扮演顧問角色，協助客戶做出最佳決策',
  },
};

// 對話場景選項
const SCENARIO_OPTIONS = {
  inquiry: {
    name: '商品詢問',
    code: 'INQ',
    scenario_type: '商品詢問',
    customer_mood: '好奇',
    complexity: '簡單',
  },
  order: {
    name: '訂單問題',
    code: 'ORD',
    scenario_type: '訂單問題',
    customer_mood: '焦急',
    complexity: '中等',
  },
  complaint: {
    name: '投訴處理',
    code: 'CMP',
    scenario_type: '投訴處理',
    customer_mood: '不滿',
    complexity: '複雜',
  },
  refund: {
    name: '退換貨',
    code: 'RFD',
    scenario_type: '退換貨',
    customer_mood: '焦急',
    complexity: '中等',
  },
  techSupport: {
    name: '技術支援',
    code: 'TEC',
    scenario_type: '技術支援',
    customer_mood: '困惑',
    complexity: '複雜',
  },
  feedback: {
    name: '意見回饋',
    code: 'FBK',
    scenario_type: '意見回饋',
    customer_mood: '平和',
    complexity: '簡單',
  },
};

// 客戶語氣選項
const CUSTOMER_MOOD_OPTIONS = [
  { value: '平和', label: '😊 平和', description: '心情平穩，理性溝通' },
  { value: '好奇', label: '🤔 好奇', description: '想了解更多資訊' },
  { value: '焦急', label: '😰 焦急', description: '急需解決問題' },
  { value: '困惑', label: '😕 困惑', description: '對情況感到不解' },
  { value: '不滿', label: '😤 不滿', description: '對服務或產品有抱怨' },
  { value: '氣憤', label: '😠 氣憤', description: '非常生氣，情緒激動' },
  { value: '失望', label: '😞 失望', description: '期望落空，感到沮喪' },
  { value: '懷疑', label: '🧐 懷疑', description: '對資訊持保留態度' },
];

function App() {
  // 表單狀態
  const [styleName, setStyleName] = useState('');
  const [styleDescription, setStyleDescription] = useState('');
  const [industry, setIndustry] = useState('電子商務');
  const [customIndustry, setCustomIndustry] = useState('');
  const [targetAudience, setTargetAudience] = useState('一般消費者');
  const [customTargetAudience, setCustomTargetAudience] = useState('');
  
  // 場景選擇狀態
  const [selectedScenarios, setSelectedScenarios] = useState(['inquiry', 'order', 'complaint']);
  const [turnsPerConversation, setTurnsPerConversation] = useState(4);
  const [customerMood, setCustomerMood] = useState('平和');
  
  // UI 狀態
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [activeConversation, setActiveConversation] = useState(0);
  const [errorFlash, setErrorFlash] = useState(false);
  const [enhanceEnabled, setEnhanceEnabled] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [successMessage, setSuccessMessage] = useState(null);

  // A/B Test 狀態
  const [activeTab, setActiveTab] = useState('simulate'); // 'simulate', 'abtest', 'chat'
  const [styleNameB, setStyleNameB] = useState('');
  const [styleDescriptionB, setStyleDescriptionB] = useState('');
  const [industryB, setIndustryB] = useState('電子商務');
  const [targetAudienceB, setTargetAudienceB] = useState('一般消費者');
  const [abTestResult, setAbTestResult] = useState(null);
  const [isABTesting, setIsABTesting] = useState(false);

  // 即時對話狀態
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [isChatting, setIsChatting] = useState(false);

  // 視覺化參數調控狀態
  const [styleParams, setStyleParams] = useState({
    warmth: 3,
    formality: 3,
    conciseness: 3,
    proactivity: 3,
  });
  const [isGeneratingFromParams, setIsGeneratingFromParams] = useState(false);
  const [paramPreviewResponse, setParamPreviewResponse] = useState('');

  // 當參數變化時更新預覽回應
  useEffect(() => {
    const response = generatePreviewResponse(
      styleParams.warmth,
      styleParams.formality,
      styleParams.conciseness,
      styleParams.proactivity
    );
    setParamPreviewResponse(response);
  }, [styleParams]);

  // 從參數生成風格描述
  const generateStyleFromParams = useCallback(() => {
    const warmthLevel = STYLE_DIMENSIONS.warmth.levels[styleParams.warmth - 1];
    const formalityLevel = STYLE_DIMENSIONS.formality.levels[styleParams.formality - 1];
    const concisenessLevel = STYLE_DIMENSIONS.conciseness.levels[styleParams.conciseness - 1];
    const proactivityLevel = STYLE_DIMENSIONS.proactivity.levels[styleParams.proactivity - 1];

    const description = `情緒表達${warmthLevel.label}（${warmthLevel.description}），語言風格${formalityLevel.label}（${formalityLevel.description}），回覆${concisenessLevel.label}（${concisenessLevel.description}），服務態度${proactivityLevel.label}（${proactivityLevel.description}）。`;
    
    const name = `${warmthLevel.label} × ${formalityLevel.label}風格`;
    
    return { name, description };
  }, [styleParams]);

  // 應用參數化風格到表單
  const applyParamsToStyle = () => {
    const { name, description } = generateStyleFromParams();
    setStyleName(name);
    setStyleDescription(description);
    setActiveTab('simulate');
  };

  // 獲取雷達圖數據 - 用於參數預覽
  const getParamRadarData = () => {
    return [
      { subject: '情緒溫度', value: styleParams.warmth, fullMark: 5 },
      { subject: '語言風格', value: styleParams.formality, fullMark: 5 },
      { subject: '資訊密度', value: styleParams.conciseness, fullMark: 5 },
      { subject: '主導性', value: styleParams.proactivity, fullMark: 5 },
    ];
  };

  // 套用模板
  const applyTemplate = (templateKey) => {
    const template = STYLE_TEMPLATES[templateKey];
    setStyleName(template.style_name);
    setStyleDescription(template.style_description);
  };

  // 增強風格描述
  const enhanceDescription = async () => {
    // 如果已經開啟增強功能，點擊時關閉並清空描述
    if (enhanceEnabled) {
      setEnhanceEnabled(false);
      setStyleDescription('');
      return;
    }
    
    if (!styleDescription.trim()) {
      setError('請先輸入風格描述再進行增強');
      setErrorFlash(true);
      setTimeout(() => setErrorFlash(false), 1500);
      return;
    }
    
    setIsEnhancing(true);
    try {
      const response = await fetch('http://localhost:8000/enhance-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style_name: styleName,
          style_description: styleDescription,
          industry: industry === '其他' ? customIndustry : industry,
          target_audience: targetAudience === '其他' ? customTargetAudience : targetAudience,
        }),
      });
      
      if (!response.ok) {
        throw new Error(`增強失敗: ${response.statusText}`);
      }
      
      const data = await response.json();
      setStyleDescription(data.enhanced_description);
      setEnhanceEnabled(true);
      // 顯示成功通知並置頂
      setSuccessMessage('✨ 風格描述已成功增強！');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(err.message);
      setErrorFlash(true);
      setTimeout(() => setErrorFlash(false), 1500);
      setEnhanceEnabled(false);
    } finally {
      setIsEnhancing(false);
    }
  };

  // 切換場景選擇
  const toggleScenario = (scenarioKey) => {
    setSelectedScenarios(prev => {
      if (prev.includes(scenarioKey)) {
        if (prev.length > 1) {
          return prev.filter(k => k !== scenarioKey);
        }
        return prev;
      } else {
        return [...prev, scenarioKey];
      }
    });
  };

  // 執行模擬
  const handleSimulate = async () => {
    if (!styleName.trim() || !styleDescription.trim()) {
      setError('請填寫風格名稱和描述');
      setErrorFlash(true);
      setTimeout(() => setErrorFlash(false), 1500);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch(`${API_BASE_URL}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style: {
            style_name: styleName,
            style_description: styleDescription,
            industry: industry === '其他' ? customIndustry : industry,
            target_audience: targetAudience === '其他' ? customTargetAudience : targetAudience,
          },
          scenarios: selectedScenarios.map(key => ({
            scenario_type: SCENARIO_OPTIONS[key].scenario_type,
            customer_mood: customerMood,
            complexity: SCENARIO_OPTIONS[key].complexity,
          })),
          turns_per_conversation: turnsPerConversation,
        }),
      });

      if (!response.ok) {
        throw new Error(`模擬失敗: ${response.statusText}`);
      }

      const data = await response.json();
      setResult(data);
      setActiveConversation(0);
    } catch (err) {
      setError(err.message);
      setErrorFlash(true);
      setTimeout(() => setErrorFlash(false), 1500);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsLoading(false);
    }
  };

  // 準備雷達圖數據
  const getRadarData = () => {
    if (!result?.evaluation?.metrics) return [];
    return result.evaluation.metrics.map(m => ({
      subject: m.name,
      score: m.score,
      fullMark: 10,
    }));
  };

  // A/B Test 功能
  const handleABTest = async () => {
    if (!styleName.trim() || !styleDescription.trim() || !styleNameB.trim() || !styleDescriptionB.trim()) {
      setError('請填寫兩個風格的名稱和描述');
      setErrorFlash(true);
      setTimeout(() => setErrorFlash(false), 1500);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsABTesting(true);
    setError(null);
    setAbTestResult(null);

    try {
      const response = await fetch(`${API_BASE_URL}/ab-test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style_a: {
            style_name: styleName,
            style_description: styleDescription,
            industry: industry,
            target_audience: targetAudience,
          },
          style_b: {
            style_name: styleNameB,
            style_description: styleDescriptionB,
            industry: industryB,
            target_audience: targetAudienceB,
          },
          scenarios: selectedScenarios.map(key => ({
            scenario_type: SCENARIO_OPTIONS[key].scenario_type,
            customer_mood: customerMood,
            complexity: SCENARIO_OPTIONS[key].complexity,
          })),
          turns_per_conversation: turnsPerConversation,
        }),
      });

      if (!response.ok) {
        throw new Error(`A/B Test 失敗: ${response.statusText}`);
      }

      const data = await response.json();
      setAbTestResult(data);
    } catch (err) {
      setError(err.message);
      setErrorFlash(true);
      setTimeout(() => setErrorFlash(false), 1500);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsABTesting(false);
    }
  };

  // 即時對話功能
  const handleSendMessage = async () => {
    if (!chatMessage.trim()) return;
    if (!styleName.trim() || !styleDescription.trim()) {
      setError('請先設定客服風格才能開始對話');
      setErrorFlash(true);
      setTimeout(() => setErrorFlash(false), 1500);
      return;
    }

    setIsChatting(true);
    const userMessage = chatMessage;
    setChatMessage('');

    // 先添加用戶訊息到歷史
    const newHistory = [...chatHistory, { role: 'user', content: userMessage }];
    setChatHistory(newHistory);

    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style: {
            style_name: styleName,
            style_description: styleDescription,
            industry: industry,
            target_audience: targetAudience,
          },
          message: userMessage,
          conversation_history: chatHistory,
        }),
      });

      if (!response.ok) {
        throw new Error(`對話失敗: ${response.statusText}`);
      }

      const data = await response.json();
      setChatHistory([...newHistory, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setError(err.message);
      setErrorFlash(true);
      setTimeout(() => setErrorFlash(false), 1500);
      // 移除失敗的用戶訊息
      setChatHistory(chatHistory);
    } finally {
      setIsChatting(false);
    }
  };

  // 清除對話歷史
  const clearChatHistory = () => {
    setChatHistory([]);
  };

  // 準備 A/B Test 比較圖數據
  const getABComparisonData = () => {
    if (!abTestResult) return [];
    const comparison = abTestResult.comparison.metrics_comparison;
    return Object.entries(comparison).map(([name, data]) => ({
      name,
      'A 風格': data.A,
      'B 風格': data.B,
    }));
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Header */}
      <header className="border-b border-white/10 bg-[#0a0a0a]/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-10 h-10 border border-white/30 rounded flex items-center justify-center">
                <span className="text-white text-lg font-mono font-bold">AI</span>
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-wide">AI 客服風格模擬器</h1>
                <p className="text-xs text-zinc-500 font-mono tracking-widest">SERVICE STYLE SIMULATOR</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 text-xs text-zinc-500 font-mono">
              <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
              <span>ONLINE</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-6 py-8">
        {/* 功能標籤切換 */}
        <div className="mb-6 flex gap-2 border-b border-white/10 pb-4">
          <button
            onClick={() => setActiveTab('simulate')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'simulate'
                ? 'bg-white text-black'
                : 'text-zinc-400 hover:text-white hover:bg-white/10'
            }`}
          >
            🎭 風格模擬
          </button>
          <button
            onClick={() => setActiveTab('params')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'params'
                ? 'bg-white text-black'
                : 'text-zinc-400 hover:text-white hover:bg-white/10'
            }`}
          >
            🎚️ 參數調控
          </button>
          <button
            onClick={() => setActiveTab('abtest')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'abtest'
                ? 'bg-white text-black'
                : 'text-zinc-400 hover:text-white hover:bg-white/10'
            }`}
          >
            ⚖️ A/B Test
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'chat'
                ? 'bg-white text-black'
                : 'text-zinc-400 hover:text-white hover:bg-white/10'
            }`}
          >
            💬 即時對話
          </button>
        </div>

        {/* 成功提示 */}
        {successMessage && (
          <div className="mb-6 border border-green-500 bg-green-500/10 text-green-300 px-4 py-3 rounded-lg shadow-lg shadow-green-500/20 animate-pulse">
            {successMessage}
          </div>
        )}

        {/* 錯誤提示 */}
        {error && (
          <div className={`mb-6 border bg-white/5 text-white px-4 py-3 rounded-lg transition-all ${
            errorFlash 
              ? 'border-red-500 shadow-lg shadow-red-500/20 animate-pulse' 
              : 'border-white/20'
          }`}>
            ⚠️ {error}
          </div>
        )}

        {/* 主要布局：左右各半 */}
        {activeTab === 'simulate' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* 左側：設定區域 */}
          <div className="space-y-6">
            {/* 快速選擇模板 */}
            <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02] transition-all duration-300 hover:shadow-lg hover:shadow-white/5 hover:-translate-y-1 hover:border-white/20">
              <h2 className="text-base font-semibold mb-3 flex items-center">
                <span className="w-1 h-4 bg-white/60 rounded mr-3"></span>
                快速選擇風格
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(STYLE_TEMPLATES).map(([key, template]) => (
                  <button
                    key={key}
                    onClick={() => applyTemplate(key)}
                    className="p-2.5 rounded-lg border border-white/10 bg-transparent hover:bg-white/10 hover:border-white/30 transition-all text-center group"
                  >
                    <div className="text-[10px] font-mono text-zinc-500 group-hover:text-white mb-0.5">{template.code}</div>
                    <div className="text-xs text-zinc-300 group-hover:text-white">{template.name}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 自訂風格設定 */}
            <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02] transition-all duration-300 hover:shadow-lg hover:shadow-white/5 hover:-translate-y-1 hover:border-white/20">
              <h2 className="text-base font-semibold mb-4 flex items-center">
                <span className="w-1 h-4 bg-white/80 rounded mr-3"></span>
                自訂客服風格
                <button
                  onClick={enhanceDescription}
                  disabled={isEnhancing}
                  className={`ml-auto p-1.5 rounded-lg transition-all ${
                    enhanceEnabled
                      ? 'text-green-400 bg-green-500/20 hover:bg-green-500/30'
                      : 'text-zinc-400 hover:text-blue-300 hover:bg-blue-500/10'
                  } ${isEnhancing ? 'animate-bounce bg-blue-500/30 text-blue-300 shadow-lg shadow-blue-500/50' : ''}`}
                  title="提示增強"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </button>
                <button
                  onClick={() => {
                    setStyleName('');
                    setStyleDescription('');
                    setEnhanceEnabled(false);
                    setIndustry('電子商務');
                    setCustomIndustry('');
                    setTargetAudience('一般消費者');
                    setCustomTargetAudience('');
                  }}
                  className="ml-1 p-1.5 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all"
                  title="清空風格設定"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5 font-mono">風格名稱</label>
                  <input
                    type="text"
                    value={styleName}
                    onChange={(e) => setStyleName(e.target.value)}
                    placeholder="例如：溫暖親切的電商客服"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg focus:border-white/40 focus:outline-none text-white placeholder-zinc-600 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5 font-mono">風格描述</label>
                  <textarea
                    value={styleDescription}
                    onChange={(e) => setStyleDescription(e.target.value)}
                    placeholder="詳細描述您期望的客服風格特點..."
                    rows="2"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg focus:border-white/40 focus:outline-none text-white placeholder-zinc-600 resize-none text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5 font-mono">產業類別</label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg focus:border-white/40 focus:outline-none text-white text-sm"
                    >
                      <option value="電子商務">電子商務</option>
                      <option value="金融服務">金融服務</option>
                      <option value="醫療健康">醫療健康</option>
                      <option value="科技軟體">科技軟體</option>
                      <option value="餐飲服務">餐飲服務</option>
                      <option value="旅遊觀光">旅遊觀光</option>
                      <option value="其他">其他</option>
                    </select>
                    {industry === '其他' && (
                      <input
                        type="text"
                        value={customIndustry}
                        onChange={(e) => setCustomIndustry(e.target.value)}
                        placeholder="請輸入產業類別"
                        className="w-full mt-2 px-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:border-white/40 focus:outline-none text-white placeholder-zinc-600 text-sm"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5 font-mono">目標客群</label>
                    <select
                      value={targetAudience}
                      onChange={(e) => setTargetAudience(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg focus:border-white/40 focus:outline-none text-white text-sm"
                    >
                      <option value="一般消費者">一般消費者</option>
                      <option value="年輕族群">年輕族群</option>
                      <option value="銀髮族">銀髮族</option>
                      <option value="商務人士">商務人士</option>
                      <option value="專業人員">專業人員</option>
                      <option value="其他">其他</option>
                    </select>
                    {targetAudience === '其他' && (
                      <input
                        type="text"
                        value={customTargetAudience}
                        onChange={(e) => setCustomTargetAudience(e.target.value)}
                        placeholder="請輸入目標客群"
                        className="w-full mt-2 px-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:border-white/40 focus:outline-none text-white placeholder-zinc-600 text-sm"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 場景選擇與模擬按鈕 */}
            <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02] transition-all duration-300 hover:shadow-lg hover:shadow-white/5 hover:-translate-y-1 hover:border-white/20">
              <h2 className="text-base font-semibold mb-3 flex items-center">
                <span className="w-1 h-4 bg-zinc-400 rounded mr-3"></span>
                選擇對話場景
                <span className="ml-auto text-xs text-zinc-500 font-mono">已選 {selectedScenarios.length} 個</span>
              </h2>
              
              <div className="grid grid-cols-3 gap-2 mb-4">
                {Object.entries(SCENARIO_OPTIONS).map(([key, scenario]) => (
                  <button
                    key={key}
                    onClick={() => toggleScenario(key)}
                    className={`p-2 rounded-lg border transition-all text-left ${
                      selectedScenarios.includes(key)
                        ? 'border-white/40 bg-white/10'
                        : 'border-white/10 bg-transparent hover:bg-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <span className={`text-[10px] font-mono ${selectedScenarios.includes(key) ? 'text-white' : 'text-zinc-600'}`}>
                        {scenario.code}
                      </span>
                      {selectedScenarios.includes(key) && (
                        <span className="text-white text-xs">✓</span>
                      )}
                    </div>
                    <div className={`text-xs ${selectedScenarios.includes(key) ? 'text-white' : 'text-zinc-400'}`}>
                      {scenario.name}
                    </div>
                  </button>
                ))}
              </div>

              {/* 客戶語氣選擇 */}
              <div className="mb-4">
                <label className="block text-xs text-zinc-400 mb-2 font-mono">客戶語氣</label>
                <select
                  value={customerMood}
                  onChange={(e) => setCustomerMood(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg focus:border-white/40 focus:outline-none text-white text-sm"
                >
                  {CUSTOMER_MOOD_OPTIONS.map((mood) => (
                    <option key={mood.value} value={mood.value}>
                      {mood.label} - {mood.description}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-zinc-600 mt-1.5">
                  選擇客戶在對話中的情緒狀態，影響模擬對話的語氣與挑戰程度
                </p>
              </div>

              {/* 對話輪數設定 */}
              <div className="flex items-center justify-between py-3">
                <div>
                  <label className="block text-xs text-zinc-300">每場景對話輪數</label>
                  <span className="text-[10px] text-zinc-600">建議 3-6 輪</span>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setTurnsPerConversation(Math.max(2, turnsPerConversation - 1))}
                    className="w-7 h-7 rounded border border-white/20 hover:bg-white/10 text-white flex items-center justify-center text-sm"
                  >
                    −
                  </button>
                  <span className="text-lg font-mono text-white w-6 text-center">{turnsPerConversation}</span>
                  <button
                    onClick={() => setTurnsPerConversation(Math.min(8, turnsPerConversation + 1))}
                    className="w-7 h-7 rounded border border-white/20 hover:bg-white/10 text-white flex items-center justify-center text-sm"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* 開始模擬按鈕 */}
              <button
                onClick={handleSimulate}
                disabled={isLoading || selectedScenarios.length === 0}
                className="w-full mt-4 py-3 border border-white/30 rounded-lg font-semibold hover:bg-white hover:text-black transition-all disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-white text-sm"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin mr-2 h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    模擬中...
                  </span>
                ) : (
                  `開始模擬 (${selectedScenarios.length} 個場景)`
                )}
              </button>
            </div>

            {/* 目前設定預覽 */}
            <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02] transition-all duration-300 hover:shadow-lg hover:shadow-white/5 hover:-translate-y-1 hover:border-white/20">
              <h2 className="text-base font-semibold mb-3 flex items-center">
                <span className="w-1 h-4 bg-white/40 rounded mr-3"></span>
                目前設定
              </h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-[10px] text-zinc-500 font-mono mb-1">風格名稱</div>
                  <div className="text-white text-xs truncate">{styleName || '（未設定）'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500 font-mono mb-1">產業 / 客群</div>
                  <div className="text-white text-xs">{industry} / {targetAudience}</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500 font-mono mb-1">模擬場景</div>
                  <div className="flex flex-wrap gap-1">
                    {selectedScenarios.map(key => (
                      <span key={key} className="px-1.5 py-0.5 bg-white/10 rounded text-[10px]">
                        {SCENARIO_OPTIONS[key].name}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500 font-mono mb-1">客戶語氣</div>
                  <div className="text-white text-xs">{CUSTOMER_MOOD_OPTIONS.find(m => m.value === customerMood)?.label || customerMood}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-[10px] text-zinc-500 font-mono mb-1">對話輪數</div>
                  <div className="text-white text-xs">{turnsPerConversation} 輪 / 場景</div>
                </div>
              </div>
            </div>
          </div>

          {/* 右側：結果展示區域 */}
          {result ? (
            <div className="space-y-5">
              {/* 模擬對話 */}
              <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02] transition-all duration-300 hover:shadow-lg hover:shadow-white/5 hover:-translate-y-1 hover:border-white/20">
                <h2 className="text-base font-semibold mb-3 flex items-center">
                  <span className="w-1 h-4 bg-white/60 rounded mr-3"></span>
                  模擬客服對話
                </h2>

                {/* 情境標籤 */}
                <div className="flex gap-2 mb-3 flex-wrap">
                  {result.conversations.map((conv, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveConversation(idx)}
                      className={`px-2.5 py-1 rounded text-xs font-mono transition-all ${
                        activeConversation === idx
                          ? 'bg-white/20 text-white border border-white/30'
                          : 'bg-white/5 text-zinc-500 border border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {conv.scenario.scenario_type}
                    </button>
                  ))}
                </div>

                {/* 對話內容 */}
                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                  {result.conversations[activeConversation]?.turns.map((turn, idx) => (
                    <div key={idx} className="space-y-2">
                      {/* 客戶訊息 */}
                      <div className="flex justify-start">
                        <div className="max-w-[85%] bg-white/5 border border-white/10 rounded-lg rounded-tl-none p-2.5">
                          <div className="text-[10px] text-zinc-600 mb-0.5 font-mono">客戶</div>
                          <p className="text-zinc-300 text-xs">{turn.customer_message}</p>
                        </div>
                      </div>
                      {/* 客服回覆 */}
                      <div className="flex justify-end">
                        <div className="max-w-[85%] bg-white/10 border border-white/20 rounded-lg rounded-tr-none p-2.5">
                          <div className="text-[10px] text-zinc-400 mb-0.5 font-mono">AI 客服</div>
                          <p className="text-zinc-200 text-xs">{turn.service_reply}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 成效評估 */}
              <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02] transition-all duration-300 hover:shadow-lg hover:shadow-white/5 hover:-translate-y-1 hover:border-white/20">
                <h2 className="text-base font-semibold mb-3 flex items-center">
                  <span className="w-1 h-4 bg-white/80 rounded mr-3"></span>
                  成效評估
                </h2>

                <div className="grid grid-cols-2 gap-4">
                  {/* 雷達圖 */}
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={getRadarData()}>
                        <PolarGrid stroke="#333" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: '#888', fontSize: 9 }} />
                        <PolarRadiusAxis domain={[0, 10]} tick={{ fill: '#555', fontSize: 8 }} />
                        <Radar
                          name="評分"
                          dataKey="score"
                          stroke="#fff"
                          fill="#fff"
                          fillOpacity={0.2}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* 總分 */}
                  <div className="flex flex-col justify-center items-center">
                    <div className="text-xs text-zinc-500 font-mono mb-1">綜合評分</div>
                    <div className="text-5xl font-bold font-mono text-white">
                      {result.evaluation.overall_score.toFixed(1)}
                    </div>
                    <div className="text-zinc-600 font-mono text-sm">/ 10</div>
                    <p className="text-zinc-400 text-xs text-center mt-2 line-clamp-2">{result.evaluation.summary}</p>
                  </div>
                </div>
              </div>

              {/* 商業指標預測 */}
              <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02] transition-all duration-300 hover:shadow-lg hover:shadow-white/5 hover:-translate-y-1 hover:border-white/20">
                <h2 className="text-base font-semibold mb-3 flex items-center">
                  <span className="w-1 h-4 bg-zinc-400 rounded mr-3"></span>
                  商業指標預測
                </h2>

                <div className="grid grid-cols-4 gap-2 mb-3">
                  {[
                    { label: '客戶滿意度', value: result.evaluation.business_metrics.customer_satisfaction / 10, unit: '/10', tooltip: '預測客戶對此次服務體驗的滿意程度，數值越高代表客戶越滿意' },
                    { label: '首次解決率', value: result.evaluation.business_metrics.first_contact_resolution / 10, unit: '/10', tooltip: '客戶問題在首次聯繫時即獲得解決的機率，越高代表效率越好' },
                    { label: '品牌一致性', value: result.evaluation.business_metrics.brand_alignment / 10, unit: '/10', tooltip: '客服回覆風格與品牌形象的契合程度，越高代表越符合品牌調性' },
                    { label: '留客影響力', value: result.evaluation.business_metrics.retention_impact / 10, unit: '/10', tooltip: '此服務體驗對客戶留存率的正面影響程度，越高代表越能留住客戶' },
                  ].map((metric, idx) => (
                    <div key={idx} className="border border-white/10 rounded-lg p-2.5 flex flex-col justify-center items-center bg-white/[0.02] hover:bg-white/5 transition-all cursor-help" title={metric.tooltip}>
                      <div className="text-[10px] text-zinc-500 font-mono mb-1">{metric.label}</div>
                      <div className="text-lg font-bold font-mono text-white">{metric.value.toFixed(1)}</div>
                      <div className="text-[10px] text-zinc-600">{metric.unit}</div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: '回覆品質', value: result.evaluation.business_metrics.response_quality / 10, unit: '/10', tooltip: '客服回覆內容的完整性、準確性和專業度評分' },
                    { label: '轉換潛力', value: result.evaluation.business_metrics.conversion_potential / 10, unit: '/10', tooltip: '此服務互動促成銷售或達成目標的潛在可能性' },
                    { label: '升級風險', value: result.evaluation.business_metrics.escalation_risk / 10, unit: '/10', tooltip: '問題需要升級至主管或更高層級處理的風險，越低越好' },
                    { label: '費力度', value: result.evaluation.business_metrics.customer_effort_score, unit: '/10', tooltip: '客戶為解決問題所需付出的努力程度，越低代表體驗越輕鬆' },
                  ].map((metric, idx) => (
                    <div key={idx} className="border border-white/10 rounded-lg p-2 flex flex-col justify-center items-center bg-white/[0.02] hover:bg-white/5 transition-all cursor-help" title={metric.tooltip}>
                      <div className="text-[10px] text-zinc-600 font-mono mb-0.5 text-center">{metric.label}</div>
                      <div className="text-sm font-bold font-mono text-white">{metric.value.toFixed(1)}</div>
                      <div className="text-[10px] text-zinc-600">{metric.unit}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 分析與建議 */}
              <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02] transition-all duration-300 hover:shadow-lg hover:shadow-white/5 hover:-translate-y-1 hover:border-white/20">
                <h2 className="text-base font-semibold mb-3 flex items-center">
                  <span className="w-1 h-4 bg-white/50 rounded mr-3"></span>
                  分析建議
                </h2>

                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <h3 className="text-xs font-semibold text-white mb-2 font-mono">優點</h3>
                    <ul className="space-y-1.5">
                      {result.evaluation.strengths.map((s, idx) => (
                        <li key={idx} className="flex items-start text-xs text-zinc-400">
                          <span className="w-1 h-1 bg-white rounded-full mt-1.5 mr-1.5 flex-shrink-0"></span>
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-400 mb-2 font-mono">待改進</h3>
                    <ul className="space-y-1.5">
                      {result.evaluation.weaknesses.map((w, idx) => (
                        <li key={idx} className="flex items-start text-xs text-zinc-500">
                          <span className="w-1 h-1 bg-zinc-500 rounded-full mt-1.5 mr-1.5 flex-shrink-0"></span>
                          {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10">
                  <h3 className="text-xs font-semibold text-white mb-2 font-mono">改進建議</h3>
                  <ul className="space-y-1.5">
                    {result.evaluation.recommendations.map((r, idx) => (
                      <li key={idx} className="flex items-start text-xs text-zinc-400">
                        <span className="w-1 h-1 bg-white/60 rounded-full mt-1.5 mr-1.5 flex-shrink-0"></span>
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            /* 右側：預設狀態 */
            <div>
              <div className="border border-white/10 rounded-lg p-8 bg-white/[0.02] text-center h-full flex flex-col items-center justify-center min-h-[600px] transition-all duration-300 hover:shadow-lg hover:shadow-white/5 hover:-translate-y-1 hover:border-white/20">
                <div className="w-16 h-16 mx-auto mb-4 border border-white/20 rounded-full flex items-center justify-center">
                  <svg className="w-8 h-8 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">模擬結果將顯示在此處</h3>
                <p className="text-zinc-500 text-sm max-w-sm mx-auto">
                  選擇預設模板或自訂您的客服風格，點擊「開始模擬」後，對話、成效評估、商業指標與建議將顯示於此區域
                </p>
              </div>
            </div>
          )}
        </div>
        )}

        {/* 視覺化參數調控標籤內容 */}
        {activeTab === 'params' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* 左側：參數滑桿調控 */}
            <div className="space-y-6">
              {/* 說明卡片 */}
              <div className="border border-white/10 rounded-lg p-5 bg-gradient-to-br from-white/[0.03] to-transparent">
                <h2 className="text-base font-semibold mb-2 flex items-center">
                  <span className="w-1 h-4 bg-white/80 rounded mr-3"></span>
                  🎚️ 視覺化風格調控
                </h2>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  透過調整四個核心維度，精確控制 AI 客服的說話風格。每個維度都有 5 個明確層級，
                  讓您像調音師一樣微調出理想的客服人格。調整後可即時預覽效果！
                </p>
              </div>

              {/* 四個維度滑桿 */}
              {Object.entries(STYLE_DIMENSIONS).map(([key, dimension]) => {
                const currentLevel = dimension.levels[styleParams[key] - 1];
                return (
                  <div 
                    key={key} 
                    className="border border-white/10 rounded-lg p-5 bg-white/[0.02] transition-all duration-300 hover:border-white/20"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold flex items-center gap-2">
                        <span className="text-lg">{dimension.icon.left}</span>
                        {dimension.name}
                        <span className="text-lg">{dimension.icon.right}</span>
                      </h3>
                      <span 
                        className="px-2 py-1 rounded text-xs font-medium"
                        style={{ backgroundColor: currentLevel.color + '30', color: currentLevel.color }}
                      >
                        {currentLevel.label}
                      </span>
                    </div>

                    {/* 階梯式滑桿 */}
                    <div className="relative mb-3">
                      <div className="flex justify-between items-center">
                        {dimension.levels.map((level, idx) => (
                          <button
                            key={level.value}
                            onClick={() => setStyleParams(prev => ({ ...prev, [key]: level.value }))}
                            className={`relative z-10 w-10 h-10 rounded-lg border-2 transition-all duration-200 flex items-center justify-center text-sm font-bold ${
                              styleParams[key] === level.value
                                ? 'scale-110 shadow-lg'
                                : 'hover:scale-105 opacity-60 hover:opacity-100'
                            }`}
                            style={{
                              borderColor: styleParams[key] === level.value ? level.color : 'rgba(255,255,255,0.2)',
                              backgroundColor: styleParams[key] === level.value ? level.color + '30' : 'rgba(255,255,255,0.05)',
                              color: styleParams[key] === level.value ? level.color : '#888',
                              boxShadow: styleParams[key] === level.value ? `0 0 20px ${level.color}40` : 'none',
                            }}
                            title={level.description}
                          >
                            {level.value}
                          </button>
                        ))}
                      </div>
                      {/* 連接線 */}
                      <div className="absolute top-1/2 left-5 right-5 h-0.5 bg-white/10 -translate-y-1/2 -z-0"></div>
                    </div>

                    {/* 當前等級描述 */}
                    <div className="text-xs text-zinc-400 bg-white/5 rounded-lg p-2 flex items-start gap-2">
                      <span className="text-base">{styleParams[key] <= 2 ? dimension.icon.left : styleParams[key] >= 4 ? dimension.icon.right : '⚖️'}</span>
                      <span>{currentLevel.description}</span>
                    </div>
                  </div>
                );
              })}

              {/* 應用按鈕 */}
              <button
                onClick={applyParamsToStyle}
                className="w-full py-3 bg-white text-black rounded-lg font-semibold hover:bg-zinc-200 transition-all text-sm"
              >
                📤 套用此風格到模擬器
              </button>
            </div>

            {/* 右側：即時預覽 */}
            <div className="space-y-6">
              {/* 雷達圖 - 風格形狀 */}
              <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02]">
                <h2 className="text-base font-semibold mb-4 flex items-center">
                  <span className="w-1 h-4 bg-white/60 rounded mr-3"></span>
                  📊 風格形狀
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={getParamRadarData()}>
                      <PolarGrid stroke="#333" />
                      <PolarAngleAxis 
                        dataKey="subject" 
                        tick={{ fill: '#888', fontSize: 11 }} 
                      />
                      <PolarRadiusAxis 
                        domain={[0, 5]} 
                        tick={{ fill: '#555', fontSize: 10 }} 
                        tickCount={6}
                      />
                      <Radar
                        name="風格參數"
                        dataKey="value"
                        stroke="#fff"
                        fill="#fff"
                        fillOpacity={0.3}
                        strokeWidth={2}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-center text-xs text-zinc-500">
                  雷達圖呈現您設計的客服「人格形狀」
                </div>
              </div>

              {/* 即時預覽小窗 */}
              <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02]">
                <h2 className="text-base font-semibold mb-3 flex items-center">
                  <span className="w-1 h-4 bg-white/80 rounded mr-3"></span>
                  👁️ 即時預覽
                </h2>
                
                {/* 模擬問題 */}
                <div className="mb-4">
                  <div className="text-[10px] text-zinc-500 font-mono mb-1">模擬客戶提問</div>
                  <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
                    <div className="flex items-start gap-2">
                      <span className="text-lg">🙋</span>
                      <p className="text-sm text-blue-200">{PREVIEW_QUESTION}</p>
                    </div>
                  </div>
                </div>

                {/* AI 回覆預覽 */}
                <div>
                  <div className="text-[10px] text-zinc-500 font-mono mb-1">AI 客服回覆預覽</div>
                  <div 
                    className="bg-white/5 border border-white/20 rounded-lg p-4 transition-all duration-500"
                    style={{
                      borderColor: STYLE_DIMENSIONS.warmth.levels[styleParams.warmth - 1].color + '40',
                    }}
                  >
                    <div className="flex items-start gap-2">
                      <span className="text-lg animate-bounce">🤖</span>
                      <p className="text-sm text-zinc-200 leading-relaxed">{paramPreviewResponse}</p>
                    </div>
                  </div>
                </div>

                {/* 風格標籤 */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {Object.entries(STYLE_DIMENSIONS).map(([key, dimension]) => {
                    const level = dimension.levels[styleParams[key] - 1];
                    return (
                      <span
                        key={key}
                        className="px-2 py-1 rounded text-[10px] font-medium"
                        style={{ backgroundColor: level.color + '20', color: level.color }}
                      >
                        {dimension.name}: {level.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* 快速預設組合 */}
              <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02]">
                <h2 className="text-base font-semibold mb-3 flex items-center">
                  <span className="w-1 h-4 bg-zinc-400 rounded mr-3"></span>
                  ⚡ 快速預設
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { name: '冷酷機器人', params: { warmth: 1, formality: 4, conciseness: 1, proactivity: 1 }, emoji: '🤖' },
                    { name: '專業顧問', params: { warmth: 2, formality: 4, conciseness: 4, proactivity: 4 }, emoji: '👔' },
                    { name: '平衡型客服', params: { warmth: 3, formality: 3, conciseness: 3, proactivity: 3 }, emoji: '⚖️' },
                    { name: '熱情小幫手', params: { warmth: 4, formality: 2, conciseness: 3, proactivity: 4 }, emoji: '🌟' },
                    { name: '話癆推銷員', params: { warmth: 5, formality: 2, conciseness: 5, proactivity: 5 }, emoji: '🎉' },
                    { name: '極簡回覆', params: { warmth: 2, formality: 3, conciseness: 1, proactivity: 1 }, emoji: '📝' },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      onClick={() => setStyleParams(preset.params)}
                      className="p-3 rounded-lg border border-white/10 bg-transparent hover:bg-white/10 hover:border-white/30 transition-all text-left group"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xl group-hover:scale-110 transition-transform">{preset.emoji}</span>
                        <span className="text-xs text-zinc-300 group-hover:text-white">{preset.name}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 生成的風格描述預覽 */}
              <div className="border border-dashed border-white/20 rounded-lg p-4 bg-white/[0.01]">
                <div className="text-[10px] text-zinc-500 font-mono mb-2">將生成的風格描述</div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {generateStyleFromParams().description}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* A/B Test 標籤內容 */}
        {activeTab === 'abtest' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* 左側：兩個風格設定 */}
            <div className="space-y-6">
              {/* 風格 A */}
              <div className="border border-blue-500/30 rounded-lg p-5 bg-blue-500/5">
                <h2 className="text-base font-semibold mb-4 flex items-center">
                  <span className="w-6 h-6 bg-blue-500 rounded flex items-center justify-center text-white text-xs font-bold mr-3">A</span>
                  風格 A 設定
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                  {Object.entries(STYLE_TEMPLATES).map(([key, template]) => (
                    <button
                      key={key}
                      onClick={() => { setStyleName(template.style_name); setStyleDescription(template.style_description); }}
                      className="p-2 rounded-lg border border-white/10 bg-transparent hover:bg-white/10 hover:border-white/30 transition-all text-center"
                    >
                      <div className="text-[10px] font-mono text-zinc-500">{template.code}</div>
                      <div className="text-xs text-zinc-300">{template.name}</div>
                    </button>
                  ))}
                </div>
                <div className="space-y-3">
                  <input
                    type="text"
                    value={styleName}
                    onChange={(e) => setStyleName(e.target.value)}
                    placeholder="風格 A 名稱"
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:border-blue-500/50 focus:outline-none text-white placeholder-zinc-600 text-sm"
                  />
                  <textarea
                    value={styleDescription}
                    onChange={(e) => setStyleDescription(e.target.value)}
                    placeholder="風格 A 描述..."
                    rows="2"
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:border-blue-500/50 focus:outline-none text-white placeholder-zinc-600 resize-none text-sm"
                  />
                </div>
              </div>

              {/* 風格 B */}
              <div className="border border-green-500/30 rounded-lg p-5 bg-green-500/5">
                <h2 className="text-base font-semibold mb-4 flex items-center">
                  <span className="w-6 h-6 bg-green-500 rounded flex items-center justify-center text-white text-xs font-bold mr-3">B</span>
                  風格 B 設定
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                  {Object.entries(STYLE_TEMPLATES).map(([key, template]) => (
                    <button
                      key={key}
                      onClick={() => { setStyleNameB(template.style_name); setStyleDescriptionB(template.style_description); }}
                      className="p-2 rounded-lg border border-white/10 bg-transparent hover:bg-white/10 hover:border-white/30 transition-all text-center"
                    >
                      <div className="text-[10px] font-mono text-zinc-500">{template.code}</div>
                      <div className="text-xs text-zinc-300">{template.name}</div>
                    </button>
                  ))}
                </div>
                <div className="space-y-3">
                  <input
                    type="text"
                    value={styleNameB}
                    onChange={(e) => setStyleNameB(e.target.value)}
                    placeholder="風格 B 名稱"
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:border-green-500/50 focus:outline-none text-white placeholder-zinc-600 text-sm"
                  />
                  <textarea
                    value={styleDescriptionB}
                    onChange={(e) => setStyleDescriptionB(e.target.value)}
                    placeholder="風格 B 描述..."
                    rows="2"
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:border-green-500/50 focus:outline-none text-white placeholder-zinc-600 resize-none text-sm"
                  />
                </div>
              </div>

              {/* 場景選擇 */}
              <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02]">
                <h2 className="text-base font-semibold mb-3">測試場景</h2>
                <div className="grid grid-cols-3 gap-2 mb-4">
                  {Object.entries(SCENARIO_OPTIONS).map(([key, scenario]) => (
                    <button
                      key={key}
                      onClick={() => toggleScenario(key)}
                      className={`p-2 rounded-lg border transition-all text-left ${
                        selectedScenarios.includes(key)
                          ? 'border-white/40 bg-white/10'
                          : 'border-white/10 bg-transparent hover:bg-white/5'
                      }`}
                    >
                      <div className="text-xs">{scenario.name}</div>
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleABTest}
                  disabled={isABTesting || selectedScenarios.length === 0}
                  className="w-full py-3 border border-white/30 rounded-lg font-semibold hover:bg-white hover:text-black transition-all disabled:opacity-40 text-sm"
                >
                  {isABTesting ? (
                    <span className="flex items-center justify-center">
                      <svg className="animate-spin mr-2 h-4 w-4" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      比較中...
                    </span>
                  ) : (
                    '開始 A/B Test'
                  )}
                </button>
              </div>
            </div>

            {/* 右側：比較結果 */}
            <div className="space-y-5">
              {abTestResult ? (
                <>
                  {/* 總分比較 */}
                  <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02]">
                    <h2 className="text-base font-semibold mb-4">綜合比較</h2>
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div className={`p-4 rounded-lg ${abTestResult.comparison.winner === 'A' ? 'bg-blue-500/20 border border-blue-500/50' : 'bg-white/5'}`}>
                        <div className="text-xs text-zinc-500 mb-1">風格 A</div>
                        <div className="text-3xl font-bold text-blue-400">{abTestResult.style_a_result.evaluation.overall_score.toFixed(1)}</div>
                      </div>
                      <div className="flex flex-col justify-center items-center">
                        <div className="text-xs text-zinc-500 mb-1">勝出者</div>
                        <div className={`text-2xl font-bold ${abTestResult.comparison.winner === 'A' ? 'text-blue-400' : abTestResult.comparison.winner === 'B' ? 'text-green-400' : 'text-zinc-400'}`}>
                          {abTestResult.comparison.winner === '平手' ? '🤝' : abTestResult.comparison.winner}
                        </div>
                        <div className="text-xs text-zinc-600">差距 {Math.abs(abTestResult.comparison.overall_score_diff).toFixed(1)} 分</div>
                      </div>
                      <div className={`p-4 rounded-lg ${abTestResult.comparison.winner === 'B' ? 'bg-green-500/20 border border-green-500/50' : 'bg-white/5'}`}>
                        <div className="text-xs text-zinc-500 mb-1">風格 B</div>
                        <div className="text-3xl font-bold text-green-400">{abTestResult.style_b_result.evaluation.overall_score.toFixed(1)}</div>
                      </div>
                    </div>
                  </div>

                  {/* 指標比較圖表 */}
                  <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02]">
                    <h2 className="text-base font-semibold mb-4">指標比較</h2>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={getABComparisonData()} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                          <XAxis type="number" domain={[0, 10]} tick={{ fill: '#888', fontSize: 10 }} />
                          <YAxis type="category" dataKey="name" tick={{ fill: '#888', fontSize: 10 }} width={80} />
                          <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
                          <Legend />
                          <Bar dataKey="A 風格" fill="#3b82f6" />
                          <Bar dataKey="B 風格" fill="#22c55e" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* 商業指標比較 */}
                  <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02]">
                    <h2 className="text-base font-semibold mb-4">商業指標比較</h2>
                    <div className="grid grid-cols-3 gap-3">
                      {Object.entries(abTestResult.comparison.business_comparison).map(([key, data]) => (
                        <div key={key} className="p-3 bg-white/5 rounded-lg">
                          <div className="text-[10px] text-zinc-500 mb-2">{key === 'customer_satisfaction' ? '客戶滿意度' : key === 'first_contact_resolution' ? '首次解決率' : '品牌一致性'}</div>
                          <div className="flex justify-between text-sm">
                            <span className={data.winner === 'A' ? 'text-blue-400 font-bold' : 'text-zinc-400'}>A: {data.A.toFixed(1)}%</span>
                            <span className={data.winner === 'B' ? 'text-green-400 font-bold' : 'text-zinc-400'}>B: {data.B.toFixed(1)}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="border border-white/10 rounded-lg p-8 bg-white/[0.02] text-center h-full flex flex-col items-center justify-center min-h-[500px]">
                  <div className="w-16 h-16 mx-auto mb-4 border border-white/20 rounded-full flex items-center justify-center">
                    <span className="text-2xl">⚖️</span>
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-2">A/B Test 結果將顯示在此</h3>
                  <p className="text-zinc-500 text-sm max-w-sm mx-auto">
                    選擇兩個不同的客服風格進行比較，了解哪種風格在特定場景下表現更佳
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 即時對話標籤內容 */}
        {activeTab === 'chat' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* 左側：風格設定 */}
            <div className="space-y-6">
              {/* 快速選擇模板 */}
              <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02]">
                <h2 className="text-base font-semibold mb-3">選擇 AI 客服風格</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                  {Object.entries(STYLE_TEMPLATES).map(([key, template]) => (
                    <button
                      key={key}
                      onClick={() => applyTemplate(key)}
                      className={`p-2.5 rounded-lg border transition-all text-center ${
                        styleName === template.style_name
                          ? 'border-white/40 bg-white/10'
                          : 'border-white/10 bg-transparent hover:bg-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="text-[10px] font-mono text-zinc-500">{template.code}</div>
                      <div className="text-xs text-zinc-300">{template.name}</div>
                    </button>
                  ))}
                </div>
                <div className="space-y-3">
                  <input
                    type="text"
                    value={styleName}
                    onChange={(e) => setStyleName(e.target.value)}
                    placeholder="客服風格名稱"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg focus:border-white/40 focus:outline-none text-white placeholder-zinc-600 text-sm"
                  />
                  <textarea
                    value={styleDescription}
                    onChange={(e) => setStyleDescription(e.target.value)}
                    placeholder="描述您希望的客服風格特點..."
                    rows="3"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg focus:border-white/40 focus:outline-none text-white placeholder-zinc-600 resize-none text-sm"
                  />
                </div>
              </div>

              {/* 目前風格預覽 */}
              <div className="border border-white/10 rounded-lg p-5 bg-white/[0.02]">
                <h2 className="text-base font-semibold mb-3">目前對話風格</h2>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-zinc-500">風格名稱：</span>
                    <span className="text-white">{styleName || '（未設定）'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">風格描述：</span>
                    <span className="text-zinc-300 text-xs">{styleDescription ? (styleDescription.length > 100 ? styleDescription.slice(0, 100) + '...' : styleDescription) : '（未設定）'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">產業：</span>
                    <span className="text-white">{industry}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 右側：對話區域 */}
            <div className="border border-white/10 rounded-lg bg-white/[0.02] flex flex-col h-[600px]">
              <div className="p-4 border-b border-white/10 flex justify-between items-center">
                <h2 className="text-base font-semibold">💬 與 AI 客服對話</h2>
                <button
                  onClick={clearChatHistory}
                  className="text-xs text-zinc-500 hover:text-red-400 transition-colors"
                >
                  清除對話
                </button>
              </div>

              {/* 對話內容 */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {chatHistory.length === 0 ? (
                  <div className="text-center text-zinc-500 py-12">
                    <div className="text-4xl mb-3">👋</div>
                    <p>開始與 AI 客服對話吧！</p>
                    <p className="text-xs mt-1">請先在左側設定客服風格</p>
                  </div>
                ) : (
                  chatHistory.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-lg p-3 ${
                        msg.role === 'user'
                          ? 'bg-blue-500/20 border border-blue-500/30 rounded-br-none'
                          : 'bg-white/10 border border-white/20 rounded-bl-none'
                      }`}>
                        <div className="text-[10px] text-zinc-500 mb-1">
                          {msg.role === 'user' ? '您' : 'AI 客服'}
                        </div>
                        <p className="text-sm text-zinc-200">{msg.content}</p>
                      </div>
                    </div>
                  ))
                )}
                {isChatting && (
                  <div className="flex justify-start">
                    <div className="bg-white/10 border border-white/20 rounded-lg rounded-bl-none p-3">
                      <div className="text-[10px] text-zinc-500 mb-1">AI 客服</div>
                      <div className="flex items-center space-x-1">
                        <span className="w-2 h-2 bg-white/60 rounded-full animate-bounce"></span>
                        <span className="w-2 h-2 bg-white/60 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></span>
                        <span className="w-2 h-2 bg-white/60 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 輸入區域 */}
              <div className="p-4 border-t border-white/10">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                    placeholder="輸入您的訊息..."
                    className="flex-1 px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg focus:border-white/40 focus:outline-none text-white placeholder-zinc-600 text-sm"
                    disabled={isChatting}
                  />
                  <button
                    onClick={handleSendMessage}
                    disabled={isChatting || !chatMessage.trim()}
                    className="px-4 py-2.5 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-all disabled:opacity-40 disabled:hover:bg-white"
                  >
                    發送
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 mt-12 py-6">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <p className="text-zinc-600 text-sm font-mono">
            AI SERVICE STYLE SIMULATOR v2.0
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
