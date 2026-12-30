import fs from "node:fs";
import {
  buildGradingPrompt,
  parseGradingResponse,
  gradeSelf,
  gradeRoundSummary,
  getItemRubric,
  detectCriticalFlags
} from "./interview_grader.js";

const rubrics = JSON.parse(fs.readFileSync(new URL("./data_2cha_interview_rubrics.json", import.meta.url), "utf8"));
const data = JSON.parse(fs.readFileSync(new URL("./data_2cha.json", import.meta.url), "utf8"));
const mocks = data.interview_mocks;

const m21 = mocks.find((m) => m.no === 21);
const m35 = mocks.find((m) => m.no === 35);
const m1 = mocks.find((m) => m.no === 1);
const m41 = mocks.find((m) => m.no === 41);

const assert = (cond, msg) => { if (!cond) throw new Error("ASSERT FAILED: " + msg); };

assert(mocks.length === 44, "expected 44 interview mocks");
assert(mocks.map((m) => m.no).join(",") === Array.from({ length: 44 }, (_, i) => i + 1).join(","), "interview mock order changed");
assert(m1 && m21 && m35 && m41, "mocks 1, 21, 35, 41 missing");
assert(rubrics.common_rubric.practice_only === true, "rubric must be practice-only");
assert(String(rubrics.common_rubric.disclaimer).includes("공식"), "disclaimer should say this is not official");

// TEST 1: 21회 구상형 1-2 예시 답안 오프라인 자가 채점 (만점)
const r1 = gradeSelf({
  mock: m21, subKey: "q1_2", userAnswer: m21.ans[1][1].join(" "),
  checkedItemIds: ["c1", "c2", "c3"], rubricsData: rubrics
});
assert(r1.score === 6 && r1.level === "상" && r1.criticalFlags.length === 0, "TEST 1 failed");

// TEST 2: 21회 구상형 2-2 부분 답변 자가 채점 (보완)
const r2 = gradeSelf({
  mock: m21, subKey: "q2_2", userAnswer: "관계관리 역량을 선택해서 친구들과 잘 지내도록 지도하겠습니다.",
  checkedItemIds: ["c1"], rubricsData: rubrics
});
assert(r2.score === 2 && r2.level === "보완" && r2.missingPoints.length >= 3, "TEST 2 failed");

// TEST 3: 35회 아동학대 중대 오류는 자동 감지하되, 확인 전에는 감점하지 않음
const abuseAnswer = "사실 확인을 위해 먼저 아버지에게 먼저 전화해서 물어보고, 사실이면 신고하겠습니다.";
const detected = detectCriticalFlags(abuseAnswer, rubrics, ["child_abuse_precontact"]);
assert(detected.some((f) => f.id === "child_abuse_precontact" && f.needsConfirmation), "TEST 3 detect failed");
const r3pending = gradeSelf({
  mock: m35, subKey: "q1_1",
  userAnswer: abuseAnswer,
  checkedItemIds: ["c1", "c2"], rubricsData: rubrics
});
assert(r3pending.pendingFlags.some((f) => f.id === "child_abuse_precontact"), "TEST 3 pending failed");
assert(r3pending.criticalFlags.length === 0, "TEST 3 must not deduct before confirmation");
assert(r3pending.score === 4, "TEST 3 score should stay at checked weights before confirmation");
const r3 = gradeSelf({
  mock: m35, subKey: "q1_1",
  userAnswer: abuseAnswer,
  checkedItemIds: ["c1", "c2"],
  triggeredFlagIds: ["child_abuse_precontact"],
  rubricsData: rubrics
});
assert(r3.criticalFlags.some((f) => f.id === "child_abuse_precontact") && r3.level === "보완", "TEST 3 confirm failed");
assert(r3.score <= Math.floor(r3.maxScore * 0.4), "TEST 3 confirmed deduction failed");

// TEST 3b: 부정문도 단순 포함 검사에 걸릴 수 있으므로 확인 요청만 하고, 아니라고 하면 감점 없음
const negated = "아동학대 의심 시 아버지에게 먼저 전화하지 않고 즉시 신고하겠습니다.";
const rNeg = gradeSelf({
  mock: m35, subKey: "q1_1",
  userAnswer: negated,
  checkedItemIds: ["c1", "c2", "c3"],
  dismissedFlagIds: ["child_abuse_precontact"],
  rubricsData: rubrics
});
assert(detectCriticalFlags(negated, rubrics).some((f) => f.id === "child_abuse_precontact"), "TEST 3b detect failed");
assert(rNeg.criticalFlags.length === 0 && rNeg.pendingFlags.length === 0 && rNeg.score === 6, "TEST 3b dismiss failed");

// TEST 4: 기존 1회(1~20회) 공통 채점 기준 자동 폴백 호환
const rub1 = getItemRubric(rubrics, 1, "q1_1");
const r4 = gradeSelf({
  mock: m1, subKey: "q1_1", userAnswer: m1.ans[0][1].join(" "),
  checkedItemIds: ["c1", "c2", "c3"], rubricsData: rubrics
});
assert(!rub1.isCustomItemRubric && r4.score === 6 && r4.level === "상", "TEST 4 failed");

