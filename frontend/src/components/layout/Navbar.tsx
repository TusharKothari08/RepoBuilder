import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { LogOut, User as UserIcon, Terminal, Activity, Sparkles, Shield, Search, Command, Settings } from "lucide-react";
import { CommandPalette } from "../CommandPalette";

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <>
      <header className="h-16 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl px-6 flex items-center justify-between sticky top-0 z-30 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)]">
        {/* Brand */}
        <div className="flex items-center space-x-4">
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 via-indigo-600 to-sky-500 p-0.5 shadow-md shadow-brand-500/20 group-hover:scale-105 group-hover:shadow-lg transition-all duration-300">
              <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center">
                <Terminal className="w-5 h-5 text-brand-600 group-hover:text-indigo-700 transition-colors" />
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="font-extrabold text-base tracking-tight text-slate-900 group-hover:text-brand-600 transition-colors">
                RepoPilot
              </span>
              <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-brand-50 border border-brand-200/80 text-brand-700 shadow-sm">
                RAG AI
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Command Palette Trigger Bar */}
        <div className="hidden md:flex items-center space-x-3">
          <button
            onClick={() => setPaletteOpen(true)}
            className="flex items-center space-x-2.5 px-4 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100/90 border border-slate-200 text-xs text-slate-500 hover:text-slate-800 transition-all shadow-xs group"
          >
            <Search className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-600 transition-colors" />
            <span className="font-medium">Quick search or command...</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white text-[10px] font-mono font-bold text-slate-400 border border-slate-200 ml-2">
              Ctrl+K
            </kbd>
          </button>

          <div className="hidden xl:flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50/70 border border-emerald-200/80 text-[11px] text-emerald-800 font-semibold">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>Hybrid Cosine + BM25 (α = 0.65)</span>
          </div>
        </div>

        {/* User Actions */}
        <div className="flex items-center space-x-4">
          {user ? (
            <div className="flex items-center space-x-3 pl-3 border-l border-slate-200">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-brand-600 to-sky-500 p-0.5 shadow-sm">
                  <div className="w-full h-full bg-white rounded-full flex items-center justify-center text-brand-700 font-bold text-xs uppercase">
                    {user.username.slice(0, 2)}
                  </div>
                </div>
                <div className="hidden md:block text-left">
                  <div className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                    <span>{user.username}</span>
                    <span className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {user.role}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono truncate max-w-[130px]">
                    {user.email}
                  </div>
                </div>
              </div>
              <Link
                to="/settings"
                title="Profile & GitHub Settings"
                className="p-2 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-slate-100 border border-transparent transition-all"
              >
                <Settings className="w-4 h-4" />
              </Link>
              <button
                onClick={logout}
                title="Sign Out"
                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent transition-all"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="px-4 py-1.5 text-xs font-semibold bg-brand-600 hover:bg-brand-500 text-white rounded-lg transition-all shadow-sm hover:shadow"
            >
              Sign In
            </Link>
          )}
        </div>
      </header>

      <CommandPalette isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
};
