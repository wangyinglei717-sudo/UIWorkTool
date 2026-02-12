
export enum WorkflowStage {
  GDD_ANALYSIS = 'GDD_ANALYSIS',
  COMPETITIVE_ANALYSIS = 'COMPETITIVE_ANALYSIS',
  USABILITY_ASSESSMENT = 'USABILITY_ASSESSMENT',
  STYLE_REFERENCE = 'STYLE_REFERENCE'
}

export interface GDDPoint {
  id: string;
  title: string;
  description: string;
  potentialIssues: GDDProblem[];
}

export interface GDDProblem {
  id: string;
  issue: string;
  riskLevel: 'Low' | 'Medium' | 'High';
  suggestion?: string;
  isGeneratingSuggestion?: boolean;
}

export interface Competitor {
  name: string;
  genre: string;
  keyFeatures: string[];
  detailedAnalysis?: string;
  isAnalyzing?: boolean;
}
