export interface Repository {
  id: string;
  name: string;
  fullName: string;
  url: string;
  provider: 'github' | 'gitlab';
  defaultBranch: string;
  isPrivate: boolean;
  description?: string;
  language?: string;
  createdAt: string;
  updatedAt: string;
  lastAnalyzedAt?: string;
  analysisCount?: number;
}

export interface Analysis {
  id: string;
  repositoryId: string;
  repository?: Repository;
  branch: string;
  commitSha: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress?: number;
  triggeredBy: string;
  startedAt: string;
  completedAt?: string;
  error?: string;
  suggestions?: Suggestion[];
  artifacts?: DocumentationArtifact[];
  metadata?: {
    filesAnalyzed?: number;
    suggestionsGenerated?: number;
    techStack?: string[];
    framework?: string;
  };
}

export interface Suggestion {
  id: string;
  analysisId: string;
  type: 'refactor' | 'documentation' | 'performance' | 'security';
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  filePath: string;
  lineNumber?: number;
  originalCode?: string;
  suggestedCode?: string;
  reasoning: string;
  tags?: string[];
  confidence: number;
  createdAt: string;
}

export interface DocumentationArtifact {
  id: string;
  analysisId: string;
  type: 'readme' | 'api-docs' | 'changelog' | 'contributing';
  title: string;
  content: string;
  filePath: string;
  metadata?: {
    wordCount?: number;
    readingTime?: number;
    lastUpdated?: string;
  };
  createdAt: string;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
  timestamp: string;
}

export interface ApiError {
  error: string;
  message: string;
  timestamp: string;
  details?: any;
}

export interface ConnectRepositoryRequest {
  url: string;
  provider: 'github' | 'gitlab';
}

export interface CreateAnalysisRequest {
  branch?: string;
  triggeredBy?: string;
}
