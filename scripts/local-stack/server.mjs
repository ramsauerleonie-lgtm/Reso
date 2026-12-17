// =============================================================================
// RESO – lokaler Test-Server (NUR für QA/E2E, nie produktiv einsetzen).
//
// Bildet die Teile von Supabase nach, die die App nutzt, damit sich alle Rollen
// im Browser gegen die echte Datenbank (Migrationen + RLS) testen lassen:
//   /auth/v1   – Anmeldung (Passwort), Registrierung, Benutzer, Admin-Benutzer
//   /rest/v1   – PostgREST-Teilmenge: select mit Einbettung, Filter, Sortierung,
//                insert/upsert/update/delete, RPC
//   /storage/v1 – nicht nachgebildet (antwortet mit 400)
// Jede Datenanfrage läuft in einer Transaktion mit `set local role` und den
// JWT-Claims – RLS und Rechte greifen also wie bei Supabase.
// =============================================================================
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import http from "node:http";
import pg from "pg";

const PORT = Number(process.env.STACK_PORT ?? 54400);
const JWT_SECRET = process.env.STACK_JWT_SECRET ?? "local-stack-jwt-secret-only-for-tests-0123456789";
const pool = new pg.Pool({ connectionString: process.env.STACK_DB_URL, max: 12 });

// ---------------------------------------------------------------- JWT -------
const b64u = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
export function signJwt(claims) {
  const head = b64u({ alg: "HS256", typ: "JWT" });
  const body = b64u(claims);
  const sig = createHmac("sha256", JWT_SECRET).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}
function verifyJwt(token) {
  const parts = String(token ?? "").split(".");
  if (parts.length !== 3) return null;
  const sig = createHmac("sha256", JWT_SECRET).update(`${parts[0]}.${parts[1]}`).digest();
  const given = Buffer.from(parts[2], "base64url");
  if (given.length !== sig.length || !timingSafeEqual(given, sig)) return null;
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString());
  if (claims.exp && claims.exp < Date.now() / 1000) return null;
  return claims;
}
function claimsFor(req) {
  const auth = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  return verifyJwt(auth) ?? verifyJwt(req.headers.apikey) ?? null;
}

// ------------------------------------------------------------- Schema -------
let schema = null;
async function loadSchema() {
  const c = await pool.connect();
  try {
    const cols = await c.query(`
      select c.relname as t, a.attname as col, format_type(a.atttypid, a.atttypmod) as type
        from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r','v','m','p') and a.attnum > 0 and not a.attisdropped
       order by c.relname, a.attnum`);
    const fks = await c.query(`
      select con.conname ::text as name, src.relname::text as src, dst.relname::text as dst,
             array(select a.attname from unnest(con.conkey) with ordinality k(n, i)
                     join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k.n order by k.i)::text[] as src_cols,
             array(select a.attname from unnest(con.confkey) with ordinality k(n, i)
                     join pg_attribute a on a.attrelid = con.confrelid and a.attnum = k.n order by k.i)::text[] as dst_cols
        from pg_constraint con join pg_class src on src.oid = con.conrelid join pg_class dst on dst.oid = con.confrelid
        join pg_namespace n on n.oid = src.relnamespace join pg_namespace n2 on n2.oid = dst.relnamespace
       where con.contype = 'f' and n.nspname = 'public' and n2.nspname = 'public'`);
    const pks = await c.query(`
      select c.relname as t, array(select a.attname from unnest(con.conkey) k(n)
               join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k.n)::text[] as cols
        from pg_constraint con join pg_class c on c.oid = con.conrelid join pg_namespace n on n.oid = c.relnamespace
       where con.contype = 'p' and n.nspname = 'public'`);
    const fns = await c.query(`
      select p.proname as name, p.proretset as retset, p.pronargdefaults as ndefaults,
             format_type(p.prorettype, null) as rettype, t.typtype as rettyptype,
             coalesce(p.proargnames, '{}') as argnames,
             coalesce(p.proargmodes::text[], '{}') as argmodes,
             array(select format_type(x, null) from unnest(coalesce(p.proallargtypes, p.proargtypes::oid[])) x) as argtypes
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_type t on t.oid = p.prorettype
       where n.nspname = 'public'`);
    const tables = {};
    for (const r of cols.rows) (tables[r.t] ??= { cols: {} }).cols[r.col] = r.type;
    for (const r of pks.rows) if (tables[r.t]) tables[r.t].pk = r.cols;
    const functions = {};
    for (const f of fns.rows) {
      const inputs = [];
      f.argtypes.forEach((type, i) => {
        const mode = f.argmodes[i] ?? "i";
        if (mode === "i" || mode === "b" || mode === "v") inputs.push({ name: f.argnames[i], type });
      });
      (functions[f.name] ??= []).push({ ...f, inputs });
    }
    schema = { tables, fks: fks.rows, functions };
  } finally {
    c.release();
  }
}

