// 第二引擎：Gemini v1 Interactions API 多模態視覺大師診斷（支援無金鑰時自動切換本機專家診斷兜底）

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    scene_summary: { type: 'string', description: '一句話精準點出眼前場景、主體與環境氛圍（繁體中文）' },
    lighting_cause_effect: { type: 'string', description: '光線明暗前因後果診斷：哪裡過亮或背光→該怎麼轉向或補光→能拍出什麼質感（繁體中文）' },
    camera_position_cmd: { type: 'string', description: '給掌鏡者的具體機位高度、距離與俯仰角度行動口令（繁體中文）' },
    pose_steps: {
      type: 'array',
      items: { type: 'string' },
      description: '3 條簡單好懂的模特兒擺姿或靜物擺設步驟（繁體中文）'
    },
    target_pitch_deg: { type: 'number', description: '建議手機俯仰角度（-40 到 +20 度，微蹲仰拍為正值，俯拍為負值）' },
    anchor_x: { type: 'number', description: '主體在畫面中的最佳水平黃金座標（0.2 到 0.8）' },
    anchor_y: { type: 'number', description: '主體在畫面中的最佳垂直黃金座標（0.2 到 0.8）' },
    rec_zoom: { type: 'number', description: '建議焦段倍率（0.5, 1, 1.5, 2, 3）' },
    rec_ev: { type: 'number', description: '建議曝光補償 EV（-2.0 到 2.0）' },
    rec_iso: { type: 'integer', description: '建議感光度 ISO（50 到 3200）' },
    rec_shutter: { type: 'string', description: '建議快門速度字串，如 1/250 或 1/60' },
    rec_wb_kelvin: { type: 'integer', description: '建議白平衡色溫（3200 到 6800）' },
    rec_filter_id: {
      type: 'string',
      enum: ['clean_portrait', 'fuji_air', 'warm_gold', 'ccd_retro', 'cinema_teal', 'leica_bw']
    }
  },
  required: [
    'scene_summary',
    'lighting_cause_effect',
    'camera_position_cmd',
    'pose_steps',
    'target_pitch_deg',
    'anchor_x',
    'anchor_y',
    'rec_zoom',
    'rec_ev',
    'rec_iso',
    'rec_shutter',
    'rec_wb_kelvin',
    'rec_filter_id'
  ]
};

export async function runAiMasterDiagnosis({ canvas, localTelemetry, currentScheme, apiKey, modelName }) {
  const cleanKey = (apiKey || '').trim();
  const chosenModel = modelName || 'gemini-helium';

  // 若未填寫雲端 API 金鑰，使用零額度本機攝影專家推理引擎即時產出診斷
  if (!cleanKey) {
    return buildOfflineExpertReport(localTelemetry, currentScheme, '本機零額度專家引擎（可在右上 ⚙️ 填入 Gemini API 金鑰啟用雲端深度視覺辨識）');
  }

  // 壓縮擷取當前取景畫面為輕量 JPEG Base64（節省詞元額度並加速回應 < 2 秒）
  const snapCanvas = document.createElement('canvas');
  const maxSide = 640;
  const scale = Math.min(1, maxSide / Math.max(canvas.width, canvas.height));
  snapCanvas.width = Math.max(160, Math.round(canvas.width * scale));
  snapCanvas.height = Math.max(160, Math.round(canvas.height * scale));
  snapCanvas.getContext('2d').drawImage(canvas, 0, 0, snapCanvas.width, snapCanvas.height);
  const dataUrl = snapCanvas.toDataURL('image/jpeg', 0.82);
  const base64Jpeg = dataUrl.split(',')[1];

  const promptText = [
    '你是一位世界級人像、光影與街拍商業攝影大師。請根據這張手機即時取景畫面，給出最直白好懂、照著做就能拍出大師作品的臺灣繁體中文指導。',
    `目前本機測光數據：光線判定=${localTelemetry.lightDirection}，平均亮度=${localTelemetry.avgLuma.toFixed(0)}/255，高光過曝占比=${localTelemetry.overPct.toFixed(1)}%，暗部占比=${localTelemetry.underPct.toFixed(1)}%，目前構圖模式=${currentScheme.name}。`,
    '請嚴格依照 JSON Schema 回傳機位高度口令、光線前因後果調整建議、3 步具體擺姿口令，以及精確的焦段、EV、ISO、快門、色溫與推薦色調。'
  ].join('\n');

  const payload = {
    model: chosenModel,
    store: false,
    input: [
      { type: 'text', text: promptText },
      { type: 'image', data: base64Jpeg, mime_type: 'image/jpeg' }
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: RESPONSE_SCHEMA
    }
  };

  const endpoints = [
    'https://generativelanguage.googleapis.com/v1/interactions',
    'https://generativelanguage.googleapis.com/v1beta/interactions'
  ];

  let lastErr = null;
  for (const url of endpoints) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey
        },
        body: JSON.stringify(payload)
      });

      if (resp.status === 429) {
        throw new Error('QUOTA_EXCEEDED: Gemini 額度已滿或速率受限（429），建議切換至 Gemini Pro 帳號、改選 gemini-3.5-flash-lite，或直接使用本機零額度引擎。');
      }

      if (!resp.ok) {
        const errBody = await resp.text();
        lastErr = new Error(`API HTTP ${resp.status}: ${errBody.slice(0, 180)}`);
        continue;
      }

      const json = await resp.json();
      const rawText = extractInteractionText(json);
      const parsed = JSON.parse(rawText);
      return {
        sourceLabel: `雲端視覺大師（${chosenModel}）`,
        ...parsed
      };
    } catch (err) {
      lastErr = err;
      if (String(err.message).includes('QUOTA_EXCEEDED')) break;
    }
  }

  // 若網路離線或額度受限，優雅退回本機專家診斷並清楚提示原因
  const fallback = buildOfflineExpertReport(
    localTelemetry,
    currentScheme,
    `已自動切換本機專家兜底（原因：${lastErr ? lastErr.message : '連線逾時'}）`
  );
  return fallback;
}

