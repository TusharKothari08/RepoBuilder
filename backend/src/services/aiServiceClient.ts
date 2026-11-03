import axios from "axios";
import { config } from "../config/env";

export interface AIServiceIngestPayload {
  repo_id: string;
  repo_name: string;
  branch?: string;
  commit_sha?: string;
  files?: Array<{ file_path: string; content: string; language?: string }>;
  repo_disk_path?: string;
}

export interface AIServiceQueryPayload {
  repo_id: string;
  query: string;
  top_k?: number;
  conversation_history?: Array<{ role: string; content: string }>;
  file_filter?: string;
}

export interface AIServiceLogPayload {
  repo_id: string;
  log_content: string;
  context_note?: string;
}

export interface AIServiceImpactPayload {
  repo_id: string;
  target_file?: string;
  git_diff?: string;
}

export class AIServiceClient {
  private static client = axios.create({
    baseURL: config.aiServiceUrl,
    timeout: 60000,
  });

  static async checkHealth(): Promise<any> {
    try {
      const resp = await this.client.get("/api/health");
      return resp.data;
    } catch (err: any) {
      return { status: "UNAVAILABLE", error: err.message };
    }
  }

  static async ingest(payload: AIServiceIngestPayload): Promise<any> {
    const resp = await this.client.post("/api/ingest", payload);
    return resp.data;
  }

  static async search(repoId: string, query: string, topK: number = 6): Promise<any> {
    const resp = await this.client.post("/api/query/search", {
      repo_id: repoId,
      query,
      top_k: topK,
    });
    return resp.data;
  }

  static async askRAG(payload: AIServiceQueryPayload): Promise<any> {
    const resp = await this.client.post("/api/query/rag", payload);
    return resp.data;
  }

  static async investigateLog(payload: AIServiceLogPayload): Promise<any> {
    const resp = await this.client.post("/api/investigate", payload);
    return resp.data;
  }

  static async getArchitecture(repoId: string): Promise<any> {
    const resp = await this.client.get(`/api/architecture/${repoId}`);
    return resp.data;
  }

  static async scanSecurity(repoId: string): Promise<any> {
    const resp = await this.client.get(`/api/security/scan/${repoId}`);
    return resp.data;
  }

  static async analyzeImpact(payload: AIServiceImpactPayload): Promise<any> {
    const resp = await this.client.post("/api/impact/analyze", payload);
    return resp.data;
  }

  static async deleteRepoIndex(repoId: string): Promise<any> {
    try {
      const resp = await this.client.delete(`/api/ingest/${repoId}`);
      return resp.data;
    } catch (err) {
      return null;
    }
  }
}
