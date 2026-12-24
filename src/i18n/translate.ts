import { regionLabels } from "./regions.ts";
import { phrases } from "./phrases.ts";
import { catalog } from "./catalog.ts";

const copy = { ...catalog, ...phrases };
const status: Record<string, [string, string]> = {
  pending: ["en attente", "linasubiri"],
  confirmed: ["confirmée", "limethibitishwa"],
  processing: ["en préparation", "linaandaliwa"],
  shipped: ["expédiée", "limesafirishwa"],
  delivered: ["livrée", "limewasilishwa"],
  cancelled: ["annulée", "limeghairiwa"],
};
const validation: Record<string, [string, string]> = {
  "New order received": ["Nouvelle commande reçue", "Agizo jipya limepokelewa"],
  "New message": ["Nouveau message", "Ujumbe mpya"],
  "Order status updated": [
    "Statut de commande mis à jour",
    "Hali ya agizo imesasishwa",
  ],
  "{0} must be at least {1} characters.": [
    "{0} doit comporter au moins {1} caractères.",
    "{0} lazima iwe na angalau herufi {1}.",
  ],
  "{0} must be {1} characters or fewer.": [
    "{0} ne doit pas dépasser {1} caractères.",
    "{0} lazima iwe na herufi {1} au chini.",
  ],
  "{0} must be a number between {1} and {2}.": [
    "{0} doit être un nombre compris entre {1} et {2}.",
    "{0} lazima iwe nambari kati ya {1} na {2}.",
  ],
  "{0} must be between {1} and {2}.": [
    "{0} doit être compris entre {1} et {2}.",
    "{0} lazima iwe kati ya {1} na {2}.",
  ],
  "{0} must start with https:// and be a valid web address.": [
    "{0} doit être une adresse valide commençant par https://.",
    "{0} lazima iwe anwani sahihi inayoanza na https://.",
  ],
  "Enter a valid email address.": [
    "Saisissez une adresse e-mail valide.",
    "Weka anwani sahihi ya barua pepe.",
  ],
  "Enter an email address.": [
    "Saisissez une adresse e-mail.",
    "Weka anwani ya barua pepe.",
  ],
  "Check the highlighted fields and try again.": [
    "Vérifiez les champs signalés et réessayez.",
    "Kagua sehemu zilizoangaziwa na ujaribu tena.",
  ],
  "Choose a valid country.": [
    "Choisissez un pays valide.",
    "Chagua nchi sahihi.",
  ],
  "Choose a supported currency.": [
    "Choisissez une devise prise en charge.",
    "Chagua sarafu inayotumika.",
  ],
  Optional: ["Facultatif", "Si lazima"],
};
Object.assign(copy, validation);
const patterns = Object.keys(copy)
  .filter(
    (k) =>
      k.includes("{0}") &&
      k.length > 12 &&
      /(must|characters|enter |use |choose |select |allowed|limit|valid |required|least|more than|may not|cannot|maximum|minimum)/i.test(
        k,
      ),
  )
  .map((key) => ({
    key,
    regex: new RegExp(
      "^" +
        key
          .split(/\{\d+\}/)
          .map((s) => s.replace(/[.*+?^$()|[\]\\]/g, "\\$&"))
          .join("(.{1,80}?)") +
        "$",
    ),
  }));
export function translator(locale: string) {
  const index = locale === "fr" ? 0 : locale === "sw" ? 1 : null;
  function lookup(id: string) {
    if (index === null) return id;
    return Object.hasOwn(copy, id) ? copy[id][index] || id : id;
  }
  function format(id: string, values: readonly unknown[]) {
    return id
      .replace(id.trim(), () => lookup(id.trim()))
      .replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)] ?? ""));
  }
  function localize<Value>(value: Value): Value {
    if (index === null || typeof value !== "string" || !value || !value.trim())
      return value;
    const id = value.replace(/\s+/g, " ").trim();
    if (Object.hasOwn(copy, id))
      return ((value.match(/^\s*/)?.[0] ?? "") +
        lookup(id) +
        (value.match(/\s*$/)?.[0] ?? "")) as Value;
    if (id.length < 400)
      for (const { key, regex } of patterns) {
        const match = id.match(regex);
        if (match) return format(key, match.slice(1).map(lookup)) as Value;
      }
    return value;
  }
  function notification(type: string, body: string) {
    if (index === null || type === "new_message") return body;
    const created =
      type === "order_created" && body.match(/^Order (.+) has been placed\.$/);
    if (created)
      return index === 0
        ? "Commande " + created[1] + " passée."
        : "Agizo " + created[1] + " limewekwa.";
    const update =
      type === "order_status" && body.match(/^Order (.+) is now (\w+)\.$/);
    if (update && Object.hasOwn(status, update[2]))
      return (
        (index === 0 ? "Commande " : "Agizo ") +
        update[1] +
        " · " +
        status[update[2]][index] +
        "."
      );
    return localize(body);
  }
  return Object.assign(localize, {
    format,
    notification,
    region: (code: string, fallback: string) =>
      index === null ? fallback : (regionLabels[code]?.[index] ?? fallback),
    date: (input: string | Date, options?: Intl.DateTimeFormatOptions) => {
      const date = typeof input === "string" ? new Date(input) : input;
      if (Number.isNaN(date.getTime())) return "—";
      return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Africa/Kigali",
        ...options,
      }).format(date);
    },
  });
}
