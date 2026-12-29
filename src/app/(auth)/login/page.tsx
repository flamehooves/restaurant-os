"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UtensilsCrossed, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_HOME } from "@/hooks/use-role";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import Link from "next/link";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { recordAcceptance } from "@/lib/acceptance";

function GoogleIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  // Owner = runs the business; Staff = servers, cashiers, chefs, tea masters invited by the owner
  const [who, setWho] = useState<"owner" | "staff">("owner");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Never pre-ticked. Needed to create an account; recorded with the version accepted.
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "signup" && !agreed) { setAgreeError(true); return; }
    setLoading(true);
    const supabase = createClient();

    if (mode === "signup") {
      const acceptedAt = new Date().toISOString();
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          // Kept on the account itself as well as in legal_acceptances
          data: { terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION, legal_accepted_at: acceptedAt },
        },
      });
      if (error) { toast.error(error.message); setLoading(false); return; }
      await recordAcceptance(supabase);
      toast.success("Account created! Setting up your restaurant...");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast.error(error.message === "Invalid login credentials" ? "Wrong email or password" : error.message);
        setLoading(false);
        return;
      }
    }
    // Servers land on the order-taking screen, the tea master on the station screen
    const { data: { user } } = await supabase.auth.getUser();
    const { data: me } = user ? await supabase.from("staff").select("role").eq("id", user.id).maybeSingle() : { data: null };
    router.push(ROLE_HOME[(me?.role as string) ?? ""] ?? "/dashboard");
    router.refresh();
  }

  async function handleGoogle() {
    if (mode === "signup" && !agreed) { setAgreeError(true); return; }
    setGoogleLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) { toast.error(error.message); setGoogleLoading(false); }
  }

  return (
    <main id="main" tabIndex={-1} className="min-h-screen flex outline-none">
      {/* Left panel */}
      <div className="hidden lg:flex w-1/2 bg-foreground flex-col justify-between p-12">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-xl bg-background/10 flex items-center justify-center">
            <UtensilsCrossed className="size-4 text-background" />
          </div>
          <span className="text-background font-semibold text-sm">Restos</span>
        </div>
        <div className="space-y-5 max-w-sm">
          <p className="text-background text-xl font-semibold leading-snug">Billing, kitchen screens, stock and reviews for tea shops and restaurants.</p>
          <ul className="space-y-2.5 text-sm text-background/70">
            <li>Counter billing with Cash and UPI, and token numbers</li>
            <li>Kitchen, tea master and TV order screens that update live</li>
            <li>Stock by batch, with expiry dates and waste reports</li>
            <li>Your data stays yours: download it any time, or ask us to delete it</li>
          </ul>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-background/50">
          <Link href="/privacy" className="hover:text-background">Privacy</Link>
          <Link href="/terms" className="hover:text-background">Terms</Link>
          <Link href="/refunds" className="hover:text-background">Refunds</Link>
          <Link href="/cookies" className="hover:text-background">Cookies</Link>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="size-7 rounded-lg bg-foreground flex items-center justify-center">
              <UtensilsCrossed className="size-3.5 text-background" />
            </div>
            <span className="font-semibold text-sm">Restos</span>
          </div>

          <SegmentedControl
            ariaLabel="Who is signing in"
            className="w-full mb-6 [&>button]:flex-1 [&>button]:justify-center"
            value={who}
            onChange={(v) => { setWho(v); setMode("signin"); }}
            options={[
              { value: "owner", label: "Owner / Manager" },
              { value: "staff", label: "Staff login" },
            ]}
          />

          <div className="mb-8">
            <h1 className="text-2xl font-bold tracking-tight mb-1.5">
              {who === "staff"
                ? mode === "signin" ? "Staff sign in" : "Set up your staff login"
                : mode === "signin" ? "Welcome back" : "Get started"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {who === "staff"
                ? mode === "signin"
                  ? "Servers, cashiers, chefs and tea masters. You'll go straight to your screen."
                  : "Use the exact email your manager invited, then choose a password."
                : mode === "signin"
                  ? "Sign in to your restaurant workspace"
                  : "After signing up you pick Tea shop or Restaurant. Both start on a free plan, no card needed. Move to a paid plan in Settings whenever you like."}
            </p>
          </div>

          {/* Google */}
          <Button
            type="button"
            variant="outline"
            className="w-full h-9 gap-2 mb-4"
            onClick={handleGoogle}
            disabled={googleLoading || loading}
          >
            <GoogleIcon />
            {googleLoading ? "Redirecting…" : "Continue with Google"}
          </Button>

          <div className="relative mb-4">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t" /></div>
            <div className="relative flex justify-center"><span className="bg-background px-2 text-xs text-muted-foreground">or</span></div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs">Email address</Label>
              <Input
                id="email" type="email" value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={who === "staff" ? "the email you were invited with" : "you@restaurant.com"} className="h-9 text-sm" required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs">Password</Label>
              <div className="relative">
                <Input
                  id="password" type={showPw ? "text" : "password"} value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••" className="h-9 text-sm pr-9" required minLength={6}
                />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 size-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring outline-none transition-colors">
                  {showPw ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
              </div>
            </div>

            {mode === "signup" && (
              <div className="space-y-1">
                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground cursor-pointer">
                  <input type="checkbox" checked={agreed} onChange={e => { setAgreed(e.target.checked); setAgreeError(false); }}
                    className="mt-0.5 size-4 shrink-0 accent-foreground" aria-invalid={agreeError} aria-describedby={agreeError ? "agree-error" : undefined} />
                  <span>
                    I agree to the <Link href="/terms" target="_blank" className="text-foreground underline underline-offset-2">Terms of Service</Link> and
                    the <Link href="/privacy" target="_blank" className="text-foreground underline underline-offset-2">Privacy Policy</Link>{who === "owner" ? (
                      <>, including monthly automatic renewal if I choose a paid plan (<Link href="/refunds" target="_blank" className="text-foreground underline underline-offset-2">refund policy</Link>)</>
                    ) : null}.
                  </span>
                </label>
                {agreeError && <p id="agree-error" role="alert" className="text-xs text-red-600 pl-6">Please tick the box to create an account.</p>}
              </div>
            )}

            <Button type="submit" className="w-full h-9" disabled={loading || googleLoading}>
              {loading
                ? mode === "signin" ? "Signing in…" : "Creating account…"
                : mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>

          <div className="mt-4 text-center text-xs text-muted-foreground">
            {mode === "signin"
              ? who === "staff" ? "First time here? " : "Don't have an account? "
              : "Already have an account? "}
            <button onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="text-foreground font-medium hover:underline">
              {mode === "signin" ? (who === "staff" ? "Set up your login" : "Sign up") : "Sign in"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
