var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../src/meta/names.ts
var FIRST = [
  "Admiral",
  "Amazing",
  "Astonishing",
  "Baffling",
  "Baron",
  "Bashful",
  "Bendy",
  "Bouncing",
  "Brave",
  "Captain",
  "Clumsy",
  "Colonel",
  "Cosmic",
  "Count",
  "Dainty",
  "Daring",
  "Dashing",
  "Dizzy",
  "Doctor",
  "Duchess",
  "Electric",
  "Fabulous",
  "Fearless",
  "Flying",
  "Gentle",
  "Giddy",
  "Golden",
  "Grand",
  "Great",
  "Humble",
  "Incredible",
  "Invisible",
  "Jolly",
  "Lady",
  "Lucky",
  "Madame",
  "Magnificent",
  "Major",
  "Marvellous",
  "Midnight",
  "Mighty",
  "Mysterious",
  "Nimble",
  "Peculiar",
  "Prince",
  "Princess",
  "Professor",
  "Reckless",
  "Royal",
  "Silent",
  "Sleepy",
  "Sparkling",
  "Splendid",
  "Thundering",
  "Tiny",
  "Tumbling",
  "Unlikely",
  "Velvet",
  "Wandering",
  "Wobbly"
];
var LAST = [
  "Acrobat",
  "Badger",
  "Balloon",
  "Bear",
  "Biscuit",
  "Bowtie",
  "Buttons",
  "Cannonball",
  "Comet",
  "Confetti",
  "Crumpet",
  "Custard",
  "Dumpling",
  "Falcon",
  "Feather",
  "Flamingo",
  "Fox",
  "Giraffe",
  "Hedgehog",
  "Hippo",
  "Juggler",
  "Kazoo",
  "Lantern",
  "Lion",
  "Magpie",
  "Marmalade",
  "Mongoose",
  "Moustache",
  "Noodle",
  "Octopus",
  "Ostrich",
  "Otter",
  "Pancake",
  "Parrot",
  "Peacock",
  "Pelican",
  "Penguin",
  "Pickle",
  "Pigeon",
  "Popcorn",
  "Pretzel",
  "Pudding",
  "Rabbit",
  "Rocket",
  "Sardine",
  "Seal",
  "Slippers",
  "Sprocket",
  "Stilts",
  "Teacup",
  "Tiger",
  "Toffee",
  "Trombone",
  "Trousers",
  "Turnip",
  "Unicycle",
  "Waffle",
  "Walrus",
  "Whiskers",
  "Zebra"
];
function validName(v) {
  if (typeof v !== "string") return false;
  const [a, b, ...more] = v.split(" ");
  return !more.length && FIRST.includes(a) && LAST.includes(b);
}
__name(validName, "validName");

