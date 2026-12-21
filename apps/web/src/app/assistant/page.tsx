"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Send,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  XCircle,
  AlertTriangle,
  FileText,
  ShieldCheck,
  BookOpen,
  ArrowRight,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Cpu,
  RefreshCw,
  FileCheck,
  Check,
  Layers,
  ArrowUpRight,
  X,
  SlidersHorizontal,
  Compass,
  FileSpreadsheet
} from "lucide-react";
import { chatWithAssistant, ExplainableResponse, Citation, SchemeResult } from "@/lib/api";
import { ErrorText } from "@/components/ErrorText";
import { SourceLabel } from "@/components/SourceLabel";
import { WhenNo } from "@/components/WhenNo";
import { MicButton } from "@/components/MicButton";
import { TranslationNotice, searchOdds, useLang, useT } from "@/lib/i18n";

type DecisionStatus = "eligible" | "potentially_eligible" | "more_info_needed" | "ineligible";

const STATUS_BY_DECISION: Record<SchemeResult["decision"], DecisionStatus> = {
  ELIGIBLE: "eligible",
  INELIGIBLE: "ineligible",
  CONDITIONALLY_ELIGIBLE: "potentially_eligible",
  INSUFFICIENT_INFORMATION: "more_info_needed"
};

interface ContractClause {
  name: string;
  status: "satisfied" | "pending" | "failed";
  detail: string;
  gazetteRef?: string;
}

interface Message {
  id: string;
  sender: "user" | "bot";
  text?: string;
  status?: DecisionStatus;
  schemeName?: string;
  targetGroup?: string;
  friendlyExplanation?: string;
  whyFactors?: string[];
  contractId?: string;
  contractClauses?: ContractClause[];
  satisfiedConditions?: string[];
  failedConditions?: string[];
  missingInformation?: string[];
  requiredDocuments?: string[];
  nextSteps?: string[];
  citations?: Citation[];
  officialUrl?: string;
  modelInfo?: string;
  retrievalMode?: string;
  coveragePct?: number;
  timestamp?: string;
  clarificationChips?: string[];
  error?: string;
  retryQuery?: string;
  result?: SchemeResult;
  understoodAs?: string;
}

const SUGGESTION_CHIPS = [
  { label: "Check eligibility", query: "Am I eligible for PMAY if my income is 2.5 lakh and I live in urban Delhi?" },
  { label: "Compare PMAY 1.0 vs 2.0", query: "Compare PMAY 1.0 vs PMAY 2.0 income eligibility limits" },
  { label: "Find schemes", query: "What schemes are available for urban low income families?" },
  { label: "Required documents", query: "What documents are mandatory for PMAY housing subsidy?" }
];

const CLARIFICATIONS: Record<string, string[]> = {
  annual_family_income: ["Income up to ₹3 Lakh / year", "Income up to ₹6 Lakh / year"],
  location_type: ["Urban Resident", "Rural Resident"],
  pucca_house_owned: ["No Pucca House", "I own a pucca house"],
  income_tax_payee: ["I do not pay income tax", "I pay income tax"],
  ekyc_completed: ["eKYC completed", "eKYC not completed"],
};

const readable = (text: string) => text.replace(/_/g, " ");

// Splits a rule result such as "Section 3.1 - Income: annual_family_income (250000) <= threshold (900000)"
// into its clause and what was compared. Nothing is added to what the API returned.
function formatClause(raw: string, status: ContractClause["status"]): ContractClause {
  if (status === "pending") {
    return /^\w+$/.test(raw)
      ? { name: readable(raw), status, detail: "Not provided yet" }
      : { name: "Further criteria", status, detail: raw };
  }
  const cut = raw.lastIndexOf(": ");
  return cut === -1
    ? { name: raw, status, detail: "" }
    : { name: raw.slice(0, cut), status, detail: readable(raw.slice(cut + 2)) };
}

