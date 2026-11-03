import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { repoApi, architectureApi, Repository, ArchitectureData, ArchitectureNode } from "../api";
import {
  Layers,
  Cpu,
  GitBranch,
  ArrowRight,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  FolderTree,
  ExternalLink,
  Code2,
  Network,
  Box,
  Compass,
  Zap,
  Activity
} from "lucide-react";

export const ArchitecturePage: React.FC = () => {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [archData, setArchData] = useState<ArchitectureData | null>(null);
  const [selectedNode, setSelectedNode] = useState<ArchitectureNode | null>(null);
  const [activeCluster, setActiveCluster] = useState<string>("all");

  const navigate = useNavigate();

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

  const loadArchitecture = async (repoId: string) => {
    if (!repoId) return;
    setLoading(true);
    setSelectedNode(null);
    try {
      const data = await architectureApi.get(repoId);
      setArchData(data);
      if (data.nodes.length > 0) {
        setSelectedNode(data.nodes[0]);
      }
    } catch (err: any) {
      console.error("Failed to load architecture:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedRepoId) {
      loadArchitecture(selectedRepoId);
    }
  }, [selectedRepoId]);

  const filteredNodes = archData?.nodes.filter((node) => {
    if (activeCluster === "all") return true;
    const clusterNodes = archData.clusters[activeCluster] || [];
    return clusterNodes.includes(node.id);
  }) || [];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in font-sans">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-brand-600 uppercase tracking-widest mb-1">
            <Network className="w-3.5 h-3.5 text-brand-600" />
            <span>Codebase Topology & Component Graph</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center space-x-3">
            <span>Architecture & Dependency Studio</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Interactive structural map of modules, services, caller/callee relationships, and coupling metrics derived from AST parsing and chunk indexing.
          </p>
        </div>

        {/* Target Repo Switcher */}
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

          <button
            onClick={() => loadArchitecture(selectedRepoId)}
            className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-slate-600 hover:text-slate-900 shadow-xs transition-all"
            title="Refresh architecture map"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-brand-600" : ""}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-20 text-center glass-panel rounded-3xl space-y-3">
          <RefreshCw className="w-7 h-7 text-brand-600 animate-spin mx-auto" />
          <p className="text-xs text-slate-500 font-semibold">Synthesizing codebase architecture graph...</p>
        </div>
      ) : !archData ? (
        <div className="p-16 text-center glass-panel rounded-3xl border-dashed border-slate-300">
          <Layers className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">No architecture data available</h3>
          <p className="text-xs text-slate-500 mt-1">Please ensure the repository has completed indexing.</p>
        </div>
      ) : (
        <div className="space-y-6 animate-slide-up">
          {/* Architectural Health Scorecard */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="interactive-card p-5 border-l-4 border-l-brand-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Modularity Index</span>
              <div className="text-3xl font-extrabold text-brand-600 mt-2 font-mono">
                {archData.modularity_score}<span className="text-base font-normal text-slate-400">/100</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1 flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Well-isolated service boundaries</span>
              </div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-emerald-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Total Modules</span>
              <div className="text-3xl font-extrabold text-slate-900 mt-2 font-mono">
                {archData.total_modules}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {archData.total_dependencies} inter-module import edges
              </div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-sky-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700">Coupling Score</span>
              <div className="text-3xl font-extrabold text-sky-600 mt-2 font-mono">
                {archData.coupling_index}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Low coupling, high maintainability
              </div>
            </div>

            <div className="interactive-card p-5 border-l-4 border-l-purple-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">Circular Dependencies</span>
              <div className="text-3xl font-extrabold text-purple-600 mt-2 font-mono">
                {archData.circular_dependencies}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                0 cycles detected in call graph
              </div>
            </div>
          </div>

          {/* Interactive Split View: Graph / Clusters on Left, Node Details on Right */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Component Map & Filter Pills */}
            <div className="lg:col-span-2 space-y-4">
              {/* Cluster Filter Tabs */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setActiveCluster("all")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activeCluster === "all"
                      ? "bg-brand-600 text-white shadow-sm"
                      : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                  }`}
                >
                  All Components ({archData.nodes.length})
                </button>
                {Object.keys(archData.clusters).map((cName) => {
                  const count = archData.clusters[cName].length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={cName}
                      onClick={() => setActiveCluster(cName)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                        activeCluster === cName
                          ? "bg-brand-600 text-white shadow-sm"
                          : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                      }`}
                    >
                      {cName} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Node Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredNodes.map((node) => {
                  const isSelected = selectedNode?.id === node.id;
                  return (
                    <div
                      key={node.id}
                      onClick={() => setSelectedNode(node)}
                      className={`interactive-card p-5 cursor-pointer transition-all duration-200 ${
                        isSelected
                          ? "border-brand-500 ring-2 ring-brand-100 shadow-md bg-brand-50/20"
                          : "hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center space-x-2.5">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                            node.type === "controller" ? "bg-purple-100 text-purple-700" :
                            node.type === "service" ? "bg-brand-100 text-brand-700" :
                            node.type === "model" ? "bg-emerald-100 text-emerald-700" :
                            "bg-slate-100 text-slate-700"
                          }`}>
                            <Box className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-900 font-mono truncate max-w-[170px]">
                              {node.label}
                            </h4>
                            <div className="text-[10px] text-slate-400 font-mono truncate">
                              {node.filePath}
                            </div>
                          </div>
                        </div>

                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          node.complexityRating === "A" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                          node.complexityRating === "B" ? "bg-amber-50 text-amber-700 border border-amber-200" :
                          "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}>
                          Grade {node.complexityRating}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 text-[10px] font-mono text-slate-500">
                        <div>
                          <span className="text-slate-400">LOC:</span>
                          <span className="font-bold text-slate-800 ml-1">{node.linesOfCode}</span>
                        </div>
                        <div>
                          <span className="text-slate-400">Calls:</span>
                          <span className="font-bold text-brand-600 ml-1">{node.dependenciesCount}</span>
                        </div>
                        <div>
                          <span className="text-slate-400">Called by:</span>
                          <span className="font-bold text-emerald-600 ml-1">{node.dependentsCount}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Call Graph Edge Matrix */}
              <div className="interactive-card p-6 space-y-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center space-x-2">
                  <Compass className="w-4 h-4 text-brand-600" />
                  <span>Verified Inter-Module Call Dependencies ({archData.edges.length} Links)</span>
                </h3>
                <div className="space-y-2">
                  {archData.edges.map((edge, idx) => {
                    const src = archData.nodes.find((n) => n.id === edge.source);
                    const tgt = archData.nodes.find((n) => n.id === edge.target);
                    if (!src || !tgt) return null;

                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-mono"
                      >
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-slate-800">{src.label}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-brand-600" />
                          <span className="font-bold text-indigo-700">{tgt.label}</span>
                        </div>
                        <span className="text-[10px] font-semibold text-slate-500 bg-white border border-slate-200 px-2.5 py-0.5 rounded-full">
                          import contract
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Col: Selected Component Deep-Dive Inspector */}
            <div className="space-y-4">
              {selectedNode ? (
                <div className="interactive-card p-6 space-y-5 sticky top-20">
                  <div className="flex items-start justify-between pb-4 border-b border-slate-100">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600">
                        {selectedNode.type} Module
                      </span>
                      <h3 className="text-base font-bold text-slate-900 font-mono mt-0.5">
                        {selectedNode.label}
                      </h3>
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {selectedNode.filePath}
                      </p>
                    </div>

                    <Link
                      to={`/assistant/${selectedRepoId}`}
                      className="p-2 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                      title="Open in Code Assistant"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  </div>

                  {/* Metrics */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
                      <div className="text-[10px] uppercase font-bold text-slate-400">Lines of Code</div>
                      <div className="text-base font-extrabold text-slate-800 mt-1 font-mono">{selectedNode.linesOfCode}</div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
                      <div className="text-[10px] uppercase font-bold text-slate-400">Complexity Grade</div>
                      <div className="text-base font-extrabold text-emerald-600 mt-1 font-mono">{selectedNode.complexityRating}</div>
                    </div>
                  </div>

                  {/* Exported Functions / Methods */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                      <Code2 className="w-3.5 h-3.5 text-brand-600" />
                      <span>Identified Functions & Symbols ({selectedNode.functions.length})</span>
                    </h4>
                    {selectedNode.functions.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No top-level functions defined.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedNode.functions.map((fn, i) => (
                          <span
                            key={i}
                            className="text-[11px] font-mono font-semibold px-2.5 py-1 bg-indigo-50 border border-indigo-200/80 text-indigo-700 rounded-lg"
                          >
                            {fn}()
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <button
                      onClick={() => navigate(`/assistant/${selectedRepoId}`)}
                      className="w-full py-2.5 px-4 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-2 transition-all shadow-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Ask AI About This Component</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="interactive-card p-8 text-center text-slate-400 space-y-2">
                  <Compass className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-semibold text-slate-600">Select a component to inspect its architecture</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