// ------------------------------------------------------- select parser ------
function splitTop(s, sep = ",") {
  const out = [];
  let depth = 0;
  let quote = false;
  let cur = "";
  for (const ch of s) {
    if (ch === '"') quote = !quote;
    if (!quote && ch === "(") depth++;
    if (!quote && ch === ")") depth--;
    if (!quote && depth === 0 && ch === sep) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur.trim() !== "") out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}
function parseSelect(s) {
  if (!s || s === "*") return [{ kind: "star" }];
  return splitTop(s).map((item) => {
    const m = item.match(/^(?:([\w]+):)?([\w]+)(?:!([\w]+))?(?:!([\w]+))?\((.*)\)$/s);
    if (m) {
      const hints = [m[3], m[4]].filter(Boolean);
      return {
        kind: "embed",
        alias: m[1] ?? m[2],
        rel: m[2],
        inner: hints.includes("inner"),
        hint: hints.find((h) => h !== "inner" && h !== "left"),
        children: parseSelect(m[5]),
      };
    }
    if (item === "*") return { kind: "star" };
    const c = item.match(/^(?:([\w]+):)?([\w]+)(?:::([\w]+))?$/);
    if (!c) throw httpError(400, "PGRST100", `unsupported select item: ${item}`);
    return { kind: "col", alias: c[1] ?? c[2], col: c[2], cast: c[3] };
  });
}

// ------------------------------------------------------------ filters -------
const OPS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike" };
function parseList(v) {
  const inner = v.replace(/^\(/, "").replace(/\)$/, "");
  return splitTop(inner).map((x) => x.replace(/^"(.*)"$/, "$1"));
}
function condition(alias, col, expr, params, table) {
  if (!schema.tables[table]?.cols[col]) throw httpError(400, "42703", `column ${table}.${col} does not exist`);
  let negate = false;
  let e = expr;
  if (e.startsWith("not.")) {
    negate = true;
    e = e.slice(4);
  }
  const dot = e.indexOf(".");
  const op = e.slice(0, dot);
  const val = e.slice(dot + 1);
  const ref = `${alias}."${col}"`;
  let sql;
  if (op === "is") {
    const v = { null: "null", true: "true", false: "false", unknown: "unknown" }[val];
    if (!v) throw httpError(400, "PGRST100", `bad is value ${val}`);
    sql = `${ref} is ${v}`;
  } else if (op === "in") {
    params.push(parseList(val));
    sql = `${ref} = any($${params.length})`;
  } else if (op === "cs" || op === "cd" || op === "ov") {
    params.push(val.startsWith("{") ? val : `{${parseList(val).join(",")}}`);
    sql = `${ref} ${op === "cs" ? "@>" : op === "cd" ? "<@" : "&&"} $${params.length}`;
  } else if (OPS[op]) {
    params.push(op === "like" || op === "ilike" ? val.replaceAll("*", "%") : val);
    sql = `${ref} ${OPS[op]} $${params.length}`;
  } else throw httpError(400, "PGRST100", `unsupported operator ${op}`);
  return negate ? `not (${sql})` : sql;
}
function orCondition(alias, expr, params, table) {
  const parts = splitTop(expr.replace(/^\(/, "").replace(/\)$/, ""));
  return `(${parts
    .map((p) => {
      const and = p.match(/^(not\.)?(and|or)\((.*)\)$/s);
      if (and) {
        const inner = splitTop(and[3]).map((x) => orCondition(alias, `(${x})`, params, table));
        const joined = `(${inner.join(and[2] === "and" ? " and " : " or ")})`;
        return and[1] ? `not ${joined}` : joined;
      }
      const d = p.indexOf(".");
      return condition(alias, p.slice(0, d), p.slice(d + 1), params, table);
    })
    .join(" or ")})`;
}