function extractInteractionText(apiJson) {
  if (typeof apiJson.output_text === 'string' && apiJson.output_text.trim()) {
    return apiJson.output_text.trim();
  }
  if (Array.isArray(apiJson.steps)) {
    const chunks = [];
    for (const step of apiJson.steps) {
      if (step.type === 'model_output' && Array.isArray(step.content)) {
        for (const part of step.content) {
          if (part.type === 'text' && part.text) chunks.push(part.text);
        }
      }
    }
    if (chunks.length) return chunks.join('').trim();
  }
  if (Array.isArray(apiJson.outputs)) {
    for (const out of apiJson.outputs) {
      if (out.text) return out.text.trim();
    }
  }
  throw new Error('無法解析視覺模型回傳的結構化 JSON 內容');
}

function buildOfflineExpertReport(telemetry, scheme, sourceLabel) {
  const rec = telemetry.recommendations;
  const isBacklit = telemetry.backlightRatio > 1.38;
  const isLowLight = telemetry.avgLuma < 62;

  let lightingCauseEffect = `目前現場為「${telemetry.lightDirection}」（高光占比 ${telemetry.overPct.toFixed(1)}%）。`;
  if (isBacklit) {
    lightingCauseEffect += '前因是背景亮度明顯高於主體，直接拍容易臉黑背景死白；對策是點擊畫面中的人物臉部鎖定點測光，並將曝光微調至 ' +
      `${rec.ev >= 0 ? '+' : ''}${rec.ev.toFixed(1)} EV；後果能同時保住髮絲金邊輪廓與乾淨透亮的膚色。`;
  } else if (isLowLight) {
    lightingCauseEffect += `前因是環境照度偏低（亮度 ${telemetry.avgLuma.toFixed(0)}）；對策是拉高感光度至 ISO ${rec.iso}、快門守住 ${rec.shutter} 秒並找霓虹或窗光側向補亮臉部；後果能大幅減少手震模糊並拍出深邃電影夜色。`;
  } else {
    lightingCauseEffect += `前因是光影層次充足；對策是微壓曝光至 ${rec.ev >= 0 ? '+' : ''}${rec.ev.toFixed(1)} EV、鎖定 ISO ${rec.iso} 與色溫 ${rec.wb}K；後果能讓亮部不死白、暗部有空氣感，直出即具雜誌封面立體度。`;
  }

  const cameraPositionCmd = scheme.id === 'food_45deg'
    ? `切換至 ${rec.zoom}x 焦段退後半步，手機往前傾俯拍約 32°，避開頭頂燈具正下方的手機陰影。`
    : `切換至 ${rec.zoom}x 光學人像焦段壓縮雜亂背景，手機降至胸腹高度並微仰 +${scheme.targetPitch}°，水平保持 0.0°。`;

  const poseSteps = scheme.id === 'food_45deg'
    ? [
        '將最具高度與色澤的主菜放在畫面中央偏左下的主圓環',
        '把咖啡杯或玻璃杯放在右上對角線位置拉出前後景深',
        '轉動餐盤讓最誘人的切面朝向窗邊或側光源，拍出食材油亮反光'
      ]
    : [
        '請被攝者身體微側 30°～45° 輕靠欄杆或牆面，切忌雙肩死板正對鏡頭',
        '雙手自然交疊於腰前或輕撥耳後髮絲，讓肩膀線條自然放鬆下沉',
        '下巴微收、眼神看向受光側斜前方 15°，瞬間點亮清澈眼神光'
      ];

  return {
    sourceLabel,
    scene_summary: `${scheme.name} · ${telemetry.lightDirection}實時構圖診斷`,
    lighting_cause_effect: lightingCauseEffect,
    camera_position_cmd: cameraPositionCmd,
    pose_steps: poseSteps,
    target_pitch_deg: scheme.targetPitch,
    anchor_x: scheme.anchor.x,
    anchor_y: scheme.anchor.y,
    rec_zoom: rec.zoom,
    rec_ev: rec.ev,
    rec_iso: rec.iso,
    rec_shutter: rec.shutter,
    rec_wb_kelvin: rec.wb,
    rec_filter_id: rec.filter
  };
}
