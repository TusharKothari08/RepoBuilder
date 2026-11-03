import React, { useState, useEffect } from "react";
import axios from "axios";
import { repoApi, Repository } from "../api";
import {
  BarChart3,
  Play,
  CheckCircle,
  Target,
  Sparkles,
  RefreshCw,
  Cpu,
  Layers,
  Award,
  Zap,
  CheckCircle2,
  XCircle,
  Timer
} from "lucide-react";

interface EvalResult {
  question_id: string;
  question: string;
  target_file: string;
  target_function: string;
  retrieved_top_file?: string;
  is_hit: boolean;
  reciprocal_rank: number;
  keywords_matched: string[];
  score: number;
}

interface EvaluationData {
  benchmark_name: string;
  total_questions: number;
  hits: number;
  recall_at_k: number;
  mean_reciprocal_rank: number;
  results: EvalResult[];
  duration_ms: number;
}

export const EvaluationPage: React.FC = () => {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string>("");
  const [running, setRunning] = useState<boolean>(false);
  const [benchmarkResult, setBenchmarkResult] = useState<EvaluationData | null>(null);

  useEffect(() => {
    const fetchRepos = async () => {
      try {
        const list = await repoApi.list();
        setRepos(list);
        if (list.length > 0) {
          const first = list.find((r) => r.status === "COMPLETED") || list[0];
          setSelectedRepoId(first._id);
        }
      } catch (err) {
        console.error("Failed to load repos:", err);
      }
    };
    fetchRepos();
  }, []);

  const runEvaluation = async () => {
    if (!selectedRepoId || running) return;
    setRunning(true);

    try {
      const aiServiceUrl = import.meta.env.VITE_AI_SERVICE_URL || "http://localhost:8000";
      const resp = await axios.post(`${aiServiceUrl}/api/evaluation/run/${selectedRepoId}`);
      setBenchmarkResult(resp.data);
    } catch (err: any) {
      alert("Failed to run evaluation: " + (err.response?.data?.detail || err.message));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in font-sans">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-brand-600 uppercase tracking-widest mb-1">
            <Award className="w-3.5 h-3.5" />
            <span>RAG Benchmarking & Quality Assurance</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center space-x-3">
            <span>Retrieval Quality & Evaluation</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Quantify retrieval accuracy across gold-standard architectural questions using Recall@K (Hit Rate), Mean Reciprocal Rank (MRR), and identifier keyword coverage.
          </p>
        </div>

        <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 shadow-sm">
          <Zap className="w-3.5 h-3.5 text-amber-600" />
          <span>Metric: Top-5 Gold File Hit Rate</span>
        </div>
      </div>

      {/* Control Box */}
      <div className="glass-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-card">
        <div className="flex-1 max-w-md">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Target Evaluated Repository
          </label>
          <select
            value={selectedRepoId}
            onChange={(e) => setSelectedRepoId(e.target.value)}
            className="w-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 shadow-xs transition-all"
          >
            {repos.map((r) => (
              <option key={r._id} value={r._id}>
                {r.fullName} ({r.totalChunks} chunks)
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={runEvaluation}
          disabled={running || !selectedRepoId}
          className="px-6 py-3 bg-gradient-to-r from-brand-600 via-indigo-600 to-sky-600 hover:from-brand-500 hover:to-sky-500 disabled:opacity-50 text-white font-semibold text-xs rounded-xl flex items-center space-x-2.5 transition-all shadow-md hover:shadow-lg shrink-0 transform active:scale-95"
        >
          {running ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Play className="w-4 h-4 fill-white" />
          )}
          <span>{running ? "Executing Benchmark..." : "Run Evaluation Benchmark"}</span>
        </button>
      </div>

      {/* Benchmark Summary Metrics */}
      {benchmarkResult && (
        <div className="space-y-6 animate-slide-up">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="interactive-card p-5 border-l-4 border-l-emerald-500">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">Recall @ K (Top 5)</span>
              <div className="text-3xl font-extrabold text-emerald-600 mt-2 font-mono">
                {Math.round(benchmarkResult.recall_at_k * 100)}%
              </div>
              <div className="text-[11px] text-slate-500 mt-1 flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{benchmarkResult.hits} of {benchmarkResult.total_questions} questions hit target</span>
              </div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-brand-500">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-700">Mean Reciprocal Rank</span>
              <div className="text-3xl font-extrabold text-brand-600 mt-2 font-mono">
                {benchmarkResult.mean_reciprocal_rank}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Average 1 / Rank position</div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-slate-400">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Total Benchmark Set</span>
              <div className="text-3xl font-extrabold text-slate-900 mt-2 font-mono">
                {benchmarkResult.total_questions}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Architectural test scenarios</div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-purple-500">
              <span className="text-xs font-bold uppercase tracking-wider text-purple-700">Pipeline Latency</span>
              <div className="text-3xl font-extrabold text-purple-600 mt-2 font-mono flex items-center space-x-1.5">
                <span>{benchmarkResult.duration_ms}</span>
                <span className="text-sm font-normal text-slate-400">ms</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Full hybrid retrieval time</div>
            </div>
          </div>

          {/* Results Table */}
          <div className="interactive-card p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Question-Level Retrieval Evaluation Matrix</h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px]">
                    <th className="py-3 px-4 font-bold">ID</th>
                    <th className="py-3 px-4 font-sans font-bold">Evaluation Question</th>
                    <th className="py-3 px-4 font-bold">Target File & Method</th>
                    <th className="py-3 px-4 font-bold">Hit?</th>
                    <th className="py-3 px-4 font-bold">Reciprocal Rank</th>
                    <th className="py-3 px-4 font-bold">Matched Identifiers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 bg-white">
                  {benchmarkResult.results.map((r) => (
                    <tr key={r.question_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 text-slate-400 font-bold">{r.question_id}</td>
                      <td className="py-3 px-4 font-sans text-xs text-slate-900 font-medium max-w-sm leading-snug">
                        {r.question}
                      </td>
                      <td className="py-3 px-4 text-brand-700 font-semibold">
                        {r.target_file}{" "}
                        <span className="text-slate-500 font-sans text-[11px]">({r.target_function})</span>
                      </td>
                      <td className="py-3 px-4">
                        {r.is_hit ? (
                          <span className="inline-flex items-center space-x-1 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full font-sans font-bold shadow-xs">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>HIT</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 text-[10px] text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full font-sans font-bold shadow-xs">
                            <XCircle className="w-3 h-3 text-rose-600" />
                            <span>MISS</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">{r.reciprocal_rank}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {r.keywords_matched.map((kw, i) => (
                            <span
                              key={i}
                              className="text-[10px] px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 rounded-md font-semibold"
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
