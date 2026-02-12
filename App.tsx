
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
  Image as ImageIcon
} from 'lucide-react';
import { WorkflowStage, GDDPoint, GDDProblem, Competitor, PrototypeScreen } from './types';
import * as gemini from './services/geminiService';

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

  // Handlers
  const handleAnalyzeGDD = async () => {
    if (!gddText.trim()) return;
    setIsAnalyzing(true);
    const results = await gemini.analyzeGDD(gddText);
    setGddPoints(results);
    setIsAnalyzing(false);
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
            <p className="text-sm font-semibold text-slate-300">Nova Star: Origins</p>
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
              <section className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden">
                <div className="p-6 border-b border-slate-800 flex justify-between items-center">
                  <h3 className="font-semibold text-lg flex items-center gap-2">
                    <Plus size={20} className="text-indigo-400" />
                    导入策划需求文档
                  </h3>
                  <div className="flex gap-2">
                    <button onClick={() => setGddText('')} className="text-sm text-slate-500 hover:text-slate-300">清空</button>
                  </div>
                </div>
                <div className="p-6">
                  <textarea 
                    value={gddText}
                    onChange={(e) => setGddText(e.target.value)}
                    placeholder="在此处粘贴您的游戏功能文档或需求描述文字..."
                    className="w-full h-48 bg-slate-950 border border-slate-800 rounded-xl p-4 text-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all resize-none mono text-sm"
                  />
                  <div className="mt-4 flex justify-end">
                    <button 
                      onClick={handleAnalyzeGDD}
                      disabled={isAnalyzing || !gddText.trim()}
                      className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-6 py-2.5 rounded-xl font-medium flex items-center gap-2 transition-all shadow-lg shadow-indigo-900/20"
                    >
                      {isAnalyzing ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
                      开始文档分析
                    </button>
                  </div>
                </div>
              </section>

              {gddPoints.length > 0 && (
                <div className="space-y-6">
                  <h4 className="text-slate-400 font-medium uppercase tracking-wider text-xs px-2">分析结果与潜在风险点</h4>
                  {gddPoints.map((point) => (
                    <div key={point.id} className="bg-slate-900 rounded-2xl border border-slate-800 p-6 hover:border-indigo-500/50 transition-colors">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h5 className="text-lg font-bold text-white mb-1">{point.title}</h5>
                          <p className="text-slate-400 text-sm leading-relaxed">{point.description}</p>
                        </div>
                        <span className="bg-slate-800 text-slate-300 text-[10px] px-2 py-1 rounded-md border border-slate-700">核心模块</span>
                      </div>
                      
                      <div className="space-y-3 mt-6">
                        {point.potentialIssues.map((issue) => (
                          <div key={issue.id} className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                            <div className="flex justify-between items-center mb-3">
                              <div className="flex items-center gap-2">
                                <AlertCircle size={16} className={issue.riskLevel === 'High' ? 'text-red-400' : 'text-amber-400'} />
                                <span className="text-sm font-medium text-slate-300">{issue.issue}</span>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${
                                  issue.riskLevel === 'High' ? 'bg-red-500/10 border-red-500/20 text-red-400' : (issue.riskLevel === 'Medium' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-green-500/10 border-green-500/20 text-green-400')
                                }`}>
                                  {issue.riskLevel === 'High' ? '高风险' : (issue.riskLevel === 'Medium' ? '中风险' : '低风险')}
                                </span>
                                <button 
                                  onClick={() => handleGetSuggestion(point.id, issue.id)}
                                  disabled={issue.isGeneratingSuggestion}
                                  className="text-xs bg-indigo-600/10 text-indigo-400 px-3 py-1 rounded-lg border border-indigo-600/20 hover:bg-indigo-600 hover:text-white transition-all disabled:opacity-50"
                                >
                                  {issue.isGeneratingSuggestion ? 'AI 思考中...' : '查看优化建议'}
                                </button>
                              </div>
                            </div>
                            {issue.suggestion && (
                              <div className="mt-3 pt-3 border-t border-slate-800 text-xs text-slate-400 leading-relaxed bg-indigo-500/5 p-3 rounded-lg border border-indigo-500/10">
                                <div className="font-semibold text-indigo-300 mb-1">AI 推荐优化方案:</div>
                                {issue.suggestion}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  <div className="flex justify-center pt-6">
                    <button 
                      onClick={handleStartCompetitiveAnalysis}
                      className="group flex items-center gap-3 bg-white text-slate-900 px-8 py-3 rounded-2xl font-bold hover:bg-indigo-50 transition-all shadow-xl shadow-white/5"
                    >
                      进入竞品分析环节
                      <ChevronRight className="group-hover:translate-x-1 transition-transform" />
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
                 <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <Loader2 className="animate-spin text-indigo-500" size={48} />
                    <p className="text-slate-400 animate-pulse">正在扫描行业竞品及交互模式...</p>
                 </div>
               ) : (
                 <>
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                     {competitors.map((comp) => (
                        <div key={comp.name} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col hover:border-indigo-500 transition-all">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <h4 className="text-xl font-bold text-white">{comp.name}</h4>
                              <p className="text-xs text-indigo-400 font-medium uppercase tracking-wider">{comp.genre}</p>
                            </div>
                            <ImageIcon className="text-slate-700" />
                          </div>
                          
                          <div className="flex-1 mb-6">
                            <p className="text-xs text-slate-500 mb-2 uppercase font-bold tracking-tight">重点UI特色</p>
                            <div className="flex flex-wrap gap-2">
                              {comp.keyFeatures.map(f => (
                                <span key={f} className="text-[10px] bg-slate-800 border border-slate-700 text-slate-400 px-2 py-0.5 rounded-md">{f}</span>
                              ))}
                            </div>
                          </div>

                          <button 
                            onClick={() => handleDetailedCompetitorAnalysis(comp.name)}
                            disabled={comp.isAnalyzing}
                            className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                          >
                            {comp.isAnalyzing ? <Loader2 className="animate-spin" size={16} /> : '详细分析'}
                          </button>

                          {comp.detailedAnalysis && (
                            <div className="mt-4 p-4 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-400 max-h-48 overflow-y-auto scrollbar-thin">
                              {comp.detailedAnalysis}
                            </div>
                          )}
                        </div>
                     ))}
                   </div>

                   <section className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden mt-10">
                      <div className="p-4 border-b border-slate-800 bg-slate-900/50 flex justify-between items-center">
                        <h4 className="font-semibold text-white flex items-center gap-2">
                          <Target size={18} className="text-indigo-400" />
                          行业洞察报告
                        </h4>
                        <button className="text-xs text-indigo-400 flex items-center gap-1 hover:underline">
                          <Download size={14} /> 一键生成竞品总结报告
                        </button>
                      </div>
                      <div className="h-80 overflow-y-auto p-6 space-y-4 bg-slate-950/50">
                        {chatHistory.length === 0 ? (
                          <div className="text-center text-slate-500 py-20 italic">
                            暂无对话。您可以针对竞品报告进行提问或细化需求。
                          </div>
                        ) : (
                          chatHistory.map((msg, i) => (
                            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                              <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'}`}>
                                {msg.text}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="p-4 bg-slate-900 border-t border-slate-800 flex gap-2">
                        <input 
                          type="text" 
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="输入自然语言对分析结果进行提问..."
                          className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
                        />
                        <button className="bg-indigo-600 p-2.5 rounded-xl hover:bg-indigo-500 text-white transition-colors">
                          <Send size={18} />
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
               <div className="flex justify-between items-center">
                  <p className="text-slate-400 max-w-lg">基于策划文档和竞品分析，自动生成低保真交互结构原型方案。</p>
                  <button 
                    onClick={handleGeneratePrototype}
                    disabled={isGeneratingPrototype}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-xl font-medium flex items-center gap-2 transition-all shadow-lg"
                  >
                    {isGeneratingPrototype ? <Loader2 className="animate-spin" size={20} /> : <Plus size={20} />}
                    生成交互原型
                  </button>
               </div>

               <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {prototypes.length > 0 ? prototypes.map((screen, idx) => (
                    <div key={idx} className="bg-slate-900 rounded-2xl border border-slate-800 p-6 flex flex-col">
                      <div className="flex justify-between items-center mb-6">
                        <h4 className="font-bold text-white uppercase tracking-wider">{screen.name}</h4>
                        <div className="flex gap-2">
                           <button className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"><Download size={16}/></button>
                        </div>
                      </div>
                      
                      <div className="relative aspect-video bg-slate-950 border border-slate-800 rounded-xl overflow-hidden pattern-dots">
                        {screen.elements.map((el, i) => (
                          <div 
                            key={i}
                            className="absolute border border-indigo-500/50 bg-indigo-500/10 rounded flex items-center justify-center overflow-hidden"
                            style={{
                              left: `${el.position.x}%`,
                              top: `${el.position.y}%`,
                              width: `${el.position.w}%`,
                              height: `${el.position.h}%`,
                            }}
                          >
                            <span className="text-[10px] text-indigo-300 font-mono whitespace-nowrap px-1">{el.label}</span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-6 flex flex-wrap gap-2">
                         {screen.elements.filter(e => e.type === 'button').map((e, i) => (
                           <span key={i} className="text-[10px] px-2 py-1 rounded-md bg-indigo-600/20 text-indigo-400 border border-indigo-600/30">事件: {e.label}</span>
                         ))}
                      </div>
                    </div>
                  )) : (
                    <div className="lg:col-span-2 flex flex-col items-center justify-center py-32 bg-slate-900/50 rounded-2xl border-2 border-dashed border-slate-800">
                        <Layers size={48} className="text-slate-700 mb-4" />
                        <p className="text-slate-500">暂无原型，点击上方按钮开始生成。</p>
                    </div>
                  )}
               </div>
            </div>
          )}

          {/* STAGE 4: USABILITY ASSESSMENT */}
          {currentStage === WorkflowStage.USABILITY_ASSESSMENT && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6">
                    <h4 className="font-bold text-white mb-4">上传界面截图</h4>
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="group relative aspect-video bg-slate-950 border-2 border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-indigo-500 transition-colors"
                    >
                      {usabilityImage ? (
                        <img src={usabilityImage} className="w-full h-full object-contain rounded-xl p-2" />
                      ) : (
                        <>
                          <Upload size={32} className="text-slate-600 mb-3 group-hover:text-indigo-400" />
                          <p className="text-sm text-slate-500">点击上传 UI 界面截图 (PNG/JPG)</p>
                        </>
                      )}
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileUpload}
                        className="hidden" 
                        accept="image/*"
                      />
                    </div>
                    <div className="mt-6">
                      <button 
                        onClick={handleAssessUsability}
                        disabled={!usabilityImage || isAssessing}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                      >
                        {isAssessing ? <Loader2 className="animate-spin" size={20} /> : <CheckCircle size={20} />}
                        开始界面可用性及落地评估
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6">
                    <h4 className="font-bold text-white mb-4">评估报告</h4>
                    {usabilityReport ? (
                      <div className="bg-slate-950 p-6 rounded-xl border border-slate-800 text-sm text-slate-300 h-[380px] overflow-y-auto whitespace-pre-wrap leading-relaxed">
                        {usabilityReport}
                      </div>
                    ) : (
                      <div className="h-[380px] flex flex-col items-center justify-center text-slate-500 italic text-sm text-center">
                        <AlertCircle className="mb-2" />
                        评估结果将在此处显示。
                      </div>
                    )}
                  </div>
               </div>
            </div>
          )}

          {/* STAGE 5: STYLE REFERENCE */}
          {currentStage === WorkflowStage.STYLE_REFERENCE && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6">
                  <h4 className="font-bold text-white mb-6">视觉与动效参考生成</h4>
                  <div className="flex gap-4">
                    <input 
                      type="text" 
                      value={styleTheme}
                      onChange={(e) => setStyleTheme(e.target.value)}
                      placeholder="描述您的游戏视觉主题..."
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:ring-1 focus:ring-indigo-500 outline-none"
                    />
                    <button 
                      onClick={handleGenerateStyle}
                      disabled={isGeneratingStyle}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-indigo-900/20 disabled:opacity-50"
                    >
                      {isGeneratingStyle ? <Loader2 className="animate-spin" size={20} /> : <Palette size={20} />}
                      生成风格参考图
                    </button>
                  </div>

                  <div className="mt-10">
                    {isGeneratingStyle ? (
                       <div className="aspect-video w-full rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center text-center">
                          <Loader2 className="animate-spin text-indigo-500 mb-4" size={48} />
                          <p className="text-slate-400">正在生成视觉情绪板和UI动效参考...</p>
                       </div>
                    ) : styleImage ? (
                      <div className="group relative aspect-video w-full rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden shadow-2xl">
                        <img src={styleImage} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent opacity-0 group-hover:opacity-100 transition-opacity p-8 flex items-end">
                           <div className="flex-1">
                              <h5 className="text-xl font-bold text-white">主题: {styleTheme}</h5>
                              <p className="text-slate-300 text-sm">AI 生成的视觉方向参考</p>
                           </div>
                           <button className="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white p-3 rounded-xl border border-white/20">
                              <Download size={24} />
                           </button>
                        </div>
                      </div>
                    ) : (
                      <div className="aspect-video w-full rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-600 italic">
                         输入主题并点击生成，获取 AI 视觉灵感。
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