function AssistantContent() {
  const searchParams = useSearchParams();
  const queryParam = searchParams.get("q") || searchParams.get("query");

  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [input, setInput] = useState("");
  const t = useT();
  const lang = useLang();
  const odds = searchOdds(lang);
  const [isLoading, setIsLoading] = useState(false);
  const [showWhyExpanded, setShowWhyExpanded] = useState(true);
  const [showSystemDetails, setShowSystemDetails] = useState(false);
  const [mobileAnalysisOpen, setMobileAnalysisOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasLoadedUrlQuery = useRef(false);
  const lastQuery = useRef("");

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(() => {
    if (queryParam && !hasLoadedUrlQuery.current) {
      hasLoadedUrlQuery.current = true;
      handleSend(queryParam);
    }
  }, [queryParam]);

  // A clarification chip adds a detail to the previous question instead of starting a new one.
  const handleSend = async (textToSend?: string, isClarification = false) => {
    const q = (textToSend || input).trim();
    if (!q || isLoading) return;

    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      sender: "user",
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput("");
    setIsLoading(true);
    const fullQuery = isClarification && lastQuery.current ? `${lastQuery.current}. ${q}` : q;
    lastQuery.current = fullQuery;

    try {
      const res: ExplainableResponse = await chatWithAssistant(fullQuery);
      const topResult: SchemeResult | undefined = res.results?.[0];

      // Determine decision status
      const status: DecisionStatus = topResult ? STATUS_BY_DECISION[topResult.decision] : "more_info_needed";

      // Build formatted Evidence Contract clauses
      const contractClauses: ContractClause[] = [];

      // Satisfied items
      topResult?.satisfied_conditions?.forEach((cond) => {
        contractClauses.push(formatClause(cond, "satisfied"));
      });

      // Missing / pending items
      (topResult?.missing_information || res.missing_factors || []).forEach((miss) => {
        contractClauses.push(formatClause(miss, "pending"));
      });

      // Failed items
      topResult?.failed_conditions?.forEach((failed) => {
        contractClauses.push(formatClause(failed, "failed"));
      });

      // Offer an answer for each detail this scheme still needs
      let clarificationChips = (topResult?.missing_information ?? []).flatMap((field) => CLARIFICATIONS[field] ?? []);
      if (clarificationChips.length === 0) {
        clarificationChips = ["Required documents"];
      }

      const botMsg: Message = {
        id: `msg-${Date.now() + 1}`,
        sender: "bot",
        status,
        schemeName: topResult?.scheme_name || "No matching scheme",
        targetGroup: topResult?.target_group,
        friendlyExplanation: res.decision_summary,
        understoodAs: res.understood_as,
        whyFactors: res.why_factors,
        contractId: res.research_trace?.contract_id,
        contractClauses,
        satisfiedConditions: topResult?.satisfied_conditions || [],
        failedConditions: topResult?.failed_conditions || [],
        missingInformation: topResult?.missing_information || [],
        requiredDocuments: topResult?.required_documents || [],
        nextSteps: topResult?.official_application_url
          ? [`Read the full criteria and apply on the official portal: ${topResult.official_application_url}`]
          : [],
        citations: topResult?.citations || [],
        officialUrl: topResult?.official_application_url,
        modelInfo: res.research_trace?.llm_provider,
        retrievalMode: res.research_trace?.dense_retrieval ? "BM25 + dense embeddings (RRF)" : "BM25 keywords only",
        coveragePct: res.research_trace?.critical_coverage_pct,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        clarificationChips,
        result: topResult
      };

      setMessages((prev) => [...prev, botMsg]);
      setSelectedMessage(botMsg);
    } catch (err) {
      const errorMsg: Message = {
        id: `msg-${Date.now() + 1}`,
        sender: "bot",
        schemeName: "Service unavailable",
        error: `No scheme was checked. ${err instanceof Error ? err.message : "The API could not be reached."}`,
        retryQuery: fullQuery,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderStatusBadge = (status?: DecisionStatus) => {
    switch (status) {
      case "eligible":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-600 border border-emerald-600/30">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
            Meets Encoded Rules
          </span>
        );
      case "potentially_eligible":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-600 border border-amber-600/30">
            <span className="w-2 h-2 rounded-full bg-amber-600" />
            Potentially Eligible
          </span>
        );
      case "more_info_needed":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-600 border border-amber-600/30">
            <span className="w-2 h-2 rounded-full bg-amber-600" />
            More Information Needed
          </span>
        );
      case "ineligible":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-red-50 text-red-600 border border-red-600/30">
            <span className="w-2 h-2 rounded-full bg-red-600" />
            Ineligible
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 space-y-3">
      {/* Page Header (Compact & Crisp) */}
      <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-slate-200 shrink-0">
        <div>
          <TranslationNotice />
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight mt-0.5">
            {t.askTitle}
          </h1>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {selectedMessage && (
            <button
              type="button"
              onClick={() => setMobileAnalysisOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold shadow-xs hover:bg-blue-700 transition-all"
            >
              <FileCheck className="w-3.5 h-3.5 text-amber-600" />
              <span>Decision Analysis</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setSelectedMessage(null);
              lastQuery.current = "";
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:border-blue-600 transition-colors text-xs flex items-center gap-1.5 shadow-xs"
            title="Reset conversation"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline text-[11px] font-medium">Reset Chat</span>
          </button>
        </div>
      </div>

      {/* Main Responsive Split Grid */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 overflow-hidden">
        {/* LEFT COLUMN: Conversational Chat Panel */}
        <div className="lg:col-span-7 flex flex-col h-full min-h-0 bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
          {/* Chat Engine Strip */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center text-xs">
                🏛️
              </div>
              <div className="text-xs font-bold text-slate-900">Conversation</div>
            </div>
            <span className="text-[10px] text-slate-600">Rules + keyword search</span>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
            {messages.length === 0 && (
              <p className="text-xs text-slate-600 leading-relaxed">
                {t.askIntro}
              </p>
            )}
            {messages.map((msg) => {
              if (msg.sender === "user") {
                return (
                  <div key={msg.id} className="flex items-start justify-end gap-2.5">
                    <div className="bg-blue-600 text-white px-4 py-2.5 rounded-lg rounded-tr-xs text-xs sm:text-sm font-medium max-w-md shadow-xs leading-relaxed">
                      {msg.text}
                      {msg.timestamp && (
                        <div className="text-[10px] text-white/90 text-right mt-1">{msg.timestamp}</div>
                      )}
                    </div>
                    <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-900 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 shadow-xs">
                      U
                    </div>
                  </div>
                );
              }

              // Bot Message
              const isSelected = selectedMessage?.id === msg.id;

              return (
                <div key={msg.id} className="flex items-start gap-2.5 sm:gap-3">
                  <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0 mt-1 shadow-xs">
                    G
                  </div>

                  <div
                    onClick={() => {
                      setSelectedMessage(msg);
                    }}
                    className={`flex-1 rounded-lg p-4 sm:p-5 border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-slate-50 border-blue-600 ring-1 ring-blue-600/20 shadow-sm"
                        : "bg-white border-slate-200 hover:border-blue-600/40 shadow-xs"
                    }`}
                  >
                    {/* Header: Scheme Name + Status Badge */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                      <div className="font-bold text-xs sm:text-sm text-slate-900">
                        {msg.schemeName || "Government Policy Reasoning"}
                      </div>
                      <div>{renderStatusBadge(msg.status)}</div>
                    </div>

                    {msg.error && <ErrorText className="mt-2.5" title="The question could not be answered" onRetry={msg.retryQuery ? () => handleSend(msg.retryQuery) : undefined}>{msg.error}</ErrorText>}
                    {!msg.error && <SourceLabel className="mt-2" />}
                    {msg.understoodAs && (
                      <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900" data-testid="understood-as">
                        {t.understood} <span lang="en" className="font-semibold">{msg.understoodAs}</span>
                        <span className="mt-1 block">{t.indicWeak(odds.n, odds.en)}</span>
                      </p>
                    )}
                    {(msg.result?.failed_conditions.length ?? 0) > 0 && <div onClick={(e) => e.stopPropagation()}><WhenNo result={msg.result!} /></div>}
                    {/* Friendly conversational explanation */}
                    <div className="text-xs sm:text-sm text-slate-900 leading-relaxed mt-2.5 space-y-1.5">
                      {msg.friendlyExplanation?.split("\n").map((paragraph, idx) => {
                        if (!paragraph.trim()) return null;
                        return (
                          <p key={idx} className="leading-relaxed">
                            {paragraph.includes("**") ? (
                              paragraph.split("**").map((part, i) => (
                                i % 2 === 1 ? <strong key={i} className="font-bold text-blue-600">{part}</strong> : part
                              ))
                            ) : (
                              paragraph
                            )}
                          </p>
                        );
                      })}
                    </div>

                    {/* Quick Clarification Chips */}
                    {msg.clarificationChips && msg.clarificationChips.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200/60">
                        <div className="text-[10px] uppercase font-bold text-slate-600 tracking-wider mb-1.5">
                          Quick Clarification Options:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.clarificationChips.map((chip, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSend(chip, true);
                              }}
                              className="text-[11px] px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-blue-600 hover:border-blue-600 hover:bg-blue-50/30 font-medium transition-colors shadow-xs"
                            >
                              + {chip}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Bottom Action strip */}
                    <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-200 text-[11px]">
                      <span className="text-slate-600">
                        {msg.contractClauses?.length ?? 0} Evidence clauses · {msg.citations?.length ?? 0} Citations
                      </span>
                      <span className="font-bold text-blue-600 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        {isSelected ? "Currently Viewing Analysis →" : "Inspect Decision Analysis →"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-center gap-3 text-xs text-slate-600 p-3.5 bg-slate-50 rounded-lg border border-slate-200 max-w-sm animate-pulse">
                <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-md animate-spin" />
                <span>Searching the catalogue and checking rules...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Pinned Bottom Area: Suggestions + Chat Input */}
          <div className="shrink-0 border-t border-slate-200 bg-white">
            {/* Suggestions Strip */}
            <div className="px-4 py-2 bg-slate-50 border-b border-slate-200/60 overflow-x-auto">
              <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mr-1">Suggestions:</span>
                {SUGGESTION_CHIPS.map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSend(chip.query)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-medium text-blue-600 hover:border-blue-600 hover:bg-blue-50/40 transition-colors shrink-0 shadow-xs"
                  >
                    [{chip.label}]
                  </button>
                ))}
              </div>
            </div>

            {/* Chat Input Bar */}
            <div className="p-3 sm:p-3.5 bg-white">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-1.5 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15 transition-all"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  aria-label="Your question"
                  placeholder={t.askPlaceholder}
                  maxLength={2000}
                  className="flex-1 bg-transparent px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  className="w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white flex items-center justify-center transition-all shrink-0 shadow-xs"
                  aria-label="Send message"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
              {lang !== "en" && <p className="mt-2 text-xs text-amber-900" data-testid="indic-search-note">{t.indicWeak(odds.n, odds.en)}</p>}
              <div className="mt-2"><MicButton onText={(x) => setInput(x)} /></div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Structured Decision Analysis Panel (Internal Scroll) */}
        <div className="hidden lg:flex lg:col-span-5 flex-col h-full min-h-0 bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
          {/* Panel Sticky Header */}
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center text-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">Decision analysis</div>
                <div className="text-[10px] text-slate-600">Rule check and cited sources</div>
              </div>
            </div>
            {selectedMessage && renderStatusBadge(selectedMessage.status)}
          </div>

          {/* Panel Content (Scrollable internally) */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
            {selectedMessage ? (
              <DecisionAnalysisView
                msg={selectedMessage}
                renderStatusBadge={renderStatusBadge}
                showWhyExpanded={showWhyExpanded}
                setShowWhyExpanded={setShowWhyExpanded}
                showSystemDetails={showSystemDetails}
                setShowSystemDetails={setShowSystemDetails}
              />
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-8 text-center text-slate-600 space-y-2">
                <Sparkles className="w-8 h-8 text-blue-600 mx-auto opacity-50" />
                <div className="font-bold text-sm text-slate-900">No Decision Selected</div>
                <p className="text-xs">Ask a question or select a response from the chat to inspect verified evidence.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MOBILE DRAWER: Slide-over Decision Analysis Panel */}
      {mobileAnalysisOpen && selectedMessage && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileAnalysisOpen(false)}
          />
          <div className="relative w-full max-w-lg h-full bg-slate-50 shadow-2xl z-10 overflow-y-auto p-4 sm:p-6 space-y-4 animate-fade-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-blue-600" />
                <h2 className="font-bold text-base text-slate-900">Decision Analysis</h2>
              </div>
              <button
                type="button"
                onClick={() => setMobileAnalysisOpen(false)}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <DecisionAnalysisView
              msg={selectedMessage}
              renderStatusBadge={renderStatusBadge}
              showWhyExpanded={showWhyExpanded}
              setShowWhyExpanded={setShowWhyExpanded}
              showSystemDetails={showSystemDetails}
              setShowSystemDetails={setShowSystemDetails}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── DECISION ANALYSIS VIEW COMPONENT ─────────────────────────────
interface DecisionAnalysisViewProps {
  msg: Message;
  renderStatusBadge: (status?: DecisionStatus) => React.ReactNode;
  showWhyExpanded: boolean;
  setShowWhyExpanded: (val: boolean | ((v: boolean) => boolean)) => void;
  showSystemDetails: boolean;
  setShowSystemDetails: (val: boolean | ((v: boolean) => boolean)) => void;
}

function DecisionAnalysisView({
  msg,
  renderStatusBadge,
  showWhyExpanded,
  setShowWhyExpanded,
  showSystemDetails,
  setShowSystemDetails
}: DecisionAnalysisViewProps) {
  return (
    <div className="space-y-4">
      {/* 1. DECISION SUMMARY CARD */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
            1. Rule Check Result
          </span>
          {renderStatusBadge(msg.status)}
        </div>

        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            {msg.schemeName}
          </h2>
          {msg.targetGroup && <p className="text-xs text-slate-600 mt-1">Meant for: {msg.targetGroup}</p>}
          <div className="flex items-center gap-3 text-xs text-slate-600 mt-1.5">
            <span>Details provided for all matched schemes: <strong className="text-slate-900">{msg.coveragePct === undefined ? "—" : `${Math.round(msg.coveragePct)}%`}</strong></span>
          </div>
        </div>

        {/* 2. WHY THIS DECISION (Expandable with clean factor cards) */}
        <div className="pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setShowWhyExpanded((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-bold text-slate-900 hover:text-blue-600 py-1 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              2. Why this decision
            </span>
            {showWhyExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showWhyExpanded && (
            <div className="mt-2.5 space-y-2">
              {msg.whyFactors && msg.whyFactors.length > 0 ? (
                msg.whyFactors.map((factor, i) => {
                  const match = factor.match(/^\[(.*?)\]\s*(.*)$/);
                  const schemeTag = match ? match[1] : null;
                  let text = match ? match[2] : factor;
                  const isDisqual = schemeTag?.toLowerCase().includes("disqualification") ||
                                    text.toLowerCase().includes("does not match") ||
                                    text.toLowerCase().includes("disqualified") ||
                                    text.toLowerCase().includes("exceeds");

                  // Clean raw AST code equality syntax
                  text = text
                    .replace(/:\s*pucca_house_owned\s*matches\s*['"]False['"]/i, " — As stated: no pucca house owned.")
                    .replace(/:\s*location_type\s*matches\s*['"]urban['"]/i, " — As stated: urban resident.")
                    .replace(/:\s*location_type\s*\(['"]urban['"]\)\s*does not match required ['"]rural['"]/i, " — Scheme is exclusively for rural areas; urban resident does not qualify.")
                    .replace(/:\s*\w+\s*matches\s*['"]True['"]/i, " — Met, as stated.")
                    .replace(/:\s*\w+\s*matches\s*['"]False['"]/i, " — Exclusion does not apply, as stated.");

                  return (
                    <div
                      key={i}
                      className={`p-2.5 rounded-lg border text-xs flex items-start gap-2.5 ${
                        isDisqual
                          ? "bg-red-50 border-red-600/20 text-red-600"
                          : "bg-slate-50 border-slate-200 text-slate-900"
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${isDisqual ? "bg-red-600" : "bg-emerald-600"}`} />
                      <div className="flex-1 leading-relaxed">
                        {schemeTag && (
                          <span className={`inline-block text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md mb-1 mr-1.5 ${
                            isDisqual ? "bg-red-600/10 text-red-600" : "bg-blue-50 text-blue-600"
                          }`}>
                            {schemeTag.replace(" Disqualification", "")}
                          </span>
                        )}
                        <span>{text}</span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-slate-600 p-2.5 bg-slate-50 rounded-lg">No rule was evaluated.</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. SIGNATURE COMPONENT: EVIDENCE CONTRACT */}
      <div className="bg-white border-2 border-blue-600 rounded-lg p-4 sm:p-5 shadow-xs space-y-3 relative overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                3. Evidence Contract
              </span>
            </div>
            <div className="text-[10px] font-mono text-slate-600 mt-0.5">
              ID: {msg.contractId}
            </div>
          </div>
        </div>

        {/* Contract Clause Checklist */}
        <div className="space-y-2 pt-1">
          {msg.contractClauses && msg.contractClauses.map((clause, idx) => {
            const isOk = clause.status === "satisfied";
            const isFailed = clause.status === "failed";
            return (
              <div
                key={idx}
                className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  {isOk ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : isFailed ? (
                    <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold text-slate-900">{clause.name}</div>
                    <div className="text-[11px] text-slate-600 leading-relaxed mt-0.5">{clause.detail}</div>
                  </div>
                </div>

                {clause.gazetteRef && (
                  <span className="text-[9px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200 shrink-0">
                    {clause.gazetteRef}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. POLICY RULES BREAKDOWN */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 shadow-xs space-y-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
          4. Policy Rules Evaluation
        </span>

        <div className="space-y-3 text-xs">
          {/* Conditions Satisfied */}
          {msg.satisfiedConditions && msg.satisfiedConditions.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-emerald-600 flex items-center gap-1 mb-1.5">
                <Check className="w-3.5 h-3.5" /> Conditions Satisfied ({msg.satisfiedConditions.length})
              </div>
              <ul className="space-y-1.5 pl-4 text-slate-900 list-disc marker:text-emerald-600">
                {msg.satisfiedConditions.map((c, i) => (
                  <li key={i} className="leading-relaxed">{c.replace(/\[.*?\]\s*/g, "")}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Conditions Failed */}
          {msg.failedConditions && msg.failedConditions.length > 0 && (
            <div className="pt-2.5 border-t border-slate-200">
              <div className="text-[11px] font-bold text-red-600 flex items-center gap-1 mb-1.5">
                <XCircle className="w-3.5 h-3.5" /> Disqualifications ({msg.failedConditions.length})
              </div>
              <ul className="space-y-1.5 pl-4 text-red-600 list-disc marker:text-red-600">
                {msg.failedConditions.map((f, i) => (
                  <li key={i} className="leading-relaxed">{f.replace(/\[.*?\]\s*/g, "")}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Missing Information */}
          {msg.missingInformation && msg.missingInformation.length > 0 && (
            <div className="pt-2.5 border-t border-slate-200">
              <div className="text-[11px] font-bold text-amber-600 flex items-center gap-1 mb-1.5">
                <AlertCircle className="w-3.5 h-3.5" /> Still Needed ({msg.missingInformation.length})
              </div>
              <ul className="space-y-1.5 pl-4 text-slate-600 list-disc marker:text-amber-600">
                {msg.missingInformation.map((m, i) => (
                  <li key={i} className="leading-relaxed">{readable(m)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* 5. OFFICIAL SOURCES & CITATIONS */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 shadow-xs space-y-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
          5. Cited Sources
        </span>

        <div className="space-y-2.5">
          {msg.citations && msg.citations.length > 0 ? (
            msg.citations.map((cite, i) => (
              <div key={i} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between font-bold text-blue-600">
                  <span>{cite.title}</span>
                  {cite.version_tag && (
                    <span className="text-[9px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                      {cite.version_tag}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 italic leading-relaxed">
                  &ldquo;{cite.clause_text}&rdquo;
                </p>
                {cite.url && (
                  <a
                    href={cite.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline pt-0.5"
                  >
                    <span>Open Cited Source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-600">No citation recorded.</p>
          )}
        </div>
      </div>

      {/* 6. NEXT STEP GUIDANCE */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 sm:p-5 shadow-xs space-y-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
          6. Citizen Action & Next Steps
        </span>

        <div className="space-y-2 text-xs text-slate-900">
          {msg.nextSteps && msg.nextSteps.map((step, i) => (
            <div key={i} className="flex items-start gap-2.5 leading-relaxed">
              <span className="w-5 h-5 rounded-md bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                {i + 1}
              </span>
              <span>{step}</span>
            </div>
          ))}
        </div>

        {/* Action Link Button */}
        {msg.officialUrl && (
          <div className="pt-2">
            <a
              href={msg.officialUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors"
            >
              <span>Open Official Application Portal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>

      {/* 7. TECHNICAL SYSTEM DETAILS (ACCORDION) */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
        <button
          type="button"
          onClick={() => setShowSystemDetails((prev) => !prev)}
          className="w-full flex items-center justify-between text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-slate-600" />
            System details
          </span>
          {showSystemDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showSystemDetails && (
          <div className="mt-3 pt-3 border-t border-slate-200 space-y-2 text-[11px] text-slate-600 font-mono">
            <div className="flex justify-between py-1 border-b border-slate-200/40">
              <span>Wording:</span>
              <span className="text-slate-900 font-semibold">{msg.modelInfo === "DeterministicPolicyLLM" ? "Fixed templates (no LLM)" : msg.modelInfo || "—"}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200/40">
              <span>Retriever Strategy:</span>
              <span className="text-slate-900 font-semibold">{msg.retrievalMode || "—"}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200/40">
              <span>Verdict:</span>
              <span className="text-emerald-600 font-semibold">Written rules</span>
            </div>
            <div className="flex justify-between py-1">
              <span>Contract ID:</span>
              <span className="text-slate-900">{msg.contractId || "—"}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-600">Loading…</div>}>
      <AssistantContent />
    </Suspense>
  );
}
