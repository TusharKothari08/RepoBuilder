import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { authApi, repoApi } from "../api";
import {
  User as UserIcon,
  Github,
  Key,
  Database,
  CheckCircle2,
  AlertCircle,
  Save,
  RefreshCw,
  FolderGit2,
  ExternalLink,
  Shield,
  Sparkles,
  Lock,
  Cpu,
  Brain,
  Sliders,
  Check
} from "lucide-react";

export const SettingsPage: React.FC = () => {
  const { user, updateUser } = useAuth();

  // Profile Form State
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [title, setTitle] = useState(user?.title || "");
  const [githubUsername, setGithubUsername] = useState(user?.githubUsername || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);

  // GitHub Repos Discovery State
  const [fetchingRepos, setFetchingRepos] = useState(false);
  const [ghRepos, setGhRepos] = useState<any[]>([]);
  const [importingRepoUrl, setImportingRepoUrl] = useState<string | null>(null);
  const [importedMessage, setImportedMessage] = useState<string | null>(null);

  // AI & Key Settings State
  const [llmProvider, setLlmProvider] = useState<string>("deterministic_mock");
  const [apiKey, setApiKey] = useState<string>("");
  const [savingAiSettings, setSavingAiSettings] = useState(false);
  const [aiSuccess, setAiSuccess] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || "");
      setTitle(user.title || "Full-Stack Software Engineer");
      setGithubUsername(user.githubUsername || "");
      setBio(user.bio || "");
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSuccess(false);
    try {
      const updated = await authApi.updateProfile({
        fullName,
        title,
        githubUsername,
        bio,
      });
      updateUser(updated);
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 3000);
    } catch (err: any) {
      alert("Failed to update profile: " + (err.response?.data?.error?.message || err.message));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleFetchGitHubRepos = async () => {
    const handle = githubUsername.trim() || user?.githubUsername?.trim();
    if (!handle) {
      alert("Please enter a GitHub username first.");
      return;
    }
    setFetchingRepos(true);
    setImportedMessage(null);
    try {
      const list = await authApi.getGitHubRepos(handle);
      setGhRepos(list);
    } catch (err: any) {
      alert("Failed to fetch GitHub repos: " + (err.response?.data?.error?.message || err.message));
    } finally {
      setFetchingRepos(false);
    }
  };

  const handleIndexRepo = async (repoUrl: string, branch: string = "main") => {
    setImportingRepoUrl(repoUrl);
    setImportedMessage(null);
    try {
      await repoApi.import({ url: repoUrl, branch });
      setImportedMessage(`Repository ${repoUrl.split("/").slice(-2).join("/")} queued for indexing!`);
      setTimeout(() => setImportedMessage(null), 4000);
    } catch (err: any) {
      alert("Import failed: " + (err.response?.data?.error?.message || err.message));
    } finally {
      setImportingRepoUrl(null);
    }
  };

  const handleSaveAiSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAiSettings(true);
    localStorage.setItem("repopilot_llm_provider", llmProvider);
    if (apiKey) localStorage.setItem("repopilot_api_key", apiKey);
    setTimeout(() => {
      setSavingAiSettings(false);
      setAiSuccess(true);
      setTimeout(() => setAiSuccess(false), 3000);
    }, 600);
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-fade-in font-sans">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200">
        <div className="flex items-center space-x-2 text-xs font-semibold text-brand-600 uppercase tracking-widest mb-1">
          <Sliders className="w-3.5 h-3.5" />
          <span>User Profile & Integration Studio</span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          Account & Developer Settings
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
          Personalize your engineer profile, connect your real GitHub account, manage cloud LLM configurations, and inspect your database session.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Left Column: Profile Card Preview */}
        <div className="space-y-6">
          <div className="interactive-card p-6 text-center space-y-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-brand-600 via-indigo-600 to-sky-500 p-1 mx-auto shadow-md">
              <div className="w-full h-full bg-white rounded-full flex items-center justify-center text-brand-700 font-extrabold text-2xl uppercase">
                {user?.username?.slice(0, 2) || "DE"}
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900">
                {fullName || user?.username}
              </h3>
              <p className="text-xs text-brand-600 font-semibold mt-0.5">
                {title || "Full-Stack Software Engineer"}
              </p>
              <p className="text-[11px] text-slate-400 font-mono mt-1">
                {user?.email}
              </p>
            </div>

            {githubUsername && (
              <a
                href={`https://github.com/${githubUsername}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center space-x-1.5 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full text-xs font-semibold transition-colors"
              >
                <Github className="w-3.5 h-3.5" />
                <span>@{githubUsername}</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
            )}

            {bio && (
              <p className="text-xs text-slate-500 italic border-t border-slate-100 pt-3">
                "{bio}"
              </p>
            )}

            <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400 space-y-1 font-mono">
              <div className="flex justify-between">
                <span>Account Role:</span>
                <span className="font-bold text-slate-700 uppercase">{user?.role}</span>
              </div>
              <div className="flex justify-between">
                <span>Tenant ID:</span>
                <span className="text-slate-600 truncate max-w-[130px]">{user?.id}</span>
              </div>
            </div>
          </div>

          {/* Quick Database Status Card */}
          <div className="interactive-card p-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 flex items-center space-x-2">
                <Database className="w-4 h-4 text-emerald-600" />
                <span>Active Database</span>
              </span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                MongoDB Atlas / Mongoose
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              All indexed repositories, chats, and audit findings are isolated to your user ID.
            </p>
          </div>
        </div>

        {/* Right 2 Columns: Forms & GitHub Discovery */}
        <div className="md:col-span-2 space-y-6">
          {/* Section 1: Edit Profile Details */}
          <div className="interactive-card p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <UserIcon className="w-4 h-4 text-brand-600" />
                <h3 className="text-sm font-bold text-slate-900">Personal Developer Information</h3>
              </div>
              {profileSuccess && (
                <span className="text-xs font-semibold text-emerald-600 flex items-center space-x-1 animate-fade-in">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Profile Saved Successfully</span>
                </span>
              )}
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Alex Morgan"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:border-brand-500 font-sans shadow-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Professional Title / Engineering Role
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Full-Stack / GenAI Engineer"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:border-brand-500 font-sans shadow-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                    GitHub Username
                  </label>
                  <div className="relative">
                    <Github className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={githubUsername}
                      onChange={(e) => setGithubUsername(e.target.value)}
                      placeholder="e.g. torvalds"
                      className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:border-brand-500 font-mono shadow-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Email Address (Account ID)
                  </label>
                  <input
                    type="email"
                    disabled
                    value={user?.email || ""}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-100 border border-slate-200 rounded-xl text-slate-500 font-mono cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Developer Bio / Placement Pitch
                </label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={2}
                  placeholder="Final-year Computer Engineering student with deep expertise in MERN stack, vector search, and RAG architectures."
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:border-brand-500 font-sans shadow-xs"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2.5 bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center space-x-2 transition-all shadow-sm"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingProfile ? "Saving Profile..." : "Save Developer Profile"}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Section 2: Real GitHub Repositories Discovery & 1-Click Indexing */}
          <div className="interactive-card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <Github className="w-4 h-4 text-slate-900" />
                <h3 className="text-sm font-bold text-slate-900">
                  Connect & Index Your Real GitHub Repositories
                </h3>
              </div>

              <button
                type="button"
                onClick={handleFetchGitHubRepos}
                disabled={fetchingRepos || !githubUsername}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center space-x-2 transition-all shadow-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${fetchingRepos ? "animate-spin" : ""}`} />
                <span>{fetchingRepos ? "Querying GitHub..." : "Fetch My Repositories"}</span>
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Enter your real GitHub username above and click <strong>"Fetch My Repositories"</strong>. RepoPilot AI will query your public GitHub portfolio so you can index your actual projects with 1 click.
            </p>

            {importedMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800 flex items-center space-x-2 animate-fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{importedMessage}</span>
              </div>
            )}

            {/* Repos List */}
            {ghRepos.length > 0 && (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {ghRepos.map((repo) => (
                  <div
                    key={repo.id}
                    className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between hover:bg-white transition-all text-xs"
                  >
                    <div className="truncate pr-3 space-y-0.5">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-slate-900 font-mono truncate">{repo.name}</span>
                        <span className="text-[10px] px-2 py-0.2 bg-slate-200/80 text-slate-700 rounded-full font-mono">
                          {repo.language}
                        </span>
                        {repo.stars > 0 && (
                          <span className="text-[10px] text-amber-600 font-semibold font-mono">
                            ★ {repo.stars}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate max-w-md">
                        {repo.description}
                      </p>
                    </div>

                    <button
                      onClick={() => handleIndexRepo(repo.url, repo.defaultBranch)}
                      disabled={importingRepoUrl === repo.url}
                      className="px-3.5 py-1.5 bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-all shadow-xs shrink-0 flex items-center space-x-1.5"
                    >
                      {importingRepoUrl === repo.url ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>{importingRepoUrl === repo.url ? "Indexing..." : "Index Repo"}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 3: Cloud AI & API Key Settings */}
          <div className="interactive-card p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <Brain className="w-4 h-4 text-purple-600" />
                <h3 className="text-sm font-bold text-slate-900">AI Model & Cloud API Configuration</h3>
              </div>
              {aiSuccess && (
                <span className="text-xs font-semibold text-emerald-600 flex items-center space-x-1 animate-fade-in">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>AI Config Saved</span>
                </span>
              )}
            </div>

            <form onSubmit={handleSaveAiSettings} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Active Reasoning Provider
                  </label>
                  <select
                    value={llmProvider}
                    onChange={(e) => setLlmProvider(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:outline-none focus:border-brand-500 shadow-xs"
                  >
                    <option value="deterministic_mock">Offline Neural Engine (Zero Cost Mode)</option>
                    <option value="openai">OpenAI (GPT-4o / GPT-4o-mini)</option>
                    <option value="gemini">Google Gemini (Gemini 1.5 Pro)</option>
                    <option value="anthropic">Anthropic (Claude 3.5 Sonnet)</option>
                    <option value="ollama">Local Llama 3 via Ollama</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Cloud API Key (Optional)
                  </label>
                  <div className="relative">
                    <Key className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="sk-... or AIzaSy..."
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono focus:bg-white focus:outline-none focus:border-brand-500 shadow-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingAiSettings}
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
                >
                  {savingAiSettings ? "Updating..." : "Update AI Configuration"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
