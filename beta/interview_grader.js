/**
 * 서울 중등 지리 임용 2차 심층면접 연습용 채점 도구 (브라우저 + Node.js 호환 ES Module)
 * - 연습용 자가·보조 채점 도구이며 교육청 공식 채점 기준이 아닙니다.
 * - API 키를 코드나 클라이언트에 절대 포함하지 않습니다.
 * - AI 자동 채점(프록시/백엔드 연동)과 오프라인 자가 채점(체크리스트 + 휴리스틱)을 동일한 결과 형식으로 제공합니다.
 */

export const SUB_ITEM_KEYS = ["q1_1", "q1_2", "q2_1", "q2_2", "add1", "jd", "add2"];

const SUB_TO_ANS_INDEX = {
  q1_1: 0,
  q1_2: 1,
  q2_1: 2,
  q2_2: 3,
  add1: 4,
  jd: 5,
  add2: 6
};

const SEOUL_POLICY_SIGNALS = [
  "모두를 위한 기본교육", "행복한 협력교육", "정의로운 차등", "시작은 촘촘하게",
  "공존형 교실", "디벗", "서울온라인학교", "공유캠퍼스", "생태전환", "서울형",
  "역지사지", "학생맞춤통합지원", "교원학습공동체", "보편적 학습설계", "UDL"
];

/**
 * 문항 객체에서 소문항(subKey)의 제시문·발문·예시답안을 추출합니다.
 * 기존 1~20회, 21~40회, 신규 41~44회 모두 호환됩니다.
 */
export function extractSubQuestion(mock, subKey) {
  if (!mock || !SUB_ITEM_KEYS.includes(subKey)) {
    throw new Error(`지원하지 않는 subKey입니다: ${subKey}`);
  }
  const ansIdx = SUB_TO_ANS_INDEX[subKey];
  const ansEntry = Array.isArray(mock.ans) ? mock.ans[ansIdx] : null;
  const modelAnswer = ansEntry ? (Array.isArray(ansEntry[1]) ? ansEntry[1].join("\n\n") : String(ansEntry[1] || "")) : "";

  if (subKey === "q1_1" || subKey === "q1_2") {
    const i = subKey === "q1_1" ? 0 : 1;
    const item = mock.q1?.items?.[i] || [subKey, ""];
    return {
      label: ansEntry?.[0] || `구상형 ${item[0]}`,
      lead: mock.q1?.lead || "",
      prompt: item[1] || "",
      jesi: mock.q1?.jesi || [],
      modelAnswer
    };
  }
  if (subKey === "q2_1" || subKey === "q2_2") {
    const i = subKey === "q2_1" ? 0 : 1;
    const item = mock.q2?.items?.[i] || [subKey, ""];
    return {
      label: ansEntry?.[0] || `구상형 ${item[0]}`,
      lead: mock.q2?.lead || "",
      prompt: item[1] || "",
      jesi: mock.q2?.jesi || [],
      modelAnswer
    };
  }
  if (subKey === "add1") {
    return { label: "구상형 추가 질문", lead: "", prompt: mock.add1 || "", jesi: [], modelAnswer };
  }
  if (subKey === "jd") {
    return { label: "즉답형", lead: "", prompt: mock.jd?.lead || "", jesi: mock.jd?.jesi || [], modelAnswer };
  }
  return { label: "즉답형 추가 질문", lead: "", prompt: mock.add2 || "", jesi: [], modelAnswer };
}

/**
 * 21~40회는 문항별 세부 기준을, 1~20회와 41~44회는 공통 채점 기준을 자동 반환합니다.
 */
export function getItemRubric(rubricsData, mockNo, subKey) {
  const common = rubricsData.common_rubric;
  const subMeta = common.sub_item_weights[subKey];
  const roundRubric = rubricsData.item_rubrics?.[String(mockNo)];
  const itemSub = roundRubric?.sub_items?.[subKey];

  return {
    isCustomItemRubric: Boolean(itemSub),
    mockNo,
    subKey,
    label: subMeta.label,
    maxScore: itemSub?.maxScore ?? subMeta.maxScore,
    focus: roundRubric?.focus || "공통 채점 기준 적용",
    geoSeoulBonus: roundRubric?.geo_seoul_bonus || "지리 교과 구체 장면, 창의적 활동명, 교육부 방향 아래 서울시교육청 시책의 자연스러운 적용을 강점으로 평가합니다.",
    checkItems: itemSub?.checkItems || common.default_checklist_by_sub[subKey] || [],
    criticalFlagIds: itemSub?.criticalFlags || []
  };
}

