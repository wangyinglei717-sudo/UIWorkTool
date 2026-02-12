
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

// 封装 AI 实例获取，确保每次调用都能拿到最新的配置
const getAIInstance = () => new GoogleGenAI({ apiKey: getApiKey() });

export const analyzeGDD = async (text: string): Promise<GDDPoint[]> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `分析以下游戏策划文档(GDD)片段。
    1. 识别关键的UI/UX功能点。
    2. 针对每个功能点，识别潜在的交互设计或落地实现问题（风险）。
    请务必使用中文返回。
    
    Format the output as a JSON array of GDDPoint objects.
    GDD snippet: ${text}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING, description: "功能点名称" },
            description: { type: Type.STRING, description: "功能简述" },
            potentialIssues: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  issue: { type: Type.STRING, description: "问题描述" },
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
    return JSON.parse(response.text || '[]');
  } catch (e) {
    console.error("Failed to parse GDD analysis response", e);
    return [];
  }
};

export const getOptimizationSuggestion = async (issue: string): Promise<string> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `针对以下游戏UI/UX交互问题: "${issue}"，提供一个简洁的交互设计优化建议。侧重于可用性、清晰度和开发可行性。请使用中文回复。`,
  });
  return response.text || "暂无建议。";
};

export const listCompetitors = async (gddSummary: string): Promise<Competitor[]> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `根据这些游戏功能: "${gddSummary}"，列出3-4个相关的头部竞品游戏。
    包括它们的名称、类型和核心UI特色。请使用中文返回。
    
    Format as JSON array of Competitor objects.`,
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
  return JSON.parse(response.text || '[]');
};

export const analyzeCompetitorFeature = async (competitorName: string, features: string[]): Promise<string> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `对游戏 "${competitorName}" 进行详细的UI/UX分析，特别关注这些功能: ${features.join(', ')}。
    分析其布局模式、交互范式以及其优缺点。请使用中文返回。`,
  });
  return response.text || "无法获取分析数据。";
};

export const generatePrototype = async (gddPoints: GDDPoint[]): Promise<PrototypeScreen[]> => {
  const ai = getAIInstance();
  const summary = gddPoints.map(p => p.title).join(', ');
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `为包含以下功能的项目创建低保真交互原型布局方案: ${summary}。
    返回一个包含2个关键界面的JSON数组（例如：主大厅、关卡内界面）。
    每个界面包含具有相对坐标(0-100)和尺寸的元素。请将元素名称（label）设为中文。`,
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
  return JSON.parse(response.text || '[]');
};

export const assessUsability = async (imageBase64: string): Promise<string> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { inlineData: { mimeType: 'image/png', data: imageBase64 } },
        { text: "评估这张游戏UI截图的可用性问题。关注点：信息层级、对比度、按钮尺寸、可读性和一致性。请提供一份中文的问题清单及对应的优化建议。" }
      ]
    }
  });
  return response.text || "评估失败。";
};

export const generateStyleReference = async (theme: string): Promise<string> => {
  const ai = getAIInstance();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [{ text: `A high-quality 4K game UI moodboard and visual style reference for a ${theme} themed game. Consistent aesthetic, sleek typography, futuristic buttons, and motion blur effects.` }]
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
