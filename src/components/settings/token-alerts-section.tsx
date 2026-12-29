"use client";

// Settings → Token alerts: how customers get their token and hear it is ready (migration 023).
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { siteBase, readAlerts, type TokenAlerts } from "@/lib/token-alerts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface SecretStatus { wa_token: boolean; sms_authkey: boolean; webhook_secret: boolean; pg_net: boolean }
interface LogRow { id: number; event: string; channel: string; status: string; detail: string | null; created_at: string }

function Card({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="border rounded-xl bg-card p-4 space-y-4">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {desc && <p className="text-xs text-muted-foreground mt-0.5 max-w-[62ch]">{desc}</p>}
      </div>
      {children}
    </section>
  );
}

function Row({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <Label htmlFor={id} className="text-sm font-medium">{label}</Label>
        {hint && <p className="text-xs text-muted-foreground mt-0.5 max-w-[56ch]">{hint}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium mb-1.5">{label}</legend>
      <div className="inline-flex rounded-lg border p-0.5 bg-muted/40">
        {options.map(o => (
          <button key={String(o.value)} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value}
            className={cn("h-8 px-3 rounded-md text-xs font-medium", value === o.value ? "bg-background shadow-sm" : "text-muted-foreground")}>
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Field({ id, label, hint, ...p }: { id: string; label: string; hint?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-medium">{label}</Label>
      <Input id={id} {...p} />
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

async function fetchStatus(): Promise<{ status: SecretStatus; log: LogRow[] } | null> {
  const sb = createClient();
  const [{ data: st, error }, { data: rows }] = await Promise.all([
    sb.rpc("notify_secret_status"),
    sb.from("notify_log").select("id, event, channel, status, detail, created_at").order("created_at", { ascending: false }).limit(8),
  ]);
  if (error) return null;
  return { status: st as SecretStatus, log: (rows ?? []) as LogRow[] };
}

function KeyState({ on, onRemove }: { on?: boolean; onRemove: () => void }) {
  return on
    ? <span className="text-[11px] text-emerald-700 inline-flex items-center gap-1"><CheckCircle2 className="size-3" aria-hidden />Saved, hidden. <button type="button" className="underline" onClick={onRemove}>Remove</button></span>
    : <span className="text-[11px] text-muted-foreground">Not saved</span>;
}

export function TokenAlertsSection() {
  const { orgId, role, tokenAlerts } = useOrg();
  const [a, setA] = useState<TokenAlerts>(tokenAlerts);
  const [keys, setKeys] = useState({ wa: "", sms: "", hook: "" });
  const [status, setStatus] = useState<SecretStatus | null>(null);
  const [log, setLog] = useState<LogRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [missing, setMissing] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [testing, setTesting] = useState<string | null>(null);
  const owner = role === "owner";

  const refresh = async () => {
    const r = await fetchStatus();
    if (!r) { setMissing(true); return; }
    setStatus(r.status); setLog(r.log);
  };
  useEffect(() => {
    let off = false;
    fetchStatus().then(r => {
      if (off) return;
      if (!r) setMissing(true); else { setStatus(r.status); setLog(r.log); }
    });
    return () => { off = true; };
  }, []);

  const set = <K extends keyof TokenAlerts>(k: K, v: TokenAlerts[K]) => setA(p => ({ ...p, [k]: v }));
  const setAuto = (patch: Partial<TokenAlerts["auto"]>) => setA(p => ({ ...p, auto: { ...p.auto, ...patch } }));
  const setHook = (patch: Partial<TokenAlerts["webhook"]>) => setA(p => ({ ...p, webhook: { ...p.webhook, ...patch } }));

  async function save() {
    if (a.webhook.url && !/^https:\/\//.test(a.webhook.url)) { toast.error("The webhook address must start with https://"); return; }
    setSaving(true);
    const sb = createClient();
    const next = readAlerts({ ...a, siteUrl: siteBase() });
    const { error } = await sb.from("organizations").update({ token_alerts: next }).eq("id", orgId);
    if (error) {
      setSaving(false);
      toast.error(/token_alerts/.test(error.message) ? "Run migration 023 first" : error.message);
      return;
    }
    if (keys.wa || keys.sms || keys.hook) {
      const { error: kErr } = await sb.rpc("set_notify_secrets", { p_wa_token: keys.wa || null, p_sms_authkey: keys.sms || null, p_webhook_secret: keys.hook || null });
      if (kErr) { setSaving(false); toast.error(kErr.message); return; }
      setKeys({ wa: "", sms: "", hook: "" });
    }
    toast.success("Token alerts saved");
    // The counter and station read these when the app loads
    setTimeout(() => window.location.reload(), 600);
  }

  async function removeKey(k: "wa" | "sms" | "hook") {
    const { error } = await createClient().rpc("set_notify_secrets", { p_wa_token: k === "wa" ? "" : null, p_sms_authkey: k === "sms" ? "" : null, p_webhook_secret: k === "hook" ? "" : null });
    if (error) toast.error(error.message); else { toast.success("Key removed"); void refresh(); }
  }

  async function test(channel: "webhook" | "whatsapp" | "sms") {
    setTesting(channel);
    const { data, error } = await createClient().rpc("notify_test", { p_channel: channel, p_phone: testPhone || null });
    setTesting(null);
    if (error) { toast.error(error.message); return; }
    const rows = (data ?? []) as { status: string; detail: string | null }[];
    if (!rows.length) toast.error("Nothing was sent. Save the settings and keys first" + (channel !== "webhook" ? ", and enter a test phone" : "") + ".");
    else if (rows[0].status === "sent") toast.success("Sent. Check the phone or your webhook receiver.");
    else toast.error(rows[0].detail ?? rows[0].status);
    void refresh();
  }

  if (!owner) return <p className="text-sm text-muted-foreground">Only the owner can change token alerts.</p>;


  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h2 className="text-sm font-semibold">Token alerts</h2>
        <p className="text-xs text-muted-foreground mt-0.5">How customers get their token number and find out it is ready. Turn on as many as you like.</p>
      </div>

      {missing && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 p-3 text-xs text-amber-900 dark:text-amber-200 flex gap-2">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />Run <code>supabase/migrations/023_token_alerts.sql</code> in the Supabase SQL Editor to use these settings.
        </p>
      )}

      <Card title="Printed token slip" desc="Prints the token, items and a QR on your receipt printer after each counter bill. Browsers show the print window each time; to print without it, open the counter in Chrome started with --kiosk-printing.">
        <Choice label="After billing" value={a.print} onChange={v => set("print", v)}
          options={[{ value: "off", label: "Don't print" }, { value: "ask", label: "Show a Print button" }, { value: "auto", label: "Print every bill" }]} />
        <Choice label="Paper width" value={a.paper} onChange={v => set("paper", v)} options={[{ value: 58, label: "58 mm" }, { value: 80, label: "80 mm" }]} />
      </Card>

      <Card title="Phone tracker (free beeper)" desc="A QR on the slip and on the counter screen. The customer scans it, taps “Beep me”, and their phone beeps and vibrates when the order is ready. The page has to stay open.">
        <Row id="ta-tracker" label="Show the tracker QR" checked={a.tracker} onChange={v => set("tracker", v)} />
      </Card>

      <Card title="WhatsApp, staff tap to send" desc="Free. After billing, a WhatsApp button opens the message with the token and tracker link; when an order is done, the station screen and the service queue offer a “WhatsApp ready” button. Sent from the phone or computer the staff use.">
        <Row id="ta-wa" label="Show WhatsApp buttons" checked={a.whatsappTap} onChange={v => set("whatsappTap", v)} />
        <Row id="ta-phone" label="Ask for the customer's phone at the counter" hint="Optional for the customer. Turned on automatically when WhatsApp or automatic messages are on." checked={a.askPhone} onChange={v => set("askPhone", v)} />
      </Card>

      <Card title="Automatic WhatsApp or SMS" desc="Restos sends the token and the ready message by itself, to customers who give a phone (counter or QR order). You need your own provider account; messages are billed by the provider.">
        <Choice label="Send with" value={a.auto.channel} onChange={v => setAuto({ channel: v })}
          options={[{ value: "off", label: "Off" }, { value: "whatsapp", label: "WhatsApp Cloud API" }, { value: "sms", label: "SMS (MSG91)" }]} />
        {a.auto.channel !== "off" && (
          <>
            <div className="grid sm:grid-cols-2 gap-3">
              <Row id="ta-ev-token" label="When the token is given" checked={a.auto.events.token} onChange={v => setAuto({ events: { ...a.auto.events, token: v } })} />
              <Row id="ta-ev-ready" label="When it is ready" checked={a.auto.events.ready} onChange={v => setAuto({ events: { ...a.auto.events, ready: v } })} />
            </div>
            {a.auto.channel === "whatsapp" ? (
              <div className="grid sm:grid-cols-2 gap-3">
                <Field id="ta-wa-id" label="Phone number ID" value={a.auto.waPhoneId} onChange={e => setAuto({ waPhoneId: e.target.value.trim() })} placeholder="From Meta Business, WhatsApp, API setup" />
                <div className="space-y-1.5">
                  <Field id="ta-wa-key" label="Access token" type="password" autoComplete="off" value={keys.wa} onChange={e => setKeys(k => ({ ...k, wa: e.target.value }))} placeholder="Permanent system user token" />
                  <KeyState on={status?.wa_token} onRemove={() => removeKey("wa")} />
                </div>
                <Field id="ta-wa-t1" label="Token template name" value={a.auto.waTemplateToken} onChange={e => setAuto({ waTemplateToken: e.target.value.trim() })} hint="Approved Utility template. {{1}} token, {{2}} shop name, {{3}} tracker link" />
                <Field id="ta-wa-t2" label="Ready template name" value={a.auto.waTemplateReady} onChange={e => setAuto({ waTemplateReady: e.target.value.trim() })} hint="{{1}} token, {{2}} shop name" />
                <Field id="ta-wa-lang" label="Template language code" value={a.auto.waLang} onChange={e => setAuto({ waLang: e.target.value.trim() })} placeholder="en" />
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Field id="ta-sms-key" label="MSG91 auth key" type="password" autoComplete="off" value={keys.sms} onChange={e => setKeys(k => ({ ...k, sms: e.target.value }))} />
                  <KeyState on={status?.sms_authkey} onRemove={() => removeKey("sms")} />
                </div>
                <div />
                <Field id="ta-sms-t1" label="Token Flow template ID" value={a.auto.smsTemplateToken} onChange={e => setAuto({ smsTemplateToken: e.target.value.trim() })} hint="DLT-approved. Variables ##token##, ##restaurant##, ##link##" />
                <Field id="ta-sms-t2" label="Ready Flow template ID" value={a.auto.smsTemplateReady} onChange={e => setAuto({ smsTemplateReady: e.target.value.trim() })} hint="Variables ##token##, ##restaurant##" />
              </div>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-48"><Field id="ta-test-phone" label="Test phone" type="tel" value={testPhone} onChange={e => setTestPhone(e.target.value)} placeholder="Your mobile" /></div>
              <Button variant="outline" size="sm" disabled={!!testing || !testPhone} onClick={() => test(a.auto.channel as "whatsapp" | "sms")}>
                {testing === a.auto.channel && <Loader2 className="size-3.5 mr-1.5 animate-spin" aria-hidden />}Send test (save first)
              </Button>
            </div>
          </>
        )}
      </Card>

      <Card title="Pager or webhook" desc="When a token is given or ready, Restos calls your address with the token number, so a guest pager bridge or any other system can buzz the right pager. Many pager transmitters need a small bridge program that accepts this call.">
        <Field id="ta-hook" label="Webhook address" value={a.webhook.url} onChange={e => setHook({ url: e.target.value.trim() })} placeholder="https://pager-bridge.example.com/restos" />
        <div className="grid sm:grid-cols-2 gap-3">
          <Row id="ta-h-token" label="When the token is given" checked={a.webhook.events.token} onChange={v => setHook({ events: { ...a.webhook.events, token: v } })} />
          <Row id="ta-h-ready" label="When it is ready" checked={a.webhook.events.ready} onChange={v => setHook({ events: { ...a.webhook.events, ready: v } })} />
          <Row id="ta-h-phone" label="Include the customer's phone" checked={a.webhook.includePhone} onChange={v => setHook({ includePhone: v })} />
        </div>
        <div className="space-y-1.5 max-w-sm">
          <Field id="ta-h-secret" label="Signing secret (optional)" type="password" autoComplete="off" value={keys.hook} onChange={e => setKeys(k => ({ ...k, hook: e.target.value }))} hint="Each call carries X-Restos-Signature: sha256=HMAC of the body" />
          <KeyState on={status?.webhook_secret} onRemove={() => removeKey("hook")} />
        </div>
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">What we send</summary>
          <pre className="mt-2 rounded-lg bg-muted p-3 overflow-x-auto text-[11px]">{`POST <your address>
X-Restos-Event: order.ready
{ "event": "order.ready", "token_number": "47", "order_number": "#47",
  "status": "ready", "restaurant": "...", "outlet": "...", "source": "pos",
  "tracker_url": "https://.../t/...", "at": "2026-12-29T10:15:00Z" }`}</pre>
        </details>
        <Button variant="outline" size="sm" disabled={!!testing || !a.webhook.url} onClick={() => test("webhook")}>
          {testing === "webhook" && <Loader2 className="size-3.5 mr-1.5 animate-spin" aria-hidden />}Send test call (save first)
        </Button>
      </Card>

      {status && !status.pg_net && (a.auto.channel !== "off" || a.webhook.url) && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 p-3 text-xs text-amber-900 dark:text-amber-200 flex gap-2">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />Automatic messages and webhooks need the <strong>pg_net</strong> extension. Turn it on in Supabase, Database, Extensions.
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button onClick={save} disabled={saving || missing}>{saving && <Loader2 className="size-4 mr-2 animate-spin" aria-hidden />}Save token alerts</Button>
      </div>

      {log.length > 0 && (
        <Card title="Recently sent">
          <ul className="divide-y text-xs">
            {log.map(l => (
              <li key={l.id} className="py-2 flex items-center gap-3">
                <span className="w-28 text-muted-foreground tabular-nums">{new Date(l.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                <span className="w-24 capitalize">{l.channel}</span>
                <span className="w-14">{l.event}</span>
                <span className={cn("font-medium", l.status === "sent" ? "text-emerald-700" : l.status === "error" ? "text-red-600" : "text-amber-700")}>{l.status}</span>
                {l.detail && <span className="text-muted-foreground truncate">{l.detail}</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