export function computeLevel(score, maxScore, levels) {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  for (const lv of levels) {
    if (ratio >= lv.minRatio) return lv.id;
  }
  return "보완";
}

/**
 * 중대 오류(Red Flag) 자동 탐지 (휴리스틱)
 * 단순 문자열 포함 검사라 부정문도 걸릴 수 있습니다.
 * 결과는 확인 요청용이며, 점수 감점은 수험생이 오류를 확인한 뒤에만 적용합니다.
 */
export function detectCriticalFlags(userAnswer, rubricsData, priorityFlagIds = []) {
  const text = String(userAnswer || "").replace(/\s+/g, " ");
  const allFlags = rubricsData.common_rubric.critical_red_flags || [];
  const hits = [];
  for (const flag of allFlags) {
    const matched = (flag.patterns || []).find((p) => text.includes(p));
    if (matched) {
      hits.push({
        id: flag.id,
        name: flag.name,
        severity: flag.severity,
        priorityForItem: priorityFlagIds.includes(flag.id),
        matched,
        needsConfirmation: true,
        reason: `답변에 주의가 필요한 표현('${matched}')이 감지되었습니다. 부정문으로 쓴 경우일 수 있으니, 실제 오류인지 확인해 주세요. ${flag.desc}`
      });
    }
  }
  return hits;
}

/**
 * AI 자동 채점용 프롬프트 생성 (시스템 규칙 + 사용자 문항/기준/답변)
 */
export function buildGradingPrompt({ mock, subKey, userAnswer, rubricsData }) {
  const sub = extractSubQuestion(mock, subKey);
  const rubric = getItemRubric(rubricsData, mock.no, subKey);
  const common = rubricsData.common_rubric;
  const spec = rubricsData.grading_prompt_spec;

  const jesiText = (sub.jesi || [])
    .map(([tag, body]) => `${tag ? tag + " " : ""}${String(body || "").replace(/<br\s*\/?>/gi, "\n")}`)
    .join("\n");

  const checklistText = rubric.checkItems
    .map((c, idx) => `${idx + 1}. [${c.weight}점] ${c.label}`)
    .join("\n");

  const activeFlags = (common.critical_red_flags || [])
    .filter((f) => rubric.criticalFlagIds.length === 0 || rubric.criticalFlagIds.includes(f.id))
    .map((f) => `- ${f.id} (${f.name}): ${f.desc}`)
    .join("\n");

  const systemPrompt = [
    `당신은 '${spec.role}'입니다.`,
    ...spec.system_rules.map((r, i) => `${i + 1}. ${r}`),
    "",
    "[출력 JSON 스키마 — JSON만 출력]",
    JSON.stringify(spec.output_json_schema, null, 2)
  ].join("\n");

  const userPrompt = [
    `[회차·문항] ${mock.no}회 ${sub.label} (배점 ${rubric.maxScore}점, 연습용 기준)`,
    `[영역] ${(mock.areas || []).join(" / ")}`,
    sub.lead ? `[안내] ${sub.lead}` : "",
    jesiText ? `[제시문]\n${jesiText}` : "",
    `[발문]\n${sub.prompt}`,
    "",
    "[문항별 핵심 점검 기준]",
    checklistText,
    `[지리·서울 시책·창의성 강점 포인트] ${rubric.geoSeoulBonus}`,
    activeFlags ? `[중대 오류(Red Flag) 점검]\n${activeFlags}` : "",
    "",
    `[참고 예시 답안 — 유일 정답 아님, 타당한 다른 입장·표현 인정]\n${sub.modelAnswer}`,
    "",
    `[수험생 답변]\n${String(userAnswer || "").trim() || "(미입력)"}`
  ].filter(Boolean).join("\n");

  return { systemPrompt, userPrompt, maxScore: rubric.maxScore, modelAnswer: sub.modelAnswer, rubric };
}

/**
 * AI 채점 응답(JSON 문자열)을 안전하게 파싱·검증합니다.
 */