const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
/** Gruppiert Query-Parameter nach Pfad ("" = Wurzel, "classes" = Einbettung). */
function groupParams(searchParams) {
  const groups = {};
  for (const [k, v] of searchParams) {
    const parts = k.split(".");
    const key = parts.pop();
    const path = parts.join(".");
    const g = (groups[path] ??= { filters: [], order: null, limit: null, offset: null });
    if (key === "order") g.order = v;
    else if (key === "limit") g.limit = Number(v);
    else if (key === "offset") g.offset = Number(v);
    else if (key === "or" || key === "and") g.filters.push({ logic: key, expr: v });
    else if (!RESERVED.has(key)) for (const val of searchParams.getAll(k)) g.filters.push({ col: key, expr: val });
  }
  for (const g of Object.values(groups)) {
    g.filters = g.filters.filter((f, i, all) => all.findIndex((x) => x.col === f.col && x.expr === f.expr) === i);
  }
  return groups;
}
function whereOf(g, alias, params, table) {
  if (!g) return [];
  return g.filters.map((f) =>
    f.logic
      ? f.logic === "or"
        ? orCondition(alias, f.expr, params, table)
        : orCondition(alias, f.expr, params, table).replace(/ or /g, " and ")
      : condition(alias, f.col, f.expr, params, table),
  );
}
function orderOf(g, alias, table) {
  if (!g?.order) return "";
  const parts = splitTop(g.order).map((o) => {
    const [col, ...mods] = o.split(".");
    if (!schema.tables[table]?.cols[col]) throw httpError(400, "42703", `column ${table}.${col} does not exist`);
    const dir = mods.includes("desc") ? "desc" : "asc";
    const nulls = mods.includes("nullsfirst") ? " nulls first" : mods.includes("nullslast") ? " nulls last" : "";
    return `${alias}."${col}" ${dir}${nulls}`;
  });
  return ` order by ${parts.join(", ")}`;
}

// ---------------------------------------------------------- embedding -------
function findRelation(parent, rel, hint) {
  const cands = schema.fks.filter(
    (f) => (f.src === parent && f.dst === rel) || (f.src === rel && f.dst === parent),
  );
  let pick = cands;
  if (hint) pick = cands.filter((f) => f.name === hint || f.src_cols.includes(hint) || f.dst === hint);
  if (pick.length === 0) throw httpError(400, "PGRST200", `no relationship between ${parent} and ${rel}`);
  if (pick.length > 1 && !hint) {
    // PostgREST meldet hier Mehrdeutigkeit (PGRST201) – genauso streng sein.
    throw httpError(300, "PGRST201", `more than one relationship between ${parent} and ${rel}`);
  }
  const f = pick[0];
  if (f.src === parent && f.dst === rel) return { toOne: true, f, parentCols: f.src_cols, childCols: f.dst_cols };
  return { toOne: false, f, parentCols: f.dst_cols, childCols: f.src_cols };
}

let aliasSeq = 0;
/** Baut einen json_build_object-Ausdruck für die Zeile `alias` der Tabelle `table`. */
function rowJson(items, table, alias, params, groups, path) {
  const pairs = [];
  const inners = [];
  for (const it of items) {
    if (it.kind === "star") {
      for (const col of Object.keys(schema.tables[table].cols)) pairs.push(`'${col}', ${alias}."${col}"`);
    } else if (it.kind === "col") {
      if (it.col === "count" && !schema.tables[table].cols.count) {
        pairs.push(`'count', count(*)`);
        continue;
      }
      if (!schema.tables[table].cols[it.col]) throw httpError(400, "42703", `column ${table}.${it.col} does not exist`);
      pairs.push(`'${it.alias}', ${alias}."${it.col}"${it.cast ? `::${it.cast}` : ""}`);
    } else {
      if (!schema.tables[it.rel]) throw httpError(400, "PGRST200", `unknown table ${it.rel}`);
      const r = findRelation(table, it.rel, it.hint);
      const ca = `e${++aliasSeq}`;
      const childPath = path ? `${path}.${it.alias}` : it.alias;
      const g = groups[childPath];
      const join = r.parentCols.map((pc, i) => `${ca}."${r.childCols[i]}" = ${alias}."${pc}"`);
      const where = [...join, ...whereOf(g, ca, params, it.rel)].join(" and ");
      const isCount = it.children.length === 1 && it.children[0].kind === "col" && it.children[0].col === "count";
      let sub;
      if (isCount) {
        sub = `(select json_build_array(json_build_object('count', count(*))) from public."${it.rel}" ${ca} where ${where})`;
      } else {
        const inner = rowJson(it.children, it.rel, ca, params, groups, childPath);
        if (r.toOne) {
          sub = `(select ${inner.expr} from public."${it.rel}" ${ca} where ${[where, ...inner.inners].join(" and ")} limit 1)`;
        } else {
          const ord = orderOf(g, ca, it.rel);
          const lim = g?.limit ? ` limit ${Number(g.limit)}` : "";
          sub = `(select coalesce(json_agg(x.j), '[]'::json) from (select ${inner.expr} as j from public."${it.rel}" ${ca} where ${[where, ...inner.inners].join(" and ")}${ord}${lim}) x)`;
        }
      }
      pairs.push(`'${it.alias}', ${sub}`);
      if (it.inner) {
        inners.push(r.toOne ? `${sub} is not null` : `json_array_length(${sub}) > 0`);
      } else if (r.toOne && g?.filters.length) {
        // nichts: ohne !inner wird die Einbettung bei unpassendem Filter null
      }
    }
  }
  // json_build_object erlaubt max. 100 Argumente → bei Bedarf zusammensetzen
  const chunks = [];
  for (let i = 0; i < pairs.length; i += 40) chunks.push(`jsonb_build_object(${pairs.slice(i, i + 40).join(", ")})`);
  const expr = chunks.length ? `(${chunks.join(" || ")})::json` : `'{}'::json`;
  return { expr, inners };
}

