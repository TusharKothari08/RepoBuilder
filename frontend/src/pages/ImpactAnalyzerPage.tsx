import React, { useState, useEffect } from "react";
import { repoApi, impactApi, Repository, ImpactData } from "../api";
import {
  GitPullRequest,
  AlertTriangle,
  Flame,
  CheckCircle2,
  Copy,
  Check,
  RefreshCw,
  Code2,
  FileCode,
  ShieldAlert,
  ArrowRight,
  Sparkles,
  Zap
} from "lucide-react";

export const ImpactAnalyzerPage: React.FC = () => {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string>("");
  const [targetFile, setTargetFile] = useState<string>("");
  const [gitDiff, setGitDiff] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [impactResult, setImpactResult] = useState<ImpactData | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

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

  const runAnalysis = async () => {
    if (!selectedRepoId) return;
    setLoading(true);
    try {
      const data = await impactApi.analyze(selectedRepoId, {
        targetFile: targetFile.trim() || undefined,
        gitDiff: gitDiff.trim() || undefined,
      });
      setImpactResult(data);
    } catch (err: any) {
      alert("Impact analysis failed: " + (err.response?.data?.error?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-amber-600 uppercase tracking-widest mb-1">
            <GitPullRequest className="w-3.5 h-3.5 text-amber-600" />
            <span>PR & Git Commit Blast Radius Simulation</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center space-x-3">
            <span>Change Impact & Regression Studio</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Predict the cascading blast radius of proposed code modifications, detect downstream breaking dependencies, and auto-generate targeted unit tests.
          </p>
        </div>

        <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 shadow-sm">
          <Zap className="w-3.5 h-3.5 text-amber-600" />
          <span>Dependency Call-Graph Analysis</span>
        </div>
      </div>

      {/* Control Cockpit */}
      <div className="glass-panel rounded-2xl p-6 space-y-5 shadow-card">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Target Codebase Repository
            </label>
            <select
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              className="w-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-brand-500 shadow-xs"
            >
              {repos.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.fullName} ({r.totalFiles} files)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Target File to Modify (or leave blank to inspect primary service)
            </label>
            <input
              type="text"
              value={targetFile}
              onChange={(e) => setTargetFile(e.target.value)}
              placeholder="e.g. src/auth.py or src/payment_service.py"
              className="w-full bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 rounded-xl px-3.5 py-2.5 focus:outline-none focus:bg-white focus:border-brand-500 shadow-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
            <span>Optional: Paste Git Diff / PR Patch Content</span>
            <span className="text-[10px] text-slate-400 font-normal">Unified diff format</span>
          </label>
          <textarea
            value={gitDiff}
            onChange={(e) => setGitDiff(e.target.value)}
            rows={4}
            placeholder="--- a/src/auth.py&#10;+++ b/src/auth.py&#10;@@ -10,3 +10,4 @@&#10;- def validate_token(t):&#10;+ def validate_token(t, clock_skew=60):"
            className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:border-brand-500 shadow-xs"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={runAnalysis}
            disabled={loading || !selectedRepoId}
            className="px-6 py-2.5 bg-gradient-to-r from-amber-600 via-amber-500 to-rose-600 hover:from-amber-500 hover:to-rose-500 disabled:opacity-50 text-white font-semibold text-xs rounded-xl flex items-center space-x-2 transition-all shadow-md hover:shadow-lg"
          >
            {loading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Flame className="w-4 h-4" />
            )}
            <span>{loading ? "Calculating Blast Radius..." : "Simulate PR Blast Radius"}</span>
          </button>
        </div>
      </div>

      {/* Results View */}
      {impactResult && (
        <div className="space-y-6 animate-slide-up">
          {/* Executive Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`interactive-card p-5 border-l-4 ${
              impactResult.risk_classification === "HIGH" ? "border-l-rose-500" :
              impactResult.risk_classification === "MEDIUM" ? "border-l-amber-500" :
              "border-l-emerald-500"
            }`}>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Blast Radius Index</span>
              <div className="text-3xl font-extrabold text-slate-900 mt-2 font-mono flex items-center space-x-2">
                <span>{impactResult.blast_radius_score}</span>
                <span className="text-sm font-normal text-slate-400">/100</span>
              </div>
              <div className="text-[11px] font-bold text-amber-600 mt-1">
                Risk Classification: {impactResult.risk_classification}
              </div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-brand-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Affected Downstream Files</span>
              <div className="text-3xl font-extrabold text-brand-600 mt-2 font-mono">
                {impactResult.affected_modules_count}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Direct caller dependencies</div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-emerald-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Target Module</span>
              <div className="text-sm font-bold text-slate-900 mt-3 font-mono truncate">
                {impactResult.target_file}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Under modification inspection</div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-purple-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">Recommended Checks</span>
              <div className="text-3xl font-extrabold text-purple-600 mt-2 font-mono">
                {impactResult.recommended_regression_tests.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Targeted regression tests</div>
            </div>
          </div>

          {/* Downstream Impact Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="interactive-card p-6 space-y-4">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Affected Downstream Dependencies ({impactResult.downstream_impacts.length})</span>
              </h3>

              <div className="space-y-2.5">
                {impactResult.downstream_impacts.length === 0 ? (
                  <p className="text-xs text-slate-500 italic p-4 bg-slate-50 rounded-xl">
                    No direct downstream consumers detected for this isolated module.
                  </p>
                ) : (
                  impactResult.downstream_impacts.map((ds, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-brand-700">{ds.file_path}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          ds.risk_level === "HIGH" ? "bg-rose-50 text-rose-700 border border-rose-200" :
                          "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}>
                          {ds.risk_level} RISK
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">{ds.reason}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Recommended Regression Tests */}
              <div className="pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Regression Testing Checklist:
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-600">
                  {impactResult.recommended_regression_tests.map((test, i) => (
                    <li key={i} className="flex items-center space-x-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{test}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Auto-Generated Unit Test Suite */}
            <div className="interactive-card p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center space-x-2">
                  <Code2 className="w-4 h-4 text-emerald-600" />
                  <span>Auto-Generated Regression Unit Test Suite</span>
                </h3>

                <button
                  onClick={() => handleCopyCode(impactResult.suggested_unit_test_code)}
                  className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 flex items-center space-x-1.5 shadow-xs transition-all"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-600 font-bold">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Test Code</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="p-4 bg-slate-900 rounded-xl font-mono text-xs overflow-x-auto text-emerald-400 leading-relaxed shadow-inner">
                {impactResult.suggested_unit_test_code}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