export function parseGradingResponse(rawText, { maxScore, modelAnswer, rubricsData }) {
  const cleaned = String(rawText || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned);
  const rawScore = Number(parsed.score);
  const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(maxScore, Math.round(rawScore * 2) / 2)) : 0;
  const criticalFlags = Array.isArray(parsed.criticalFlags) ? parsed.criticalFlags : [];
  const level = criticalFlags.length > 0
    ? "보완"
    : (parsed.level || computeLevel(score, maxScore, rubricsData.common_rubric.levels));

  return {
    mode: "ai",
    practiceOnly: true,
    disclaimer: rubricsData.common_rubric.disclaimer,
    score,
    maxScore,
    level,
    criteriaScores: parsed.criteriaScores || {},
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
    missingPoints: Array.isArray(parsed.missingPoints) ? parsed.missingPoints : [],
    criticalFlags,
    improvedSentences: Array.isArray(parsed.improvedSentences) ? parsed.improvedSentences : [],
    modelAnswer,
    coachingTip: String(parsed.coachingTip || "")
  };
}

/**
 * 프록시/백엔드 엔드포인트를 통한 AI 자동 채점 호출 (프론트엔드에 API 키 비노출)
 * 실패 시 에러를 던지므로 UI에서 즉시 gradeSelf() 자가 채점 모드로 전환할 수 있습니다.
 */
export async function gradeWithEndpoint({ endpoint, mock, subKey, userAnswer, rubricsData, fetchImpl = globalThis.fetch }) {
  if (!endpoint) throw new Error("채점 API 엔드포인트가 설정되지 않았습니다. 자가 채점 모드를 사용하세요.");
  const built = buildGradingPrompt({ mock, subKey, userAnswer, rubricsData });
  const res = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemPrompt: built.systemPrompt,
      userPrompt: built.userPrompt,
      maxScore: built.maxScore
    })
  });
  if (!res.ok) throw new Error(`채점 서버 응답 오류 (${res.status})`);
  const data = await res.json();
  const rawText = typeof data === "string" ? data : (data.text || data.content || JSON.stringify(data));
  return parseGradingResponse(rawText, { maxScore: built.maxScore, modelAnswer: built.modelAnswer, rubricsData });
}

/**
 * 오프라인 자가 채점 + 구조·안전 자동 점검 (API 없이 100% 작동)
 * - checkedItemIds: 수험생이 스스로 충족했다고 체크한 checkItems의 id 배열 (예: ["c1", "c2"])
 * - triggeredFlagIds: 수험생이 실제 오류라고 확인한 중대 오류 id 배열
 * - dismissedFlagIds: 자동 감지됐지만 오류가 아니라고 확인한 id 배열
 * 자동 감지는 pendingFlags로만 돌려 주고, 확인 전에는 감점하지 않습니다.
 */
