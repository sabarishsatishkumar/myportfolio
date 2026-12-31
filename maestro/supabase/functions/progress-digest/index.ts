// Maestro progress digest. Emails each opted-in player a progress update every two days.
// Secrets to set (Edge Functions, Secrets): RESEND_API_KEY, DIGEST_FROM, SITE_URL, CRON_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

const TWO_DAYS = 2 * 24 * 60 * 60 * 1000;

// --- helpers (pure) ---
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function isDue(p, now) {
  if (!p.digest_opt_in || !p.email) return false;
  return !p.last_digest_at || now - new Date(p.last_digest_at).getTime() >= TWO_DAYS - 60 * 60 * 1000;
}

function buildEmail(p, siteUrl, now) {
  const first = (p.name || "").trim().split(/\s+/)[0] || "there";
  const rating = p.rating ?? 0, target = p.target ?? 0, games = p.games ?? 0, wins = p.wins ?? 0;
  const gap = Math.max(0, target - rating);
  const days = p.last_played ? Math.floor((now - new Date(p.last_played).getTime()) / 86400000) : null;
  const nudge = days === null ? "You have not finished a game yet. One coached game is enough to start your history."
    : days <= 1 ? "You played recently. Keep the streak alive with one more game today."
    : `It has been ${days} days since your last game. One game today keeps your progress moving.`;
  const rows = [["Training rating", rating], ["Target", target], ["Points to go", gap], ["Coached games", games], ["Wins", wins], ["Average accuracy", p.accuracy == null ? "n/a" : p.accuracy + "%"]];
  const subject = `Hey ${first}, this is your Maestro progress update`;
  const text = `Hey ${first}, this is your progress update.\n\n${rows.map((r) => `${r[0]}: ${r[1]}`).join("\n")}\n\n${nudge}\n\nKeep playing: ${siteUrl}\n\nYou receive this every two days because progress updates are on for your account. Turn them off under Profile, Edit profile: ${siteUrl}#profile`;
  const html = `<div style="background:#0a0908;padding:32px 16px;font-family:Georgia,serif;color:#f1ebde">
  <div style="max-width:520px;margin:0 auto">
    <p style="letter-spacing:.4em;font-size:20px;margin:0 0 28px">MAESTRO</p>
    <h1 style="font-weight:400;font-style:italic;font-size:30px;line-height:1.15;margin:0 0 18px">Hey ${esc(first)}, this is your progress update</h1>
    <table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:15px">
      ${rows.map((r) => `<tr><td style="padding:10px 0;border-top:1px solid #2b2722;color:#9a9184">${esc(r[0])}</td><td style="padding:10px 0;border-top:1px solid #2b2722;text-align:right;color:#f1ebde">${esc(r[1])}</td></tr>`).join("")}
    </table>
    <p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#f1ebde;margin:24px 0">${esc(nudge)}</p>
    <p style="margin:0 0 32px"><a href="${esc(siteUrl)}" style="display:inline-block;background:#f1ebde;color:#0a0908;text-decoration:none;font-family:Arial,sans-serif;font-size:12px;letter-spacing:.2em;padding:14px 26px">KEEP PLAYING</a></p>
    <p style="font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#9a9184">You receive this every two days because progress updates are on for your account. To stop them, open <a href="${esc(siteUrl)}#profile" style="color:#c9ab6e">your profile</a>, choose Edit profile and untick the progress update.</p>
  </div></div>`;
  return { subject, text, html };
}
// --- end helpers ---

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || req.headers.get("Authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const siteUrl = Deno.env.get("SITE_URL"), from = Deno.env.get("DIGEST_FROM"), key = Deno.env.get("RESEND_API_KEY");
  if (!siteUrl || !from || !key) return new Response("Missing SITE_URL, DIGEST_FROM or RESEND_API_KEY", { status: 500 });

  const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
  const { data, error } = await sb.from("profiles")
    .select("id,email,name,rating,target,games,wins,accuracy,last_played,digest_opt_in,last_digest_at")
    .eq("digest_opt_in", true).order("last_digest_at", { ascending: true }).limit(90);
  if (error) return new Response(error.message, { status: 500 });

  const now = Date.now();
  let sent = 0, failed = 0;
  for (const p of (data ?? []).filter((x) => isDue(x, now))) {
    const mail = buildEmail(p, siteUrl, now);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [p.email], subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (res.ok) { sent++; await sb.from("profiles").update({ last_digest_at: new Date(now).toISOString() }).eq("id", p.id); }
    else failed++;
  }
  return new Response(JSON.stringify({ sent, failed }), { headers: { "Content-Type": "application/json" } });
});
