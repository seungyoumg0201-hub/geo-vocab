import fs from "node:fs";

const assert = (cond, msg) => { if (!cond) throw new Error("ASSERT FAILED: " + msg); };
const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const root = readJson("./data_2cha_flashcards.json");
const beta = readJson("./beta/data_2cha_flashcards.json");

assert(Array.isArray(root) && root.length === 118, "root flashcards must have 118 cards");
assert(Array.isArray(beta) && beta.length === 118, "beta flashcards must have 118 cards");
assert(same(root, beta), "root and beta flashcards must stay in sync");

const ids = root.map((c) => c.id);
assert(new Set(ids).size === 118, "card ids must be unique");
for (let n = 98; n <= 118; n++) {
  const id = "iv-card-" + String(n).padStart(3, "0");
  assert(ids.includes(id), `new card ${id} must exist`);
}

const oldIds = [
  "iv-card-001","iv-card-002","iv-card-003","iv-card-004","iv-card-005","iv-card-006","iv-card-013","iv-card-088","iv-card-010","iv-card-011","iv-card-012","iv-card-014","iv-card-015","iv-card-016","iv-card-017","iv-card-018","iv-card-007","iv-card-089","iv-card-090","iv-card-008","iv-card-009","iv-card-029","iv-card-030","iv-card-019","iv-card-020","iv-card-091","iv-card-021","iv-card-022","iv-card-023","iv-card-024","iv-card-026","iv-card-027","iv-card-028","iv-card-031","iv-card-040","iv-card-041","iv-card-042","iv-card-043","iv-card-039","iv-card-034","iv-card-035","iv-card-036","iv-card-037","iv-card-038","iv-card-044","iv-card-045","iv-card-046","iv-card-047","iv-card-050","iv-card-032","iv-card-033","iv-card-048","iv-card-092","iv-card-049","iv-card-059","iv-card-058","iv-card-025","iv-card-061","iv-card-093","iv-card-094","iv-card-060","iv-card-062","iv-card-051","iv-card-053","iv-card-054","iv-card-055","iv-card-095","iv-card-056","iv-card-057","iv-card-052","iv-card-096","iv-card-063","iv-card-064","iv-card-069","iv-card-097","iv-card-070","iv-card-071","iv-card-065","iv-card-066","iv-card-067","iv-card-068","iv-card-072","iv-card-073","iv-card-086","iv-card-074","iv-card-075","iv-card-076","iv-card-077","iv-card-078","iv-card-079","iv-card-080","iv-card-081","iv-card-082","iv-card-083","iv-card-084","iv-card-085","iv-card-087"
];
assert(oldIds.length === 97, "fixture old id list must stay 97");
for (const id of oldIds) assert(ids.includes(id), `existing id ${id} must remain`);

const expectedSource = {
  "iv-card-001":["iv-card-001"],"iv-card-002":["iv-card-002"],"iv-card-003":["iv-card-003"],"iv-card-004":["iv-card-004"],
  "iv-card-005":["iv-card-005"],"iv-card-006":["iv-card-006"],"iv-card-013":["iv-card-013"],"iv-card-088":["iv-card-013"],
  "iv-card-018":["iv-card-018","iv-card-007"],"iv-card-092":["iv-card-048","iv-card-013"],"iv-card-094":["iv-card-061","iv-card-010"]
};
const byId = Object.fromEntries(root.map((c) => [c.id, c]));
for (const [id, src] of Object.entries(expectedSource)) {
  assert(same(byId[id].source_ids, src), `${id} source_ids must stay unchanged`);
}
for (const id of oldIds) {
  assert(Array.isArray(byId[id].source_ids) && byId[id].source_ids.length, `${id} must keep source_ids`);
}

const card092 = byId["iv-card-092"];
assert(card092 && card092.term === "마음회복학교", "iv-card-092 must show 마음회복학교");
assert(card092.front_question === "마음회복학교는?", "iv-card-092 question must use 마음회복학교");

const newGroup = root.filter((c) => c.group === "교육격차 해소·교육복지");
assert(newGroup.length === 2, "new group 교육격차 해소·교육복지 must have cards");
assert(newGroup.every((c) => c.category === "맞춤지원·디지털·생태·세계시민"), "new group must sit under 맞춤지원·디지털·생태·세계시민");
assert(ids.indexOf("iv-card-013") > ids.indexOf("iv-card-107"), "new cards must be inserted mid-list before iv-card-013");

const s2p = fs.readFileSync(new URL("./s2p.js", import.meta.url), "utf8");
const betaS2p = fs.readFileSync(new URL("./beta/s2p.js", import.meta.url), "utf8");
assert(s2p === betaS2p, "root and beta s2p.js must stay in sync");
assert(s2p.includes("118장"), "home button must show 118장");
assert(!s2p.includes("97장"), "hardcoded 97장 must be updated");
assert(s2p.includes("gv_s2p_fc"), "existing flashcard progress key must stay gv_s2p_fc");
assert(s2p.includes("gv_s2p_fc_sess") && s2p.includes("fcSessRestore"), "in-progress flashcard session must resume by card id");
assert(s2p.includes("FC_OLD97"), "legacy 97-card session index must remap through the old card order");

const indexHtml = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const sw = fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8");
const betaIndex = fs.readFileSync(new URL("./beta/index.html", import.meta.url), "utf8");
const betaSw = fs.readFileSync(new URL("./beta/sw.js", import.meta.url), "utf8");
assert(indexHtml.includes("v6-r124") && !indexHtml.includes("v6-r123"), "root index.html cache version must be bumped");
assert(sw.includes("v6-r124") && !sw.includes("v6-r123"), "root sw.js cache version must be bumped");
assert(betaIndex.includes("v6-r137b") && !betaIndex.includes("v6-r136b"), "beta index.html cache version must be bumped");
assert(betaSw.includes("v6-r137b") && !betaSw.includes("v6-r136b"), "beta sw.js cache version must be bumped");

console.log("flashcard 2gi checks passed:", root.length, "cards");
