import fs from "node:fs";
import { getItemRubric, gradeSelf } from "./interview_grader.js";

const assert = (cond, msg) => { if (!cond) throw new Error("ASSERT FAILED: " + msg); };
const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const data = readJson("./data_2cha.json");
const beta = readJson("./beta/data_2cha.json");
const rubrics = readJson("./data_2cha_interview_rubrics.json");
const betaRubrics = readJson("./beta/data_2cha_interview_rubrics.json");
const one = readJson("./testdata/interview_2gi/geo_vocab_2cha_interview_1to20_2gi.json").interview_mocks;
const ans = readJson("./testdata/interview_2gi/geo_vocab_2cha_interview_ans_2gi.json").interview_mocks;
const rubFix = readJson("./testdata/interview_2gi/geo_vocab_2cha_interview_rubrics_2gi.json");
const neu = readJson("./testdata/interview_2gi/geo_vocab_2cha_interview_2gi_new.json").interview_mocks;

const mocks = data.interview_mocks;
assert(mocks.length === 44, "expected 44 interview mocks");
assert(mocks.map((m) => m.no).join(",") === Array.from({ length: 44 }, (_, i) => i + 1).join(","), "mock order must stay 1~44");
assert(same(data.interview_mocks, beta.interview_mocks), "beta interview_mocks must match root");
assert(same(rubrics, betaRubrics), "beta interview rubrics must match root");
assert(data.lesson_demo_mocks.length === 40, "lesson-demo mocks must stay 40");

const byNo = Object.fromEntries(mocks.map((m) => [m.no, m]));
for (const src of one) {
  assert(same(byNo[src.no], src), `mock ${src.no} must match attached 1~20 file`);
}
for (const src of ans) {
  assert(same(byNo[src.no].ans, src.ans), `mock ${src.no} answers must match attached 21~40 file`);
}
assert(same(rubrics, rubFix), "interview rubric file must match attached 2기 rubric");
assert(same(rubrics.item_rubrics["27"], rubFix.item_rubrics["27"]), "rubric 27 must match attached file");
for (const src of neu) {
  assert(same(byNo[src.no], src), `mock ${src.no} must match attached 41~44 file`);
}

for (const no of [1, 20, 41, 42, 43, 44]) {
  for (const sub of ["q1_1", "q1_2", "q2_1", "q2_2", "add1", "jd", "add2"]) {
    const rub = getItemRubric(rubrics, no, sub);
    assert(!rub.isCustomItemRubric, `mock ${no} ${sub} should use the common rubric`);
    assert(rub.checkItems.length > 0, `mock ${no} ${sub} common checklist missing`);
  }
}
for (const no of [21, 27, 40]) {
  assert(getItemRubric(rubrics, no, "q2_2").isCustomItemRubric, `mock ${no} should keep item rubric`);
}

const m41 = byNo[41];
const full = gradeSelf({
  mock: m41,
  subKey: "jd",
  userAnswer: m41.ans[5][1].join(" "),
  checkedItemIds: getItemRubric(rubrics, 41, "jd").checkItems.map((c) => c.id),
  rubricsData: rubrics
});
assert(full.score === full.maxScore && full.level === "상", "mock 41 common-rubric self grade failed");

const newScreens = neu.flatMap((m) => [m.q1, m.q2, m.jd]).filter(Boolean);
const leaked = JSON.stringify(newScreens.map((q) => ({ lead: q.lead, items: q.items, jesi: (q.jesi || []).map((j) => [j[0], j[1]]) })));
assert(!/YouTube|유튜브|EBS|메가스터디|박문각|에듀윌|핀포인트|연합뉴스|출처:/.test(leaked), "external source names leaked onto 41~44 question text");
const s2p = fs.readFileSync(new URL("./s2p.js", import.meta.url), "utf8");
assert(s2p.includes("const [lab,body,src]=j;") && !s2p.includes("s2jsrc"), "question renderer should keep jesi source labels hidden");
assert(s2p.includes("gv_s2p_ivgrade_") && s2p.includes("gv_s2p_ivans_"), "interview storage keys must stay");

console.log("ALL 2GI INTERVIEW DATA CHECKS PASSED", {
  mocks: mocks.length,
  replaced1to20: one.length,
  answers21to40: ans.length,
  appended: neu.map((m) => m.no).join(","),
  mock41: `${full.score}/${full.maxScore} (${full.level})`
});
