import React, { useState, useEffect } from "react";
import { healthApi } from "../api";
import { Server, Database, Brain, RefreshCw, Activity, Layers } from "lucide-react";

function badgeClasses(ok: boolean) {
  return ok
    ? "text-emerald-700 bg-emerald-50 border-emerald-200"
    : "text-rose-700 bg-rose-50 border-rose-200";
}

export const HealthPage: React.FC = () => {
  const [healthData, setHealthData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchHealth = async () => {
    setLoading(true);
    try {
      const data = await healthApi.check();
      setHealthData(data);
    } catch (err: any) {
      const payload = err.response?.data;
      setHealthData(payload || { status: "UNAVAILABLE", error: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const dbConnected = healthData?.database === "CONNECTED";
  const redisConnected = healthData?.redis?.status === "CONNECTED";
  const aiHealthy = healthData?.aiService?.status === "HEALTHY";
  const vectorConnected = healthData?.aiService?.vector_store?.status === "CONNECTED";
  const backendReachable = Boolean(healthData && healthData.status !== "UNAVAILABLE");

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in font-sans">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-600 uppercase tracking-widest mb-1">
            <Activity className="w-3.5 h-3.5" />
            <span>Infrastructure Telemetry</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            System Architecture Telemetry
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Live connectivity and provider telemetry for Node.js Express backend, MongoDB, Redis / BullMQ queue, FastAPI AI service, and Qdrant vector store.
          </p>
        </div>

        <button
          onClick={fetchHealth}
          className="px-4 py-2 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl flex items-center space-x-2 transition-all shadow-xs hover:shadow-sm shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-brand-600" : ""}`} />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Backend Status */}
        <div className="interactive-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-200/80 flex items-center justify-center text-brand-600">
                <Server className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">API Backend</span>
                <div className="text-[11px] text-slate-500">v{healthData?.version || "—"}</div>
              </div>
            </div>
            <span className={`text-[10px] font-bold border px-2 py-0.5 rounded-full ${badgeClasses(backendReachable)}`}>
              {backendReachable ? healthData?.status : "OFFLINE"}
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] font-mono space-y-1.5 text-slate-700">
            <div className="flex justify-between">
              <span className="text-slate-500">Auth:</span>
              <span className="font-semibold">JWT + Refresh</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">S2S Auth:</span>
              <span className="font-semibold">API Key / HMAC</span>
            </div>
          </div>
        </div>

        {/* MongoDB Status */}
        <div className="interactive-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">MongoDB</span>
                <div className="text-[11px] text-slate-500">Metadata Store</div>
              </div>
            </div>
            <span className={`text-[10px] font-bold border px-2 py-0.5 rounded-full ${badgeClasses(dbConnected)}`}>
              {healthData?.database || "UNKNOWN"}
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] font-mono space-y-1.5 text-slate-700">
            <div className="flex justify-between">
              <span className="text-slate-500">Isolation:</span>
              <span className="font-semibold">repoAccessGuard</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Sessions:</span>
              <span className="font-semibold">Revocable TTL</span>
            </div>
          </div>
        </div>

        {/* Redis / BullMQ Status */}
        <div className="interactive-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Redis & Queue</span>
                <div className="text-[11px] text-slate-500">BullMQ + Rate Limit</div>
              </div>
            </div>
            <span className={`text-[10px] font-bold border px-2 py-0.5 rounded-full ${badgeClasses(redisConnected)}`}>
              {healthData?.redis?.status || "UNKNOWN"}
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] font-mono space-y-1.5 text-slate-700">
            <div className="flex justify-between">
              <span className="text-slate-500">Ingestion:</span>
              <span className="font-semibold">BullMQ Durable</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Retries:</span>
              <span className="font-semibold">3x Exp Backoff</span>
            </div>
          </div>
        </div>

        {/* AI & Vector Store Status */}
        <div className="interactive-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-200/80 flex items-center justify-center text-purple-600">
                <Brain className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">AI & Vectors</span>
                <div className="text-[11px] text-slate-500">FastAPI + Vector DB</div>
              </div>
            </div>
            <span className={`text-[10px] font-bold border px-2 py-0.5 rounded-full ${badgeClasses(aiHealthy && vectorConnected)}`}>
              {healthData?.aiService?.status || "UNAVAILABLE"}
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] font-mono space-y-1.5 text-slate-700">
            <div className="flex justify-between">
              <span className="text-slate-500">Embeddings:</span>
              <span className="font-semibold truncate max-w-[120px]">
                {healthData?.aiService?.active_embedding_provider || "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">LLM:</span>
              <span className="font-semibold truncate max-w-[120px]">
                {healthData?.aiService?.active_llm_provider || "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Vector DB:</span>
              <span className="font-semibold truncate max-w-[120px]">
                {healthData?.aiService?.vector_store?.backend || "—"} ({healthData?.aiService?.vector_store?.status || "—"})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Raw Health JSON Response */}
      <div className="interactive-card p-6 space-y-3">
        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Raw Telemetry Diagnostic Payload</h3>
        <pre className="p-4 bg-slate-900 text-sky-300 rounded-2xl text-xs font-mono overflow-x-auto shadow-inner">
          {JSON.stringify(healthData, null, 2)}
        </pre>
      </div>
    </div>
  );
};
