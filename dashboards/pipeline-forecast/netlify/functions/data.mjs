// Reads the two Notion databases behind the pipeline dashboard and returns only the fields the charts need.
const NOTION = "https://api.notion.com/v1";
const VERSION = "2022-06-28";
const FORECAST_DB = process.env.FORECAST_DB_ID || "421b730d8be4815599add388ad32cc08";
const INITIATIVES_DB = process.env.INITIATIVES_DB_ID || "126b730d8be481868fddf1c2ff048177";
const CLOSED = new Set(["5 · Converted", "5 · Lost"]);
const PREFIXES = ["Pilotní projekt:", "Produkční nasazení projekt:", "Produkční nasazení:"];

const plain = (rich) => (rich || []).map((t) => t.plain_text).join("").trim();
const id = (s) => String(s || "").replace(/-/g, "");

async function queryAll(database, filter) {
  const rows = [];
  let cursor;
  do {
    const res = await fetch(`${NOTION}/databases/${database}/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.NOTION_TOKEN}`, "Notion-Version": VERSION, "Content-Type": "application/json" },
      body: JSON.stringify({ page_size: 100, start_cursor: cursor, filter })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(`Notion ${res.status}: ${body.message || "query failed"}`);
    rows.push(...body.results);
    cursor = body.has_more ? body.next_cursor : undefined;
  } while (cursor);
  return rows;
}

function toDeal(page) {
  const p = page.properties;
  let name = plain(p["Initiative name"]?.title);
  for (const prefix of PREFIXES) if (name.startsWith(prefix)) name = name.slice(prefix.length).trim();
  return {
    iniciativa: id(page.id),
    deal: name,
    faze: p["Deal stage"]?.select?.name ?? null,
    plan: p["Licencí (plán)"]?.number ?? null,
    max: p["Licencí (max)"]?.number ?? null,
    cena: p["Cena za licenci (Kč/měs)"]?.number ?? null
  };
}

function toForecast(page) {
  const p = page.properties;
  return {
    nazev: plain(p["Název"]?.title),
    kvartal: p["Kvartál"]?.select?.name ?? null,
    typ: p["Typ"]?.select?.name ?? null,
    specializace: p["Specializace"]?.select?.name ?? null,
    jistota: p["Jistota"]?.select?.name ?? null,
    iniciativa: p["Iniciativa"]?.relation?.[0]?.id ? id(p["Iniciativa"].relation[0].id) : null,
    licence: p["Licencí"]?.number ?? null,
    cena_radek: p["Cena za licenci (Kč/měs)"]?.number ?? null
  };
}

export default async (req) => {
  const key = new URL(req.url).searchParams.get("key");
  if (!process.env.DASH_KEY || key !== process.env.DASH_KEY) return new Response("Forbidden", { status: 403 });
  try {
    const [initiatives, forecast] = await Promise.all([
      queryAll(INITIATIVES_DB, { property: "Enterprise deal", checkbox: { equals: true } }),
      queryAll(FORECAST_DB)
    ]);
    const deals = initiatives.map(toDeal).filter((d) => !CLOSED.has(d.faze)).sort((a, b) => (b.max ?? 0) - (a.max ?? 0));
    const rows = forecast.map(toForecast).filter((r) => r.kvartal && r.licence > 0);
    return Response.json(
      { updated: new Date().toISOString(), deals, forecast: rows },
      { headers: { "Cache-Control": "private, max-age=300" } }
    );
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Data z Notionu se nepodařilo načíst." }, { status: 502 });
  }
};
