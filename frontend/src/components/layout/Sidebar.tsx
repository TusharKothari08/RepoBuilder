import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { healthApi, evaluationApi } from "../../api";
import {
  LayoutDashboard,
  MessageSquareCode,
  FileSearch,
  ShieldCheck,
  BarChart3,
  Sparkles,
  Layers,
  Database,
  ArrowUpRight,
  Network,
  ShieldAlert,
  GitPullRequest,
  Settings
} from "lucide-react";

export const Sidebar: React.FC = () => {
  const [clusterStatus, setClusterStatus] = useState<"HEALTHY" | "DEGRADED" | "CHECKING">("CHECKING");
  const [latestMrr, setLatestMrr] = useState<string>("Eval");
  const [vectorBackend, setVectorBackend] = useState<string>("—");

  useEffect(() => {
    healthApi
      .check()
      .then((res) => {
        setClusterStatus(res?.status === "HEALTHY" ? "HEALTHY" : "DEGRADED");
        setVectorBackend(res?.aiService?.vector_store?.backend || "—");
      })
      .catch(() => setClusterStatus("DEGRADED"));
    evaluationApi
      .getLatest()
      .then((res) => {
        if (res && typeof res.meanReciprocalRank === "number") {
          setLatestMrr(`MRR: ${res.meanReciprocalRank.toFixed(2)}`);
        }
      })
      .catch(() => {});
  }, []);

  const primaryModules = [
    {
      to: "/",
      label: "Dashboard",
      icon: LayoutDashboard,
      badge: "Overview",
    },
    {
      to: "/assistant",
      label: "Codebase Assistant",
      icon: MessageSquareCode,
      badge: "Hybrid RAG",
    },
    {
      to: "/investigations",
      label: "Log Investigation",
      icon: FileSearch,
      badge: "Crash Triage",
    },
  ];

  const advancedModules = [
    {
      to: "/architecture",
      label: "Architecture Graph",
      icon: Network,
      badge: "Topology",
    },
    {
      to: "/security",
      label: "Security & Secrets",
      icon: ShieldAlert,
      badge: "OWASP",
    },
    {
      to: "/impact",
      label: "PR Blast Radius",
      icon: GitPullRequest,
      badge: "Simulation",
    },
  ];

  const assuranceModules = [
    {
      to: "/evaluation",
      label: "RAG Evaluation",
      icon: BarChart3,
      badge: latestMrr,
    },
    {
      to: "/health",
      label: "System Telemetry",
      icon: ShieldCheck,
      badge: "Status",
    },
  ];

  const configModules = [
    {
      to: "/settings",
      label: "Profile & Repositories",
      icon: Settings,
      badge: "Config",
    },
  ];

  return (
    <aside className="w-64 border-r border-slate-200/80 bg-white/70 backdrop-blur-md flex flex-col justify-between shrink-0 h-[calc(100vh-4rem)] select-none overflow-y-auto">
      <div className="p-4 space-y-5">
        {/* Core Capabilities */}
        <div>
          <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Core Retrieval Modules
          </div>
          <nav className="space-y-1">
            {primaryModules.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-150 group ${
                      isActive
                        ? "bg-brand-50 text-brand-700 border border-brand-200/90 shadow-sm"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
                    }`
                  }
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110 text-brand-600" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white border border-slate-200 text-slate-500 font-mono shadow-xs">
                    {item.badge}
                  </span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Advanced Intelligence */}
        <div>
          <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span>Code Intelligence</span>
          </div>
          <nav className="space-y-1">
            {advancedModules.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-150 group ${
                      isActive
                        ? "bg-brand-50 text-brand-700 border border-brand-200/90 shadow-sm"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
                    }`
                  }
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110 text-indigo-600" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white border border-slate-200 text-slate-500 font-mono shadow-xs">
                    {item.badge}
                  </span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Assurance & Telemetry */}
        <div>
          <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Assurance & Diagnostics
          </div>
          <nav className="space-y-1">
            {assuranceModules.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-150 group ${
                      isActive
                        ? "bg-brand-50 text-brand-700 border border-brand-200/90 shadow-sm"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
                    }`
                  }
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110 text-brand-600" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white border border-slate-200 text-slate-500 font-mono shadow-xs">
                    {item.badge}
                  </span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Configuration & Profile */}
        <div>
          <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Workspace & Identity
          </div>
          <nav className="space-y-1">
            {configModules.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-150 group ${
                      isActive
                        ? "bg-brand-50 text-brand-700 border border-brand-200/90 shadow-sm"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
                    }`
                  }
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110 text-slate-600 group-hover:text-brand-600" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white border border-slate-200 text-slate-500 font-mono shadow-xs">
                    {item.badge}
                  </span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Cluster Footer Telemetry Card */}
      <div className="p-3.5 m-3 rounded-2xl bg-gradient-to-br from-slate-50 to-indigo-50/40 border border-slate-200/80 space-y-2 shadow-xs">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-700 font-semibold flex items-center space-x-2">
            <span
              className={`w-2 h-2 rounded-full ${
                clusterStatus === "HEALTHY"
                  ? "bg-emerald-500 animate-pulse"
                  : clusterStatus === "DEGRADED"
                  ? "bg-amber-500"
                  : "bg-slate-400"
              }`}
            ></span>
            <span>Cluster Status</span>
          </span>
          <span
            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
              clusterStatus === "HEALTHY"
                ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                : clusterStatus === "DEGRADED"
                ? "text-amber-700 bg-amber-50 border-amber-200"
                : "text-slate-600 bg-slate-100 border-slate-200"
            }`}
          >
            {clusterStatus}
          </span>
        </div>
        <div className="text-[10px] text-slate-500 font-mono space-y-1 pt-1 border-t border-slate-200/60">
          <div className="flex justify-between">
            <span>Vector Store:</span>
            <span className="text-slate-700 font-semibold">{vectorBackend}</span>
          </div>
          <div className="flex justify-between">
            <span>Lexical Rank:</span>
            <span className="text-slate-700 font-semibold">BM25 (k1=1.5)</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