export function gradeSelf({ mock, subKey, userAnswer, checkedItemIds = [], triggeredFlagIds = [], dismissedFlagIds = [], rubricsData }) {
  const sub = extractSubQuestion(mock, subKey);
  const rubric = getItemRubric(rubricsData, mock.no, subKey);
  const common = rubricsData.common_rubric;
  const text = String(userAnswer || "").trim();

  const checkedSet = new Set(checkedItemIds);
  let score = 0;
  const strengths = [];
  const missingPoints = [];

  for (const item of rubric.checkItems) {
    if (checkedSet.has(item.id)) {
      score += item.weight;
      strengths.push(`[충족] ${item.label}`);
    } else {
      missingPoints.push(`[보완] ${item.label}`);
    }
  }

  // 구조·시책 휴리스틱 강점 점검 (감점 없이 강점/코칭만 안내)
  const hasSignpost = /첫째|둘째|셋째|1단계|2단계|먼저/.test(text);
  const matchedPolicies = SEOUL_POLICY_SIGNALS.filter((k) => text.includes(k));
  const hasCreativeName = /[‘'「][^‘'」]{2,18}[’'」]/.test(text);

  if (hasSignpost) strengths.push("두괄식·번호 표지('첫째·둘째' 등)를 활용해 구술 전달 구조가 선명합니다.");
  if (matchedPolicies.length > 0) strengths.push(`서울·교육부 핵심 시책(${matchedPolicies.slice(0, 3).join(", ")})을 맥락에 맞게 활용했습니다.`);
  if (hasCreativeName) strengths.push("구체적 활동명·핵심 개념을 명칭화해 현장 실행력이 돋보입니다.");

  if (text.length > 0 && text.length < 70) {
    missingPoints.push("답변 분량이 다소 짧습니다. '진단 → 누구와·무엇을·어떻게 실천할지 → 기대 효과' 순으로 1~2문장 더 구체화해 보세요.");
  }
  if (text.length > 0 && !hasSignpost) {
    missingPoints.push("구술 시 '첫째, ~입니다. 둘째, ~입니다.'처럼 번호 표지를 넣으면 면접관이 핵심을 훨씬 잘 파악합니다.");
  }

  const autoFlags = detectCriticalFlags(text, rubricsData, rubric.criticalFlagIds);
  const confirmed = new Set(triggeredFlagIds);
  const dismissed = new Set(dismissedFlagIds);
  const pendingFlags = autoFlags.filter((f) => !confirmed.has(f.id) && !dismissed.has(f.id));
  const criticalFlags = [];
  for (const fid of triggeredFlagIds) {
    const auto = autoFlags.find((f) => f.id === fid);
    if (auto) {
      criticalFlags.push({ ...auto, needsConfirmation: false });
      continue;
    }
    const def = (common.critical_red_flags || []).find((x) => x.id === fid);
    if (def) criticalFlags.push({ id: def.id, name: def.name, severity: def.severity, reason: def.desc, needsConfirmation: false });
  }

  if (criticalFlags.length > 0) {
    score = Math.min(score, Math.floor(rubric.maxScore * 0.4));
  }

  const level = criticalFlags.length > 0 ? "보완" : computeLevel(score, rubric.maxScore, common.levels);
  const improvedSentences = [];
  if (missingPoints.length > 0) {
    const firstModelSentence = sub.modelAnswer.split(/(?<=[.?!])\s+/)[0] || "";
    if (firstModelSentence) {
      improvedSentences.push(`도입·구조화 예시: "${firstModelSentence}"`);
    }
    improvedSentences.push(`강점 보강 팁: ${rubric.geoSeoulBonus}`);
  }

  const coachingTip = criticalFlags.length > 0
    ? `확인된 안전·법령 오류(${criticalFlags.map((f) => f.name).join(", ")})가 있습니다. 해당 원칙을 수정해 다시 말해 보세요.`
    : (pendingFlags.length > 0
        ? "자동 점검이 주의 표현을 찾았습니다. 부정문일 수 있으니 실제 오류인지 확인한 뒤에만 감점됩니다."
        : (score >= rubric.maxScore * 0.9
            ? "핵심 기준을 매우 잘 충족했습니다. 실제 타이머를 맞추어 자연스러운 목소리와 시선 처리로 한 번 더 말해 보세요."
            : "미체크 항목을 중심으로 제시문 근거와 구체적 교실 실행 장면을 1~2문장 보태어 다시 연습해 보세요."));

  return {
    mode: "self",
    practiceOnly: true,
    disclaimer: common.disclaimer,
    isCustomItemRubric: rubric.isCustomItemRubric,
    score,
    maxScore: rubric.maxScore,
    level,
    strengths,
    missingPoints,
    pendingFlags,
    criticalFlags,
    improvedSentences,
    modelAnswer: sub.modelAnswer,
    coachingTip
  };
}

/**
 * 한 회차(7개 소문항, 총 40점) 결과를 합산 요약합니다.
 */
export function gradeRoundSummary(subResults, rubricsData) {
  let totalScore = 0;
  let totalMax = 0;
  const allFlags = [];
  for (const r of subResults) {
    totalScore += Number(r.score || 0);
    totalMax += Number(r.maxScore || 0);
    if (Array.isArray(r.criticalFlags)) allFlags.push(...r.criticalFlags);
  }
  const level = allFlags.length > 0
    ? "보완"
    : computeLevel(totalScore, totalMax, rubricsData.common_rubric.levels);

  return {
    practiceOnly: true,
    disclaimer: rubricsData.common_rubric.disclaimer,
    totalScore: Math.round(totalScore * 2) / 2,
    totalMax,
    level,
    criticalFlagCount: allFlags.length,
    criticalFlags: allFlags
  };
}
