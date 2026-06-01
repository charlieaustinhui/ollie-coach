import { NextResponse } from "next/server";

type CameraSignals = {
  faceVisible?: string;
  cameraAttention?: string;
  centering?: string;
  expressionEngagement?: string;
  practicePresence?: string;
};

type ScoreBreakdown = {
  clarity: number;
  organization: number;
  specificity: number;
  authenticity: number;
  memorability: number;
  relevance: number;
  social_awareness: number;
  interview_readiness: number;
  camera_attention: number;
  centering: number;
  expression_engagement: number;
  practice_presence: number;
};

type ScorePreview = {
  answer_quality_score: number;
  camera_presentation_score: number;
  comprehensive_communication_score: number;
  score_breakdown: ScoreBreakdown;
};

type Feedback = ScorePreview & {
  percentile_ranking: string;
  score_explanation: string;
  category_evaluations: {
    category: string;
    score: number;
    best_evidence_quote: string;
    why_this_evidence_matters: string;
    how_it_affects_the_listener: string;
    score_justification: string;
  }[];
  specific_answer_evidence: {
    quoted_section: string;
    what_it_shows: string;
    why_it_matters: string;
  }[];
  forced_weaknesses: {
    weakness: string;
    evidence: string;
    why_it_matters: string;
  }[];
  best_sentence: {
    quoted_section: string;
    why_it_works: string;
  };
  worst_sentence: {
    quoted_section: string;
    why_it_hurts: string;
    how_to_improve: string;
  };
  camera_signal_analysis: {
    observed_signals: string;
    possible_listener_perception: string;
    presentation_strength: string;
    presentation_adjustment: string;
  };
  integrated_feedback: {
    strongest_combined_signal: string;
    biggest_combined_gap: string;
    how_another_person_might_interpret_this: string;
    one_high_impact_fix: string;
  };
  suggested_revision: string;
  improved_version: string;
  next_round_goal: string;
  practice_tip: string;
};

const clampScore = (score: number) => Math.max(1, Math.min(10, score));
const roundOne = (score: number) => Math.round(score * 10) / 10;

const average = (scores: number[]) => roundOne(scores.reduce((sum, score) => sum + score, 0) / scores.length);

const percentileForScore = (score: number) =>
  score >= 9 ? "Top 5%" : score >= 8 ? "Top 10%" : score >= 7 ? "Top 25%" : score >= 5 ? "Average" : "Below Average";

const answerQuotes = (answer: string) => {
  const trimmed = answer.trim();
  const sentences = trimmed
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  if (trimmed.split(/\s+/).filter(Boolean).length < 8) {
    return ["Response is too short to quote meaningfully."];
  }

  const first = sentences[0] ?? trimmed;
  const second = sentences.find((sentence) => sentence !== first) ?? trimmed.split(/\s+/).slice(-14).join(" ");
  return [first, second].map((quote) => quote.split(/\s+/).slice(0, 18).join(" "));
};

const answerSentences = (answer: string) => {
  const trimmed = answer.trim();
  const sentences = trimmed
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  return sentences.length ? sentences : trimmed ? [trimmed] : ["Response is too short to quote meaningfully."];
};

