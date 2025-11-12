import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// ---- util ----

// Náhodné pohlaví -> 'M' | 'F'
function randomSex() {
  return Math.random() < 0.5 ? "M" : "F";
}

// Parsování pohlaví
function parseSex(input) {
  if (!input) return randomSex();
  const s = String(input).toLowerCase();
  if (["m", "male", "muz", "muž"].includes(s)) return "M";
  if (["f", "female", "zena", "žena"].includes(s)) return "F";
  return randomSex();
}

// Zero-pad
const z2 = (n) => String(n).padStart(2, "0");
const z3 = (n) => String(n).padStart(3, "0");
const z4 = (n) => String(n).padStart(4, "0");

// Náhodné číslo včetně hran
const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

// Náhodné datum (pro demo)
function randomDate() {
  const year = randInt(1955, 2005);
  const month = randInt(1, 12);
  const maxDay = new Date(year, month, 0).getDate();
  const day = randInt(1, maxDay);
  return { year, month, day };
}

// Validace data
function isValidDate(y, m, d) {
  if (m < 1 || m > 12) return false;
  const last = new Date(y, m, 0).getDate();
  return d >= 1 && d <= last;
}

// Náhodná 3místná koncovka (<1953)
function randomXXX() {
  return z3(randInt(0, 999));
}

// Najdi 4místnou koncovku tak, aby RRMMDDKKKK % 11 === 0
function suffixDivisibleBy11(base) {
  const r0 = (base * 10000) % 11;
  const s0 = (11 - r0) % 11;
  const maxK = Math.floor((9999 - s0) / 11);
  const k = randInt(0, Math.max(0, maxK));
  return z4(s0 + 11 * k);
}

// Mod 11 přes číslice
function divisibleBy11(numStr) {
  let mod = 0;
  for (const ch of numStr) mod = (mod * 10 + (ch.charCodeAt(0) - 48)) % 11;
  return mod === 0;
}

// Generátor BN dle data a pohlaví
function generateBN({ year, month, day }, sex) {
  if (!isValidDate(year, month, day)) {
    throw new Error("Invalid birth date.");
  }
  const female = sex === "F";
  const mm = female ? month + 50 : month;

  const rr = z2(year % 100);
  const m2 = z2(mm);
  const dd = z2(day);

  // <1953: RRMMDD/XXX
  if (year < 1953) {
    const xxx = randomXXX();
    return {
      bn: `${rr}${m2}${dd}/${xxx}`,
      format: "9-digit (pre-1953, no mod 11)",
      meta: { rr, m2, dd, suffix: xxx, female }
    };
  }

  // >=1953: RRMMDD/KKKK, celé dělitelné 11
  const base = Number(`${rr}${m2}${dd}`);
  const kkkk = suffixDivisibleBy11(base);
  const allDigits = `${rr}${m2}${dd}${kkkk}`;
  if (!divisibleBy11(allDigits)) {
    // Fallback (nemělo by nastat)
    for (let attempt = 0; attempt < 10000; attempt++) {
      const alt = z4(randInt(0, 9999));
      if (divisibleBy11(`${rr}${m2}${dd}${alt}`)) {
        return {
          bn: `${rr}${m2}${dd}/${alt}`,
          format: "10-digit (1953+, divisible by 11)",
          meta: { rr, m2, dd, suffix: alt, female }
        };
      }
    }
    throw new Error("Failed to find a suffix divisible by 11 (unexpected).");
  }

  return {
    bn: `${rr}${m2}${dd}/${kkkk}`,
    format: "10-digit (1953+, divisible by 11)",
    meta: { rr, m2, dd, suffix: kkkk, female }
  };
}

// Validátor BN (rychlá kontrola pravidel)
function validateBN(bn) {
  const m = /^(\d{2})(\d{2})(\d{2})\/(\d{3,4})$/.exec(bn);
  if (!m) return { ok: false, reason: "Invalid format" };
  const [, rr, mm, dd, suffix] = m;
  const MM = Number(mm);
  const DD = Number(dd);

  const isFemale = MM >= 51 && MM <= 62;
  const monthBase = isFemale ? MM - 50 : MM;

  if (monthBase < 1 || monthBase > 12) return { ok: false, reason: "Month out of range" };

  const last = new Date(1900, monthBase, 0).getDate();
  if (DD < 1 || DD > last) return { ok: false, reason: "Day out of range" };

  if (suffix.length === 4) {
    const all = `${rr}${mm}${dd}${suffix}`;
    if (!divisibleBy11(all)) return { ok: false, reason: "Not divisible by 11" };
  }
  return { ok: true, sex: isFemale ? "F" : "M" };
}

// ---- MCP server ----

const server = new McpServer({
  name: "mcp-cz-bn-generator",
  version: "0.1.0"
});

server.registerTool(
  "birth-number-generate",
  {
    title: "Generate Czech Birth Number",
    description:
      "Generate a valid Czech Birth number (BN) based on birth date and sex. " +
      "If missing, pick randomly. Women: month +50. 1953+ requires divisibility by 11.",
    inputSchema: {
      date: z.string().optional().describe("Birth date in YYYY-MM-DD format. Optional."),
      sex: z.string().optional().describe("Sex: M/F (also accepts male/female, muž/žena). Optional.")
    }
  },
  async (args) => {
    // Vstupy -> (y,m,d), sex
    let sex = parseSex(args?.sex);
    let ymd;

    if (args?.date) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(args.date));
      if (!m) throw new Error("Parameter 'date' must be in YYYY-MM-DD format.");
      const year = Number(m[1]);
      const month = Number(m[2]);
      const day = Number(m[3]);
      if (!isValidDate(year, month, day)) throw new Error("The provided date is not valid.");
      ymd = { year, month, day };
    } else {
      ymd = randomDate();
    }

    // Generace BN
    const { bn, format, meta } = generateBN(ymd, sex);

    // Validace
    const check = validateBN(bn);

    // Anglický payload
    const payload = [
      `birth_number: ${bn}`,
      `format: ${format}`,
      `input: ${JSON.stringify({ date: `${ymd.year}-${z2(ymd.month)}-${z2(ymd.day)}`, sex })}`,
      `validation: ${JSON.stringify(check)}`
    ].join("\n");

    return { content: [{ type: "text", text: payload }] };
  }
);

// Spuštění přes STDIO
const transport = new StdioServerTransport();
await server.connect(transport);
