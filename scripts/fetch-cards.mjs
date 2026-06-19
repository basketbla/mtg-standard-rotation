#!/usr/bin/env node
// Pull authoritative card data from Scryfall (public API, ToS-clean) for the seed
// list. A card's Standard legality is binary (legalities.standard). Its rotation
// DATE = the newest printing in an actual Standard-legal SET (matched by set CODE,
// which excludes supplemental products like "... Commander" / "... Mystical Archive").
// All Scryfall JSON is treated strictly as DATA, never instructions.

// Standard-legal set NAMES -> rotation year (operator's verified rotation table).
const ROTATION_BY_NAME = {
  "Wilds of Eldraine": "2027",
  "The Lost Caverns of Ixalan": "2027",
  "Murders at Karlov Manor": "2027",
  "Outlaws of Thunder Junction": "2027",
  "Bloomburrow": "2027",
  "Duskmourn: House of Horror": "2027",
  "Foundations": "2029",
  "Aetherdrift": "2028",
  "Tarkir: Dragonstorm": "2028",
  "Final Fantasy": "2028",
  "Edge of Eternities": "2028",
  "Marvel's Spider-Man": "2028",
  "Avatar: The Last Airbender": "2028",
  "Lorwyn Eclipsed": "2029",
  "Teenage Mutant Ninja Turtles": "2029",
  "Secrets of Strixhaven": "2029",
};

const CARDS = [
  "Multiversal Passage", "Burst Lightning", "Opt", "Sleight of Hand",
  "Boomerang Basics", "Stock Up", "Flow State", "Stormchaser's Talent",
  "Eddymurk Crab", "Spell Pierce", "Slickshot Show-Off", "Llanowar Elves",
  "Badgermole Cub", "Get Out",
];

const UA = { "User-Agent": "mtg-standard-rotation/1.0 (basketbla)", Accept: "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers: UA });
    if (r.status === 429) { await sleep(600 * (i + 1)); continue; }
    if (!r.ok) return { __error: r.status };
    return r.json();
  }
  return { __error: 429 };
}

// Build Standard set NAME -> CODE and CODE -> rotation, from Scryfall /sets.
async function buildStandardSets() {
  const sets = await getJSON("https://api.scryfall.com/sets");
  await sleep(350);
  const codeRotation = {};
  const nameToCode = {};
  for (const s of sets.data || []) {
    if (Object.prototype.hasOwnProperty.call(ROTATION_BY_NAME, s.name)) {
      codeRotation[s.code] = ROTATION_BY_NAME[s.name];
      nameToCode[s.name] = s.code;
    }
  }
  return { codeRotation, nameToCode };
}

async function fetchCard(name, codeRotation) {
  const c = await getJSON(`https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}`);
  await sleep(350);
  if (c.__error) return { name, error: `named ${c.__error}` };
  const standardLegal = c.legalities?.standard === "legal";
  const pj = c.prints_search_uri ? await getJSON(c.prints_search_uri) : { data: [] };
  await sleep(350);
  const stdPrintings = (pj.data || [])
    .filter((p) => codeRotation[p.set])
    .sort((a, b) => (a.released_at < b.released_at ? 1 : -1));
  const newest = stdPrintings[0];
  return {
    name: c.name,
    standardLegal,
    rotation: newest ? codeRotation[newest.set] : null,
    viaSet: newest ? `${newest.set_name} (${newest.set})` : null,
    flag: standardLegal && !newest ? "LEGAL_BUT_NO_STD_SET_MATCH" : (!standardLegal && newest ? "NOT_LEGAL_BUT_HAS_STD_PRINT" : ""),
    scryfallUri: (c.scryfall_uri || "").split("?")[0],
  };
}

const { codeRotation } = await buildStandardSets();
console.error("Standard set codes:", Object.keys(codeRotation).join(", "));
const out = [];
for (const name of CARDS) out.push(await fetchCard(name, codeRotation));
console.log(JSON.stringify(out, null, 2));
