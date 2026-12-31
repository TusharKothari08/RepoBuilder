import axios, { AxiosInstance } from "axios";
import crypto from "crypto";
import { config } from "../config/env";

export interface AIServiceIngestPayload {
  repo_id: string;
  repo_name: string;
  branch?: string;
  commit_sha?: string;
  files?: Array<{ file_path: string; content: string; language?: string }>;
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

function buildAuthHeaders(
  method: string,
  urlPath: string,
  body?: unknown,
  requestId?: string
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Internal-API-Key": config.aiServiceApiKey,
  };
  if (requestId) {
    headers["X-Request-Id"] = requestId;
  }
  if (config.aiServiceHmacEnabled) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const serializedBody = body === undefined ? "" : JSON.stringify(body);
    const bodyHash = crypto.createHash("sha256").update(serializedBody).digest("hex");
    const canonical = `${timestamp}.${method.toUpperCase()}.${urlPath}.${bodyHash}`;
    const signature = crypto
      .createHmac("sha256", config.aiServiceApiKey)
      .update(canonical)
      .digest("hex");
    headers["X-Service-Timestamp"] = timestamp;
    headers["X-Service-Signature"] = signature;
  }
  return headers;
}

export class AIServiceClient {
  private static client: AxiosInstance = axios.create({
    baseURL: config.aiServiceUrl,
    timeout: config.aiServiceTimeoutMs,
  });

  static async checkHealth(requestId?: string): Promise<any> {
    try {
      const resp = await this.client.get("/api/health", {
        headers: requestId ? { "X-Request-Id": requestId } : undefined,
        timeout: 5000,
      });
      return resp.data;
    } catch (err: any) {
      return { status: "UNAVAILABLE", error: err.message };
    }
  }

  static async ingest(payload: AIServiceIngestPayload, requestId?: string): Promise<any> {
    const path = "/api/ingest";
    const resp = await this.client.post(path, payload, {
      headers: buildAuthHeaders("POST", path, payload, requestId),
    });
    return resp.data;
  }

  static async search(repoId: string, query: string, topK: number = 6, requestId?: string): Promise<any> {
    const path = "/api/query/search";
    const payload = { repo_id: repoId, query, top_k: topK };
    const resp = await this.client.post(path, payload, {
      headers: buildAuthHeaders("POST", path, payload, requestId),
    });
    return resp.data;
  }

  static async askRAG(payload: AIServiceQueryPayload, requestId?: string): Promise<any> {
    const path = "/api/query/rag";
    const resp = await this.client.post(path, payload, {
      headers: buildAuthHeaders("POST", path, payload, requestId),
    });
    return resp.data;
  }

  static async investigateLog(payload: AIServiceLogPayload, requestId?: string): Promise<any> {
    const path = "/api/investigate";
    const resp = await this.client.post(path, payload, {
      headers: buildAuthHeaders("POST", path, payload, requestId),
    });
    return resp.data;
  }

  static async getArchitecture(repoId: string, requestId?: string): Promise<any> {
    const path = `/api/architecture/${encodeURIComponent(repoId)}`;
    const resp = await this.client.get(path, {
      headers: buildAuthHeaders("GET", path, undefined, requestId),
    });
    return resp.data;
  }

  static async scanSecurity(repoId: string, requestId?: string): Promise<any> {
    const path = `/api/security/scan/${encodeURIComponent(repoId)}`;
    const resp = await this.client.get(path, {
      headers: buildAuthHeaders("GET", path, undefined, requestId),
    });
    return resp.data;
  }

  static async analyzeImpact(payload: AIServiceImpactPayload, requestId?: string): Promise<any> {
    const path = "/api/impact/analyze";
    const resp = await this.client.post(path, payload, {
      headers: buildAuthHeaders("POST", path, payload, requestId),
    });
    return resp.data;
  }

  static async runEvaluation(repoId: string, requestId?: string): Promise<any> {
    const path = `/api/evaluation/run/${encodeURIComponent(repoId)}`;
    const resp = await this.client.post(
      path,
      {},
      {
        headers: buildAuthHeaders("POST", path, {}, requestId),
      }
    );
    return resp.data;
  }

  static async deleteRepoIndex(repoId: string, requestId?: string): Promise<any> {
    const path = `/api/ingest/${encodeURIComponent(repoId)}`;
    try {
      const resp = await this.client.delete(path, {
        headers: buildAuthHeaders("DELETE", path, undefined, requestId),
      });
      return resp.data;
    } catch {
      return null;
    }
  }
}