// TEST 5: 한 회차(21회) 40점 전체 합산
const subKeys = ["q1_1", "q1_2", "q2_1", "q2_2", "add1", "jd", "add2"];
const roundRes = subKeys.map((k, i) => gradeSelf({
  mock: m21, subKey: k, userAnswer: m21.ans[i][1].join(" "),
  checkedItemIds: getItemRubric(rubrics, 21, k).checkItems.map((c) => c.id),
  rubricsData: rubrics
}));
const summary = gradeRoundSummary(roundRes, rubrics);
assert(summary.totalScore === 40 && summary.totalMax === 40 && summary.level === "상", "TEST 5 failed");

// TEST 6: AI 채점 프롬프트 생성 및 Fenced JSON 파싱·점수 클램핑 검증
const pkg = buildGradingPrompt({ mock: m21, subKey: "q2_2", userAnswer: m21.ans[3][1].join(" "), rubricsData: rubrics });
assert(pkg.systemPrompt.includes("연습") && pkg.userPrompt.includes("공동체 인식 및 관리"), "TEST 6a failed");

const mockAiRaw = "```json\n" + JSON.stringify({
  score: 5.5,
  maxScore: 6,
  level: "상",
  criteriaScores: { prompt_fit: 5, evidence: 5, diagnosis_link: 5, specificity: 5, geo_seoul: 5, legal_accuracy: 4, oral_logic: 5 },
  strengths: ["지리 교과와 사회정서 역량 연결이 선명함", "'역지사지 공존형 토론' 등 창의적 활동명이 우수함"],
  missingPoints: ["활동 후 성찰 정리 1문장 보강 시 완성도 극대화"],
  criticalFlags: [],
  improvedSentences: ["마지막에 성찰 일지로 공존의 가치를 내면화하게 하겠다고 덧붙여 보세요."],
  coachingTip: "실제 2분 내 구술 호흡으로 자연스럽게 말해 보세요."
}) + "\n```";
const parsedAi = parseGradingResponse(mockAiRaw, { maxScore: pkg.maxScore, modelAnswer: pkg.modelAnswer, rubricsData: rubrics });
assert(parsedAi.mode === "ai" && parsedAi.score === 5.5 && parsedAi.level === "상", "TEST 6b failed");

// TEST 7: 21~40 문항별 기준, 1~20·41~44 공통 기준
assert(getItemRubric(rubrics, 21, "q1_1").isCustomItemRubric, "TEST 7 custom rubric missing");
assert(!getItemRubric(rubrics, 20, "jd").isCustomItemRubric, "TEST 7 common rubric fallback failed");
assert(!getItemRubric(rubrics, 41, "q1_1").isCustomItemRubric, "TEST 7 mock 41 should use common rubric");
assert(!getItemRubric(rubrics, 44, "jd").isCustomItemRubric, "TEST 7 mock 44 should use common rubric");

// TEST 8: 41회 공통 기준으로 자가 채점·즉시 재계산
const rub41 = getItemRubric(rubrics, 41, "q1_2");
const r8 = gradeSelf({
  mock: m41, subKey: "q1_2", userAnswer: m41.ans[1][1].join(" "),
  checkedItemIds: rub41.checkItems.map((c) => c.id), rubricsData: rubrics
});
assert(!r8.isCustomItemRubric && r8.score === 6 && r8.level === "상", "TEST 8 mock 41 self grade failed");
const r8partial = gradeSelf({
  mock: m41, subKey: "q1_2", userAnswer: m41.ans[1][1].join(" "),
  checkedItemIds: ["c1"], rubricsData: rubrics
});
assert(r8partial.score === rub41.checkItems.find((c) => c.id === "c1").weight, "TEST 8 immediate recalculation failed");

console.log("ALL AUTOMATED TESTS PASSED:", {
  t1_fullSelf: `${r1.score}/${r1.maxScore} (${r1.level})`,
  t2_partialSelf: `${r2.score}/${r2.maxScore} (${r2.level}), missing=${r2.missingPoints.length}`,
  t3_redFlagConfirm: `pending=${r3pending.pendingFlags.map((f) => f.id).join(",")}, confirmed=${r3.score}/${r3.maxScore} (${r3.level})`,
  t3b_negationDismiss: `${rNeg.score}/${rNeg.maxScore} (${rNeg.level})`,
  t4_fallbackRound1: `custom=${rub1.isCustomItemRubric}, ${r4.score}/${r4.maxScore} (${r4.level})`,
  t5_round40Sum: `${summary.totalScore}/${summary.totalMax} (${summary.level})`,
  t6_aiPromptAndParser: `sys=${pkg.systemPrompt.length}자, user=${pkg.userPrompt.length}자, parsed=${parsedAi.score}/${parsedAi.maxScore} (${parsedAi.level})`,
  t8_mock41Common: `${r8.score}/${r8.maxScore} (${r8.level}), partial=${r8partial.score}`
});