const findEvidence = (sentences: string[], patterns: RegExp[], fallbackIndex = 0, boostDistinctive = false) => {
  const scored = sentences
    .map((sentence) => {
      const patternScore = patterns.reduce((score, pattern) => score + (pattern.test(sentence) ? 1 : 0), 0);
      const distinctiveScore =
        boostDistinctive && /\b(top|ranked|national|competitors|award|founded|built|created)\b|\d+/i.test(sentence)
          ? 3
          : 0;
      return { sentence, score: patternScore + distinctiveScore };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  const match = scored[0]?.sentence;
  const fallback = sentences[Math.min(fallbackIndex, Math.max(0, sentences.length - 1))];
  return (match ?? fallback ?? "Response is too short to quote meaningfully.").split(/\s+/).slice(0, 24).join(" ");
};

const scoreCameraSignal = (value: string | undefined, strong: string, moderate: string) => {
  if (value === strong) return 8;
  if (value === moderate) return 6;
  if (!value) return 4;
  return 3;
};

const buildScorePreview = (answer: string, cameraSignals?: CameraSignals): ScorePreview => {
  const trimmed = answer.trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const isShort = words.length < 18;
  const hasExample = /\b(example|time|when|in my|I learned|I built|I helped|project|club|team|created)\b/i.test(
    trimmed,
  );
  const hasConnection = /\b(excited|interested|hope|want|goal|opportunity|contribute|learn|grow|matters)\b/i.test(
    trimmed,
  );
  const hasAuthenticMotivation = /\b(care|value|realized|learned|brother|family|motivated|matters|want|hope)\b/i.test(trimmed);
  const hasDistinctiveAchievement = /\b(top|ranked|national|competitors|award|founded|built|created)\b|\d+/i.test(trimmed);
  const harshTone = /\b(wrong|slow|stupid|obvious|just do everything|best way)\b/i.test(trimmed);
  const generic = /\b(good at|hard work|teamwork|leadership|passionate|help people|good place|nice|interesting)\b/i.test(
    trimmed,
  );
  const directlyAnswers = trimmed.length > 0 && !/\b(i do not know|idk|not sure)\b/i.test(trimmed);
  const concreteCount = Number(hasExample) + Number(/\b\d+|first|last|specific|robotics|debate|class|club|job\b/i.test(trimmed));

  const clarity = clampScore(isShort ? 3 : hasExample ? 7 : 5);
  const organization = clampScore(isShort ? 2 : hasExample && hasConnection ? 7 : 5);
  const specificity = clampScore(isShort ? 2 : concreteCount >= 2 ? 8 : hasExample ? 6 : 4);
  const authenticity = clampScore(isShort ? 4 : hasAuthenticMotivation ? 7 : generic && !hasExample ? 4 : hasConnection ? 6 : 5);
  const memorability = clampScore(isShort ? 2 : hasDistinctiveAchievement ? 8 : concreteCount >= 2 && hasConnection ? 7 : hasExample ? 5 : 3);
  const relevance = clampScore(!directlyAnswers ? 2 : hasConnection || hasExample ? 7 : 5);
  const social_awareness = clampScore(harshTone ? 2 : !directlyAnswers ? 3 : isShort ? 3 : hasConnection ? 7 : 5);
  const interview_readiness = clampScore(isShort ? 2 : hasExample && hasConnection && !harshTone ? 7 : 5);

  const camera_attention = scoreCameraSignal(cameraSignals?.cameraAttention, "Strong", "Moderate");
  const centering = cameraSignals?.centering === "Centered" ? 8 : cameraSignals?.centering ? 4 : 4;
  const expression_engagement = scoreCameraSignal(cameraSignals?.expressionEngagement, "Engaged", "Neutral");
  const practice_presence = scoreCameraSignal(cameraSignals?.practicePresence, "Strong", "Moderate");

  const score_breakdown: ScoreBreakdown = {
    clarity,
    organization,
    specificity,
    authenticity,
    memorability,
    relevance,
    social_awareness,
    interview_readiness,
    camera_attention,
    centering,
    expression_engagement,
    practice_presence,
  };
  const answer_quality_score = average([
    clarity,
    organization,
    specificity,
    authenticity,
    memorability,
    relevance,
    social_awareness,
    interview_readiness,
  ]);
  const camera_presentation_score = average([camera_attention, centering, expression_engagement, practice_presence]);
  const comprehensive_communication_score = roundOne(answer_quality_score * 0.7 + camera_presentation_score * 0.3);

  return {
    answer_quality_score,
    camera_presentation_score,
    comprehensive_communication_score,
    score_breakdown,
  };
};

const fallbackFeedback = (answer: string, cameraSignals?: CameraSignals, scorePreview?: ScorePreview): Feedback => {
  const scores = scorePreview ?? buildScorePreview(answer, cameraSignals);
  const quotes = answerQuotes(answer);
  const sentences = answerSentences(answer);
  const bestSentence = sentences.find((sentence) => sentence.split(/\s+/).length > 8) ?? sentences[0];
  const worstSentence =
    sentences.find((sentence) => /\b(i do not know|good at|hard work|wrong|just|stuff|things)\b/i.test(sentence)) ??
    sentences[sentences.length - 1] ??
    sentences[0];
  const hasCameraData = Boolean(cameraSignals?.faceVisible);
  const cameraSummary = hasCameraData
    ? `Face visible: ${cameraSignals?.faceVisible}. Camera attention: ${cameraSignals?.cameraAttention}. Centering: ${cameraSignals?.centering}. Expression engagement: ${cameraSignals?.expressionEngagement}. Practice presence: ${cameraSignals?.practicePresence}.`
    : "Camera coaching data was not available, so this feedback focuses mainly on the answer.";
  const answerStrong = scores.answer_quality_score >= 7;
  const cameraStrong = scores.camera_presentation_score >= 7;
  const shortAnswer = answer.trim().split(/\s+/).filter(Boolean).length < 18;
  const percentile = percentileForScore(scores.comprehensive_communication_score);
  const clarityEvidence = findEvidence(sentences, [/\b(because|means|overall|main|interested|curious|I am)\b/i], 0);
  const specificityEvidence = findEvidence(
    sentences,
    [/\b(robotics|debate|club|project|built|created|ranked|top|competitors|class|job|team)\b/i, /\b\d+\b/],
    1,
  );
  const authenticityEvidence = findEvidence(
    sentences,
    [/\b(I care|I learned|I realized|I value|I want|I hope|motivated|excited|matters|interested)\b/i],
    1,
  );
  const memorabilityEvidence = findEvidence(
    sentences,
    [/\b(top|ranked|national|robotics|Stanford|brother|created|built|unusual|specific|competitors)\b/i, /\b\d+\b/],
    1,
    true,
  );
  const relevanceEvidence = findEvidence(sentences, [/\b(opportunity|college|role|scholarship|project|question|because|interested)\b/i], 0);
  const categoryEvaluation = (
    category: keyof ScoreBreakdown,
    evidence: string,
    why: string,
    listenerEffect: string,
    justification: string,
  ) => ({
    category,
    score: scores.score_breakdown[category],
    best_evidence_quote: evidence,
    why_this_evidence_matters: why,
    how_it_affects_the_listener: listenerEffect,
    score_justification: justification,
  });

  return {
    ...scores,
    percentile_ranking: percentile,
    score_explanation: `As a strict evaluator, this ranks ${percentile}. The comprehensive score weights answer quality at 70% and camera/presentation cues at 30%. Answer quality is ${scores.answer_quality_score}/10, camera/presentation is ${scores.camera_presentation_score}/10, so the combined score is ${scores.comprehensive_communication_score}/10. Most generic or unsupported answers should stay below 8.`,
    category_evaluations: [
      categoryEvaluation(
        "clarity",
        clarityEvidence,
        "This is the clearest available statement of the answer's central message.",
        shortAnswer ? "The interviewer gets a thin first impression." : "The listener can follow the direction, but still needs proof.",
        "The score reflects whether this quote makes the main point understandable without requiring the interviewer to infer too much.",
      ),
      categoryEvaluation(
        "specificity",
        specificityEvidence,
        "Specificity depends on concrete examples, achievements, stories, or facts rather than broad traits.",
        shortAnswer ? "The claim is not supported enough to be memorable." : "Specific detail determines whether the answer feels earned.",
        "The score rises only when the evidence gives the interviewer something observable or verifiable.",
      ),
      categoryEvaluation(
        "authenticity",
        authenticityEvidence,
        "Authenticity is about personal values, motivations, reflection, and self-awareness.",
        "If the answer sounds reusable by many applicants, it loses credibility.",
        "The score reflects whether the evidence sounds like a real person with a specific motivation, not just a polished applicant.",
      ),
      categoryEvaluation(
        "memorability",
        memorabilityEvidence,
        "Memorability depends on distinctive stories, achievements, phrasing, or experiences the interviewer could recall later.",
        scores.score_breakdown.memorability < 6
          ? "The response may blend in with many other candidates."
          : "The response has at least one detail that could stick.",
        "The score rewards distinctive evidence and should not punish nationally significant or unusual accomplishments.",
      ),
      categoryEvaluation(
        "relevance",
        relevanceEvidence,
        "Relevance measures whether the answer directly responds to the prompt rather than drifting to a nearby topic.",
        "If relevance is unclear, even strong traits feel misdirected.",
        "The score reflects how directly this evidence answers the actual question.",
      ),
    ],
    specific_answer_evidence: quotes.slice(0, 2).map((quote, index) => ({
      quoted_section: quote,
      what_it_shows:
        quote === "Response is too short to quote meaningfully."
          ? "The answer is too brief to provide much wording-based evidence."
          : index === 0
            ? "This shows the main idea the listener will hear first."
            : "This gives a second detail that can support or weaken the listener's impression.",
      why_it_matters:
        quote === "Response is too short to quote meaningfully."
          ? "Limited answer length reduces feedback accuracy and makes interview readiness harder to judge."
          : "Specific wording matters because listeners form impressions from both content and phrasing.",
    })),
    forced_weaknesses: [
      {
        weakness: "The answer does not prove enough of its claims.",
        evidence: quotes[0],
        why_it_matters: "A strict interviewer needs evidence, not just positive traits.",
      },
      {
        weakness: "The response could be more memorable.",
        evidence: bestSentence,
        why_it_matters: "If the interviewer heard 20 answers today, this needs a sharper detail to survive comparison.",
      },
      {
        weakness: cameraStrong ? "Presentation cues are stronger than the content in places." : "Presentation cues may weaken the content.",
        evidence: cameraSummary,
        why_it_matters: "The final impression comes from both wording and delivery signals.",
      },
    ],
    best_sentence: {
      quoted_section: bestSentence,
      why_it_works:
        bestSentence === "Response is too short to quote meaningfully."
          ? "There is not enough content to identify a strong sentence."
          : "This is the most usable sentence because it gives the evaluator something concrete to assess.",
    },
    worst_sentence: {
      quoted_section: worstSentence,
      why_it_hurts:
        worstSentence === "Response is too short to quote meaningfully."
          ? "The answer is too short to create a persuasive impression."
          : "This is the weakest sentence because it either stays generic, lacks proof, or could distract from the intended signal.",
      how_to_improve: "Replace broad claims with a specific action, setting, and result.",
    },
    camera_signal_analysis: {
      observed_signals: cameraSummary,
      possible_listener_perception: hasCameraData
        ? cameraStrong
          ? "These presentation cues may help the listener perceive steadiness and readiness."
          : "These presentation cues may make the listener perceive less confidence than the answer may deserve."
        : "Camera coaching data was not available, so this feedback focuses mainly on the answer.",
      presentation_strength: cameraStrong
        ? "The presentation cues support the spoken answer."
        : "The presentation cues give a clear next practice target.",
      presentation_adjustment:
        cameraSignals?.cameraAttention === "Low"
          ? "Try looking toward the camera during the first and final sentence."
          : cameraSignals?.centering === "Off-center"
            ? "Move closer to the center of the frame before starting."
            : "Keep the setup steady and focus on one clear speaking cue at a time.",
    },
    integrated_feedback: {
      strongest_combined_signal:
        answerStrong && cameraStrong
          ? "Your answer content and presentation cues reinforce each other."
          : answerStrong
            ? "Your answer has useful content, especially in the quoted wording, and stronger presentation cues would help it land."
            : cameraStrong
              ? "Your presentation cues are steady, but the answer needs more specific evidence so the confidence feels earned."
              : "The response needs clearer structure and stronger presentation cues before it feels interview-ready.",
      biggest_combined_gap: shortAnswer
        ? "The answer is short, which limits how specific the feedback can be and weakens the content side of the score."
        : "The biggest opportunity is to connect a concrete example with a clear presentation cue.",
      how_another_person_might_interpret_this:
        answerStrong && !cameraStrong
          ? `A listener might appreciate the content in "${quotes[0]}", but weaker camera cues could make the delivery feel less confident than the words.`
          : !answerStrong && cameraStrong
            ? "A listener might see confidence in the presentation, but still wonder what specific evidence supports the answer."
            : answerStrong && cameraStrong
              ? "A listener might interpret the response as prepared, credible, and personable because the answer and presentation cues point in the same direction."
              : "A listener might need a clearer answer and stronger presentation cues before they feel sure what positive signal you want to send.",
      one_high_impact_fix: shortAnswer
        ? "Add one concrete example and say it while looking toward the camera for the opening sentence."
        : "Pair your strongest sentence with one steady presentation cue, such as centered framing or camera attention.",
    },
    suggested_revision:
      "I am interested in this opportunity because it connects to my strengths and gives me a chance to keep growing. One example is a project where I had to prepare carefully, communicate clearly, and learn from feedback. That experience makes me excited to contribute here.",
    improved_version:
      "I am interested in this opportunity because it connects to how I learn best: by preparing carefully, solving real problems, and communicating clearly with other people. In one recent project, I had to explain my team's idea, listen to feedback, and revise our approach so the final result was stronger. That experience showed me that I can contribute through both effort and collaboration, and I want to keep building those skills here.",
    next_round_goal: "Give one specific example and practice one presentation cue at the same time.",
    practice_tip: "Record one short answer, then review only one content cue and one presentation cue before trying again.",
  };
};

const feedbackSchema = {
  name: "ollie_coach_integrated_feedback",
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      answer_quality_score: { type: "number", minimum: 1, maximum: 10 },
      camera_presentation_score: { type: "number", minimum: 1, maximum: 10 },
      comprehensive_communication_score: { type: "number", minimum: 1, maximum: 10 },
      score_breakdown: {
        type: "object",
        additionalProperties: false,
        properties: {
          clarity: { type: "number", minimum: 1, maximum: 10 },
          organization: { type: "number", minimum: 1, maximum: 10 },
          specificity: { type: "number", minimum: 1, maximum: 10 },
          authenticity: { type: "number", minimum: 1, maximum: 10 },
          memorability: { type: "number", minimum: 1, maximum: 10 },
          relevance: { type: "number", minimum: 1, maximum: 10 },
          social_awareness: { type: "number", minimum: 1, maximum: 10 },
          interview_readiness: { type: "number", minimum: 1, maximum: 10 },
          camera_attention: { type: "number", minimum: 1, maximum: 10 },
          centering: { type: "number", minimum: 1, maximum: 10 },
          expression_engagement: { type: "number", minimum: 1, maximum: 10 },
          practice_presence: { type: "number", minimum: 1, maximum: 10 },
        },
        required: [
          "clarity",
          "organization",
          "specificity",
          "authenticity",
          "memorability",
          "relevance",
          "social_awareness",
          "interview_readiness",
          "camera_attention",
          "centering",
          "expression_engagement",
          "practice_presence",
        ],
      },
      percentile_ranking: { type: "string" },
      score_explanation: { type: "string" },
      category_evaluations: {
        type: "array",
        minItems: 5,
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            category: { type: "string" },
            score: { type: "number", minimum: 1, maximum: 10 },
            best_evidence_quote: { type: "string" },
            why_this_evidence_matters: { type: "string" },
            how_it_affects_the_listener: { type: "string" },
            score_justification: { type: "string" },
          },
          required: [
            "category",
            "score",
            "best_evidence_quote",
            "why_this_evidence_matters",
            "how_it_affects_the_listener",
            "score_justification",
          ],
        },
      },
      specific_answer_evidence: {
        type: "array",
        minItems: 1,
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            quoted_section: { type: "string" },
            what_it_shows: { type: "string" },
            why_it_matters: { type: "string" },
          },
          required: ["quoted_section", "what_it_shows", "why_it_matters"],
        },
      },
      forced_weaknesses: {
        type: "array",
        minItems: 3,
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            weakness: { type: "string" },
            evidence: { type: "string" },
            why_it_matters: { type: "string" },
          },
          required: ["weakness", "evidence", "why_it_matters"],
        },
      },
      best_sentence: {
        type: "object",
        additionalProperties: false,
        properties: {
          quoted_section: { type: "string" },
          why_it_works: { type: "string" },
        },
        required: ["quoted_section", "why_it_works"],
      },
      worst_sentence: {
        type: "object",
        additionalProperties: false,
        properties: {
          quoted_section: { type: "string" },
          why_it_hurts: { type: "string" },
          how_to_improve: { type: "string" },
        },
        required: ["quoted_section", "why_it_hurts", "how_to_improve"],
      },
      camera_signal_analysis: {
        type: "object",
        additionalProperties: false,
        properties: {
          observed_signals: { type: "string" },
          possible_listener_perception: { type: "string" },
          presentation_strength: { type: "string" },
          presentation_adjustment: { type: "string" },
        },
        required: [
          "observed_signals",
          "possible_listener_perception",
          "presentation_strength",
          "presentation_adjustment",
        ],
      },
      integrated_feedback: {
        type: "object",
        additionalProperties: false,
        properties: {
          strongest_combined_signal: { type: "string" },
          biggest_combined_gap: { type: "string" },
          how_another_person_might_interpret_this: { type: "string" },
          one_high_impact_fix: { type: "string" },
        },
        required: [
          "strongest_combined_signal",
          "biggest_combined_gap",
          "how_another_person_might_interpret_this",
          "one_high_impact_fix",
        ],
      },
      suggested_revision: { type: "string" },
      improved_version: { type: "string" },
      next_round_goal: { type: "string" },
      practice_tip: { type: "string" },
    },
    required: [
      "answer_quality_score",
      "camera_presentation_score",
      "comprehensive_communication_score",
      "score_breakdown",
      "percentile_ranking",
      "score_explanation",
      "category_evaluations",
      "specific_answer_evidence",
      "forced_weaknesses",
      "best_sentence",
      "worst_sentence",
      "camera_signal_analysis",
      "integrated_feedback",
      "suggested_revision",
      "improved_version",
      "next_round_goal",
      "practice_tip",
    ],
  },
  strict: true,
};

