
import { GoogleGenAI, Type } from "@google/genai";
import { GDDPoint, Competitor, PrototypeScreen } from "../types";

// 使用辅助函数安全获取 API Key
const getApiKey = (): string => {
  try {
    return process.env.API_KEY || '';
  } catch (e) {
    return '';
  }
};

// 封装 AI 实例获取
const getAIInstance = () => new GoogleGenAI({ apiKey: getApiKey() });

export const analyzeGDD = async (text: string): Promise<GDDPoint[]> => {
  const ai = getAIInstance();
  // 使用 gemini-3-pro-preview 应对复杂推理任务，提升 JSON 返回的稳定性
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `你是一个资深游戏交互设计师，请深度分析以下游戏策划文档(GDD)片段：
    
    1. 提取出所有核心的UI/UX功能模块（不少于3个）。
    2. 针对每个功能模块，基于交互可用性、开发落地难度、用户认知负荷三个维度，识别出具体的风险点。
    3. 请务必使用中文返回，并确保输出符合严格的 JSON 格式。

    待分析文本：
    ${text}`,
    config: {
      responseMimeType: "application/json",
      // 设置较高的 Token 限制，防止大型 JSON 被截断导致解析错误
      maxOutputTokens: 4096,
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING, description: "功能模块标题" },
            description: { type: Type.STRING, description: "功能的详细描述" },
            potentialIssues: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  issue: { type: Type.STRING, description: "识别出的风险点或交互问题" },
                  riskLevel: { type: Type.STRING, description: "风险等级: Low, Medium, High" }
                },
                required: ["id", "issue", "riskLevel"]
              }
            }
          },
          required: ["id", "title", "description", "potentialIssues"]
        }
      }
    }
  });

  try {
    const responseText = response.text || '[]';
    // 移除可能存在的 Markdown 代码块标记（防御性处理）
    const jsonStr = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(jsonStr);
  } catch (e) {
    console.error("Failed to parse GDD analysis response:", e);
    // 如果解析失败，尝试返回一个更基础的结构或抛出更清晰的错误
    throw new Error("AI 返回数据格式异常，请尝试精简文档内容后重试。");
  }
};

export const getOptimizationSuggestion = async (issue: string): Promise<string> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `你是一个资深游戏交互设计师。针对以下具体的交互风险点: "${issue}"，请给出一个具有实操性的优化设计方案。
    要求：侧重于减少用户点击路径、优化信息密度、提升视觉反馈。请使用中文，150字以内。`,
  });
  return response.text || "暂无建议。";
};

export const listCompetitors = async (gddSummary: string): Promise<Competitor[]> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `根据本项目的核心功能点: "${gddSummary}"，检索并推荐3个具有代表性的头部竞品游戏。
    包括名称、游戏类型、以及它们在UI/UX方面的标杆级设计特色。请使用中文。`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            genre: { type: Type.STRING },
            keyFeatures: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["name", "genre", "keyFeatures"]
        }
      }
    }
  });
  try {
    return JSON.parse(response.text || '[]');
  } catch (e) {
    return [];
  }
};

export const analyzeCompetitorFeature = async (competitorName: string, features: string[]): Promise<string> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `请对游戏 "${competitorName}" 的以下核心交互进行深度拆解分析：${features.join(', ')}。
    
    请严格按照以下五个维度进行对比分析，并输出结构化的 Markdown 报告（优先使用表格）：
    1. **交互路径**：详细的操作流是怎样的？
    2. **布局模式**：导航结构、信息分区、视觉重心。
    3. **亮点提取**：动效细节、体验直觉设计、情感化反馈。
    4. **缺点/痛点**：操作冗余、学习曲线、视觉干扰。
    5. **借鉴建议**：我们项目该如何规避其缺点并实现设计跨越。
    
    请使用中文回复。`,
  });
  return response.text || "详细分析数据获取失败。";
};

export const generatePrototype = async (gddPoints: GDDPoint[]): Promise<PrototypeScreen[]> => {
  const ai = getAIInstance();
  const summary = gddPoints.map(p => p.title).join(', ');
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `基于这些策划功能模块: ${summary}，设计2个核心界面的交互原型布局方案。
    返回包含组件相对坐标和尺寸的JSON。元素名称请使用中文。`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING, description: "界面名称" },
            elements: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  label: { type: Type.STRING },
                  position: {
                    type: Type.OBJECT,
                    properties: {
                      x: { type: Type.NUMBER },
                      y: { type: Type.NUMBER },
                      w: { type: Type.NUMBER },
                      h: { type: Type.NUMBER }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  });
  try {
    return JSON.parse(response.text || '[]');
  } catch (e) {
    return [];
  }
};

export const assessUsability = async (imageBase64: string): Promise<string> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { inlineData: { mimeType: 'image/png', data: imageBase64 } },
        { text: "作为UI/UX专家，请审计这张游戏界面的可用性问题。请列出：视觉噪声、交互层级混乱、文案引导不清、操作区域大小问题，并给出改进建议。" }
      ]
    }
  });
  return response.text || "可用性评估任务超时或失败。";
};

export const generateStyleReference = async (theme: string): Promise<string> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [{ text: `A professional game UI/UX style guide board for a ${theme} game. Clean layout, typography system, state transitions (normal, hover, active), high contrast, cinematic lighting, 8k resolution, flat or skeuomorphic elements as requested.` }]
    },
    config: {
        imageConfig: {
            aspectRatio: "16:9",
            imageSize: "1K"
        }
    }
  });

  for (const part of response.candidates[0].content.parts) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return '';
};
