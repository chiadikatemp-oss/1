import { useState } from "react";
import type { ScanResult } from "@/lib/types";
import { VERDICT_META } from "@/lib/types";
import { Card, SeverityPill, SectionHeading, VerdictBadge } from "@/components/ui";
import { cn } from "@/utils/cn";

interface Props {
  history: ScanResult[];
  onClear: () => void;
  onRemove: (id: string) => void;
  onOpenPolicy: (policyId: string) => void;
}

const KIND_LABEL: Record<ScanResult["kind"], string> = {
  video: "Video",
  "video-link": "YT/TW",
  link: "Link",
  text: "Text",
};

export default function HistoryView({ history, onClear, onRemove, onOpenPolicy }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (!history.length) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm font-medium text-white/75">No scans stored yet</p>
        <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-white/45">
          Every scan you run is saved in this browser only — never uploaded. Run one from the Scanner
          tab and it will appear here.
        </p>
      </Card>
    );
  }

  return (
    <div>
      <SectionHeading
        eyebrow="Local storage"
        title="Scan history"
        description="Saved in this browser's localStorage. Nothing is sent anywhere."
        right={
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg border border-white/12 px-3 py-1.5 text-[11px] font-medium text-white/60 transition hover:border-rosepop/40 hover:text-rosepop"
          >
            Clear history
          </button>
        }
      />

      <div className="space-y-2.5">
        {history.map((item) => {
          const meta = VERDICT_META[item.verdict];
          const isOpen = expanded === item.id;
          return (
            <Card key={item.id} className="overflow-hidden">
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : item.id)}
                className="flex w-full items-center gap-3 p-4 text-left"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-[10px] font-bold uppercase"
                  style={{ borderColor: `${meta.tone}55`, color: meta.tone, background: `${meta.tone}18` }}
                >
                  {KIND_LABEL[item.kind]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-white">{item.title}</span>
                    <VerdictBadge verdict={item.verdict} />
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-white/40">
                    {new Date(item.createdAt).toLocaleString()} · risk {item.score}/100 ·{" "}
                    {item.findings.length} finding{item.findings.length === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="shrink-0 text-white/30">{isOpen ? "−" : "+"}</span>
              </button>

              {isOpen ? (
                <div className="space-y-3 border-t border-white/8 px-4 py-4">
                  {item.subtitle ? (
                    <p className="break-all font-mono text-[11px] text-white/40">{item.subtitle}</p>
                  ) : null}
                  {item.findings.length ? (
                    <div className="space-y-2">
                      {item.findings.map((f) => (
                        <div
                          key={f.id}
                          className="rounded-xl border border-white/8 bg-white/3 p-3"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <SeverityPill severity={f.severity} />
                            <span className="text-[13px] font-semibold text-white">{f.label}</span>
                            <button
                              type="button"
                              onClick={() => onOpenPolicy(f.policyId)}
                              className="ml-auto text-[11px] text-mint/80 underline-offset-2 hover:underline"
                            >
                              rule ↗
                            </button>
                          </div>
                          <p className="mt-1.5 text-[12px] leading-relaxed text-white/55">
                            {f.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[12px] text-white/45">No rule matched in this scan.</p>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => onRemove(item.id)}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-white/45 transition hover:border-rosepop/40 hover:text-rosepop"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
      <p className={cn("mt-4 text-[11px] text-white/30")}>
        {history.length} scan{history.length === 1 ? "" : "s"} · maximum 40 kept on this device
      </p>
    </div>
  );
}