// ------------------------------------------------------------- errors -------
function httpError(status, code, message, details = null, hint = null) {
  const e = new Error(message);
  e.http = status;
  e.body = { code, message, details, hint };
  return e;
}
function pgToHttp(err, role) {
  if (err.http) return err;
  const code = err.code ?? "";
  let status = 400;
  if (code === "42501") status = role === "anon" ? 401 : 403;
  else if (code === "23505" || code === "23503") status = 409;
  else if (code === "P0002") status = 404;
  else if (code === "42883" || code === "42P01") status = 404;
  else if (code.startsWith("08") || code.startsWith("53") || code.startsWith("XX")) status = 500;
  return httpError(status, code, err.message, err.detail ?? null, err.hint ?? null);
}

// ---------------------------------------------------------- transaction -----
async function withRole(claims, fn) {
  const role = claims?.role ?? "anon";
  if (!["anon", "authenticated", "service_role"].includes(role)) throw httpError(401, "PGRST301", "bad role");
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query(`set local role ${role}`);
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims ?? { role: "anon" })]);
    const out = await fn(c);
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw pgToHttp(e, role);
  } finally {
    c.release();
  }
}

// ---------------------------------------------------------------- REST ------
function prefer(req) {
  const p = {};
  for (const part of String(req.headers.prefer ?? "").split(",")) {
    const [k, v] = part.trim().split("=");
    if (k) p[k] = v ?? true;
  }
  return p;
}
function wantsObject(req) {
  return String(req.headers.accept ?? "").includes("vnd.pgrst.object+json");
}
function respondRows(req, res, rows, count, status = 200) {
  const headers = { "content-type": "application/json; charset=utf-8" };
  if (count != null) headers["content-range"] = `${rows.length ? `0-${rows.length - 1}` : "*"}/${count}`;
  if (wantsObject(req)) {
    if (rows.length !== 1) {
      return send(res, 406, {
        code: "PGRST116",
        message: "JSON object requested, multiple (or no) rows returned",
        details: `The result contains ${rows.length} rows`,
        hint: null,
      });
    }
    return send(res, status, rows[0], headers);
  }
  if (req.method === "HEAD") return send(res, status, null, headers);
  return send(res, status, rows, headers);
}

