import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true); setErr(null);
    const { error } = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password: pw })
      : await supabase.auth.signUp({ email, password: pw });
    if (error) setErr(error.message);
    setBusy(false);
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center",
                  padding: 24, maxWidth: 420, margin: "0 auto" }}>
      <h1 style={{ fontSize: 28, margin: "0 0 4px" }}>Data Hunt Guide</h1>
      <p style={{ opacity: 0.7, margin: "0 0 24px" }}>{mode === "in" ? "Sign in" : "Create your account"}</p>
      <input style={inp} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input style={inp} type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)}
             onKeyDown={(e) => e.key === "Enter" && go()} />
      {err && <p style={{ color: "#b00", margin: "0 0 12px" }}>{err}</p>}
      <button style={btn} disabled={busy} onClick={go}>{mode === "in" ? "Sign in" : "Sign up"}</button>
      <button style={link} onClick={() => setMode(mode === "in" ? "up" : "in")}>
        {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
      </button>
    </div>
  );
}

const inp: React.CSSProperties = { padding: "12px 14px", fontSize: 16, borderRadius: 10, border: "1px solid #ccc", marginBottom: 12 };
const btn: React.CSSProperties = { padding: "14px 20px", fontSize: 16, borderRadius: 10, border: 0, background: "#2d6a4f", color: "#fff", cursor: "pointer" };
const link: React.CSSProperties = { marginTop: 12, background: "none", border: 0, color: "#2d6a4f", cursor: "pointer", fontSize: 14 };