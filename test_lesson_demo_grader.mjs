import fs from "node:fs";
import {
  gradeSelf,
  getCheckItems,
  detectMustCreditStrengths,
  categoryScores
} from "./lesson_demo_grader.js";

const rubrics = JSON.parse(fs.readFileSync(new URL("./data_2cha_lesson_demo_rubrics.json", import.meta.url), "utf8"));
const data = JSON.parse(fs.readFileSync(new URL("./data_2cha.json", import.meta.url), "utf8"));
const mocks = data.lesson_demo_mocks;
const answersOk = mocks.every((m) => Array.isArray(m.ans) && m.ans.length && m.pan && m.silyeon_guide && m.part_notes);

const assert = (cond, msg) => { if (!cond) throw new Error("ASSERT FAILED: " + msg); };

assert(mocks.length === 40, "expected 40 lesson demo mocks");
assert(answersOk, "every mock should have merged model-answer fields");
assert(mocks.map((m) => m.no).join(",") === Array.from({ length: 40 }, (_, i) => i + 1).join(","), "mock order changed");
assert(data.interview_mocks.length === 44, "interview mocks must stay loadable");
assert(data.lesson_demo_mocks.length === 40, "lesson demo mocks must stay 40");
assert(rubrics.common_rubric.practice_only === true, "rubric must be practice-only");
assert(String(rubrics.common_rubric.disclaimer).includes("공식"), "disclaimer should say not official");
assert(getCheckItems(rubrics).reduce((n, x) => n + x.weight, 0) === 100, "check weights must total 100");

const m1 = mocks.find((m) => m.no === 1);
const m2 = mocks.find((m) => m.no === 2);
const m6 = mocks.find((m) => m.no === 6);
assert(m1.exam_form.variant === "open_form", "mock 1 should stay open_form");
assert(m2.exam_form.variant === "blank_box", "mock 2 should stay blank_box");
assert(m6.exam_form.variant === "map_table_eval", "mock 6 should stay map_table_eval");
assert(m2.blank_answers && m2.blank_answers["㉠"] === "중위 연령", "blank answers missing");
assert(m1.source_notes && m1.source_notes.length, "source_notes should remain internal");

const allIds = getCheckItems(rubrics).map((x) => x.id);
const full = gradeSelf({
  mock: m1,
  kind: "lp",
  userText: m1.ans.map((a) => a[1].join("\n")).join("\n"),
  checkedItemIds: allIds,
  rubricsData: rubrics
});
assert(full.score === 100 && full.level === "상" && full.practiceOnly, "full self grade failed");

const partial = gradeSelf({
  mock: m2,
  kind: "lp",
  userText: "도입에서 중위 연령을 설명한다.",
  checkedItemIds: [allIds[0]],
  rubricsData: rubrics
});
assert(partial.score === getCheckItems(rubrics)[0].weight && partial.level === "보완", "partial grade failed");

const creative = "활동 이름은 ‘우리 동네 한 바퀴 탐험’으로 붙이고 디벗과 센스쿨, 패들렛을 활용한다.";
const credit = detectMustCreditStrengths(creative, rubrics);
assert(credit.deducted === false && credit.strengths.length >= 2, "must-credit strengths missing");
const credited = gradeSelf({
  mock: m1,
  userText: creative,
  checkedItemIds: allIds,
  rubricsData: rubrics
});
assert(credited.score === 100, "creative names or Seoul policies must not deduct");

const flagged = gradeSelf({
  mock: m6,
  userText: creative,
  checkedItemIds: allIds,
  confirmedFlagIds: ["rf_1"],
  rubricsData: rubrics
});
assert(flagged.score === 100 && flagged.level === "상", "confirmed red flag must not change checklist score");
assert(flagged.criticalFlags.length === 1 && flagged.criticalFlags[0].id === "rf_1", "confirmed red flag should still be listed");

const cats = categoryScores(allIds, rubrics);
assert(cats.context_structure.score === 30 && cats.silyeon_board_eval.max === 10, "category scores failed");

const uiBlob = JSON.stringify(mocks.map((m) => ({
  ans: m.ans, pan: m.pan, balmun: m.balmun, dnote: m.dnote, part_notes: m.part_notes,
  blank_answers: m.blank_answers, silyeon_guide: m.silyeon_guide, points: m.points
})));
assert(!/YouTube|유튜브|EBS|메가스터디|박문각|에듀윌/.test(uiBlob), "external source names leaked into answer fields");

console.log("ALL LESSON DEMO GRADER TESTS PASSED", {
  full: `${full.score}/${full.maxScore} (${full.level})`,
  partial: `${partial.score}/${partial.maxScore} (${partial.level})`,
  credited: credited.score,
  flagged: `${flagged.score}/${flagged.maxScore} (${flagged.level})`
});