async function handleTable(req, res, table, url, body) {
  if (!schema.tables[table]) throw httpError(404, "42P01", `relation public.${table} does not exist`);
  const claims = claimsFor(req);
  const pref = prefer(req);
  const groups = groupParams(url.searchParams);
  const root = groups[""] ?? { filters: [] };
  const select = parseSelect(url.searchParams.get("select") ?? "*");
  const params = [];

  return withRole(claims, async (c) => {
    if (req.method === "GET" || req.method === "HEAD") {
      const { expr, inners } = rowJson(select, table, "t0", params, groups, "");
      const where = [...whereOf(root, "t0", params, table), ...inners];
      const w = where.length ? ` where ${where.join(" and ")}` : "";
      const limit = root.limit != null ? ` limit ${Number(root.limit)}` : "";
      const offset = root.offset != null ? ` offset ${Number(root.offset)}` : "";
      const aggOnly = select.every((s) => s.kind === "col" && s.col === "count");
      const sql = aggOnly
        ? `select ${expr} as j from public."${table}" t0${w}`
        : `select ${expr} as j from public."${table}" t0${w}${orderOf(root, "t0", table)}${limit}${offset}`;
      const rows = req.method === "HEAD" ? [] : (await c.query(sql, params)).rows.map((r) => r.j);
      let count = null;
      if (pref.count) {
        const cp = [];
        const cw = [...whereOf(root, "t0", cp, table)];
        const cinner = rowJson(select, table, "t0", cp, groups, "").inners;
        const all = [...cw, ...cinner];
        count = Number(
          (await c.query(`select count(*) n from public."${table}" t0${all.length ? ` where ${all.join(" and ")}` : ""}`, cp))
            .rows[0].n,
        );
      }
      return respondRows(req, res, rows, count);
    }

    const returning = pref.return === "representation";
    const wrap = async (cteSql) => {
      if (!returning) {
        await c.query(cteSql, params);
        return send(res, req.method === "POST" ? 201 : 204, null);
      }
      const sel = rowJson(select, table, "t0", params, groups, "");
      const rows = (await c.query(`with w as (${cteSql} returning *) select ${sel.expr} as j from w t0`, params)).rows.map(
        (r) => r.j,
      );
      return respondRows(req, res, rows, null, req.method === "POST" ? 201 : 200);
    };

    if (req.method === "POST") {
      const items = Array.isArray(body) ? body : [body];
      const cols = [...new Set(items.flatMap((i) => Object.keys(i ?? {})))];
      for (const col of cols) if (!schema.tables[table].cols[col]) throw httpError(400, "PGRST204", `unknown column ${col}`);
      params.push(JSON.stringify(items));
      const colList = cols.map((x) => `"${x}"`).join(", ");
      let sql = `insert into public."${table}" (${colList}) select ${colList} from json_populate_recordset(null::public."${table}", $${params.length})`;
      const res2 = String(pref.resolution ?? "");
      if (res2) {
        const target = url.searchParams.get("on_conflict")?.split(",") ?? schema.tables[table].pk ?? [];
        const updates = cols.filter((x) => !target.includes(x)).map((x) => `"${x}" = excluded."${x}"`);
        sql +=
          res2 === "ignore-duplicates" || updates.length === 0
            ? ` on conflict (${target.map((x) => `"${x}"`).join(", ")}) do nothing`
            : ` on conflict (${target.map((x) => `"${x}"`).join(", ")}) do update set ${updates.join(", ")}`;
      }
      return wrap(sql);
    }
    if (req.method === "PATCH") {
      const cols = Object.keys(body ?? {});
      if (cols.length === 0) return send(res, 204, null);
      for (const col of cols) if (!schema.tables[table].cols[col]) throw httpError(400, "PGRST204", `unknown column ${col}`);
      params.push(JSON.stringify(body));
      const p = params.length;
      const where = whereOf(root, "t0", params, table);
      const colList = cols.map((x) => `"${x}"`).join(", ");
      return wrap(
        `update public."${table}" t0 set (${colList}) = (select ${colList} from json_populate_record(null::public."${table}", $${p}))${where.length ? ` where ${where.join(" and ")}` : ""}`,
      );
    }
    if (req.method === "DELETE") {
      const where = whereOf(root, "t0", params, table);
      return wrap(`delete from public."${table}" t0${where.length ? ` where ${where.join(" and ")}` : ""}`);
    }
    throw httpError(405, "PGRST117", "method not allowed");
  });
}

function pickFunction(name, keys) {
  const cands = schema.functions[name];
  if (!cands) throw httpError(404, "PGRST202", `Could not find the function public.${name}`);
  const ok = cands.filter((f) => {
    const names = f.inputs.map((i) => i.name);
    const required = names.slice(0, names.length - f.ndefaults);
    return keys.every((k) => names.includes(k)) && required.every((r) => keys.includes(r));
  });
  if (ok.length === 0) throw httpError(404, "PGRST202", `Could not find the function public.${name}(${keys.join(", ")})`);
  return ok.sort((a, b) => a.inputs.length - b.inputs.length)[0];
}

