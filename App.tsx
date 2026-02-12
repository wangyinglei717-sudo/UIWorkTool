
import React, { useState, useRef } from 'react';
import { 
  Layout, 
  FileText, 
  Target, 
  Layers, 
  CheckCircle, 
  Palette, 
  Plus, 
  Send, 
  Loader2, 
  ChevronRight,
  AlertCircle,
  Download,
  Upload,
  FileUp,
  FileSearch,
  Image as ImageIcon
} from 'lucide-react';
import { WorkflowStage, GDDPoint, GDDProblem, Competitor, PrototypeScreen } from './types';
import * as gemini from './services/geminiService';
import mammoth from 'mammoth';

const App: React.FC = () => {
  const [currentStage, setCurrentStage] = useState<WorkflowStage>(WorkflowStage.GDD_ANALYSIS);
  const [gddText, setGddText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [gddPoints, setGddPoints] = useState<GDDPoint[]>([]);
  
  // Competitive Analysis States
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [isListingCompetitors, setIsListingCompetitors] = useState(false);
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'ai'; text: string }[]>([]);
  const [chatInput, setChatInput] = useState('');

  // Prototyping States
  const [prototypes, setPrototypes] = useState<PrototypeScreen[]>([]);
  const [isGeneratingPrototype, setIsGeneratingPrototype] = useState(false);

  // Usability States
  const [usabilityImage, setUsabilityImage] = useState<string | null>(null);
  const [usabilityReport, setUsabilityReport] = useState<string>('');
  const [isAssessing, setIsAssessing] = useState(false);

  // Style Reference States
  const [styleTheme, setStyleTheme] = useState('赛博朋克风格，霓虹点缀的二次元RPG');
  const [styleImage, setStyleImage] = useState<string | null>(null);
  const [isGeneratingStyle, setIsGeneratingStyle] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const gddFileInputRef = useRef<HTMLInputElement>(null);

  // Handlers
  const handleAnalyzeGDD = async () => {
    if (!gddText.trim()) return;
    setIsAnalyzing(true);
    
    // 预处理：清理文本，移除可能导致 API 错误的不可见字符，并限制长度以防超出负载
    const cleanedText = gddText
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, "")
      .slice(0, 40000); // 截断过长文档以防 Vercel/API 负载超时或大小限制

    try {
      const results = await gemini.analyzeGDD(cleanedText);
      if (results && results.length > 0) {
        setGddPoints(results);
      } else {
        alert("未能从文档中解析出明确的功能点，请尝试提供更具体的策划描述。");
      }
    } catch (error) {
      console.error("Gemini Analysis Error:", error);
      alert("分析过程中出现错误。可能是由于文档内容过多或网络不稳定。建议缩减内容长度后再试。");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGDDFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 处理 Word .docx 文件
    if (file.name.toLowerCase().endsWith('.docx')) {
      try {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        // 清理 mammoth 提取文本中可能存在的异常空白字符
        const extractedText = result.value.trim();
        if (!extractedText) {
          alert("未能从该 Word 文档中提取到文字内容。");
          return;
        }
        setGddText(extractedText);
      } catch (err) {
        console.error("Word 文件解析失败:", err);
        alert("Word (.docx) 文件解析失败。请确保文件未加密，或尝试将其内容复制粘贴到文本框。");
      }
    } 
    // 处理旧版 .doc 文件
    else if (file.name.toLowerCase().endsWith('.doc')) {
      alert("暂不支持旧版 .doc 格式，请将其另存为 .docx 格式后再行导入。");
    }
    // 处理纯文本文件 (.txt, .md)
    else {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = (event.target?.result as string).trim();
        setGddText(text);
      };
      reader.readAsText(file);
    }
    
    // 重置 input
    if (gddFileInputRef.current) gddFileInputRef.current.value = '';
  };

  const handleGetSuggestion = async (pointId: string, problemId: string) => {
    setGddPoints(prev => prev.map(p => {
      if (p.id === pointId) {
        return {
          ...p,
          potentialIssues: p.potentialIssues.map(pi => 
            pi.id === problemId ? { ...pi, isGeneratingSuggestion: true } : pi
          )
        };
      }
      return p;
    }));

    const problem = gddPoints.find(p => p.id === pointId)?.potentialIssues.find(pi => pi.id === problemId);
    if (!problem) return;

    try {
      const suggestion = await gemini.getOptimizationSuggestion(problem.issue);
      setGddPoints(prev => prev.map(p => {
        if (p.id === pointId) {
          return {
            ...p,
            potentialIssues: p.potentialIssues.map(pi => 
              pi.id === problemId ? { ...pi, suggestion, isGeneratingSuggestion: false } : pi
            )
          };
        }
        return p;
      }));
    } catch (e) {
      setGddPoints(prev => prev.map(p => {
        if (p.id === pointId) {
          return {
            ...p,
            potentialIssues: p.potentialIssues.map(pi => 
              pi.id === problemId ? { ...pi, isGeneratingSuggestion: false } : pi
            )
          };
        }
        return p;
      }));
    }
  };

  const handleStartCompetitiveAnalysis = async () => {
    setCurrentStage(WorkflowStage.COMPETITIVE_ANALYSIS);
    if (competitors.length > 0) return;
    setIsListingCompetitors(true);
    const summary = gddPoints.map(p => `${p.title}: ${p.description}`).join('; ');
    const results = await gemini.listCompetitors(summary);
    setCompetitors(results);
    setIsListingCompetitors(false);
  };

  const handleDetailedCompetitorAnalysis = async (name: string) => {
    setCompetitors(prev => prev.map(c => c.name === name ? { ...c, isAnalyzing: true } : c));
    const comp = competitors.find(c => c.name === name);
    if (!comp) return;
    const analysis = await gemini.analyzeCompetitorFeature(name, comp.keyFeatures);
    setCompetitors(prev => prev.map(c => c.name === name ? { ...c, detailedAnalysis: analysis, isAnalyzing: false } : c));
  };

  const handleGeneratePrototype = async () => {
    setIsGeneratingPrototype(true);
    const results = await gemini.generatePrototype(gddPoints);
    setPrototypes(results);
    setIsGeneratingPrototype(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setUsabilityImage(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAssessUsability = async () => {
    if (!usabilityImage) return;
    setIsAssessing(true);
    const report = await gemini.assessUsability(usabilityImage.split(',')[1]);
    setUsabilityReport(report);
    setIsAssessing(false);
  };

  const handleGenerateStyle = async () => {
    setIsGeneratingStyle(true);
    const img = await gemini.generateStyleReference(styleTheme);
    setStyleImage(img);
    setIsGeneratingStyle(false);
  };

  const stageLabels: Record<WorkflowStage, string> = {
    [WorkflowStage.GDD_ANALYSIS]: '策划文档分析',
    [WorkflowStage.COMPETITIVE_ANALYSIS]: '竞品分析',
    [WorkflowStage.INTERACTION_PROTOTYPE]: '交互原型方案',
    [WorkflowStage.USABILITY_ASSESSMENT]: '可用性评估',
    [WorkflowStage.STYLE_REFERENCE]: '视觉动效参考'
  };

  const SidebarItem: React.FC<{ stage: WorkflowStage; icon: any; label: string }> = ({ stage, icon: Icon, label }) => (
    <button 
      onClick={() => setCurrentStage(stage)}
      className={`flex items-center space-x-3 w-full px-4 py-3 rounded-xl transition-all ${
        currentStage === stage ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/40' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
      }`}
    >
      <Icon size={20} />
      <span className="font-medium">{label}</span>
    </button>
  );

  return (
    <div className="flex h-screen bg-slate-950 text-slate-200 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-72 bg-slate-900 border-r border-slate-800 p-6 flex flex-col">
        <div className="flex items-center space-x-3 mb-10 px-2">
          <div className="bg-indigo-600 p-2 rounded-lg">
            <Layout className="text-white" size={24} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">GameUI Pro</h1>
        </div>

        <nav className="flex-1 space-y-2">
          <SidebarItem stage={WorkflowStage.GDD_ANALYSIS} icon={FileText} label={stageLabels[WorkflowStage.GDD_ANALYSIS]} />
          <SidebarItem stage={WorkflowStage.COMPETITIVE_ANALYSIS} icon={Target} label={stageLabels[WorkflowStage.COMPETITIVE_ANALYSIS]} />
          <SidebarItem stage={WorkflowStage.INTERACTION_PROTOTYPE} icon={Layers} label={stageLabels[WorkflowStage.INTERACTION_PROTOTYPE]} />
          <SidebarItem stage={WorkflowStage.USABILITY_ASSESSMENT} icon={CheckCircle} label={stageLabels[WorkflowStage.USABILITY_ASSESSMENT]} />
          <SidebarItem stage={WorkflowStage.STYLE_REFERENCE} icon={Palette} label={stageLabels[WorkflowStage.STYLE_REFERENCE]} />
        </nav>

        <div className="mt-auto pt-6 border-t border-slate-800">
          <div className="bg-slate-800/50 rounded-xl p-4">
            <p className="text-xs text-slate-500 mb-1">当前项目</p>
            <p className="text-sm font-semibold text-slate-300">未命名项目</p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto relative">
        <header className="sticky top-0 z-20 bg-slate-950/80 backdrop-blur-md border-b border-slate-800 px-8 py-4 flex justify-between items-center">
          <h2 className="text-lg font-semibold text-white">
            {stageLabels[currentStage]}
          </h2>
          <div className="flex space-x-3">
            <button className="text-xs px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700">导出报告</button>
            <button className="text-xs px-3 py-1.5 rounded-full bg-indigo-600 text-white hover:bg-indigo-500">保存进度</button>
          </div>
        </header>

        <div className="p-8 max-w-6xl mx-auto">
          {/* STAGE 1: GDD ANALYSIS */}
          {currentStage === WorkflowStage.GDD_ANALYSIS && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <section className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
                <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                  <h3 className="font-semibold text-lg flex items-center gap-2">
                    <FileText size={20} className="text-indigo-400" />
                    需求文档导入与分析
                  </h3>
                  <div className="flex gap-4">
                    <input 
                      type="file" 
                      ref={gddFileInputRef} 
                      onChange={handleGDDFileUpload} 
                      className="hidden" 
                      accept=".txt,.md,.doc,.docx"
                    />
                    <button 
                      onClick={() => gddFileInputRef.current?.click()}
                      className="text-sm text-indigo-400 flex items-center gap-1.5 hover:text-indigo-300 transition-colors"
                    >
                      <Upload size={16} /> 导入 Word/文本
                    </button>
                    <button 
                      onClick={() => { setGddText(''); setGddPoints([]); }} 
                      className="text-sm text-slate-500 hover:text-slate-300 transition-colors"
                    >
                      清空文本
                    </button>
                  </div>
                </div>
                <div className="p-6">
                  <textarea 
                    value={gddText}
                    onChange={(e) => setGddText(e.target.value)}
                    placeholder="在此处粘贴您的游戏策划文档、交互需求或直接点击上方“导入 Word/文本”..."
                    className="w-full h-64 bg-slate-950 border border-slate-800 rounded-xl p-6 text-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all resize-none mono text-sm leading-relaxed"
                  />
                  <div className="mt-6 flex justify-between items-center">
                    <p className="text-xs text-slate-500 italic">
                      支持 .docx, .txt, .md。建议上传清晰的功能描述。
                    </p>
                    <button 
                      onClick={handleAnalyzeGDD}
                      disabled={isAnalyzing || !gddText.trim()}
                      className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-3 transition-all shadow-xl shadow-indigo-900/40"
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="animate-spin" size={20} />
                          <span>正在解析核心交互点...</span>
                        </>
                      ) : (
                        <>
                          <Send size={20} />
                          <span>开始文档分析</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </section>

              {gddPoints.length > 0 && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between px-2">
                    <h4 className="text-slate-400 font-bold uppercase tracking-widest text-xs">分析报告：已识别 {gddPoints.length} 个功能模块</h4>
                  </div>
                  {gddPoints.map((point) => (
                    <div key={point.id} className="bg-slate-900 rounded-2xl border border-slate-800 p-6 hover:border-indigo-500/50 transition-all shadow-lg">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex-1">
                          <h5 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                            <span className="w-1.5 h-6 bg-indigo-500 rounded-full"></span>
                            {point.title}
                          </h5>
                          <p className="text-slate-400 text-sm leading-relaxed bg-slate-950/50 p-3 rounded-lg border border-slate-800/50">{point.description}</p>
                        </div>
                      </div>
                      
                      <div className="space-y-4 mt-6">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">交互及落地风险点评估</p>
                        {point.potentialIssues.map((issue) => (
                          <div key={issue.id} className="bg-slate-950 border border-slate-800/80 rounded-xl p-5 group">
                            <div className="flex justify-between items-center gap-4">
                              <div className="flex items-center gap-3 flex-1">
                                <div className={`p-1.5 rounded-lg ${
                                  issue.riskLevel === 'High' ? 'bg-red-500/10 text-red-500' : (issue.riskLevel === 'Medium' ? 'bg-amber-500/10 text-amber-500' : 'bg-green-500/10 text-green-500')
                                }`}>
                                  <AlertCircle size={18} />
                                </div>
                                <span className="text-sm font-medium text-slate-200">{issue.issue}</span>
                              </div>
                              <div className="flex items-center gap-4">
                                <span className={`text-[10px] px-2.5 py-1 rounded-full border font-bold ${
                                  issue.riskLevel === 'High' ? 'bg-red-500/10 border-red-500/30 text-red-400' : (issue.riskLevel === 'Medium' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-green-500/10 border-green-500/30 text-green-400')
                                }`}>
                                  {issue.riskLevel === 'High' ? '高风险' : (issue.riskLevel === 'Medium' ? '中风险' : '低风险')}
                                </span>
                                <button 
                                  onClick={() => handleGetSuggestion(point.id, issue.id)}
                                  disabled={issue.isGeneratingSuggestion}
                                  className="text-xs bg-indigo-600/10 text-indigo-400 px-4 py-2 rounded-xl border border-indigo-600/30 hover:bg-indigo-600 hover:text-white transition-all disabled:opacity-50 font-bold"
                                >
                                  {issue.isGeneratingSuggestion ? 'AI 正在诊断...' : '优化建议'}
                                </button>
                              </div>
                            </div>
                            {issue.suggestion && (
                              <div className="mt-4 pt-4 border-t border-slate-800/50 text-sm text-slate-400 leading-relaxed bg-indigo-500/[0.03] p-4 rounded-xl border border-indigo-500/10 animate-in fade-in zoom-in-95 duration-300">
                                <div className="flex items-center gap-2 font-bold text-indigo-300 mb-2">
                                  <CheckCircle size={14} />
                                  AI 交互设计方案：
                                </div>
                                {issue.suggestion}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  <div className="flex justify-center pt-10">
                    <button 
                      onClick={handleStartCompetitiveAnalysis}
                      className="group flex items-center gap-4 bg-white text-slate-900 px-10 py-4 rounded-2xl font-black hover:bg-indigo-50 transition-all shadow-2xl shadow-white/10"
                    >
                      前往竞品及市场分析
                      <ChevronRight className="group-hover:translate-x-1.5 transition-transform" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STAGE 2: COMPETITIVE ANALYSIS */}
          {currentStage === WorkflowStage.COMPETITIVE_ANALYSIS && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
               {isListingCompetitors ? (
                 <div className="flex flex-col items-center justify-center py-32 gap-6">
                    <Loader2 className="animate-spin text-indigo-500" size={64} />
                    <div className="text-center">
                      <p className="text-xl font-bold text-white mb-2">正在分析行业趋势</p>
                      <p className="text-slate-500">检索与本项目功能高度匹配的标杆案例...</p>
                    </div>
                 </div>
               ) : (
                 <>
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                     {competitors.map((comp) => (
                        <div key={comp.name} className="bg-slate-900 border border-slate-800 rounded-3xl p-7 flex flex-col hover:border-indigo-500/50 transition-all group shadow-xl hover:shadow-indigo-500/10">
                          <div className="flex justify-between items-start mb-6">
                            <div>
                              <h4 className="text-2xl font-black text-white group-hover:text-indigo-400 transition-colors">{comp.name}</h4>
                              <p className="text-xs text-indigo-500/80 font-bold uppercase tracking-widest mt-1">{comp.genre}</p>
                            </div>
                            <div className="bg-slate-800 p-2.5 rounded-2xl">
                              <ImageIcon className="text-slate-500" size={20} />
                            </div>
                          </div>
                          
                          <div className="flex-1 mb-8">
                            <p className="text-[10px] text-slate-500 mb-3 uppercase font-black tracking-widest">核心交互特色</p>
                            <div className="flex flex-wrap gap-2">
                              {comp.keyFeatures.map(f => (
                                <span key={f} className="text-xs bg-slate-950 border border-slate-800 text-slate-400 px-3 py-1.5 rounded-xl font-medium">{f}</span>
                              ))}
                            </div>
                          </div>

                          <button 
                            onClick={() => handleDetailedCompetitorAnalysis(comp.name)}
                            disabled={comp.isAnalyzing}
                            className="w-full py-3 bg-slate-800 hover:bg-indigo-600 text-white rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 border border-slate-700/50"
                          >
                            {comp.isAnalyzing ? <Loader2 className="animate-spin" size={18} /> : '详细分析'}
                          </button>

                          {comp.detailedAnalysis && (
                            <div className="mt-5 p-5 bg-slate-950 rounded-2xl border border-slate-800 text-xs text-slate-400 max-h-[500px] overflow-x-auto overflow-y-auto scrollbar-thin leading-relaxed animate-in fade-in slide-in-from-top-2 mono whitespace-pre">
                              {comp.detailedAnalysis}
                            </div>
                          )}
                        </div>
                     ))}
                   </div>

                   <section className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden mt-12 shadow-2xl">
                      <div className="p-6 border-b border-slate-800 bg-slate-900/50 flex justify-between items-center">
                        <h4 className="font-bold text-white flex items-center gap-3">
                          <Target size={22} className="text-indigo-400" />
                          深度市场调研问答
                        </h4>
                        <button className="text-xs bg-indigo-600/10 text-indigo-400 px-4 py-2 rounded-xl border border-indigo-600/30 hover:bg-indigo-600 hover:text-white transition-all font-bold flex items-center gap-2">
                          <Download size={16} /> 一键导出竞品总结报告
                        </button>
                      </div>
                      <div className="h-96 overflow-y-auto p-8 space-y-6 bg-slate-950/30">
                        {chatHistory.length === 0 ? (
                          <div className="flex flex-col items-center justify-center h-full text-slate-500 opacity-60">
                            <Target size={48} className="mb-4" />
                            <p className="italic font-medium">您可以针对以上竞品的具体表现进行追问，或咨询特定交互趋势。</p>
                          </div>
                        ) : (
                          chatHistory.map((msg, i) => (
                            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                              <div className={`max-w-[75%] rounded-2xl px-5 py-3 text-sm leading-relaxed shadow-lg ${msg.role === 'user' ? 'bg-indigo-600 text-white font-medium' : 'bg-slate-800 text-slate-200 border border-slate-700'}`}>
                                {msg.text}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="p-6 bg-slate-900 border-t border-slate-800 flex gap-4">
                        <input 
                          type="text" 
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && setChatInput('')}
                          placeholder="例如：这三款游戏中，哪一个的 UI 动效表现最轻量化？"
                          className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl px-6 py-3.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all placeholder:text-slate-600"
                        />
                        <button className="bg-indigo-600 p-4 rounded-2xl hover:bg-indigo-500 text-white transition-all shadow-lg shadow-indigo-900/40">
                          <Send size={22} />
                        </button>
                      </div>
                   </section>
                 </>
               )}
            </div>
          )}

          {/* STAGE 3: INTERACTION PROTOTYPE */}
          {currentStage === WorkflowStage.INTERACTION_PROTOTYPE && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className="flex justify-between items-center bg-slate-900/50 p-6 rounded-3xl border border-slate-800 shadow-xl">
                  <div className="max-w-xl">
                    <h3 className="text-xl font-bold text-white mb-2">自动交互布局引擎</h3>
                    <p className="text-slate-400 text-sm">基于策划文档的功能描述，自动排布核心 UI 组件位置及层级关系。</p>
                  </div>
                  <button 
                    onClick={handleGeneratePrototype}
                    disabled={isGeneratingPrototype}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-3.5 rounded-2xl font-black flex items-center gap-3 transition-all shadow-xl shadow-indigo-900/40 disabled:opacity-50"
                  >
                    {isGeneratingPrototype ? (
                      <>
                        <Loader2 className="animate-spin" size={22} />
                        <span>演算布局中...</span>
                      </>
                    ) : (
                      <>
                        <Plus size={22} />
                        <span>生成交互原型</span>
                      </>
                    )}
                  </button>
               </div>

               <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                  {prototypes.length > 0 ? prototypes.map((screen, idx) => (
                    <div key={idx} className="bg-slate-900 rounded-3xl border border-slate-800 p-8 flex flex-col shadow-2xl group hover:border-indigo-500/30 transition-all">
                      <div className="flex justify-between items-center mb-8">
                        <div>
                          <h4 className="text-lg font-black text-white uppercase tracking-tighter">{screen.name}</h4>
                          <p className="text-[10px] text-slate-500 font-bold">WIREFRAME v1.0</p>
                        </div>
                        <div className="flex gap-2">
                           <button className="p-2.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition-colors"><Download size={20}/></button>
                        </div>
                      </div>
                      
                      <div className="relative aspect-video bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden pattern-dots group-hover:border-indigo-500/20 transition-all shadow-inner">
                        {screen.elements.map((el, i) => (
                          <div 
                            key={i}
                            className="absolute border-2 border-indigo-500/40 bg-indigo-500/10 rounded-lg flex items-center justify-center overflow-hidden shadow-lg backdrop-blur-[2px]"
                            style={{
                              left: `${el.position.x}%`,
                              top: `${el.position.y}%`,
                              width: `${el.position.w}%`,
                              height: `${el.position.h}%`,
                            }}
                          >
                            <span className="text-[10px] text-indigo-200 font-black whitespace-nowrap px-2 tracking-tighter uppercase">{el.label}</span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-8">
                         <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">交互响应节点</p>
                         <div className="flex flex-wrap gap-2">
                           {screen.elements.filter(e => e.type === 'button').map((e, i) => (
                             <span key={i} className="text-xs px-4 py-2 rounded-xl bg-indigo-600/10 text-indigo-400 border border-indigo-600/20 font-bold">触发: {e.label}</span>
                           ))}
                         </div>
                      </div>
                    </div>
                  )) : (
                    <div className="lg:col-span-2 flex flex-col items-center justify-center py-40 bg-slate-900/30 rounded-3xl border-2 border-dashed border-slate-800 opacity-80">
                        <div className="bg-slate-800 p-6 rounded-full mb-6">
                          <Layers size={56} className="text-slate-600" />
                        </div>
                        <p className="text-slate-500 font-bold text-lg">暂无可用原型方案</p>
                        <p className="text-slate-600 text-sm mt-1">请先完成策划文档分析，或点击上方按钮直接生成。</p>
                    </div>
                  )}
               </div>
            </div>
          )}

          {/* STAGE 4: USABILITY ASSESSMENT */}
          {currentStage === WorkflowStage.USABILITY_ASSESSMENT && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                  <div className="bg-slate-900 rounded-3xl border border-slate-800 p-8 shadow-2xl">
                    <h4 className="text-xl font-bold text-white mb-6 flex items-center gap-3">
                      <ImageIcon className="text-indigo-400" />
                      待测界面上载
                    </h4>
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="group relative aspect-video bg-slate-950 border-2 border-dashed border-slate-800 rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:border-indigo-500/50 transition-all overflow-hidden shadow-inner"
                    >
                      {usabilityImage ? (
                        <div className="relative w-full h-full p-2 group">
                          <img src={usabilityImage} className="w-full h-full object-contain rounded-xl" />
                          <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Upload className="text-white" size={32} />
                          </div>
                        </div>
                      ) : (
                        <div className="text-center p-10">
                          <div className="bg-slate-900 w-16 h-16 rounded-3xl flex items-center justify-center mx-auto mb-6 group-hover:bg-indigo-600 transition-colors">
                            <Upload size={32} className="text-slate-500 group-hover:text-white" />
                          </div>
                          <p className="text-base font-bold text-slate-300">点击或拖拽上传 UI 界面截图</p>
                          <p className="text-xs text-slate-600 mt-2">支持 PNG / JPG / WebP，建议分辨率 1920x1080 以上</p>
                        </div>
                      )}
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileUpload}
                        className="hidden" 
                        accept="image/*"
                      />
                    </div>
                    <div className="mt-8">
                      <button 
                        onClick={handleAssessUsability}
                        disabled={!usabilityImage || isAssessing}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-4 rounded-2xl font-black flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-900/40 disabled:opacity-50"
                      >
                        {isAssessing ? (
                          <>
                            <Loader2 className="animate-spin" size={24} />
                            <span>AI 视觉引擎深度扫描中...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle size={24} />
                            <span>开始全维度可用性审计</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-900 rounded-3xl border border-slate-800 p-8 shadow-2xl">
                    <h4 className="text-xl font-bold text-white mb-6 flex items-center gap-3">
                      <FileText className="text-indigo-400" />
                      视觉与可用性审计报告
                    </h4>
                    {usabilityReport ? (
                      <div className="bg-slate-950 p-7 rounded-2xl border border-slate-800 text-sm text-slate-300 h-[420px] overflow-y-auto whitespace-pre-wrap leading-relaxed custom-scrollbar animate-in fade-in slide-in-from-right-4">
                        {usabilityReport}
                      </div>
                    ) : (
                      <div className="h-[420px] flex flex-col items-center justify-center text-slate-500 bg-slate-950/50 rounded-2xl border border-slate-800/50">
                        <AlertCircle className="mb-4 opacity-40" size={48} />
                        <p className="font-bold text-base">等待诊断数据...</p>
                        <p className="text-xs text-slate-600 mt-2">请在左侧上传界面后，点击“开始审计”按钮。</p>
                      </div>
                    )}
                  </div>
               </div>
            </div>
          )}

          {/* STAGE 5: STYLE REFERENCE */}
          {currentStage === WorkflowStage.STYLE_REFERENCE && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className="bg-slate-900 rounded-3xl border border-slate-800 p-10 shadow-2xl">
                  <h4 className="text-2xl font-black text-white mb-8 flex items-center gap-4">
                    <Palette className="text-indigo-500" size={32} />
                    视觉风格与动效生成
                  </h4>
                  <div className="flex gap-4">
                    <input 
                      type="text" 
                      value={styleTheme}
                      onChange={(e) => setStyleTheme(e.target.value)}
                      placeholder="例如：极简白风格，带有半透明玻璃拟态的魔幻 RPG..."
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all placeholder:text-slate-700 font-medium"
                    />
                    <button 
                      onClick={handleGenerateStyle}
                      disabled={isGeneratingStyle}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white px-10 py-4 rounded-2xl font-black flex items-center gap-3 shadow-2xl shadow-indigo-900/50 transition-all disabled:opacity-50"
                    >
                      {isGeneratingStyle ? (
                        <>
                          <Loader2 className="animate-spin" size={24} />
                          <span>构思视觉方案...</span>
                        </>
                      ) : (
                        <>
                          <Palette size={24} />
                          <span>生成风格参考</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-12">
                    {isGeneratingStyle ? (
                       <div className="aspect-video w-full rounded-3xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center text-center shadow-inner">
                          <Loader2 className="animate-spin text-indigo-500 mb-6" size={64} />
                          <div className="space-y-2">
                            <p className="text-xl font-bold text-white">正在合成视觉情绪板</p>
                            <p className="text-slate-500 max-w-sm mx-auto">AI 正在根据主题描述，自动匹配色彩空间、字体层级以及核心组件动效趋势...</p>
                          </div>
                       </div>
                    ) : styleImage ? (
                      <div className="group relative aspect-video w-full rounded-3xl bg-slate-950 border border-slate-800 overflow-hidden shadow-2xl animate-in zoom-in-95 duration-500">
                        <img src={styleImage} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 opacity-0 group-hover:opacity-100 transition-all duration-500 p-10 flex items-end">
                           <div className="flex-1">
                              <span className="text-xs bg-indigo-600 text-white px-3 py-1 rounded-full font-bold mb-3 inline-block">AI VISUAL CONCEPT</span>
                              <h5 className="text-3xl font-black text-white mb-2">主题：{styleTheme}</h5>
                              <p className="text-slate-300 font-medium opacity-80">AI 推荐的 UI 设计语言及核心组件动效灵感</p>
                           </div>
                           <button className="bg-white/10 hover:bg-white/20 backdrop-blur-xl text-white p-5 rounded-3xl border border-white/20 shadow-2xl transition-all hover:scale-110 active:scale-95">
                              <Download size={32} />
                           </button>
                        </div>
                      </div>
                    ) : (
                      <div className="aspect-video w-full rounded-3xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center text-slate-700 italic shadow-inner group cursor-pointer hover:border-indigo-500/20 transition-all" onClick={() => handleGenerateStyle()}>
                         <div className="bg-slate-900 p-8 rounded-full mb-6 group-hover:bg-indigo-600/10 transition-colors">
                           <Palette size={64} className="opacity-20 group-hover:opacity-100 transition-opacity" />
                         </div>
                         <p className="text-xl font-bold opacity-40">点击或输入主题开始生成视觉参考</p>
                      </div>
                    )}
                  </div>
               </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
