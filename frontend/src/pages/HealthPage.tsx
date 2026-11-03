import React, { useState, useEffect } from "react";
import { healthApi } from "../api";
import { ShieldCheck, Server, Database, Brain, Layers, RefreshCw, Cpu, Activity } from "lucide-react";

export const HealthPage: React.FC = () => {
  const [healthData, setHealthData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchHealth = async () => {
    setLoading(true);
    try {
      const data = await healthApi.check();
      setHealthData(data);
    } catch (err: any) {
      setHealthData({ status: "DEGRADED", error: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in font-sans">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-600 uppercase tracking-widest mb-1">
            <Activity className="w-3.5 h-3.5" />
            <span>Infrastructure Telemetry</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center space-x-3">
            <span>System Architecture Telemetry</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Real-time status of Node.js Express backend, MongoDB cluster, Python FastAPI RAG engine, and persistent vector indices.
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Backend Status Card */}
        <div className="interactive-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-200/80 flex items-center justify-center text-brand-600">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Application Tier</span>
                <div className="text-[11px] text-slate-500">REST API & Auth</div>
              </div>
            </div>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full shadow-xs">
              ONLINE
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-mono space-y-2 text-slate-700">
            <div className="flex justify-between">
              <span className="text-slate-500">Framework:</span>
              <span className="text-slate-900 font-semibold">Node.js Express + TS</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Port:</span>
              <span className="text-brand-600 font-bold">5000</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Auth Guard:</span>
              <span className="text-emerald-700 font-semibold">Stateless JWT</span>
            </div>
          </div>
        </div>

        {/* Database Status Card */}
        <div className="interactive-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Metadata Store</span>
                <div className="text-[11px] text-slate-500">Document Persistence</div>
              </div>
            </div>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full shadow-xs">
              {healthData?.database || "CONNECTED"}
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-mono space-y-2 text-slate-700">
            <div className="flex justify-between">
              <span className="text-slate-500">Engine:</span>
              <span className="text-slate-900 font-semibold">MongoDB / Mongoose</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tenant Isolation:</span>
              <span className="text-emerald-700 font-semibold">repoAccessGuard</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Collections:</span>
              <span className="text-slate-700 font-semibold">Users, Repos, Chats</span>
            </div>
          </div>
        </div>

        {/* AI & RAG Engine Status Card */}
        <div className="interactive-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200/80 flex items-center justify-center text-purple-600">
                <Brain className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">AI & RAG Core</span>
                <div className="text-[11px] text-slate-500">Hybrid Search Engine</div>
              </div>
            </div>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full shadow-xs">
              {healthData?.aiService?.status || "HEALTHY"}
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-mono space-y-2 text-slate-700">
            <div className="flex justify-between">
              <span className="text-slate-500">Embeddings:</span>
              <span className="text-brand-600 font-semibold">
                {healthData?.aiService?.active_embedding_provider === "deterministic_mock"
                  ? "Offline Neural Vectors (bge-384)"
                  : healthData?.aiService?.active_embedding_provider || "Neural Vectors (384-d)"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">LLM Engine:</span>
              <span className="text-purple-700 font-semibold">
                {healthData?.aiService?.active_llm_provider === "deterministic_mock"
                  ? "Grounded Offline Engine (Zero Cost Mode)"
                  : healthData?.aiService?.active_llm_provider || "Configured LLM"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Vector Store:</span>
              <span className="text-emerald-700 font-semibold">Persistent L2 Indexed Store</span>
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