async function handleRpc(req, res, name, url, body) {
  const claims = claimsFor(req);
  const args = req.method === "GET" ? Object.fromEntries(url.searchParams) : (body ?? {});
  const keys = Object.keys(args).filter((k) => req.method !== "GET" || !RESERVED.has(k));
  const fn = pickFunction(name, keys);
  const params = [];
  const named = keys.map((k) => {
    const type = fn.inputs.find((i) => i.name === k).type;
    let v = args[k];
    if (v !== null && (type === "json" || type === "jsonb")) v = JSON.stringify(v);
    else if (v !== null && typeof v === "object" && !Array.isArray(v)) v = JSON.stringify(v);
    params.push(v);
    return `"${k}" => $${params.length}::${type}`;
  });
  const call = `public."${name}"(${named.join(", ")})`;
  return withRole(claims, async (c) => {
    if (fn.rettype === "void") {
      await c.query(`select ${call}`, params);
      return send(res, 204, null);
    }
    const composite = fn.rettyptype === "c" || fn.rettype === "record";
    if (fn.retset || composite) {
      const rows = (
        await c.query(
          composite
            ? `select row_to_json(r) as j from ${call} r`
            : `select to_json(r) as j from ${call} r`,
          params,
        )
      ).rows.map((r) => r.j);
      if (!fn.retset) {
        // Einzelner zusammengesetzter Wert → Objekt (wie PostgREST)
        const one = rows[0] && Object.values(rows[0]).every((v) => v === null) ? null : (rows[0] ?? null);
        if (wantsObject(req)) return one ? send(res, 200, one) : respondRows(req, res, [], null);
        return send(res, 200, one);
      }
      return respondRows(req, res, rows, prefer(req).count ? rows.length : null);
    }
    const r = await c.query(`select to_json(${call}) as j`, params);
    return send(res, 200, r.rows[0].j);
  });
}

// ---------------------------------------------------------------- AUTH ------
const refreshTokens = new Map(); // token -> user id
const otpTokens = new Map(); // token_hash -> { userId, type }
const pkceCodes = new Map(); // code -> userId

async function userRow(c, where, params) {
  const r = await c.query(
    `select id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, is_anonymous,
            created_at, updated_at, banned_until
       from auth.users where ${where} and deleted_at is null`,
    params,
  );
  return r.rows[0] ?? null;
}
function userJson(u) {
  return {
    id: u.id,
    aud: u.aud ?? "authenticated",
    role: u.role ?? "authenticated",
    email: u.email,
    email_confirmed_at: u.email_confirmed_at,
    confirmed_at: u.email_confirmed_at,
    phone: "",
    app_metadata: { provider: "email", providers: ["email"], ...u.raw_app_meta_data },
    user_metadata: u.raw_user_meta_data ?? {},
    identities: [],
    created_at: u.created_at,
    updated_at: u.updated_at,
    is_anonymous: u.is_anonymous ?? false,
  };
}
function session(u) {
  const now = Math.floor(Date.now() / 1000);
  const user = userJson(u);
  const access = signJwt({
    sub: u.id,
    aud: "authenticated",
    role: "authenticated",
    email: u.email,
    exp: now + 3600,
    iat: now,
    iss: `http://127.0.0.1:${PORT}/auth/v1`,
    app_metadata: user.app_metadata,
    user_metadata: user.user_metadata,
    is_anonymous: false,
    aal: "aal1",
    session_id: randomUUID(),
  });
  const refresh = randomBytes(24).toString("base64url");
  refreshTokens.set(refresh, u.id);
  return { access_token: access, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: refresh, user };
}
const authErr = (status, code, msg) => {
  const e = new Error(msg);
  e.http = status;
  e.body = { code: status, error_code: code, msg, error: code, error_description: msg };
  return e;
};
async function db(fn) {
  const c = await pool.connect();
  try {
    return await fn(c);
  } finally {
    c.release();
  }
}
function requireService(req) {
  const cl = claimsFor(req);
  if (cl?.role !== "service_role") throw authErr(403, "not_admin", "User not allowed");
}
function banUntil(duration) {
  if (!duration || duration === "none") return null;
  const h = Number(String(duration).replace(/h$/, ""));
  return new Date(Date.now() + h * 3600_000).toISOString();
}

