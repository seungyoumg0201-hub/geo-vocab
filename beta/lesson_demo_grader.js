/**
 * 서울 중등 지리 임용 2차 지도안·수업실연 연습용 채점 도구
 * - 연습용 자가 채점이며 교육청 공식 채점 기준이 아닙니다.
 * - API 키를 코드나 클라이언트에 절대 포함하지 않습니다.
 * - 창의적 활동명과 서울 교육 시책 활용은 감점하지 않고 강점으로만 인정합니다.
 */

export const SEOUL_POLICY_SIGNALS = [
  "센스쿨", "SEN스쿨", "SEN 스쿨", "디벗", "패들렛", "협력적 문제 해결",
  "생태전환교육", "생태전환", "서울시교육청", "서울교육", "학생맞춤통합지원"
];

export function computeLevel(score, maxScore, levels) {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  for (const lv of levels || []) {
    if (ratio >= lv.minRatio) return lv.id;
  }
  return "보완";
}

export function getCheckItems(rubricsData) {
  const common = rubricsData && rubricsData.common_rubric;
  if (!common) return [];
  if (Array.isArray(common.checkItems) && common.checkItems.length) return common.checkItems;
  const items = [];
  (common.categories || []).forEach((cat) => {
    (cat.checkItems || []).forEach((it) => items.push(it));
  });
  return items;
}

export function detectMustCreditStrengths(userText, rubricsData) {
  const text = String(userText || "");
  const strengths = [];
  const policies = SEOUL_POLICY_SIGNALS.filter((k) => text.includes(k));
  const creative = /[‘'「『][^‘'」』]{2,24}[’'」』]/.test(text);
  if (creative) {
    strengths.push("학생 눈높이에 맞춘 창의적 활동명을 사용했습니다. 연습 기준상 감점하지 않고 강점으로 봅니다.");
  }
  if (policies.length) {
    strengths.push(`서울 교육 시책·플랫폼(${policies.slice(0, 3).join(", ")})을 활용했습니다. 연습 기준상 감점하지 않고 강점으로 봅니다.`);
  }
  const listed = (rubricsData && rubricsData.common_rubric && rubricsData.common_rubric.must_credit_strengths) || [];
  return { strengths, mustCredit: listed, deducted: false };
}

export function categoryScores(checkedItemIds, rubricsData) {
  const checked = new Set(checkedItemIds || []);
  const cats = (rubricsData && rubricsData.common_rubric && rubricsData.common_rubric.categories) || [];
  const out = {};
  cats.forEach((cat) => {
    const items = cat.checkItems || [];
    let score = 0;
    items.forEach((it) => {
      if (checked.has(it.id)) score += Number(it.weight || 0);
    });
    out[cat.id] = { score, max: Number(cat.weight || 0), name: cat.name };
  });
  return out;
}

/**
 * 오프라인 자가 채점.
 * - checkedItemIds: 수험생이 충족했다고 고른 기준 id
 * - confirmedFlagIds: 수험생이 실제 보완 신호라고 확인한 항목
 * 창의적 활동명·서울 시책은 점수에서 빼지 않습니다.
 */
export function gradeSelf({ mock, kind = "lp", userText = "", checkedItemIds = [], confirmedFlagIds = [], rubricsData }) {
  const common = (rubricsData && rubricsData.common_rubric) || {};
  const items = getCheckItems(rubricsData);
  const checked = new Set(checkedItemIds || []);
  let score = 0;
  const strengths = [];
  const missingPoints = [];

  items.forEach((item) => {
    if (checked.has(item.id)) {
      score += Number(item.weight || 0);
      strengths.push(`[충족] ${item.label}`);
    } else {
      missingPoints.push(`[보완] ${item.label}`);
    }
  });

  const credit = detectMustCreditStrengths(userText, rubricsData);
  credit.strengths.forEach((s) => strengths.push(s));

  const flags = (common.deduction_red_flags || []).map((label, i) => ({ id: "rf_" + (i + 1), label }));
  const confirmed = new Set(confirmedFlagIds || []);
  const criticalFlags = flags.filter((f) => confirmed.has(f.id));
  const maxScore = Number(common.total_score || 100);
  if (criticalFlags.length) {
    score = Math.min(score, Math.floor(maxScore * 0.6));
  }
  score = Math.max(0, Math.min(maxScore, score));

  const level = criticalFlags.length ? "보완" : computeLevel(score, maxScore, common.levels);
  const cats = categoryScores(checkedItemIds, rubricsData);
  const coachingTip = criticalFlags.length
    ? "확인한 보완 신호가 있습니다. 오개념·활동 완결·조건 반영을 먼저 고친 뒤 다시 채점해 보세요."
    : (score >= maxScore * 0.85
      ? "연습 기준으로 핵심 흐름이 잘 잡혀 있습니다. 실제 시간 안에 손으로 쓸 분량인지 한 번 더 확인해 보세요."
      : "수업 맥락과 단계 연결을 먼저 보고, 이어서 발문·판서·자료 및 유의점을 보강해 보세요.");

  return {
    mode: "self",
    practiceOnly: true,
    kind,
    mockNo: mock && mock.no,
    disclaimer: common.disclaimer || "이 채점 기준은 연습용이며 공식 채점 기준이 아닙니다.",
    score,
    maxScore,
    level,
    categoryScores: cats,
    strengths,
    missingPoints,
    criticalFlags,
    mustCredit: credit.mustCredit,
    coachingTip
  };
}

export function fingerprintPayload(parts) {
  return JSON.stringify(parts || {});
}
