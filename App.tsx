
import React, { useState, useRef } from 'react';
import { 
  Layout, 
  FileText, 
  Target, 
  CheckCircle, 
  Palette, 
  Send, 
  Loader2, 
  ChevronRight,
  AlertCircle,
  Download,
  Upload,
  Image as ImageIcon,
  Zap
} from 'lucide-react';
import { WorkflowStage, GDDPoint, Competitor } from './types';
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
    if (!gddText.trim()) {
      alert("请先输入或导入策划文档内容。");
      return;
    }
    setIsAnalyzing(true);
    
    const cleanedText = gddText
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, "")
      .replace(/[\uFFFD]/g, "")
      .trim()
      .slice(0, 25000);

    try {
      const results = await gemini.analyzeGDD(cleanedText);
      if (results && results.length > 0) {
        setGddPoints(results);
      } else {
        alert("未能识别出明确的功能模块。请尝试提供更清晰、有结构的功能描述。");
      }
    } catch (error: any) {
      console.error("Critical Analysis Error:", error);
      const errorMsg = error.message || "未知错误";
      alert(`分析失败: ${errorMsg}\n\n建议：\n1. 检查网络连接\n2. 尝试删减一些非核心功能文字\n3. 检查文档中是否存在过于复杂的表格或图片`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGDDFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.toLowerCase().endsWith('.docx')) {
      try {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        const extractedText = result.value.trim();
        if (!extractedText) {
          alert("导入失败：该文档内未检测到有效的文字内容。");
          return;
        }
        setGddText(extractedText);
      } catch (err) {
        console.error("Mammoth Extract Error:", err);
        alert("Word 文件解析失败，可能文件已损坏或格式不受支持。");
      }
    } else if (file.name.toLowerCase().endsWith('.doc')) {
      alert("暂不支持旧版 .doc 格式。请另存为 .docx 格式后再导入。");
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = (event.target?.result as string).trim();
        setGddText(text);
      };
      reader.readAsText(file);
    }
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
    // 同时传入文档内容和当前的截图
    const img = await gemini.generateStyleReference(
      styleTheme, 
      gddText, 
      usabilityImage ? usabilityImage.split(',')[1] : undefined
    );
    setStyleImage(img);
    setIsGeneratingStyle(false);
  };

  const stageLabels: Record<WorkflowStage, string> = {
    [WorkflowStage.GDD_ANALYSIS]: '策划文档分析',
    [WorkflowStage.COMPETITIVE_ANALYSIS]: '竞品分析',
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
      <aside className="w-72 bg-slate-900 border-r border-slate-800 p-6 flex flex-col">
        <div className="flex items-center space-x-3 mb-10 px-2">
          <div className="bg-indigo-600 p-2 rounded-lg"><Layout className="text-white" size={24} /></div>
          <h1 className="text-xl font-bold tracking-tight text-white">GameUI Pro</h1>
        </div>
        <nav className="flex-1 space-y-2">
          <SidebarItem stage={WorkflowStage.GDD_ANALYSIS} icon={FileText} label={stageLabels[WorkflowStage.GDD_ANALYSIS]} />
          <SidebarItem stage={WorkflowStage.COMPETITIVE_ANALYSIS} icon={Target} label={stageLabels[WorkflowStage.COMPETITIVE_ANALYSIS]} />
          <SidebarItem stage={WorkflowStage.USABILITY_ASSESSMENT} icon={CheckCircle} label={stageLabels[WorkflowStage.USABILITY_ASSESSMENT]} />
          <SidebarItem stage={WorkflowStage.STYLE_REFERENCE} icon={Palette} label={stageLabels[WorkflowStage.STYLE_REFERENCE]} />
        </nav>
      </aside>

      <main className="flex-1 overflow-y-auto relative">
        <header className="sticky top-0 z-20 bg-slate-950/80 backdrop-blur-md border-b border-slate-800 px-8 py-4 flex justify-between items-center">
          <h2 className="text-lg font-semibold text-white">{stageLabels[currentStage]}</h2>
        </header>

        <div className="p-8 max-w-6xl mx-auto">
          {currentStage === WorkflowStage.GDD_ANALYSIS && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <section className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
                <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                  <h3 className="font-semibold text-lg flex items-center gap-2"><FileText size={20} className="text-indigo-400" />需求文档分析</h3>
                  <div className="flex gap-4">
                    <input type="file" ref={gddFileInputRef} onChange={handleGDDFileUpload} className="hidden" accept=".txt,.md,.doc,.docx" />
                    <button onClick={() => gddFileInputRef.current?.click()} className="text-sm text-indigo-400 flex items-center gap-1.5 hover:text-indigo-300 transition-colors"><Upload size={16} /> 导入文档</button>
                    <button onClick={() => { setGddText(''); setGddPoints([]); }} className="text-sm text-slate-500 hover:text-slate-300 transition-colors">清空</button>
                  </div>
                </div>
                <div className="p-6">
                  <textarea value={gddText} onChange={(e) => setGddText(e.target.value)} placeholder="在此处粘贴策划文档或导入..." className="w-full h-64 bg-slate-950 border border-slate-800 rounded-xl p-6 text-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none mono text-sm leading-relaxed" />
                  <div className="mt-6 flex justify-end">
                    <button onClick={handleAnalyzeGDD} disabled={isAnalyzing || !gddText.trim()} className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-3 shadow-xl">
                      {isAnalyzing ? <><Loader2 className="animate-spin" size={20} /><span>深度解析中...</span></> : <><Send size={20} /><span>开始文档分析</span></>}
                    </button>
                  </div>
                </div>
              </section>

              {gddPoints.length > 0 && (
                <div className="space-y-6">
                  {gddPoints.map((point) => (
                    <div key={point.id} className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-lg">
                      <h5 className="text-xl font-bold text-white mb-2 flex items-center gap-2"><span className="w-1.5 h-6 bg-indigo-500 rounded-full"></span>{point.title}</h5>
                      <p className="text-slate-400 text-sm mb-6 bg-slate-950/50 p-3 rounded-lg">{point.description}</p>
                      <div className="space-y-4">
                        {point.potentialIssues.map((issue) => (
                          <div key={issue.id} className="bg-slate-950 border border-slate-800/80 rounded-xl p-5">
                            <div className="flex justify-between items-center gap-4">
                              <span className="text-sm font-medium text-slate-200 flex-1">{issue.issue}</span>
                              <div className="flex items-center gap-4">
                                <span className={`text-[10px] px-2.5 py-1 rounded-full border font-bold ${issue.riskLevel === 'High' ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-amber-500/10 border-amber-500/30 text-amber-400'}`}>{issue.riskLevel}</span>
                                <button onClick={() => handleGetSuggestion(point.id, issue.id)} disabled={issue.isGeneratingSuggestion} className="text-xs bg-indigo-600/10 text-indigo-400 px-4 py-2 rounded-xl border border-indigo-600/30 font-bold">
                                  {issue.isGeneratingSuggestion ? 'AI 诊断中...' : '优化建议'}
                                </button>
                              </div>
                            </div>
                            {issue.suggestion && <div className="mt-4 pt-4 border-t border-slate-800/50 text-sm text-slate-400 bg-indigo-500/[0.03] p-4 rounded-xl border border-indigo-500/10">{issue.suggestion}</div>}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-center pt-10">
                    <button onClick={handleStartCompetitiveAnalysis} className="group flex items-center gap-4 bg-white text-slate-900 px-10 py-4 rounded-2xl font-black shadow-2xl">前往竞品分析<ChevronRight className="group-hover:translate-x-1.5 transition-transform" /></button>
                  </div>
                </div>
              )}
            </div>
          )}

          {currentStage === WorkflowStage.COMPETITIVE_ANALYSIS && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
               {isListingCompetitors ? (
                 <div className="flex flex-col items-center justify-center py-32 gap-6"><Loader2 className="animate-spin text-indigo-500" size={64} /><p className="text-xl font-bold">正在检索标杆竞品...</p></div>
               ) : (
                 <>
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                     {competitors.map((comp) => (
                        <div key={comp.name} className="bg-slate-900 border border-slate-800 rounded-3xl p-7 flex flex-col shadow-xl">
                          <h4 className="text-2xl font-black text-white mb-1">{comp.name}</h4>
                          <p className="text-xs text-indigo-500/80 font-bold uppercase mb-6">{comp.genre}</p>
                          <div className="flex flex-wrap gap-2 mb-8">
                            {comp.keyFeatures.map(f => <span key={f} className="text-xs bg-slate-950 border border-slate-800 text-slate-400 px-3 py-1.5 rounded-xl">{f}</span>)}
                          </div>
                          <button onClick={() => handleDetailedCompetitorAnalysis(comp.name)} disabled={comp.isAnalyzing} className="w-full py-3 bg-slate-800 hover:bg-indigo-600 text-white rounded-2xl text-sm font-bold transition-all">
                            {comp.isAnalyzing ? <Loader2 className="animate-spin" size={18} /> : '详细拆解分析'}
                          </button>
                          {comp.detailedAnalysis && <div className="mt-5 p-5 bg-slate-950 rounded-2xl border border-slate-800 text-xs text-slate-400 max-h-[300px] overflow-y-auto whitespace-pre-wrap">{comp.detailedAnalysis}</div>}
                        </div>
                     ))}
                   </div>
                   <section className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden mt-12 shadow-2xl">
                      <div className="p-6 border-b border-slate-800 bg-slate-900/50 flex justify-between items-center"><h4 className="font-bold text-white flex items-center gap-3">竞品问答</h4><button className="text-xs bg-indigo-600/10 text-indigo-400 px-4 py-2 rounded-xl font-bold">导出竞品总结</button></div>
                      <div className="h-64 overflow-y-auto p-8 space-y-4 bg-slate-950/30">
                        {chatHistory.map((msg, i) => <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[75%] rounded-2xl px-5 py-3 text-sm ${msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-200'}`}>{msg.text}</div></div>)}
                      </div>
                      <div className="p-6 bg-slate-900 border-t border-slate-800 flex gap-4">
                        <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="询问竞品细节..." className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl px-6 py-3 text-sm outline-none" />
                        <button className="bg-indigo-600 p-3 rounded-2xl text-white"><Send size={20} /></button>
                      </div>
                   </section>
                 </>
               )}
            </div>
          )}

          {currentStage === WorkflowStage.USABILITY_ASSESSMENT && (
             <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                  <div className="bg-slate-900 rounded-3xl border border-slate-800 p-8 shadow-2xl">
                    <h4 className="text-xl font-bold text-white mb-6">待测界面上载</h4>
                    <div onClick={() => fileInputRef.current?.click()} className="aspect-video bg-slate-950 border-2 border-dashed border-slate-800 rounded-2xl flex items-center justify-center cursor-pointer overflow-hidden shadow-inner">
                      {usabilityImage ? <img src={usabilityImage} className="w-full h-full object-contain" /> : <div className="text-center"><Upload size={32} className="mx-auto mb-4 text-slate-600" /><p className="text-slate-500 font-bold">上传 UI 界面截图</p></div>}
                      <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*" />
                    </div>
                    <button onClick={handleAssessUsability} disabled={!usabilityImage || isAssessing} className="w-full bg-indigo-600 mt-8 py-4 rounded-2xl font-black flex items-center justify-center gap-3">
                      {isAssessing ? <Loader2 className="animate-spin" size={24} /> : <CheckCircle size={24} />}<span>开始可用性审计</span>
                    </button>
                  </div>
                  <div className="bg-slate-900 rounded-3xl border border-slate-800 p-8 shadow-2xl">
                    <h4 className="text-xl font-bold text-white mb-6">可用性审计报告</h4>
                    <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 text-sm text-slate-300 h-[400px] overflow-y-auto whitespace-pre-wrap">{usabilityReport || "等待诊断..."}</div>
                  </div>
               </div>
             </div>
          )}

          {currentStage === WorkflowStage.STYLE_REFERENCE && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className="bg-slate-900 rounded-3xl border border-slate-800 p-10 shadow-2xl">
                  <h4 className="text-2xl font-black text-white mb-8">风格灵感生成</h4>
                  <div className="bg-slate-950/50 p-4 rounded-2xl mb-8 border border-slate-800/50 flex items-start gap-3">
                    <Zap className="text-indigo-400 mt-1 flex-shrink-0" size={20} />
                    <div className="text-xs text-slate-400 leading-relaxed">
                      系统将自动结合 <b>策划文档</b> 的功能背景和 <b>可用性评估</b> 中上传的界面结构。
                      <br />如果没有上传截图，系统将基于纯文本描述进行视觉构想。
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <input type="text" value={styleTheme} onChange={(e) => setStyleTheme(e.target.value)} className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4 text-white outline-none" placeholder="输入视觉主题描述..." />
                    <button onClick={handleGenerateStyle} disabled={isGeneratingStyle} className="bg-indigo-600 px-10 rounded-2xl font-black flex items-center gap-3 shadow-lg shadow-indigo-900/40">
                      {isGeneratingStyle ? <Loader2 className="animate-spin" size={24} /> : <Palette size={24} />}<span>智能生成风格</span>
                    </button>
                  </div>
                  <div className="mt-12 aspect-video w-full rounded-3xl bg-slate-950 border border-slate-800 overflow-hidden shadow-2xl group relative">
                    {styleImage ? (
                      <>
                        <img src={styleImage} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button className="bg-white text-slate-900 px-6 py-3 rounded-xl font-bold flex items-center gap-2"><Download size={18} />下载高清参考</button>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-full opacity-20"><Palette size={64} /></div>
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