async function handleAuth(req, res, path, url, body) {
  if (path === "/token" && req.method === "POST") {
    const grant = url.searchParams.get("grant_type");
    return db(async (c) => {
      let u;
      if (grant === "password") {
        u = await userRow(c, "lower(email) = lower($1) and encrypted_password = extensions.crypt($2, encrypted_password)", [
          body.email ?? "",
          body.password ?? "",
        ]);
        if (!u) throw authErr(400, "invalid_credentials", "Invalid login credentials");
        if (!u.email_confirmed_at) throw authErr(400, "email_not_confirmed", "Email not confirmed");
      } else if (grant === "refresh_token") {
        const id = refreshTokens.get(body.refresh_token);
        if (!id) throw authErr(400, "refresh_token_not_found", "Invalid Refresh Token");
        refreshTokens.delete(body.refresh_token);
        u = await userRow(c, "id = $1", [id]);
      } else if (grant === "pkce") {
        const id = pkceCodes.get(body.auth_code);
        if (!id) throw authErr(400, "flow_state_not_found", "invalid flow state");
        pkceCodes.delete(body.auth_code);
        u = await userRow(c, "id = $1", [id]);
      } else throw authErr(400, "unsupported_grant_type", "unsupported grant");
      if (!u) throw authErr(400, "user_not_found", "User not found");
      if (u.banned_until && new Date(u.banned_until) > new Date()) throw authErr(400, "user_banned", "User is banned");
      return send(res, 200, session(u));
    });
  }
  if (path === "/signup" && req.method === "POST") {
    return db(async (c) => {
      const exists = await userRow(c, "lower(email) = lower($1)", [body.email]);
      if (exists) {
        // Supabase gibt aus Datenschutzgründen einen unauffälligen Benutzer zurück.
        return send(res, 200, { ...userJson(exists), identities: [] });
      }
      const r = await c.query(
        `insert into auth.users (id, email, encrypted_password, raw_user_meta_data)
         values (gen_random_uuid(), $1, extensions.crypt($2, extensions.gen_salt('bf')), $3) returning id`,
        [body.email, body.password, JSON.stringify(body.data ?? {})],
      );
      const id = r.rows[0].id;
      const hash = randomBytes(16).toString("hex");
      otpTokens.set(hash, { userId: id, type: "signup" });
      console.log(`[local-stack] Bestätigung für ${body.email}: token_hash=${hash}`);
      const u = await userRow(c, "id = $1", [id]);
      return send(res, 200, userJson(u));
    });
  }
  if (path === "/verify" && req.method === "POST") {
    const entry = otpTokens.get(body.token_hash);
    if (!entry) throw authErr(403, "otp_expired", "Token has expired or is invalid");
    otpTokens.delete(body.token_hash);
    return db(async (c) => {
      await c.query("update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1", [
        entry.userId,
      ]);
      return send(res, 200, session(await userRow(c, "id = $1", [entry.userId])));
    });
  }
  if (path === "/admin/generate_link" && req.method === "POST") {
    requireService(req);
    if (body.type !== "magiclink") throw authErr(422, "validation_failed", "only magiclink is emulated");
    return db(async (c) => {
      const u = await userRow(c, "lower(email) = lower($1)", [body.email]);
      if (!u) throw authErr(404, "user_not_found", "User not found");
      const hash = randomBytes(16).toString("hex");
      otpTokens.set(hash, { userId: u.id, type: "magiclink" });
      return send(res, 200, { ...userJson(u), action_link: "", email_otp: "", hashed_token: hash, redirect_to: "", verification_type: "magiclink" });
    });
  }
  if (path === "/recover" && req.method === "POST") return send(res, 200, {});
  if (path === "/logout") return send(res, 204, null);
  if (path === "/user") {
    const cl = verifyJwt(req.headers.authorization?.replace(/^Bearer\s+/i, ""));
    if (!cl?.sub) throw authErr(401, "bad_jwt", "invalid JWT");
    return db(async (c) => {
      if (req.method === "PUT") {
        if (body.password) {
          if (String(body.password).length < 6) throw authErr(422, "weak_password", "Password too weak");
          await c.query(
            "update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')), updated_at = now() where id = $1",
            [cl.sub, body.password],
          );
        }
        if (body.data) {
          await c.query("update auth.users set raw_user_meta_data = raw_user_meta_data || $2 where id = $1", [
            cl.sub,
            JSON.stringify(body.data),
          ]);
        }
      }
      const u = await userRow(c, "id = $1", [cl.sub]);
      if (!u) throw authErr(404, "user_not_found", "User not found");
      return send(res, 200, userJson(u));
    });
  }
  const adminMatch = path.match(/^\/admin\/users(?:\/([0-9a-f-]+))?$/);
  if (adminMatch) {
    requireService(req);
    const id = adminMatch[1];
    return db(async (c) => {
      if (req.method === "POST") {
        const r = await c.query(
          `insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
           values (gen_random_uuid(), $1, extensions.crypt($2, extensions.gen_salt('bf')), case when $3 then now() end, $4, $5) returning id`,
          [
            body.email,
            body.password ?? randomBytes(16).toString("hex"),
            !!body.email_confirm,
            JSON.stringify(body.app_metadata ?? {}),
            JSON.stringify(body.user_metadata ?? {}),
          ],
        ).catch((e) => {
          if (e.code === "23505") throw authErr(422, "email_exists", "A user with this email address has already been registered");
          throw e;
        });
        return send(res, 200, userJson(await userRow(c, "id = $1", [r.rows[0].id])));
      }
      if (req.method === "PUT") {
        if (body.password) {
          await c.query(
            "update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')), updated_at = now() where id = $1",
            [id, body.password],
          );
        }
        if ("ban_duration" in body) {
          await c.query("update auth.users set banned_until = $2 where id = $1", [id, banUntil(body.ban_duration)]);
        }
        if (body.app_metadata) {
          await c.query("update auth.users set raw_app_meta_data = raw_app_meta_data || $2 where id = $1", [
            id,
            JSON.stringify(body.app_metadata),
          ]);
        }
        if (body.user_metadata) {
          await c.query("update auth.users set raw_user_meta_data = raw_user_meta_data || $2 where id = $1", [
            id,
            JSON.stringify(body.user_metadata),
          ]);
        }
        if (body.email_confirm) await c.query("update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1", [id]);
        const u = await userRow(c, "id = $1", [id]);
        if (!u) throw authErr(404, "user_not_found", "User not found");
        return send(res, 200, userJson(u));
      }
      if (req.method === "DELETE") {
        await c.query("delete from auth.users where id = $1", [id]);
        return send(res, 200, {});
      }
      const u = await userRow(c, "id = $1", [id]);
      if (!u) throw authErr(404, "user_not_found", "User not found");
      return send(res, 200, userJson(u));
    });
  }
  if (path === "/settings") return send(res, 200, { external: { email: true }, disable_signup: false, mailer_autoconfirm: false });
  throw authErr(404, "not_found", `auth endpoint ${path} not emulated`);
}

