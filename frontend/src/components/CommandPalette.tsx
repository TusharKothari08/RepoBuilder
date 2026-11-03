import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  LayoutDashboard,
  MessageSquareCode,
  FileSearch,
  Network,
  ShieldAlert,
  GitPullRequest,
  BarChart3,
  Activity,
  Sparkles,
  Command,
  X
} from "lucide-react";

interface CommandItem {
  id: string;
  title: string;
  category: "Navigation" | "Actions" | "Security & Architecture";
  icon: React.ElementType;
  action: () => void;
  shortcut?: string;
}

export const CommandPalette: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isOpen) onClose();
        else setQuery("");
      }
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const commands: CommandItem[] = [
    {
      id: "dash",
      title: "Go to Engineering Dashboard",
      category: "Navigation",
      icon: LayoutDashboard,
      action: () => { navigate("/"); onClose(); },
      shortcut: "G D"
    },
    {
      id: "assistant",
      title: "Open Codebase Assistant (Hybrid RAG)",
      category: "Navigation",
      icon: MessageSquareCode,
      action: () => { navigate("/assistant"); onClose(); },
      shortcut: "G A"
    },
    {
      id: "arch",
      title: "View Architecture & Component Graph",
      category: "Security & Architecture",
      icon: Network,
      action: () => { navigate("/architecture"); onClose(); },
    },
    {
      id: "sec",
      title: "Run OWASP Security & Secret Audit",
      category: "Security & Architecture",
      icon: ShieldAlert,
      action: () => { navigate("/security"); onClose(); },
    },
    {
      id: "impact",
      title: "Simulate PR Blast Radius & Test Suite",
      category: "Security & Architecture",
      icon: GitPullRequest,
      action: () => { navigate("/impact"); onClose(); },
    },
    {
      id: "logs",
      title: "Open Log Investigation Studio",
      category: "Navigation",
      icon: FileSearch,
      action: () => { navigate("/investigations"); onClose(); },
    },
    {
      id: "eval",
      title: "Open RAG Quantitative Evaluation Matrix",
      category: "Navigation",
      icon: BarChart3,
      action: () => { navigate("/evaluation"); onClose(); },
    },
    {
      id: "health",
      title: "Inspect Infrastructure Telemetry",
      category: "Navigation",
      icon: Activity,
      action: () => { navigate("/health"); onClose(); },
    },
  ];

  const filtered = commands.filter((c) =>
    c.title.toLowerCase().includes(query.toLowerCase()) ||
    c.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden animate-slide-up">
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-100">
          <Search className="w-4 h-4 text-slate-400 mr-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or jump to feature (e.g. Security, Architecture, Assistant)..."
            className="flex-1 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none font-sans"
            autoFocus
          />
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Command List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No matching commands found.
            </div>
          ) : (
            filtered.map((cmd) => {
              const Icon = cmd.icon;
              return (
                <button
                  key={cmd.id}
                  onClick={cmd.action}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors text-left group"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-brand-50 text-slate-600 group-hover:text-brand-600 flex items-center justify-center transition-colors">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="font-semibold">{cmd.title}</div>
                      <div className="text-[10px] text-slate-400">{cmd.category}</div>
                    </div>
                  </div>
                  {cmd.shortcut && (
                    <kbd className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-mono font-bold text-slate-500 border border-slate-200">
                      {cmd.shortcut}
                    </kbd>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-mono">
          <span>Navigate with arrows or mouse</span>
          <div className="flex items-center space-x-2">
            <span>Close:</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200">ESC</kbd>
          </div>
        </div>
      </div>
    </div>
  );
};
