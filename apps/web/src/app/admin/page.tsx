"use client";

import { RefreshCw, CheckCircle2, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { ApiHealth, useApi } from "@/lib/api";

export default function AdminPage() {
  const [refresh, setRefresh] = useState(0);
  const { data: health, error } = useApi<ApiHealth>(`/api/health?r=${refresh}`);
  const loading = !health && !error;

  const cards = health && [
    {
      label: "Retrieval",
      value: health.dense_retrieval ? "BM25 + BAAI/bge-small-en-v1.5" : "BM25 keywords only",
      note: health.dense_retrieval ? "Embedding model loaded" : "sentence-transformers is not installed"
    },
    { label: "Wording", value: health.llm_provider, note: "Verdicts never come from the model" },
    {
      label: "Catalogue",
      value: `${health.indexed_schemes.toLocaleString("en-IN")} schemes`,
      note: `${health.encoded_rules.toLocaleString("en-IN")} encoded rules`
    },
    {
      label: "Policy Graph (in memory)",
      value: `${health.graph_nodes.toLocaleString("en-IN")} nodes`,
      note: "Built from the catalogue at startup"
    }
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
          System Administration
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">
          What the running API has loaded.
        </p>
      </div>

      <div className="bg-white border border-[#E2E8E0] rounded-xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5">
          <div>
            <h2 className="font-bold text-sm text-gray-900">API Status</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              The catalogue is a file built offline by the scripts in this repository. It does not sync with any gazette.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRefresh((n) => n + 1)}
            disabled={loading}
            className="px-4 py-2 bg-[#123C35] hover:bg-[#1E5249] text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{loading ? "Checking..." : "Refresh Status"}</span>
          </button>
        </div>

        {error && (
          <div className="text-xs text-rose-700 flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>The API is not reachable ({error}).</span>
          </div>
        )}

        {cards && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {cards.map((card) => (
              <div key={card.label} className="p-4 rounded-lg bg-[#F9FAF8] border border-[#E2E8E0] space-y-1">
                <div className="text-gray-500 font-medium">{card.label}</div>
                <div className="font-bold text-gray-900">{card.value}</div>
                <div className="text-emerald-700 flex items-center gap-1 font-semibold pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{card.note}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