// ---------------------------------------------------------------- HTTP ------
function send(res, status, body, headers = {}) {
  if (res.headersSent) return;
  const h = { "access-control-allow-origin": "*", ...headers };
  if (body === null || body === undefined) {
    res.writeHead(status, h);
    return res.end();
  }
  h["content-type"] ??= "application/json; charset=utf-8";
  res.writeHead(status, h);
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let body = null;
  try {
    body = raw ? JSON.parse(raw) : null;
  } catch {
    return send(res, 400, { code: "PGRST102", message: "invalid JSON body" });
  }
  try {
    if (req.method === "OPTIONS") return send(res, 204, null, { "access-control-allow-headers": "*", "access-control-allow-methods": "*" });
    if (url.pathname === "/health") return send(res, 200, { ok: true });
    if (url.pathname === "/reload-schema") {
      await loadSchema();
      return send(res, 200, { ok: true });
    }
    if (url.pathname.startsWith("/auth/v1")) return await handleAuth(req, res, url.pathname.slice(8), url, body ?? {});
    const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
    if (rpc) return await handleRpc(req, res, rpc[1], url, body);
    const tbl = url.pathname.match(/^\/rest\/v1\/(\w+)$/);
    if (tbl) return await handleTable(req, res, tbl[1], url, body);
    if (url.pathname.startsWith("/storage/v1")) {
      return send(res, 400, { statusCode: "400", error: "not_emulated", message: "Storage is not available in the local stack" });
    }
    return send(res, 404, { message: "not found" });
  } catch (e) {
    const err = e.http ? e : pgToHttp(e, claimsFor(req)?.role);
    if (err.http >= 500 || process.env.STACK_DEBUG) console.error(`[local-stack] ${req.method} ${url.pathname}${url.search}`, err.body ?? e);
    return send(res, err.http ?? 500, err.body ?? { message: String(e) });
  }
});

await loadSchema();
server.listen(PORT, "127.0.0.1", () => {
  console.log(`[local-stack] http://127.0.0.1:${PORT}`);
  console.log(`ANON_KEY=${signJwt({ role: "anon", iss: "local-stack" })}`);
  console.log(`SERVICE_KEY=${signJwt({ role: "service_role", iss: "local-stack" })}`);
});