export async function POST(request: Request) {
  const { scenario, question, answer, cameraSignals, scorePreview } = await request.json();

  if (!answer || typeof answer !== "string") {
    return NextResponse.json({ error: "Please write an answer first." }, { status: 400 });
  }

  const computedScorePreview = buildScorePreview(answer, cameraSignals);
  const finalScorePreview = scorePreview?.score_breakdown ? (scorePreview as ScorePreview) : computedScorePreview;

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(fallbackFeedback(answer, cameraSignals, finalScorePreview));
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
        input: [
          {
            role: "system",
            content:
              "You are Ollie Coach acting like a strict national-level interview coach, admissions interviewer, hiring manager, scholarship reviewer, and speech judge. Be rigorous, evidence-based, and discriminating. High scores must be earned. Most answers should not receive 8+. Quote exact wording only from the student's answer. Do not use empty praise. If camera data is missing, say exactly: Camera coaching data was not available, so this feedback focuses mainly on the answer. Do not claim medical, psychological, or emotional certainty.",
          },
          {
            role: "user",
            content: `Scenario: ${scenario}
Question: ${question}
Student answer: ${answer}
Camera coaching signals: ${JSON.stringify(cameraSignals ?? {})}
Answer category scores and comprehensive score preview: ${JSON.stringify(finalScorePreview)}

Use the provided score preview. The comprehensive score is answer quality weighted 70% plus camera/presentation weighted 30%.

Before scoring, internally ask: "If I reviewed 100 responses to this same question, where would this answer rank?" Return percentile_ranking as Top 5%, Top 10%, Top 25%, Average, or Below Average.

Use this strict score distribution:
1-3 = poor.
4-5 = below average.
6-7 = average.
8-9 = strong.
10 = exceptional.
Only memorable, specific, natural, highly relevant answers should reach 8+. Generic, vague, repetitive, unsupported, or overly broad answers must score lower.

Require at least 2 specific answer references when the response is long enough. Do not invent quotes. Do not use generic praise unless it is tied to a quote. Do not repeat the same feedback across sections. Each section must add a new insight. If the response is short, state that limited answer length reduces feedback accuracy.

Every category evaluation must include evidence, reason, and impact. Include memorability and relevance/question-fit in the evaluation. Identify at least 3 weaknesses even for strong answers. Identify the best sentence and worst sentence. Generate an improved_version that keeps the user's core ideas but improves specificity, structure, clarity, and authenticity.

Evidence selection rules:
- For every category, search the entire answer before choosing evidence.
- Do not automatically use the first sentence.
- Prefer the quote most relevant to that category.
- For clarity, use the sentence that best communicates the central message.
- For specificity, use concrete examples, achievements, stories, or facts.
- For authenticity, use personal values, motivations, reflections, or experiences.
- For memorability, use unique achievements, unusual experiences, distinctive stories, specific accomplishments, or memorable phrasing.
- For relevance, use the section that most directly answers the prompt.
- Do not reuse the same quote across categories unless there is no better evidence. If you reuse a quote, explain why it is uniquely relevant to both categories.

Deep reasoning requirement:
For each category, identify the category purpose, choose the strongest evidence from the full answer, explain why that evidence affects the score, explain how it affects the listener, then justify the score. The explanation must reference actual content, not generic interview advice.

Memorability should not be low if the answer contains nationally significant achievements or highly distinctive experiences. Authenticity should evaluate values, motivations, reflection, and self-awareness; do not confuse authenticity with specificity.

Connect answer and presentation. For example, if content is strong but camera attention is low, explain that the listener may perceive less confidence than the answer deserves. If presentation is strong but answer is vague, explain that confidence needs specific evidence to feel earned.

Final verification: only return scores you would genuinely defend as an admissions officer, hiring manager, or speech judge.

Return concise JSON for a live hackathon demo.`,
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: feedbackSchema.name,
            schema: feedbackSchema.schema,
            strict: feedbackSchema.strict,
          },
        },
      }),
    });

    if (!response.ok) {
      return NextResponse.json(fallbackFeedback(answer, cameraSignals, finalScorePreview));
    }

    const data = await response.json();
    const raw = data.output_text ?? data.output?.[0]?.content?.[0]?.text;
    const parsed = JSON.parse(raw);
    return NextResponse.json({
      ...parsed,
      ...finalScorePreview,
      percentile_ranking: percentileForScore(finalScorePreview.comprehensive_communication_score),
      score_explanation: `Strict evaluator score: answer quality is ${finalScorePreview.answer_quality_score}/10, camera/presentation is ${finalScorePreview.camera_presentation_score}/10, and the 70/30 comprehensive communication score is ${finalScorePreview.comprehensive_communication_score}/10. High scores require concrete evidence, question-fit, memorability, and steady presentation cues.`,
    });
  } catch {
    return NextResponse.json(fallbackFeedback(answer, cameraSignals, finalScorePreview));
  }
}
