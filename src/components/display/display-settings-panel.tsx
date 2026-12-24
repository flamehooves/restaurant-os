"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowLeft, Check, Maximize2, Minimize2, X } from "lucide-react";
import { DISPLAY_THEMES, type DisplaySettings, type FontScale } from "./use-display-settings";
import { playChime, unlockChime } from "./display-hooks";

interface Props {
  settings: DisplaySettings;
  update: (patch: Partial<DisplaySettings>) => void;
  onClose: () => void;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleFullscreen: () => void;
  backHref: string;
  /** The gear button — clicks on it shouldn't count as "outside" */
  anchorRef: React.RefObject<HTMLElement | null>;
}

const SCALES: { id: FontScale; label: string }[] = [
  { id: "s", label: "S" },
  { id: "m", label: "M" },
  { id: "l", label: "L" },
];

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="dsp-toggle" onClick={() => onChange(!checked)}>
      <span className="dsp-toggle-text">
        <span className="dsp-toggle-label">{label}</span>
        <span className="dsp-toggle-hint">{hint}</span>
      </span>
      <span className="dsp-switch" data-on={checked} aria-hidden><span className="dsp-switch-thumb" /></span>
    </button>
  );
}

export function DisplaySettingsPanel({
  settings, update, onClose, isFullscreen, fullscreenSupported, onToggleFullscreen, backHref, anchorRef,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || anchorRef.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose, anchorRef]);

  return (
    <div ref={panelRef} className="dsp-panel" role="dialog" aria-label="Display settings">
      <div className="dsp-panel-head">
        <span className="dsp-panel-title">Display settings</span>
        <button type="button" className="dsp-icon-btn" onClick={onClose} aria-label="Close settings" data-autofocus>
          <X aria-hidden />
        </button>
      </div>

      <section className="dsp-panel-section">
        <h3 className="dsp-panel-label">Theme</h3>
        <div className="dsp-theme-grid" role="radiogroup" aria-label="Theme">
          {DISPLAY_THEMES.map(t => {
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={active}
                className="dsp-theme-card"
                data-active={active}
                onClick={() => update({ theme: t.id })}
              >
                <span className="dsp-theme-swatch" aria-hidden>
                  {t.swatch.map(c => <span key={c} style={{ background: c }} />)}
                </span>
                <span className="dsp-theme-name">
                  {t.label}
                  {active && <Check aria-hidden className="dsp-theme-check" />}
                </span>
                <span className="dsp-theme-hint">{t.hint}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="dsp-panel-section">
        <h3 className="dsp-panel-label">Text size</h3>
        <div className="dsp-seg" role="radiogroup" aria-label="Text size">
          {SCALES.map(s => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={settings.scale === s.id}
              data-active={settings.scale === s.id}
              onClick={() => update({ scale: s.id })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>

      <section className="dsp-panel-section dsp-panel-toggles">
        <Toggle
          checked={settings.showReceived}
          onChange={v => update({ showReceived: v })}
          label="Show “Received” column"
          hint="Hide it to give Preparing and Ready more room"
        />
        <Toggle
          checked={settings.pickupOnly}
          onChange={v => update({ pickupOnly: v })}
          label="Pickup counter mode"
          hint="Only takeaway and delivery orders"
        />
        <Toggle
          checked={settings.chime}
          onChange={v => {
            if (v) { unlockChime(); playChime(); }
            update({ chime: v });
          }}
          label="Chime when an order is ready"
          hint="Short ding-dong from the TV speakers"
        />
      </section>

      <div className="dsp-panel-actions">
        {fullscreenSupported && (
          <button type="button" className="dsp-btn" onClick={onToggleFullscreen}>
            {isFullscreen ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
            {isFullscreen ? "Exit full screen" : "Full screen"}
          </button>
        )}
        <Link href={backHref} className="dsp-btn dsp-btn-ghost">
          <ArrowLeft aria-hidden /> Back to POS
        </Link>
      </div>
    </div>
  );
}