// board.ts
var TOP = 50;
var DAY = 864e5;
var Refusal = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
  status;
  static {
    __name(this, "Refusal");
  }
};
var need = /* @__PURE__ */ __name((ok, what) => {
  if (!ok) throw new Refusal(400, what);
}, "need");
var whole = /* @__PURE__ */ __name((v, lo, hi) => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi, "whole");
var isDay = /* @__PURE__ */ __name((v) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)), "isDay");
var isOpen = /* @__PURE__ */ __name((day, now) => [-1, 0, 1].some((n) => new Date(now + n * DAY).toISOString().slice(0, 10) === day), "isOpen");
async function playerId(key) {
  need(typeof key === "string" && /^[0-9a-f]{32}$/.test(key), "key");
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(playerId, "playerId");
var setName = /* @__PURE__ */ __name((env, id, name) => env.DB.prepare("INSERT INTO players (id, name) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name").bind(id, name), "setName");
var standing = /* @__PURE__ */ __name((env, day, id) => env.DB.prepare(`
  SELECT p.name, s.score, s.act, s.char, s.billing,
    1 + (SELECT COUNT(*) FROM scores o WHERE o.day = s.day AND (o.score > s.score OR (o.score = s.score AND o.at < s.at))) AS rank,
    (SELECT COUNT(*) FROM scores c WHERE c.day = s.day) AS count
  FROM scores s JOIN players p ON p.id = s.player WHERE s.day = ? AND s.player = ?`).bind(day, id).first(), "standing");
var ROUTES = {
  /** Keeps the score if it beats the player's best on that board. Answers with where their best stands. */
  async "/score"(b, env, now) {
    const id = await playerId(b.key), { name, day, score, act, char, billing } = b;
    need(validName(name), "name");
    need(day === "all" || isDay(day) && isOpen(day, now), "day");
    need(whole(score, 1, 1e12), "score");
    need(whole(act, 0, 9999), "act");
    need(typeof char === "string" && /^[A-Za-z]{0,24}$/.test(char), "char");
    need(whole(billing, 0, 99), "billing");
    await env.DB.batch([setName(env, id, name), env.DB.prepare(`
      INSERT INTO scores (day, player, score, act, char, billing, at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (day, player) DO UPDATE SET score = excluded.score, act = excluded.act, char = excluded.char, billing = excluded.billing, at = excluded.at
      WHERE excluded.score > scores.score`).bind(day, id, score, act, char, billing, now)]);
    return { you: await standing(env, day, id) };
  },
  async "/board"(b, env) {
    const { day } = b;
    need(day === "all" || isDay(day), "day");
    const id = b.key == null ? null : await playerId(b.key);
    const { results } = await env.DB.prepare(`SELECT s.player, p.name, s.score, s.act, s.char, s.billing
      FROM scores s JOIN players p ON p.id = s.player WHERE s.day = ? ORDER BY s.score DESC, s.at LIMIT ${TOP}`).bind(day).all();
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM scores WHERE day = ?").bind(day).first();
    return {
      count: n?.n ?? 0,
      top: results.map(({ player, ...r }, i) => ({ ...r, rank: i + 1, you: player === id })),
      you: id && await standing(env, day, id)
    };
  },
  async "/rename"(b, env) {
    const id = await playerId(b.key);
    need(validName(b.name), "name");
    await env.DB.prepare("UPDATE players SET name = ? WHERE id = ?").bind(b.name, id).all();
    return {};
  },
  async "/forget"(b, env) {
    const id = await playerId(b.key);
    await env.DB.batch([env.DB.prepare("DELETE FROM scores WHERE player = ?").bind(id), env.DB.prepare("DELETE FROM players WHERE id = ?").bind(id)]);
    return {};
  }
};
async function handle(req, env, now = Date.now()) {
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "cache-control": "no-store" };
  if (req.method === "OPTIONS") return new Response(null, { headers });
  try {
    const path = new URL(req.url).pathname;
    const route = Object.hasOwn(ROUTES, path) ? ROUTES[path] : null;
    if (!route || req.method !== "POST") throw new Refusal(404, "nothing here");
    if (path !== "/board" && env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get("cf-connecting-ip") ?? "" })).success) throw new Refusal(429, "slow down");
    const text = await req.text();
    need(text.length < 1e3, "size");
    let body;
    try {
      body = JSON.parse(text);
    } catch {
    }
    need(!!body && typeof body === "object", "json");
    return Response.json(await route(body, env, now), { headers });
  } catch (e) {
    if (e instanceof Refusal) return Response.json({ error: e.message }, { status: e.status, headers });
    console.error(e);
    return Response.json({ error: "server" }, { status: 500, headers });
  }
}
__name(handle, "handle");
var board_default = { fetch: /* @__PURE__ */ __name((req, env) => handle(req, env), "fetch") };

// ../../../../tmp/w/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../tmp/w/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-nkGC8L/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = board_default;

// ../../../../tmp/w/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-nkGC8L/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default,
  handle
};
//# sourceMappingURL=board.js.map
