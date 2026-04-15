export interface Document {
  id: string;
  name: string;
  text: string;
  chunks: string[];
  graph: GraphData;
  missions: Mission[];
  flashcards: Flashcard[];
  processing?: boolean;
  narratives?: Record<number, { text: string, style: string }>;
  illustrations?: Record<number, { url: string }>;
  mindmaps?: Record<number, { code: string }>;
  tutorExplanations?: Record<number, { text: string }>;
}

export interface Node {
  id: string;
  label: string;
  type: string;
  description?: string;
  color?: string;
  val?: number;
  sourceChunkId?: number;
  x?: number;
  y?: number;
  maturity: 'seedling' | 'budding' | 'evergreen';
  confidence: 'certain' | 'highly-likely' | 'likely' | 'possible' | 'unlikely';
}

export interface WikiPage {
  id: string;
  title: string;
  content: string;
  maturity: 'seedling' | 'budding' | 'evergreen';
  confidence: 'certain' | 'highly-likely' | 'likely' | 'possible' | 'unlikely';
  lastCompiled: string;
}

export interface ChangelogEntry {
  date: string;
  seedlings: string[];
  updated: string[];
  promoted: string[];
}

export interface Link {
  source: any;
  target: any;
  type: 'causes' | 'enables' | 'constrains' | 'amplifies' | 'delays' | 'contradicts' | 'mediates';
  direction: '+' | '-' | 'neutral';
  order: 1 | 2 | 3;
  confidence: 'certain' | 'highly-likely' | 'likely' | 'possible';
  description?: string;
  reasoning?: string;
}

export const TYPE_COLORS: Record<string, string> = {
  policy: '#FFD700', // Gold
  entity: '#00BFFF', // DeepSkyBlue
  event: '#FF4500', // OrangeRed
  metric: '#32CD32', // LimeGreen
  sector: '#DA70D6', // Orchid
  person: '#FF69B4', // HotPink
  concept: '#7B68EE', // MediumSlateBlue
};

export const RELATION_COLORS: Record<string, string> = {
  causes: '#ef4444',      // Red
  enables: '#22c55e',     // Green
  constrains: '#f59e0b',  // Amber
  amplifies: '#8b5cf6',   // Violet
  delays: '#64748b',      // Slate
  contradicts: '#ec4899', // Pink
  mediates: '#3b82f6',    // Blue
};

export interface GraphData {
  nodes: Node[];
  links: Link[];
}

export interface Mission {
  id: string;
  title: string;
  description: string;
  goal: string;
  pageHint?: string;
}

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  context: string;
  lastReviewed?: number;
  nextReview?: number;
  interval: number;
  repetition: number;
  easeFactor: number;
}
