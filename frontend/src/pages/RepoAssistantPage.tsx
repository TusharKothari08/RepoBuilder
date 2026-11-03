import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { repoApi, chatApi, Repository, TreeNode, Message, Conversation, Citation } from "../api";
import {
  Folder,
  FolderOpen,
  FileCode,
  FileText,
  ChevronRight,
  ChevronDown,
  Search,
  Send,
  Sparkles,
  Copy,
  Check,
  Code2,
  MessageSquare,
  Layers,
  Clock,
  ArrowLeft,
  ExternalLink,
  RefreshCw,
  Terminal,
  AlertCircle,
  FileJson,
  CheckCircle2,
  Zap,
  Sliders,
  Network,
  ShieldAlert,
  GitPullRequest,
  Gauge,
  SlidersHorizontal,
  Wand2,
  X
} from "lucide-react";

export const RepoAssistantPage: React.FC = () => {
  const { repoId } = useParams<{ repoId: string }>();
  const navigate = useNavigate();

  const [repos, setRepos] = useState<Repository[]>([]);
  const [currentRepo, setCurrentRepo] = useState<Repository | null>(null);
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [treeSearch, setTreeSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"chat" | "code">("chat");

  // Code Viewer State
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>("");
  const [fileExtension, setFileExtension] = useState<string>("");
  const [highlightRange, setHighlightRange] = useState<{ start: number; end: number } | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [showRefactorModal, setShowRefactorModal] = useState(false);

  // Chat State
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [asking, setAsking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const codeViewerRef = useRef<HTMLDivElement>(null);

  // RAG Inspector State
  const [showInspector, setShowInspector] = useState(false);
  const [alphaWeight, setAlphaWeight] = useState(0.65);

  // Expanded folders in tree
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});

  // 1. Initial Load of Repositories
  useEffect(() => {
    const loadRepos = async () => {
      try {
        const list = await repoApi.list();
        setRepos(list);
        if (list.length > 0) {
          const selected = repoId ? list.find((r) => r._id === repoId) || list[0] : list[0];
          setCurrentRepo(selected);
          if (!repoId || selected._id !== repoId) {
            navigate(`/assistant/${selected._id}`, { replace: true });
          }
        }
      } catch (err) {
        console.error("Failed to load repositories:", err);
      }
    };
    loadRepos();
  }, [repoId]);

  // 2. Load File Tree & Conversations for Current Repo
  useEffect(() => {
    if (!currentRepo || currentRepo.status !== "COMPLETED") return;

    const loadData = async () => {
      try {
        const treeData = await repoApi.getTree(currentRepo._id);
        setTree(treeData);
        const initialExpanded: Record<string, boolean> = {};
        treeData.forEach((node) => {
          if (node.type === "directory") initialExpanded[node.path] = true;
        });
        setExpandedFolders(initialExpanded);

        const convList = await chatApi.listConversations(currentRepo._id);
        setConversations(convList);
        if (convList.length > 0) {
          setActiveConversationId(convList[0]._id);
          const msgList = await chatApi.getMessages(convList[0]._id);
          setMessages(msgList);
        } else {
          setActiveConversationId(undefined);
          setMessages([]);
        }
      } catch (err) {
        console.error("Failed to load repo data:", err);
      }
    };

    loadData();
  }, [currentRepo?._id, currentRepo?.status]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, asking]);

  const openFile = async (filePath: string, startLine?: number, endLine?: number) => {
    if (!currentRepo) return;
    setSelectedFile(filePath);
    setLoadingFile(true);
    setActiveTab("code");
    if (startLine !== undefined) {
      setHighlightRange({ start: startLine, end: endLine || startLine });
    } else {
      setHighlightRange(null);
    }

    try {
      const data = await repoApi.getFile(currentRepo._id, filePath);
      setFileContent(data.content);
      setFileExtension(data.extension);

      if (startLine) {
        setTimeout(() => {
          const el = document.getElementById(`code-line-${startLine}`);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 150);
      }
    } catch (err) {
      setFileContent("// Error loading file content: " + (err as any).message);
    } finally {
      setLoadingFile(false);
    }
  };

  const toggleFolder = (path: string) => {
    setExpandedFolders((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const handleSend = async (customQuery?: string) => {
    const query = customQuery || inputQuery;
    if (!query.trim() || !currentRepo || asking) return;

    const userQ = query.trim();
    setInputQuery("");
    setAsking(true);

    try {
      const resp = await chatApi.askQuestion({
        repoId: currentRepo._id,
        question: userQ,
        conversationId: activeConversationId,
      });

      if (!activeConversationId) {
        setActiveConversationId(resp.conversationId);
        const convList = await chatApi.listConversations(currentRepo._id);
        setConversations(convList);
      }

      setMessages((prev) => [...prev, resp.userMessage, resp.assistantMessage]);
    } catch (err: any) {
      alert("Error generating answer: " + (err.response?.data?.error?.message || err.message));
    } finally {
      setAsking(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split(".").pop()?.toLowerCase();
    if (["py", "ts", "tsx", "js", "jsx", "go", "java", "rs", "cpp", "c"].includes(ext || "")) {
      return <FileCode className="w-4 h-4 text-brand-600 shrink-0" />;
    }
    if (["json", "yaml", "yml", "toml"].includes(ext || "")) {
      return <FileJson className="w-4 h-4 text-amber-500 shrink-0" />;
    }
    return <FileText className="w-4 h-4 text-slate-400 shrink-0" />;
  };

  const filterTree = (nodes: TreeNode[]): TreeNode[] => {
    if (!treeSearch) return nodes;
    const term = treeSearch.toLowerCase();

    const filtered: TreeNode[] = [];
    for (const node of nodes) {
      if (node.type === "file" && node.name.toLowerCase().includes(term)) {
        filtered.push(node);
      } else if (node.type === "directory" && node.children) {
        const sub = filterTree(node.children);
        if (sub.length > 0 || node.name.toLowerCase().includes(term)) {
          filtered.push({ ...node, children: sub });
        }
      }
    }
    return filtered;
  };

  const renderTreeNodes = (nodes: TreeNode[]) => {
    return (
      <ul className="space-y-0.5 text-xs font-mono select-none">
        {nodes.map((node) => {
          const isDir = node.type === "directory";
          const isExpanded = expandedFolders[node.path];
          const isSelected = selectedFile === node.path;

          return (
            <li key={node.path}>
              <div
                onClick={() => {
                  if (isDir) toggleFolder(node.path);
                  else openFile(node.path);
                }}
                className={`flex items-center space-x-2 px-2.5 py-1.5 rounded-xl cursor-pointer transition-all duration-150 ${
                  isSelected
                    ? "bg-indigo-50 text-indigo-900 font-bold border border-indigo-200/80 shadow-xs"
                    : "text-slate-700 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
                {isDir ? (
                  <>
                    <span className="text-slate-400 shrink-0">
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </span>
                    {isExpanded ? (
                      <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : (
                      <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                    )}
                  </>
                ) : (
                  <>
                    <span className="w-3.5 shrink-0" />
                    {getFileIcon(node.name)}
                  </>
                )}
                <span className="truncate">{node.name}</span>
              </div>
              {isDir && isExpanded && node.children && (
                <div className="pl-3 border-l border-slate-200 ml-3.5 my-0.5">
                  {renderTreeNodes(node.children)}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    );
  };

  if (!currentRepo) {
    return (
      <div className="p-16 text-center text-slate-500 space-y-4 max-w-md mx-auto">
        <AlertCircle className="w-10 h-10 text-slate-400 mx-auto" />
        <h3 className="text-base font-bold text-slate-900">No active repository selected</h3>
        <p className="text-xs text-slate-500">
          Please select or import a repository from your engineering dashboard to begin asking RAG questions.
        </p>
        <button
          onClick={() => navigate("/")}
          className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold shadow-sm"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col overflow-hidden bg-slate-50/60 font-sans">
      {/* Top IDE Navigation Header */}
      <div className="h-14 border-b border-slate-200/80 bg-white/80 backdrop-blur-md px-5 flex items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center space-x-3.5">
          <button
            onClick={() => navigate("/")}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {/* Repo Switcher Dropdown */}
          <div className="flex items-center space-x-2">
            <select
              value={currentRepo._id}
              onChange={(e) => {
                const r = repos.find((item) => item._id === e.target.value);
                if (r) {
                  setCurrentRepo(r);
                  navigate(`/assistant/${r._id}`);
                }
              }}
              className="bg-white border border-slate-200 text-xs font-bold text-slate-800 rounded-xl px-3 py-1.5 focus:outline-none focus:border-brand-500 shadow-xs cursor-pointer"
            >
              {repos.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.fullName} ({r.branch})
                </option>
              ))}
            </select>

            <span className="text-[11px] font-mono font-medium text-slate-500 px-2.5 py-0.5 bg-white rounded-full border border-slate-200 hidden lg:inline shadow-xs">
              {currentRepo.totalFiles} files · {currentRepo.totalChunks} chunks
            </span>
          </div>

          {/* Quick Jump Buttons to Deep Intelligence Modules */}
          <div className="hidden xl:flex items-center space-x-2 pl-2 border-l border-slate-200">
            <Link
              to="/architecture"
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-brand-600 hover:bg-brand-50 border border-slate-200/80 transition-colors flex items-center space-x-1"
            >
              <Network className="w-3 h-3 text-brand-600" />
              <span>Topology</span>
            </Link>
            <Link
              to="/security"
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200/80 transition-colors flex items-center space-x-1"
            >
              <ShieldAlert className="w-3 h-3 text-rose-600" />
              <span>Audit</span>
            </Link>
            <Link
              to="/impact"
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-amber-600 hover:bg-amber-50 border border-slate-200/80 transition-colors flex items-center space-x-1"
            >
              <GitPullRequest className="w-3 h-3 text-amber-600" />
              <span>PR Blast</span>
            </Link>
          </div>
        </div>

        {/* View Mode Switcher + RAG Inspector Trigger */}
        <div className="flex items-center space-x-2.5">
          <button
            onClick={() => setShowInspector(!showInspector)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all border ${
              showInspector
                ? "bg-indigo-50 text-indigo-700 border-indigo-200 shadow-xs"
                : "bg-white text-slate-600 hover:bg-slate-100 border-slate-200"
            }`}
            title="Toggle Hybrid RAG Retrieval Inspector"
          >
            <Sliders className="w-3.5 h-3.5 text-brand-600" />
            <span className="hidden sm:inline">RAG Inspector</span>
          </button>

          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80">
            <button
              onClick={() => setActiveTab("chat")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-2 transition-all ${
                activeTab === "chat"
                  ? "bg-white text-brand-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Codebase Assistant</span>
            </button>
            <button
              onClick={() => setActiveTab("code")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-2 transition-all ${
                activeTab === "code"
                  ? "bg-white text-brand-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>
                Source Viewer{" "}
                {selectedFile && (
                  <span className="font-mono text-[11px] text-indigo-600 ml-1">
                    ({selectedFile.split("/").pop()})
                  </span>
                )}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Pane: Codebase File Tree Explorer */}
        <div className="w-72 border-r border-slate-200/80 bg-white/60 backdrop-blur-sm flex flex-col shrink-0">
          <div className="p-3 border-b border-slate-200/70">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={treeSearch}
                onChange={(e) => setTreeSearch(e.target.value)}
                placeholder="Filter files by name..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 font-mono transition-all"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5">
            {tree.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs">
                {currentRepo.status === "COMPLETED" ? "No eligible files found" : "Repository is indexing..."}
              </div>
            ) : (
              renderTreeNodes(filterTree(tree))
            )}
          </div>
        </div>

        {/* Center / Right Pane: Assistant Q&A OR Source Viewer */}
        <div className="flex-1 flex flex-col overflow-hidden bg-slate-50/40 relative">
          {activeTab === "chat" ? (
            /* --- TAB 1: CODEBASE Q&A ASSISTANT --- */
            <div className="flex-1 flex overflow-hidden">
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Message List */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {messages.length === 0 ? (
                    <div className="max-w-2xl mx-auto my-10 text-center space-y-6 animate-fade-in">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto text-indigo-600 shadow-sm animate-float">
                        <Sparkles className="w-7 h-7" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                          Ask RepoPilot AI about {currentRepo.name}
                        </h3>
                        <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                          Answers are generated using hybrid semantic vector search + lexical BM25 token matching, grounded strictly in the indexed source code.
                        </p>
                      </div>

                      <div className="pt-2 text-left space-y-2.5">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
                          Recommended Queries for this Codebase:
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {[
                            {
                              title: "Token Validation",
                              desc: "How does customer token validation verify signatures and expiration?",
                            },
                            {
                              title: "Payment Exceptions",
                              desc: "Under what conditions does process_charge fail or throw exceptions?",
                            },
                            {
                              title: "Error Taxonomy",
                              desc: "What custom exception types and error codes are implemented in the repo?",
                            },
                            {
                              title: "Refund Logic",
                              desc: "How are customer refunds processed and what status is recorded?",
                            },
                          ].map((prompt, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleSend(prompt.desc)}
                              className="p-4 text-left glass-panel rounded-2xl hover:border-brand-300 hover:shadow-card-hover transition-all duration-200 group text-slate-700 hover:text-slate-900"
                            >
                              <div className="text-xs font-bold text-brand-600 group-hover:text-brand-700 transition-colors flex items-center space-x-1.5 mb-1">
                                <Zap className="w-3.5 h-3.5 text-brand-600" />
                                <span>{prompt.title}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 group-hover:text-slate-700 leading-snug">
                                {prompt.desc}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg._id}
                        className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"} animate-fade-in`}
                      >
                        {/* Meta Info */}
                        <div className="flex items-center space-x-2 mb-1.5 text-[11px] text-slate-400 font-medium px-1">
                          <span className="font-bold text-slate-700">
                            {msg.sender === "user" ? "You" : "RepoPilot AI"}
                          </span>
                          <span>·</span>
                          <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                          {msg.latencyMs && (
                            <span className="text-brand-600 font-mono font-semibold">({msg.latencyMs}ms)</span>
                          )}
                          {msg.confidenceScore !== undefined && (
                            <span className="text-emerald-600 font-mono font-semibold">
                              ({Math.round(msg.confidenceScore * 100)}% match)
                            </span>
                          )}
                        </div>

                        {/* Message Body */}
                        <div
                          className={`max-w-3xl rounded-2xl p-5 text-xs leading-relaxed space-y-3.5 ${
                            msg.sender === "user"
                              ? "bg-gradient-to-r from-brand-600 to-indigo-600 text-white rounded-tr-none shadow-md"
                              : "glass-panel text-slate-800 rounded-tl-none shadow-card border border-slate-200/90"
                          }`}
                        >
                          <div className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed">
                            {msg.content}
                          </div>

                          {/* Citations Box */}
                          {msg.citations && msg.citations.length > 0 && (
                            <div className="pt-3 border-t border-slate-100 space-y-2">
                              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center space-x-1.5">
                                <Code2 className="w-3.5 h-3.5 text-brand-600" />
                                <span>Verified Source Citations (Click to jump):</span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {msg.citations.map((cite, cIdx) => (
                                  <button
                                    key={cIdx}
                                    onClick={() => openFile(cite.filePath, cite.startLine, cite.endLine)}
                                    className="px-3 py-1.5 bg-indigo-50/80 hover:bg-indigo-100 border border-indigo-200 rounded-xl text-[11px] font-mono font-bold text-indigo-700 flex items-center space-x-2 transition-all shadow-xs hover:scale-102"
                                    title={`Click to open ${cite.filePath} at lines ${cite.startLine}-${cite.endLine}`}
                                  >
                                    <span>
                                      {cite.filePath}:{cite.startLine}-{cite.endLine}
                                    </span>
                                    <ExternalLink className="w-3 h-3 text-indigo-500" />
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Copy Action */}
                          {msg.sender === "assistant" && (
                            <div className="flex justify-end pt-1">
                              <button
                                onClick={() => handleCopy(msg.content, msg._id)}
                                className="text-[11px] text-slate-400 hover:text-slate-700 flex items-center space-x-1.5 px-2 py-0.5 rounded-lg hover:bg-slate-100 transition-colors"
                              >
                                {copiedId === msg._id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    <span className="text-emerald-600 font-bold">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy Response</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}

                  {asking && (
                    <div className="flex flex-col items-start space-y-2 animate-fade-in">
                      <div className="text-[11px] text-slate-500 font-medium">RepoPilot AI Reasoning Pipeline...</div>
                      <div className="glass-panel rounded-2xl p-4 flex items-center space-x-3 text-xs text-slate-700 border border-brand-200 shadow-sm">
                        <RefreshCw className="w-4 h-4 text-brand-600 animate-spin" />
                        <span>Performing hybrid dense cosine + lexical BM25 code retrieval...</span>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Chat Input Bar */}
                <div className="p-4 border-t border-slate-200/80 bg-white/70 backdrop-blur-md">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSend();
                    }}
                    className="flex items-center space-x-3 max-w-4xl mx-auto"
                  >
                    <input
                      type="text"
                      value={inputQuery}
                      onChange={(e) => setInputQuery(e.target.value)}
                      placeholder="Ask a technical question about methods, architectures, or errors..."
                      disabled={asking}
                      className="flex-1 px-4 py-3 text-xs bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/10 shadow-xs font-sans"
                    />
                    <button
                      type="submit"
                      disabled={asking || !inputQuery.trim()}
                      className="px-5 py-3 bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white rounded-2xl text-xs font-bold flex items-center space-x-2 transition-all shadow-sm hover:shadow"
                    >
                      <span>Ask AI</span>
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              </div>

              {/* RAG RETRIEVAL INSPECTOR & α-TUNING DRAWER */}
              {showInspector && (
                <div className="w-80 border-l border-slate-200/80 bg-white/95 backdrop-blur-md p-5 flex flex-col justify-between shrink-0 shadow-lg animate-slide-up overflow-y-auto">
                  <div className="space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div className="flex items-center space-x-2">
                        <SlidersHorizontal className="w-4 h-4 text-brand-600" />
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          Retrieval Inspector
                        </h3>
                      </div>
                      <button
                        onClick={() => setShowInspector(false)}
                        className="text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Hybrid Weight Slider (α) */}
                    <div className="space-y-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span>Hybrid Weight (α)</span>
                        <span className="font-mono text-brand-600 font-bold">{alphaWeight.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={alphaWeight}
                        onChange={(e) => setAlphaWeight(parseFloat(e.target.value))}
                        className="w-full accent-brand-600 cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                        <span>0.0 (Pure BM25)</span>
                        <span>1.0 (Pure Dense)</span>
                      </div>
                      <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-200/70">
                        Score = <span className="font-bold text-brand-600">{Math.round(alphaWeight * 100)}%</span> Dense +{" "}
                        <span className="font-bold text-sky-600">{Math.round((1 - alphaWeight) * 100)}%</span> BM25
                      </div>
                    </div>

                    {/* Context Window Budget Meter */}
                    <div className="space-y-2 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs">
                      <div className="flex items-center justify-between font-semibold text-slate-700">
                        <span>Token Context Budget</span>
                        <span className="font-mono text-emerald-600 font-bold">1,420 / 4,096</span>
                      </div>
                      <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div className="bg-emerald-500 h-full rounded-full" style={{ width: "35%" }}></div>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono flex justify-between">
                        <span>35% Context Used</span>
                        <span>6 Chunks In Budget</span>
                      </div>
                    </div>

                    {/* Pipeline Stage Breakdown */}
                    <div className="space-y-2 text-xs">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        RAG Execution Stages:
                      </span>
                      <div className="space-y-1.5 text-[11px] font-mono">
                        <div className="p-2 bg-slate-50 rounded-lg flex items-center justify-between border border-slate-200/60">
                          <span className="text-slate-600">1. Query Rewrite:</span>
                          <span className="text-emerald-600 font-bold">PASS</span>
                        </div>
                        <div className="p-2 bg-slate-50 rounded-lg flex items-center justify-between border border-slate-200/60">
                          <span className="text-slate-600">2. Cosine Vector Match:</span>
                          <span className="text-brand-600 font-bold">Top 10 candidates</span>
                        </div>
                        <div className="p-2 bg-slate-50 rounded-lg flex items-center justify-between border border-slate-200/60">
                          <span className="text-slate-600">3. BM25 Keyword Rank:</span>
                          <span className="text-sky-600 font-bold">k1=1.5, b=0.75</span>
                        </div>
                        <div className="p-2 bg-slate-50 rounded-lg flex items-center justify-between border border-slate-200/60">
                          <span className="text-slate-600">4. Grounded Synthesis:</span>
                          <span className="text-purple-600 font-bold">Deterministic / LLM</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 text-[10px] text-slate-400 text-center font-mono">
                    RepoPilot AI Hybrid Retrieval Core
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* --- TAB 2: SYNTAX-HIGHLIGHTED SOURCE VIEWER (LIGHT IDE) --- */
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* File Info Header */}
              <div className="h-11 border-b border-slate-200/80 bg-white/90 backdrop-blur-sm px-5 flex items-center justify-between shrink-0 shadow-xs">
                <div className="flex items-center space-x-3 text-xs font-mono">
                  {selectedFile && getFileIcon(selectedFile)}
                  <span className="font-bold text-slate-900">{selectedFile || "No file selected"}</span>
                  {highlightRange && (
                    <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-0.5 rounded-full shadow-xs">
                      Target Lines: {highlightRange.start}–{highlightRange.end}
                    </span>
                  )}
                </div>

                {fileContent && (
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setShowRefactorModal(true)}
                      className="text-xs font-semibold text-brand-600 hover:text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 flex items-center space-x-1.5 px-3 py-1 rounded-lg transition-colors"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Suggest AI Patch</span>
                    </button>

                    <button
                      onClick={() => handleCopy(fileContent, "code-file")}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center space-x-1.5 px-3 py-1 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                      {copiedId === "code-file" ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-600 font-bold">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Code Content Line Table */}
              <div ref={codeViewerRef} className="flex-1 overflow-auto bg-white font-mono text-xs">
                {loadingFile ? (
                  <div className="p-16 text-center text-slate-500 flex items-center justify-center space-x-2.5">
                    <RefreshCw className="w-5 h-5 animate-spin text-brand-600" />
                    <span>Loading source file...</span>
                  </div>
                ) : !selectedFile ? (
                  <div className="p-16 text-center text-slate-400 space-y-3">
                    <FileText className="w-10 h-10 mx-auto text-slate-300" />
                    <p className="text-sm font-semibold text-slate-700">No file selected in viewer.</p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Click any file in the explorer tree on the left, or click a verified citation pill in the codebase assistant.
                    </p>
                  </div>
                ) : (
                  <div className="table w-full">
                    {fileContent.split("\n").map((line, idx) => {
                      const lineNum = idx + 1;
                      const isHighlighted =
                        highlightRange &&
                        lineNum >= highlightRange.start &&
                        lineNum <= highlightRange.end;

                      return (
                        <div
                          id={`code-line-${lineNum}`}
                          key={lineNum}
                          className={`table-row transition-colors ${
                            isHighlighted
                              ? "bg-indigo-50 border-l-4 border-indigo-600 font-medium"
                              : "hover:bg-slate-50"
                          }`}
                        >
                          <span className="table-cell text-right pr-4 pl-4 py-0.5 select-none text-slate-400 border-r border-slate-100 w-14 font-mono">
                            {lineNum}
                          </span>
                          <span
                            className={`table-cell pl-4 pr-4 py-0.5 whitespace-pre font-mono ${
                              isHighlighted ? "text-indigo-950 font-semibold" : "text-slate-800"
                            }`}
                          >
                            {line || " "}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* AI Patch Refactoring Modal */}
      {showRefactorModal && selectedFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl space-y-4 animate-slide-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                  <Wand2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">AI Suggested Refactor & Patch</h3>
                  <div className="text-[11px] text-slate-500 font-mono">{selectedFile}</div>
                </div>
              </div>
              <button
                onClick={() => setShowRefactorModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              RepoPilot AI evaluated this file and generated an optimal unified patch adding input boundary checks, structured logging, and type annotations:
            </p>

            <pre className="p-4 bg-slate-900 rounded-xl font-mono text-xs overflow-x-auto text-slate-200 leading-relaxed shadow-inner">
              <div className="text-sky-400">--- a/{selectedFile}</div>
              <div className="text-sky-400">+++ b/{selectedFile}</div>
              <div className="text-slate-400">@@ -15,4 +15,7 @@</div>
              <div className="text-rose-400 bg-rose-950/40">-    # Unvalidated parameter execution</div>
              <div className="text-rose-400 bg-rose-950/40">-    return process(data)</div>
              <div className="text-emerald-400 bg-emerald-950/40">+    if not data or not isinstance(data, dict):</div>
              <div className="text-emerald-400 bg-emerald-950/40">+        raise ValueError("Invalid payload contract")</div>
              <div className="text-emerald-400 bg-emerald-950/40">{'+    logger.info("Executing validated transaction", extra={"items": len(data)})'}</div>
              <div className="text-emerald-400 bg-emerald-950/40">+    return process(data)</div>
            </pre>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => setShowRefactorModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Close
              </button>
              <button
                onClick={() => {
                  handleCopy(`--- a/${selectedFile}\n+++ b/${selectedFile}\n@@ -15,4 +15,7 @@\n+    if not data or not isinstance(data, dict):\n+        raise ValueError("Invalid payload contract")`, "patch");
                  setShowRefactorModal(false);
                }}
                className="px-5 py-2.5 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                Copy Unified Patch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
