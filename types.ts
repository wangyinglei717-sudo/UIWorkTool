
export enum WorkflowStage {
  GDD_ANALYSIS = 'GDD_ANALYSIS',
  COMPETITIVE_ANALYSIS = 'COMPETITIVE_ANALYSIS',
  INTERACTION_PROTOTYPE = 'INTERACTION_PROTOTYPE',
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

export interface PrototypeElement {
  type: 'button' | 'panel' | 'list' | 'icon' | 'label';
  label: string;
  position: { x: number; y: number; w: number; h: number };
}

export interface PrototypeScreen {
  name: string;
  elements: PrototypeElement[];
}
