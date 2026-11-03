import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { repoApi, securityApi, Repository, SecurityAuditData, SecurityFinding } from "../api";
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Bug,
  CheckCircle2,
  Lock,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  Code2,
  FileCode,
  Download,
  Filter,
  Flame,
  Zap
} from "lucide-react";

export const SecurityAuditPage: React.FC = () => {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [auditData, setAuditData] = useState<SecurityAuditData | null>(null);
  const [selectedSeverity, setSelectedSeverity] = useState<string>("ALL");
  const [copiedPatchId, setCopiedPatchId] = useState<string | null>(null);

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

  const runAudit = async (repoId: string) => {
    if (!repoId) return;
    setLoading(true);
    try {
      const data = await securityApi.scan(repoId);
      setAuditData(data);
    } catch (err: any) {
      console.error("Failed to run security scan:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedRepoId) {
      runAudit(selectedRepoId);
    }
  }, [selectedRepoId]);

  const handleCopyPatch = (patchText: string, findingId: string) => {
    navigator.clipboard.writeText(patchText);
    setCopiedPatchId(findingId);
    setTimeout(() => setCopiedPatchId(null), 2000);
  };

  const handleExportMarkdown = () => {
    if (!auditData) return;
    const content = `# RepoPilot AI — Codebase Security Audit Report
Repository ID: ${auditData.repo_id}
Security Score: ${auditData.security_score}/100
Scanned Files: ${auditData.total_scanned_files}
Scan Duration: ${auditData.scan_duration_ms} ms

## Executive Summary
- Critical Vulnerabilities: ${auditData.critical_count}
- High Severity Issues: ${auditData.high_count}
- Medium Severity Issues: ${auditData.medium_count}
- Low Severity Warnings: ${auditData.low_count}

## Detailed Findings & Remediation Patches
${auditData.findings.map((f, i) => `
### ${i + 1}. [${f.severity}] ${f.title}
- **Category:** ${f.category} (${f.cwe_id})
- **Location:** \`${f.file_path}:${f.start_line}\`
- **Explanation:** ${f.explanation}
- **Remediation Guidance:** ${f.remediation_guidance}

\`\`\`diff
${f.recommended_patch}
\`\`\`
`).join("\n")}
`;

    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `security_audit_${auditData.repo_id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredFindings = auditData?.findings.filter((f) => {
    if (selectedSeverity === "ALL") return true;
    return f.severity === selectedSeverity;
  }) || [];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-rose-600 uppercase tracking-widest mb-1">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
            <span>Automated OWASP & Secret Vulnerability Audit</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center space-x-3">
            <span>Security & Code Quality Studio</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Real-time static code audit identifying hardcoded secrets, injection vectors, cryptographic flaws, and unhandled boundary errors with auto-generated diff patches.
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <select
            value={selectedRepoId}
            onChange={(e) => setSelectedRepoId(e.target.value)}
            className="bg-white border border-slate-200 text-xs font-semibold text-slate-800 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-brand-500 shadow-xs cursor-pointer"
          >
            {repos.map((r) => (
              <option key={r._id} value={r._id}>
                {r.fullName} ({r.totalFiles} files)
              </option>
            ))}
          </select>

          {auditData && (
            <button
              onClick={handleExportMarkdown}
              className="px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-slate-700 hover:text-slate-900 text-xs font-bold flex items-center space-x-2 shadow-xs transition-all"
            >
              <Download className="w-3.5 h-3.5 text-brand-600" />
              <span>Export Report</span>
            </button>
          )}

          <button
            onClick={() => runAudit(selectedRepoId)}
            className="p-2.5 bg-brand-600 hover:bg-brand-500 text-white rounded-xl shadow-xs transition-all"
            title="Re-run security audit"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-20 text-center glass-panel rounded-3xl space-y-3">
          <RefreshCw className="w-7 h-7 text-rose-600 animate-spin mx-auto" />
          <p className="text-xs text-slate-500 font-semibold">Running multi-vector security & secret audit...</p>
        </div>
      ) : !auditData ? (
        <div className="p-16 text-center glass-panel rounded-3xl border-dashed border-slate-300">
          <ShieldAlert className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">No security audit data available</h3>
          <p className="text-xs text-slate-500 mt-1">Please select an indexed repository to initiate the scan.</p>
        </div>
      ) : (
        <div className="space-y-6 animate-slide-up">
          {/* Security Score & Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="interactive-card p-5 border-l-4 border-l-brand-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Security Score</span>
              <div className="text-3xl font-extrabold text-brand-600 mt-2 font-mono">
                {auditData.security_score}<span className="text-base font-normal text-slate-400">/100</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {auditData.security_score >= 80 ? "Grade: Strong" : "Needs Attention"}
              </div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-rose-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Critical Issues</span>
              <div className="text-3xl font-extrabold text-rose-600 mt-2 font-mono">
                {auditData.critical_count}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Immediate patch required</div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-amber-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">High Severity</span>
              <div className="text-3xl font-extrabold text-amber-600 mt-2 font-mono">
                {auditData.high_count}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Injection & TLS risks</div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-sky-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700">Medium & Warnings</span>
              <div className="text-3xl font-extrabold text-sky-600 mt-2 font-mono">
                {auditData.medium_count + auditData.low_count}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Exceptions & hygiene</div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-emerald-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Scanned Files</span>
              <div className="text-3xl font-extrabold text-slate-900 mt-2 font-mono">
                {auditData.total_scanned_files}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">in {auditData.scan_duration_ms} ms</div>
            </div>
          </div>

          {/* Severity Filter Pills */}
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-slate-500 mr-2 flex items-center space-x-1.5">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter by Severity:</span>
            </span>
            {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((sev) => (
              <button
                key={sev}
                onClick={() => setSelectedSeverity(sev)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  selectedSeverity === sev
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          {/* Findings List */}
          <div className="space-y-4">
            {filteredFindings.length === 0 ? (
              <div className="p-12 text-center glass-panel rounded-2xl space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <h3 className="text-sm font-bold text-slate-800">No vulnerabilities found for this filter</h3>
                <p className="text-xs text-slate-500">All scanned files meet the compliance rules for this severity level.</p>
              </div>
            ) : (
              filteredFindings.map((finding) => (
                <div
                  key={finding.finding_id}
                  className="interactive-card p-6 space-y-4 hover:border-slate-300"
                >
                  {/* Finding Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center space-x-3">
                      <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                        finding.severity === "CRITICAL" ? "bg-rose-100 text-rose-800 border border-rose-300" :
                        finding.severity === "HIGH" ? "bg-amber-100 text-amber-800 border border-amber-300" :
                        finding.severity === "MEDIUM" ? "bg-sky-100 text-sky-800 border border-sky-300" :
                        "bg-slate-100 text-slate-700 border border-slate-300"
                      }`}>
                        {finding.severity}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 font-sans">
                        {finding.title}
                      </h3>
                    </div>

                    <div className="flex items-center space-x-2 text-xs font-mono text-slate-500">
                      <FileCode className="w-3.5 h-3.5 text-brand-600" />
                      <span className="font-semibold text-slate-800">{finding.file_path}</span>
                      <span>:line {finding.start_line}</span>
                    </div>
                  </div>

                  {/* Explanation & Category */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="md:col-span-2 space-y-2">
                      <p className="text-slate-600 leading-relaxed">{finding.explanation}</p>
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 font-mono text-[11px]">
                        <span className="text-slate-400 select-none mr-2">Vulnerable snippet:</span>
                        <code className="text-rose-700 font-bold">{finding.code_snippet}</code>
                      </div>
                    </div>

                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-[11px]">
                      <div>
                        <span className="text-slate-400 font-bold uppercase">OWASP Category:</span>
                        <div className="font-semibold text-slate-800 mt-0.5">{finding.category}</div>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold uppercase">CWE Reference:</span>
                        <div className="font-mono font-bold text-brand-600 mt-0.5">{finding.cwe_id}</div>
                      </div>
                    </div>
                  </div>

                  {/* Unified Diff Patch Box */}
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                        <Code2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Recommended Remediation Unified Diff Patch:</span>
                      </span>

                      <button
                        onClick={() => handleCopyPatch(finding.recommended_patch, finding.finding_id)}
                        className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 flex items-center space-x-1.5 shadow-xs transition-all"
                      >
                        {copiedPatchId === finding.finding_id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-600 font-bold">Copied Patch</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Unified Patch</span>
                          </>
                        )}
                      </button>
                    </div>

                    <pre className="p-4 bg-slate-900 rounded-xl font-mono text-xs overflow-x-auto text-slate-200 leading-relaxed shadow-inner">
                      {finding.recommended_patch.split("\n").map((line, idx) => {
                        let colorClass = "text-slate-300";
                        if (line.startsWith("+")) colorClass = "text-emerald-400 font-bold bg-emerald-950/40";
                        else if (line.startsWith("-")) colorClass = "text-rose-400 font-bold bg-rose-950/40";
                        else if (line.startsWith("@")) colorClass = "text-sky-400";

                        return (
                          <div key={idx} className={colorClass}>
                            {line || " "}
                          </div>
                        );
                      })}
                    </pre>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
