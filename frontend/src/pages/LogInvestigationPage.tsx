import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { repoApi, investigationApi, Repository, Investigation } from "../api";
import {
  FileSearch,
  Upload,
  AlertTriangle,
  Bug,
  CheckCircle2,
  FileCode,
  ShieldAlert,
  ArrowRight,
  Clock,
  Sparkles,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  Layers,
  HelpCircle,
  Activity,
  ShieldCheck,
  CheckSquare,
  Square,
  Lock,
  FileText
} from "lucide-react";

export const LogInvestigationPage: React.FC = () => {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string>("");
  const [logText, setLogText] = useState<string>("");
  const [fileName, setFileName] = useState<string>("app.log");
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [report, setReport] = useState<Investigation | null>(null);
  const [pastReports, setPastReports] = useState<Investigation[]>([]);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});

  const navigate = useNavigate();

  useEffect(() => {
    const init = async () => {
      try {
        const repoList = await repoApi.list();
        setRepos(repoList);
        if (repoList.length > 0) {
          const first = repoList.find((r) => r.status === "COMPLETED") || repoList[0];
          setSelectedRepoId(first._id);
        }
      } catch (err) {
        console.error("Failed to load repositories:", err);
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (!selectedRepoId) return;
    const fetchPast = async () => {
      try {
        const history = await investigationApi.list(selectedRepoId);
        setPastReports(history);
      } catch (err) {
        console.error("Failed to load past investigations:", err);
      }
    };
    fetchPast();
  }, [selectedRepoId]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      setLogText((event.target?.result as string) || "");
    };
    reader.readAsText(file);
  };

  const loadSampleLog = (type: "payment" | "auth") => {
    if (type === "payment") {
      setFileName("payment_failure.log");
      setLogText(`2026-10-31 14:15:02,104 [INFO] [req_9a8b1c] Incoming charge request: customer_id=cust_102, amount_cents=5000, currency=USD
2026-10-31 14:15:02,109 [DEBUG] [req_9a8b1c] Querying customer account for cust_102
2026-10-31 14:15:02,115 [WARN] [req_9a8b1c] Customer balance cust_102 (1200 cents) insufficient for requested charge (5000 cents)
2026-10-31 14:15:02,118 [ERROR] [req_9a8b1c] Charge operation failed with InsufficientFundsError: Customer cust_102 balance 1200 is below required 5000
Traceback (most recent call last):
  File "src/payment_service.py", line 29, in process_charge
    raise InsufficientFundsError(
src.errors.InsufficientFundsError: Customer cust_102 balance 1200 is below required 5000
2026-10-31 14:15:02,122 [INFO] [req_9a8b1c] Returned HTTP 400 Bad Request to client`);
    } else {
      setFileName("auth_timeout.log");
      setLogText(`2026-10-31 16:02:11,450 [INFO] [req_77ff01] Authenticating incoming request with Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummysecret
2026-10-31 16:02:11,452 [DEBUG] [req_77ff01] Validating token signature against secret key
2026-10-31 16:02:11,454 [WARN] [req_77ff01] Token expired: expires_at timestamp is earlier than current epoch
2026-10-31 16:02:11,455 [ERROR] [req_77ff01] Token validation failed in auth module
Traceback (most recent call last):
  File "src/auth.py", line 42, in validate_token
    raise ValueError("Session token expired or signature invalid")
ValueError: Session token expired or signature invalid
2026-10-31 16:02:11,458 [INFO] [req_77ff01] Returned HTTP 401 Unauthorized`);
    }
  };

  const handleRunInvestigation = async () => {
    if (!selectedRepoId || !logText.trim() || analyzing) return;
    setAnalyzing(true);
    setReport(null);
    setCompletedSteps({});

    try {
      const result = await investigationApi.analyze({
        repoId: selectedRepoId,
        logContent: logText,
        fileName,
      });
      setReport(result);
      setPastReports((prev) => [result, ...prev]);
    } catch (err: any) {
      alert("Investigation failed: " + (err.response?.data?.error?.message || err.message));
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleStep = (idx: number) => {
    setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-rose-600 uppercase tracking-widest mb-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Root Cause Incident Triage</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center space-x-3">
            <span>Log Investigation Studio</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Upload production error logs or paste stack traces. RepoPilot AI extracts file coordinates, redacts credentials, correlates with indexed code, and generates an evidence-backed hypothesis report.
          </p>
        </div>

        <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-xs font-semibold text-emerald-800 shadow-sm">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          <span>Automatic Secret Redaction Active</span>
        </div>
      </div>

      {/* Control Cockpit */}
      <div className="glass-panel rounded-2xl p-6 space-y-5 shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1 max-w-md">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Target Codebase Repository
            </label>
            <select
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              className="w-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 shadow-xs transition-all"
            >
              {repos.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.fullName} ({r.totalChunks} chunks indexed)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-2.5">
            <span className="text-xs font-semibold text-slate-500">Load Crash Preset:</span>
            <button
              onClick={() => loadSampleLog("payment")}
              className="px-3.5 py-2 text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl transition-all shadow-xs hover:shadow-sm"
            >
              Payment Error Log
            </button>
            <button
              onClick={() => loadSampleLog("auth")}
              className="px-3.5 py-2 text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-xl transition-all shadow-xs hover:shadow-sm"
            >
              Auth Timeout Log
            </button>
          </div>
        </div>

        {/* Textarea Area */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-700 flex items-center space-x-2">
              <span>Log Extract Content (.log or .txt)</span>
              <span className="text-[11px] text-slate-500 font-mono">({fileName})</span>
            </span>
            <label className="cursor-pointer text-xs text-brand-600 hover:text-brand-700 font-semibold flex items-center space-x-1.5 px-3 py-1 bg-brand-50 hover:bg-brand-100 border border-brand-200/60 rounded-lg transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose File</span>
              <input
                type="file"
                accept=".log,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
          <textarea
            value={logText}
            onChange={(e) => setLogText(e.target.value)}
            rows={7}
            placeholder="Paste application log content with error messages or stack traces here..."
            className="w-full p-4 font-mono text-xs bg-slate-50/80 hover:bg-white focus:bg-white border border-slate-200 rounded-2xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 shadow-xs leading-relaxed transition-all"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center space-x-4 text-xs font-mono text-slate-500">
            <span>Lines: {logText.split("\n").filter(Boolean).length}</span>
            <span>·</span>
            <span>Size: {(new Blob([logText]).size / 1024).toFixed(1)} KB</span>
          </div>

          <button
            onClick={handleRunInvestigation}
            disabled={analyzing || !logText.trim() || !selectedRepoId}
            className="px-6 py-2.5 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 hover:from-rose-500 hover:to-amber-400 disabled:opacity-50 text-white font-semibold text-xs rounded-xl flex items-center space-x-2 transition-all shadow-md hover:shadow-lg transform active:scale-95"
          >
            {analyzing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Bug className="w-4 h-4" />
            )}
            <span>{analyzing ? "Correlating Codebase..." : "Investigate Root Cause"}</span>
          </button>
        </div>
      </div>

      {/* Investigation Results */}
      {report && (
        <div className="space-y-6 animate-slide-up">
          {/* Executive Metrics Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="interactive-card p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Analyzed Lines</span>
              <div className="text-2xl font-extrabold text-slate-900 mt-2 font-mono">{report.totalLogLines}</div>
            </div>
            <div className="interactive-card p-5 border-l-4 border-l-rose-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">Detected Errors</span>
              <div className="text-2xl font-extrabold text-rose-600 mt-2 font-mono">{report.errorCount}</div>
            </div>
            <div className="interactive-card p-5 border-l-4 border-l-sky-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600">Parsed Stack Frames</span>
              <div className="text-2xl font-extrabold text-sky-600 mt-2 font-mono">{report.parsedStackTraces.length}</div>
            </div>
            <div className="interactive-card p-5 border-l-4 border-l-emerald-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Correlation Latency</span>
              <div className="text-2xl font-extrabold text-emerald-600 mt-2 font-mono">{report.analysisLatencyMs} ms</div>
            </div>
          </div>

          {/* Extracted Stack Traces */}
          {report.parsedStackTraces.length > 0 && (
            <div className="interactive-card p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                <FileCode className="w-4 h-4 text-brand-600" />
                <span>Extracted Stack Trace Frames</span>
              </h3>
              <div className="space-y-2">
                {report.parsedStackTraces.map((st, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-mono hover:bg-slate-100/60 transition-colors"
                  >
                    <div className="flex items-center space-x-2.5">
                      <span className="text-slate-400 font-bold">#{idx + 1}</span>
                      <span className="text-brand-700 font-semibold">{st.filePath}</span>
                      <span className="text-slate-500">:line {st.lineNumber}</span>
                      {st.functionName && (
                        <span className="text-amber-700 font-sans text-[11px] font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          ({st.functionName}())
                        </span>
                      )}
                    </div>
                    {st.matchedInRepo && (
                      <span className="text-[10px] font-sans font-bold bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-0.5 rounded-full shadow-xs">
                        MATCHED IN CODEBASE
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6-Section Evidence & Hypothesis Report */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Section 1 & 2: Observed Log Evidence & Code Evidence */}
            <div className="interactive-card p-6 space-y-6">
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center space-x-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  <span>1. Observed Log Evidence</span>
                </h4>
                <ul className="space-y-1.5 text-xs text-rose-800 font-mono bg-rose-50/70 p-4 rounded-xl border border-rose-200/80">
                  {(report.reportSections?.section_1_observed_log_evidence || []).map((item: string, i: number) => (
                    <li key={i} className="truncate">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center space-x-2">
                  <Layers className="w-4 h-4 text-sky-600" />
                  <span>2. Correlated Code Evidence</span>
                </h4>
                <div className="space-y-2 text-xs">
                  {(report.reportSections?.section_2_relevant_source_code_evidence || []).map((codeItem: string, i: number) => (
                    <div key={i} className="p-3 bg-sky-50/60 border border-sky-200/80 rounded-xl text-sky-800 font-mono flex items-center justify-between">
                      <span>{codeItem}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-sky-500" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 3: Root Cause Hypotheses */}
            <div className="interactive-card p-6 space-y-4">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
                <Bug className="w-4 h-4 text-rose-500" />
                <span>3. Root-Cause Hypotheses</span>
              </h4>

              <div className="space-y-3.5">
                {report.hypotheses.map((hyp) => (
                  <div
                    key={hyp.hypothesisId}
                    className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-3 hover:bg-white hover:shadow-card transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{hyp.title}</span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          hyp.probability === "HIGH"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {hyp.probability} PROBABILITY
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{hyp.explanation}</p>

                    <div className="pt-2.5 border-t border-slate-200/80 text-xs">
                      <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                        Suggested Resolution:
                      </span>
                      <p className="text-emerald-700 font-medium text-xs mt-1 leading-relaxed">
                        {hyp.suggestedFix}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 5: Interactive Debugging Checklist */}
            <div className="interactive-card p-6 space-y-4">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>5. Recommended Debugging Steps</span>
              </h4>
              <div className="space-y-2">
                {(report.reportSections?.section_5_recommended_debugging_steps || []).map((step: string, i: number) => {
                  const isChecked = completedSteps[i];
                  return (
                    <div
                      key={i}
                      onClick={() => toggleStep(i)}
                      className={`p-3 border rounded-xl text-xs flex items-start space-x-3 cursor-pointer transition-all ${
                        isChecked
                          ? "border-emerald-300 bg-emerald-50/70 text-slate-500 line-through"
                          : "border-slate-200/90 bg-white hover:border-slate-300 text-slate-700 hover:shadow-xs"
                      }`}
                    >
                      {isChecked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <span className="leading-relaxed">{step}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 6: Missing Information & Uncertainty */}
            <div className="interactive-card p-6 space-y-4">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
                <HelpCircle className="w-4 h-4 text-purple-600" />
                <span>6. Missing Information & Uncertainty</span>
              </h4>
              <ul className="space-y-2 text-xs text-slate-600">
                {(report.reportSections?.section_6_missing_information_and_uncertainty || []).map((note: string, i: number) => (
                  <li key={i} className="p-3 bg-purple-50/50 border border-purple-200/70 rounded-xl leading-relaxed text-purple-900">
                    • {note}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
