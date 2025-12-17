
export enum MediaType {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  AUDIO = 'AUDIO'
}

export interface MediaFile {
  file: File;
  previewUrl: string;
  type: MediaType;
  base64: string;
}

export interface AnalysisResult {
  extractedPrompt: string;
  elements: string[];
  style: string;
  lighting: string;
}

export interface GenerationState {
  isAnalyzing: boolean;
  isGeneratingVideo: boolean;
  isGeneratingImage: boolean;
  videoUrl?: string;
  imageUrl?: string;
  error?: string;
}
