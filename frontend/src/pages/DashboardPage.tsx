import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { repoApi, evaluationApi, healthApi, EvaluationSummary, Repository } from "../api";
import {
  GitBranch,
  FolderGit2,
  Cpu,
  Layers,
  Plus,
  ArrowRight,
  ExternalLink,
  Trash2,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileSearch,
  Sparkles,
  MessageSquareCode,
  ShieldCheck,
  TrendingUp,
  Code2,
  Zap,
  Github,
  Settings
} from "lucide-react";

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [repos, setRepos] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [repoUrl, setRepoUrl] = useState("");
  const [branch, setBranch] = useState("main");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [latestEval, setLatestEval] = useState<EvaluationSummary | null>(null);
  const [systemStatus, setSystemStatus] = useState<"HEALTHY" | "DEGRADED" | "CHECKING">("CHECKING");

  const navigate = useNavigate();

  const fetchRepos = async () => {
    try {
      const data = await repoApi.list();
      setRepos(data);
    } catch (err) {
      console.error("Failed to load repositories:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRepos();
    evaluationApi.getLatest().then(setLatestEval).catch(() => setLatestEval(null));
    healthApi
      .check()
      .then((res) => setSystemStatus(res?.status === "HEALTHY" ? "HEALTHY" : "DEGRADED"))
      .catch(() => setSystemStatus("DEGRADED"));
    const interval = setInterval(() => {
      setRepos((current) => {
        const hasActive = current.some((r) =>
          ["QUEUED", "DOWNLOADING", "INDEXING"].includes(r.status)
        );
        if (hasActive) {
          fetchRepos();
        }
        return current;
      });
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const handleImport = async (urlToImport?: string) => {
    const targetUrl = urlToImport || repoUrl;
    if (!targetUrl.trim()) return;

    setImportError(null);
    setImporting(true);
    try {
      await repoApi.import({ url: targetUrl, branch: branch || "main" });
      setImportModalOpen(false);
      setRepoUrl("");
      await fetchRepos();
    } catch (err: any) {
      setImportError(err.response?.data?.error?.message || "Failed to import repository.");
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = async (repoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this repository and its vector indices?")) return;
    try {
      await repoApi.delete(repoId);
      await fetchRepos();
    } catch (err: any) {
      alert("Failed to delete repository: " + err.message);
    }
  };

  const handleRetry = async (repoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await repoApi.retry(repoId);
      await fetchRepos();
    } catch (err: any) {
      alert("Failed to retry ingestion: " + (err.response?.data?.error?.message || err.message));
    }
  };

  // Metrics
  const totalRepos = repos.length;
  const completedRepos = repos.filter((r) => r.status === "COMPLETED").length;
  const totalChunks = repos.reduce((acc, r) => acc + (r.totalChunks || 0), 0);
  const totalFiles = repos.reduce((acc, r) => acc + (r.totalFiles || 0), 0);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in font-sans">
      {/* Top Hero Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-200/80">
        <div>
          <div className="flex items-center space-x-2 text-xs font-bold text-brand-600 uppercase tracking-widest mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-brand-600" />
            <span>Developer Codebase Intelligence</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center space-x-3">
            <span>Engineering Dashboard</span>
            <span
              className={`text-[11px] font-bold px-3 py-0.5 rounded-full flex items-center space-x-1.5 shadow-xs border ${
                systemStatus === "HEALTHY"
                  ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                  : systemStatus === "DEGRADED"
                  ? "text-amber-700 bg-amber-50 border-amber-200"
                  : "text-slate-600 bg-slate-100 border-slate-200"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  systemStatus === "HEALTHY"
                    ? "bg-emerald-500 animate-pulse"
                    : systemStatus === "DEGRADED"
                    ? "bg-amber-500"
                    : "bg-slate-400"
                }`}
              ></span>
              <span>
                {systemStatus === "HEALTHY"
                  ? "All Systems Operational"
                  : systemStatus === "DEGRADED"
                  ? "System Degraded"
                  : "Checking Status"}
              </span>
            </span>
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
            Ingest repositories with AST-aware structural chunking, perform hybrid dense-lexical RAG search, and investigate production crash logs with grounded citations.
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={() => setImportModalOpen(true)}
            className="px-4.5 py-2.5 text-xs font-bold bg-brand-600 hover:bg-brand-500 text-white rounded-xl flex items-center space-x-2 transition-all shadow-card hover:shadow-card-hover hover:-translate-y-0.5"
          >
            <Plus className="w-4 h-4" />
            <span>Import Repository</span>
          </button>
        </div>
      </div>

      {/* Hero Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="glass-panel rounded-2xl p-6 hover:shadow-card-hover transition-all duration-300 group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Repositories</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 group-hover:scale-110 transition-transform">
              <FolderGit2 className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">{totalRepos}</div>
          <div className="text-xs text-slate-500 mt-1.5 flex items-center space-x-1.5">
            <span className="text-emerald-600 font-bold">{completedRepos} indexed</span>
            <span>· ready in vector store</span>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6 hover:shadow-card-hover transition-all duration-300 group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Indexed Chunks</span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600 group-hover:scale-110 transition-transform">
              <Layers className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">{totalChunks.toLocaleString()}</div>
          <div className="text-xs text-slate-500 mt-1.5 flex items-center space-x-1.5">
            <span className="text-sky-600 font-bold">Normalized L2 Vectors</span>
            <span>· line-mapped</span>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6 hover:shadow-card-hover transition-all duration-300 group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Analyzed Files</span>
            <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 group-hover:scale-110 transition-transform">
              <Cpu className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">{totalFiles.toLocaleString()}</div>
          <div className="text-xs text-slate-500 mt-1.5 flex items-center space-x-1.5">
            <span className="text-purple-600 font-bold">AST Structure Aware</span>
            <span>· multi-language</span>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6 hover:shadow-card-hover transition-all duration-300 group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Retrieval Accuracy</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform">
              <TrendingUp className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-emerald-600 mt-3 tracking-tight">
            {latestEval ? `${Math.round(latestEval.recallAtK * 100)}%` : "—"}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 flex items-center space-x-1.5">
            {latestEval ? (
              <>
                <span className="text-slate-700 font-bold">MRR: {latestEval.meanReciprocalRank.toFixed(2)}</span>
                <span>· Latest Benchmark</span>
              </>
            ) : (
              <Link to="/evaluation" className="text-brand-600 font-semibold hover:underline">
                Run benchmark to measure
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Real Developer Profile & GitHub Integration Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-7 shadow-xl border border-slate-800">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center space-x-2.5">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                Personal Developer Environment
              </span>
              <span className="text-xs text-slate-400">
                Logged in as <strong className="text-white font-semibold">{user?.fullName || user?.username}</strong> {user?.title ? `(${user.title})` : ""}
              </span>
            </div>
            <h2 className="text-xl font-extrabold tracking-tight text-white flex items-center space-x-2.5">
              <Github className="w-6 h-6 text-indigo-400" />
              <span>Connect Your Real GitHub Repositories</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Index your public GitHub codebases with 1 click. Extract structural AST chunks, query code in natural language, evaluate architecture topology, and audit OWASP vulnerabilities on your actual personal projects.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/settings"
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold flex items-center space-x-2 transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5"
            >
              <Github className="w-4 h-4 text-slate-900" />
              <span>Discover My Repositories</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/settings"
              className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center space-x-2 transition-all"
            >
              <Settings className="w-4 h-4 text-slate-400" />
              <span>Profile & Keys</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Repositories Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">Active Workspaces & Repositories</h2>
            <span className="px-2.5 py-0.5 text-xs font-mono font-bold rounded-full bg-slate-100 border border-slate-200 text-slate-600">
              {repos.length}
            </span>
          </div>
          <button
            onClick={fetchRepos}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center space-x-1.5 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Status</span>
          </button>
        </div>

        {loading ? (
          <div className="p-16 text-center glass-panel rounded-2xl space-y-3">
            <RefreshCw className="w-6 h-6 text-brand-600 animate-spin mx-auto" />
            <p className="text-xs text-slate-500 font-semibold">Synchronizing repository catalog...</p>
          </div>
        ) : repos.length === 0 ? (
          <div className="p-16 text-center glass-panel rounded-3xl border-dashed border-slate-300 space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto text-indigo-500 shadow-sm">
              <FolderGit2 className="w-7 h-7" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h3 className="text-base font-bold text-slate-900">No repositories connected yet</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Connect your first public GitHub repository to start exploring RAG reasoning, dependency topology, and security audits.
              </p>
            </div>
            <div className="flex items-center justify-center space-x-3 pt-2">
              <button
                onClick={() => setImportModalOpen(true)}
                className="px-4 py-2.5 text-xs font-bold bg-brand-600 hover:bg-brand-500 text-white rounded-xl flex items-center space-x-2 transition-all shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Import GitHub Repo</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {repos.map((repo) => {
              const isReady = repo.status === "COMPLETED";
              const isProcessing = ["QUEUED", "DOWNLOADING", "INDEXING"].includes(repo.status);

              return (
                <div
                  key={repo._id}
                  onClick={() => isReady && navigate(`/assistant/${repo._id}`)}
                  className={`glass-panel rounded-2xl p-6 flex flex-col justify-between transition-all duration-300 group ${
                    isReady
                      ? "cursor-pointer hover:border-brand-300 hover:shadow-card-hover hover:-translate-y-1"
                      : ""
                  }`}
                >
                  <div className="space-y-4">
                    {/* Header: Name and Status */}
                    <div className="flex items-start justify-between">
                      <div className="truncate pr-3">
                        <div className="text-sm font-bold text-slate-900 group-hover:text-brand-600 transition-colors truncate">
                          {repo.fullName}
                        </div>
                        <div className="flex items-center space-x-2 text-[11px] text-slate-500 mt-1">
                          <span className="inline-flex items-center space-x-1 font-mono text-[10px] px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200">
                            <GitBranch className="w-3 h-3 text-slate-500" />
                            <span>{repo.branch}</span>
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            SHA: {repo.commitSha ? repo.commitSha.slice(0, 7) : "HEAD"}
                          </span>
                        </div>
                      </div>

                      {/* Status Badges */}
                      {repo.status === "COMPLETED" && (
                        <span className="shrink-0 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full flex items-center space-x-1.5 shadow-xs">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Indexed</span>
                        </span>
                      )}
                      {isProcessing && (
                        <span className="shrink-0 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full flex items-center space-x-1.5">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
                          <span>{repo.status}</span>
                        </span>
                      )}
                      {repo.status === "FAILED" && (
                        <span className="shrink-0 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full flex items-center space-x-1.5">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Failed</span>
                        </span>
                      )}
                    </div>

                    {repo.errorMessage && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 leading-snug">
                        {repo.errorMessage}
                      </div>
                    )}

                    {/* Stats Box */}
                    <div className="grid grid-cols-2 gap-2 p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-mono">
                      <div>
                        <div className="text-[10px] uppercase font-bold text-slate-400">Source Files</div>
                        <div className="text-sm font-bold text-slate-800 mt-0.5">{repo.totalFiles}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase font-bold text-slate-400">Vector Chunks</div>
                        <div className="text-sm font-bold text-brand-600 mt-0.5">{repo.totalChunks}</div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100">
                    <div className="flex items-center space-x-1 text-xs text-slate-400 font-medium">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{new Date(repo.createdAt).toLocaleDateString()}</span>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={(e) => handleDelete(repo._id, e)}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Delete repository and vectors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      {repo.status === "FAILED" && (
                        <button
                          onClick={(e) => handleRetry(repo._id, e)}
                          className="px-3 py-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl flex items-center space-x-1.5 transition-all"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Retry</span>
                        </button>
                      )}

                      {isReady && (
                        <Link
                          to={`/assistant/${repo._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="px-3.5 py-1.5 text-xs font-bold text-white bg-brand-600 hover:bg-brand-500 rounded-xl flex items-center space-x-1.5 transition-all shadow-sm hover:shadow"
                        >
                          <MessageSquareCode className="w-3.5 h-3.5" />
                          <span>Explore</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                  <FolderGit2 className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Import Codebase Repository</h3>
              </div>
              <button
                onClick={() => setImportModalOpen(false)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors"
              >
                ✕
              </button>
            </div>

            {importError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start space-x-2.5 font-medium">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  GitHub Repository URL
                </label>
                <input
                  type="text"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repository"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/10 font-mono transition-all"
                />
                <div className="flex items-center space-x-2 mt-2.5">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Example Public Repo:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRepoUrl("https://github.com/expressjs/express");
                      setBranch("master");
                    }}
                    className="text-[11px] font-mono font-semibold text-sky-800 hover:text-sky-900 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-md transition-colors"
                  >
                    expressjs/express
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Branch / Tag Reference
                </label>
                <input
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="main"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/10 font-mono transition-all"
                />
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importing || !repoUrl.trim()}
                onClick={() => handleImport()}
                className="px-5 py-2.5 text-xs font-bold bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white rounded-xl flex items-center space-x-2 transition-all shadow-sm"
              >
                {importing && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{importing ? "Downloading & Ingesting..." : "Start Ingestion"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
