/** Swap {name} for the person's name. With no name, "Hi {name}!" reads "Hi!". */
export function fillName(text = "", name = "") {
  if (!/\{name\}/i.test(text)) return text;
  if (name) return text.replace(/\{name\}/gi, () => name);
  return text.replace(/[ \t]*\{name\}/gi, "").replace(/^[\s,!.]+/, "");
}

export function usesName(cfg = {}) {
  return [cfg.message, cfg.cardTitle, cfg.retryText, ...(cfg.lines || [])].some(t => /\{name\}/i.test(t || ""));
}

export function personalizeCfg(cfg, name) {
  if (!usesName(cfg)) return cfg;
  const out = { ...cfg };
  if (cfg.message) out.message = fillName(cfg.message, name);
  if (cfg.cardTitle) out.cardTitle = fillName(cfg.cardTitle, name);
  if (cfg.retryText) out.retryText = fillName(cfg.retryText, name);
  if (cfg.lines) out.lines = cfg.lines.map(l => fillName(l, name));
  return out;
}
