// Edge Function du projet Supabase « Alezan cycling » (verify_jwt désactivé : l'authentification est faite ici).
// Le portail Staff envoie le jeton de l'utilisateur connecté ; la fonction demande au projet Staff si cette personne a la
// permission « cycling_validation » (RPC cycling_validator, exécutée AVEC son jeton) avant toute lecture ou écriture.
// Actions : { action: "list" } | { action: "set", id, status: "approved" | "rejected" }.
import { createClient } from "npm:@supabase/supabase-js@2";

const STAFF_URL = Deno.env.get("STAFF_URL") ?? "https://coxkepingoqtdgyeznwn.supabase.co";
const STAFF_KEY = Deno.env.get("STAFF_PUBLISHABLE_KEY") ?? "sb_publishable_Ks7nA1MUIa8fvfvKNZsGJg_f6K5vVT6";
const ORIGINS = (Deno.env.get("STAFF_ORIGINS") ?? "https://staff-alezan.pages.dev,http://localhost:5173").split(",").map((s) => s.trim());
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const corsFor = (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsFor(req), "Content-Type": "application/json" } });
const sportOf = (note: string | null) => {
  const n = (note ?? "").toLowerCase();
  return n.startsWith("[course]") ? "course" : n.startsWith("[marche]") ? "marche" : "vélo";
};

async function validator(token: string): Promise<{ allowed: boolean; label: string }> {
  const res = await fetch(`${STAFF_URL}/rest/v1/rpc/cycling_validator`, {
    method: "POST",
    headers: { apikey: STAFF_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!res.ok) return { allowed: false, label: "" };
  const data = await res.json();
  return { allowed: data?.allowed === true, label: String(data?.label ?? "Staff").slice(0, 120) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsFor(req) });
  if (req.method !== "POST") return json(req, { error: "POST attendu" }, 405);
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json(req, { error: "Connexion requise" }, 401);
  const who = await validator(token);
  if (!who.allowed) return json(req, { error: "Droit de validation manquant" }, 403);

  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "Requête invalide" }, 400); }

  if (body?.action === "check") return json(req, { allowed: true, label: who.label });

  if (body?.action === "list") {
    const { data: rows, error } = await admin.from("activities")
      .select("id,user_id,ride_date,km,elevation_m,note,strava_link,proof_path,created_at")
      .eq("status", "pending").order("created_at", { ascending: true }).limit(100);
    if (error) return json(req, { error: "Lecture impossible" }, 500);
    const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
    const { data: profiles } = ids.length ? await admin.from("profiles").select("id,full_name,totem,patrol_id").in("id", ids) : { data: [] };
    const { data: patrols } = await admin.from("patrols").select("id,name");
    const patrolName = new Map((patrols ?? []).map((p) => [p.id, p.name]));
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
    const items = (rows ?? []).map((r) => {
      const p = byId.get(r.user_id);
      return {
        id: r.id,
        who: [p?.full_name, p?.totem ? `(${p.totem})` : ""].filter(Boolean).join(" ") || "Scout",
        patrol: p?.patrol_id ? patrolName.get(p.patrol_id) ?? "" : "",
        km: Number(r.km), elevation_m: r.elevation_m, ride_date: r.ride_date, sport: sportOf(r.note),
        note: r.note, strava_link: r.strava_link, created_at: r.created_at,
        proof_url: r.proof_path ? admin.storage.from("proofs").getPublicUrl(r.proof_path).data.publicUrl : null,
      };
    });
    return json(req, { items });
  }

  if (body?.action === "set") {
    const { id, status } = body;
    if (typeof id !== "string" || !UUID.test(id) || !["approved", "rejected"].includes(status)) return json(req, { error: "Paramètres invalides" }, 400);
    const { data: act } = await admin.from("activities").select("id,km,ride_date,status").eq("id", id).maybeSingle();
    if (!act) return json(req, { error: "Sortie introuvable" }, 404);
    if (act.status !== "pending") return json(req, { error: "Sortie déjà traitée" }, 409);
    const { error } = await admin.from("activities").update({ status }).eq("id", id).eq("status", "pending");
    if (error) return json(req, { error: "Mise à jour impossible" }, 500);
    await admin.from("staff_validations").insert({ activity_id: id, action: status, km: act.km, ride_date: act.ride_date, validator: who.label });
    return json(req, { ok: true });
  }
  return json(req, { error: "Action inconnue" }, 400);
});
