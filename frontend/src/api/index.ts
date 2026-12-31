import { apiClient } from "./client";

export interface User {
  id: string;
  username: string;
  email: string;
  role: string;
  fullName?: string;
  title?: string;
  githubUsername?: string;
  bio?: string;
}

export interface Repository {
  _id: string;
  userId: string;
  name: string;
  fullName: string;
  url: string;
  branch: string;
  commitSha?: string;
  status: "QUEUED" | "DOWNLOADING" | "INDEXING" | "COMPLETED" | "FAILED";
  totalFiles: number;
  totalChunks: number;
  errorMessage?: string;
  indexedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TreeNode {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
  children?: TreeNode[];
}

export interface Citation {
  filePath: string;
  startLine: number;
  endLine: number;
  snippet: string;
}

export interface RetrievedChunk {
  chunkId: string;
  filePath: string;
  startLine: number;
  endLine: number;
  combinedScore: number;
}

export interface Message {
  _id: string;
  conversationId: string;
  sender: "user" | "assistant";
  content: string;
  citations: Citation[];
  retrievedChunks: RetrievedChunk[];
  modelUsed?: string;
  latencyMs?: number;
  confidenceScore?: number;
  createdAt: string;
}

export interface Conversation {
  _id: string;
  repoId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface StackTraceFrame {
  filePath: string;
  lineNumber: number;
  functionName?: string;
  matchedInRepo: boolean;
}

export interface Hypothesis {
  hypothesisId: string;
  title: string;
  probability: "HIGH" | "MEDIUM" | "LOW";
  explanation: string;
  supportingEvidence: string[];
  affectedFiles: string[];
  suggestedFix: string;
}

export interface Investigation {
  _id: string;
  repoId: string;
  logFileName: string;
  totalLogLines: number;
  errorCount: number;
  warningCount: number;
  criticalErrors: string[];
  parsedStackTraces: StackTraceFrame[];
  hypotheses: Hypothesis[];
  reportSections: Record<string, any>;
  analysisLatencyMs: number;
  createdAt: string;
}

// Authentication API
export const authApi = {
  login: async (credentials: { email: string; password: string }) => {
    const res = await apiClient.post("/auth/login", credentials);
    return res.data;
  },
  register: async (userData: {
    username: string;
    email: string;
    password: string;
    fullName?: string;
    title?: string;
    githubUsername?: string;
    bio?: string;
  }) => {
    const res = await apiClient.post("/auth/register", userData);
    return res.data;
  },
  getMe: async () => {
    const res = await apiClient.get("/auth/me");
    return res.data;
  },
  refresh: async (refreshToken: string) => {
    const res = await apiClient.post("/auth/refresh", { refreshToken });
    return res.data;
  },
  logout: async (refreshToken?: string | null) => {
    const res = await apiClient.post("/auth/logout", { refreshToken });
    return res.data;
  },
  logoutAll: async () => {
    const res = await apiClient.post("/auth/logout-all");
    return res.data;
  },
  updateProfile: async (data: { fullName?: string; title?: string; githubUsername?: string; bio?: string }) => {
    const res = await apiClient.put("/auth/profile", data);
    return res.data.data as User;
  },
  getGitHubRepos: async (username: string) => {
    const res = await apiClient.get(`/auth/github-repos/${encodeURIComponent(username)}`);
    return res.data.data as Array<{
      id: number;
      name: string;
      fullName: string;
      description: string;
      url: string;
      stars: number;
      language: string;
      defaultBranch: string;
      updatedAt: string;
    }>;
  },
};

// Repository API
export const repoApi = {
  list: async () => {
    const res = await apiClient.get("/repositories");
    return res.data.data as Repository[];
  },
  import: async (payload: { url: string; branch?: string }) => {
    const res = await apiClient.post("/repositories/import", payload);
    return res.data;
  },
  get: async (repoId: string) => {
    const res = await apiClient.get(`/repositories/${repoId}`);
    return res.data.data as Repository;
  },
  getTree: async (repoId: string) => {
    const res = await apiClient.get(`/repositories/${repoId}/tree`);
    return res.data.data.tree as TreeNode[];
  },
  getFile: async (repoId: string, path: string) => {
    const res = await apiClient.get(`/repositories/${repoId}/file`, { params: { path } });
    return res.data.data as { filePath: string; extension: string; content: string; lineCount: number };
  },
  delete: async (repoId: string) => {
    const res = await apiClient.delete(`/repositories/${repoId}`);
    return res.data;
  },
  retry: async (repoId: string) => {
    const res = await apiClient.post(`/repositories/${repoId}/retry`);
    return res.data;
  },
  getStatus: async (repoId: string) => {
    const res = await apiClient.get(`/repositories/${repoId}/status`);
    return res.data.data;
  },
};

// Chat & RAG API
export const chatApi = {
  listConversations: async (repoId: string) => {
    const res = await apiClient.get(`/chat/conversations/${repoId}`);
    return res.data.data as Conversation[];
  },
  createConversation: async (repoId: string, title?: string) => {
    const res = await apiClient.post(`/chat/conversations/${repoId}`, { title });
    return res.data.data as Conversation;
  },
  getMessages: async (conversationId: string) => {
    const res = await apiClient.get(`/chat/messages/${conversationId}`);
    return res.data.data as Message[];
  },
  askQuestion: async (payload: { repoId: string; question: string; conversationId?: string }) => {
    const res = await apiClient.post("/chat/ask", payload);
    return res.data.data as {
      conversationId: string;
      userMessage: Message;
      assistantMessage: Message;
    };
  },
};

// Log Investigation API
export const investigationApi = {
  analyze: async (payload: { repoId: string; logContent: string; fileName?: string; contextNote?: string }) => {
    const res = await apiClient.post("/investigations/analyze", payload);
    return res.data.data as Investigation;
  },
  list: async (repoId: string) => {
    const res = await apiClient.get(`/investigations/repo/${repoId}`);
    return res.data.data as Investigation[];
  },
  get: async (investigationId: string) => {
    const res = await apiClient.get(`/investigations/${investigationId}`);
    return res.data.data as Investigation;
  },
};

// System Health API
export const healthApi = {
  check: async () => {
    const res = await apiClient.get("/health");
    return res.data;
  },
};

// Architecture & Dependency API Types
export interface ArchitectureNode {
  id: string;
  label: string;
  type: "service" | "controller" | "model" | "util" | "config" | "module";
  filePath: string;
  linesOfCode: number;
  functions: string[];
  dependenciesCount: number;
  dependentsCount: number;
  complexityRating: "A" | "B" | "C" | "D";
}

export interface ArchitectureEdge {
  source: string;
  target: string;
  relationship: string;
}

export interface ArchitectureData {
  repo_id: string;
  total_modules: number;
  total_dependencies: number;
  circular_dependencies: number;
  modularity_score: number;
  coupling_index: number;
  cohesion_index: number;
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  clusters: Record<string, string[]>;
}

// Security Audit API Types
export interface SecurityFinding {
  finding_id: string;
  title: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  category: string;
  file_path: string;
  start_line: number;
  end_line: number;
  code_snippet: string;
  explanation: string;
  cwe_id: string;
  recommended_patch: string;
  remediation_guidance: string;
}

export interface SecurityAuditData {
  repo_id: string;
  total_scanned_files: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  security_score: number;
  findings: SecurityFinding[];
  scan_duration_ms: number;
}

// PR Blast Radius Impact Types
export interface DownstreamImpact {
  file_path: string;
  risk_level: "HIGH" | "MEDIUM" | "LOW";
  reason: string;
  suggested_tests: string[];
}

export interface ImpactData {
  repo_id: string;
  target_file: string;
  blast_radius_score: number;
  risk_classification: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  affected_modules_count: number;
  downstream_impacts: DownstreamImpact[];
  recommended_regression_tests: string[];
  suggested_unit_test_code: string;
}

// Architecture API
export const architectureApi = {
  get: async (repoId: string) => {
    const res = await apiClient.get(`/repositories/${repoId}/architecture`);
    return res.data.data as ArchitectureData;
  },
};

// Security Audit API
export const securityApi = {
  scan: async (repoId: string) => {
    const res = await apiClient.get(`/repositories/${repoId}/security`);
    return res.data.data as SecurityAuditData;
  },
};

// Impact / PR Blast Radius API
export const impactApi = {
  analyze: async (repoId: string, payload: { targetFile?: string; gitDiff?: string }) => {
    const res = await apiClient.post(`/repositories/${repoId}/impact`, payload);
    return res.data.data as ImpactData;
  },
};

// Evaluation Benchmark API (proxied securely through authenticated backend)
export interface EvaluationSummary {
  _id: string;
  repoId: string;
  benchmarkName: string;
  totalQuestions: number;
  hits: number;
  recallAtK: number;
  meanReciprocalRank: number;
  durationMs: number;
  createdAt: string;
}

export const evaluationApi = {
  run: async (repoId: string) => {
    const res = await apiClient.post(`/repositories/${repoId}/evaluate`);
    return res.data.data;
  },
  getLatest: async () => {
    const res = await apiClient.get("/repositories/evaluations/latest");
    return res.data.data as EvaluationSummary | null;
  },
};
