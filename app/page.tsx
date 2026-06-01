"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

type Feedback = {
  answer_quality_score: number;
  camera_presentation_score: number;
  comprehensive_communication_score: number;
  score_breakdown: {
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
  specific_answer_evidence: { quoted_section: string; what_it_shows: string; why_it_matters: string }[];
  forced_weaknesses: { weakness: string; evidence: string; why_it_matters: string }[];
  best_sentence: { quoted_section: string; why_it_works: string };
  worst_sentence: { quoted_section: string; why_it_hurts: string; how_to_improve: string };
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

type CameraSignals = {
  faceVisible: "Yes" | "No";
  cameraAttention: "Strong" | "Moderate" | "Low";
  centering: "Centered" | "Off-center";
  expressionEngagement: "Engaged" | "Neutral" | "Low" | "Unclear";
  practicePresence: "Strong" | "Moderate" | "Needs adjustment";
};

type DemoCameraMode = "auto" | "strong" | "lowAttention" | "offCenter" | "lowExpressiveness";

type DetectedFace = {
  boundingBox: DOMRectReadOnly;
};

type FaceLandmark = {
  x: number;
  y: number;
  z?: number;
};

type FaceBlendshape = {
  categoryName: string;
  score: number;
};

type FaceLandmarkerResult = {
  faceLandmarks?: FaceLandmark[][];
  faceBlendshapes?: { categories: FaceBlendshape[] }[];
};

type FaceLandmarkerInstance = {
  detectForVideo: (video: HTMLVideoElement, timestampMs: number) => FaceLandmarkerResult;
  close?: () => void;
};

type NativeFaceDetector = {
  detect: (image: HTMLVideoElement) => Promise<DetectedFace[]>;
};

type FaceDetectorConstructor = new (options?: {
  fastMode?: boolean;
  maxDetectedFaces?: number;
}) => NativeFaceDetector;

type SpeechRecognitionStatus = "Not recording" | "Listening..." | "Processing speech...";

type SpeechRecognitionAlternative = {
  transcript: string;
};

type SpeechRecognitionResult = {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
};

type SpeechRecognitionResultList = {
  length: number;
  [index: number]: SpeechRecognitionResult;
};

type SpeechRecognitionEvent = {
  resultIndex: number;
  results: SpeechRecognitionResultList;
};

type SpeechRecognitionErrorEvent = {
  error: string;
};

type SpeechRecognitionInstance = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    FaceDetector?: FaceDetectorConstructor;
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const scenarios = [
  {
    name: "College Interview",
    questions: [
      "Tell me about yourself.",
      "Why are you interested in this college?",
      "Describe a time you overcame a challenge.",
    ],
  },
  {
    name: "Job Interview",
    questions: [
      "What makes you a good fit for this role?",
      "Tell me about a time you worked on a team.",
      "What is one strength you would bring to this job?",
    ],
  },
  {
    name: "Scholarship Interview",
    questions: [
      "Why do you deserve this scholarship?",
      "How would this scholarship help you reach your goals?",
      "What community impact do you hope to make?",
    ],
  },
  {
    name: "Group Project Discussion",
    questions: [
      "How would you respond if your group is not dividing work fairly?",
      "How would you share an idea when the group is moving quickly?",
      "What would you say if you disagree with a teammate's plan?",
    ],
  },
  {
    name: "Meeting New People",
    questions: [
      "What could you say to start a conversation with someone new?",
      "How would you respond if someone asks what you like to do?",
      "What is a friendly way to join an existing conversation?",
    ],
  },
  {
    name: "Classroom Participation",
    questions: [
      "How would you ask a question when you are confused?",
      "What would you say if you want to add to a class discussion?",
      "How could you respond when a teacher asks for your opinion?",
    ],
  },
];

const demoAnswers = [
  {
    label: "Demo 1",
    title: "Weak interview answer",
    value: "I do not know. I am good at school and I work hard. I just want to get in because this seems like a good place.",
  },
  {
    label: "Demo 2",
    title: "Strong interview answer",
    value:
      "I am a curious student who likes solving problems and helping classmates understand difficult topics. In my robotics club, I learned that I enjoy both building things and explaining ideas clearly to a team. I am excited about this opportunity because I want to keep growing in a place where collaboration and learning matter.",
  },
  {
    label: "Demo 3",
    title: "Awkward group project response",
    value:
      "You are doing this wrong and I already know the best way to finish it. I can just do everything myself if people are going to keep slowing it down.",
  },
];

const defaultCameraSignals: CameraSignals = {
  faceVisible: "No",
  cameraAttention: "Low",
  centering: "Off-center",
  expressionEngagement: "Unclear",
  practicePresence: "Needs adjustment",
};

const demoCameraSignals: Record<Exclude<DemoCameraMode, "auto">, CameraSignals> = {
  strong: {
    faceVisible: "Yes",
    cameraAttention: "Strong",
    centering: "Centered",
    expressionEngagement: "Engaged",
    practicePresence: "Strong",
  },
  lowAttention: {
    faceVisible: "Yes",
    cameraAttention: "Low",
    centering: "Centered",
    expressionEngagement: "Neutral",
    practicePresence: "Moderate",
  },
  offCenter: {
    faceVisible: "Yes",
    cameraAttention: "Moderate",
    centering: "Off-center",
    expressionEngagement: "Neutral",
    practicePresence: "Moderate",
  },
  lowExpressiveness: {
    faceVisible: "Yes",
    cameraAttention: "Moderate",
    centering: "Centered",
    expressionEngagement: "Low",
    practicePresence: "Needs adjustment",
  },
};

const demoCameraOptions: { value: DemoCameraMode; label: string }[] = [
  { value: "auto", label: "Auto camera signals" },
  { value: "strong", label: "Strong presence" },
  { value: "lowAttention", label: "Low camera attention" },
  { value: "offCenter", label: "Off-center" },
  { value: "lowExpressiveness", label: "Low expressiveness" },
];

const emptyFeedback: Feedback | null = null;

type ScorePreview = Pick<
  Feedback,
  "answer_quality_score" | "camera_presentation_score" | "comprehensive_communication_score" | "score_breakdown"
>;

const categoryLabels: Record<keyof Feedback["score_breakdown"], string> = {
  clarity: "Clarity",
  organization: "Organization",
  specificity: "Specificity",
  authenticity: "Authenticity",
  memorability: "Memorability",
  relevance: "Question Fit",
  social_awareness: "Social Awareness",
  interview_readiness: "Interview Readiness",
  camera_attention: "Camera Attention",
  centering: "Centering",
  expression_engagement: "Expression Engagement",
  practice_presence: "Practice Presence",
};

function getSignalsFromFace(face: DetectedFace, video: HTMLVideoElement): CameraSignals {
  const videoWidth = video.videoWidth || 1;
  const videoHeight = video.videoHeight || 1;
  const box = face.boundingBox;
  const faceCenterX = box.x + box.width / 2;
  const faceCenterY = box.y + box.height / 2;
  const horizontalOffset = Math.abs(faceCenterX - videoWidth / 2) / videoWidth;
  const verticalOffset = Math.abs(faceCenterY - videoHeight / 2) / videoHeight;
  const faceSize = box.width / videoWidth;
  const centered = horizontalOffset < 0.18 && verticalOffset < 0.24;
  const cameraAttention = centered && faceSize > 0.18 ? "Strong" : centered ? "Moderate" : "Low";
  const practicePresence = centered && cameraAttention === "Strong" ? "Strong" : centered ? "Moderate" : "Needs adjustment";

  return {
    faceVisible: "Yes",
    cameraAttention,
    centering: centered ? "Centered" : "Off-center",
    expressionEngagement: "Neutral",
    practicePresence,
  };
}

function getSignalsFromLandmarks(result: FaceLandmarkerResult): CameraSignals {
  const landmarks = result.faceLandmarks?.[0];

  if (!landmarks?.length) {
    return defaultCameraSignals;
  }

  const minX = Math.min(...landmarks.map((point) => point.x));
  const maxX = Math.max(...landmarks.map((point) => point.x));
  const minY = Math.min(...landmarks.map((point) => point.y));
  const maxY = Math.max(...landmarks.map((point) => point.y));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const faceWidth = maxX - minX;
  const horizontalOffset = Math.abs(centerX - 0.5);
  const verticalOffset = Math.abs(centerY - 0.5);
  const centered = horizontalOffset < 0.16 && verticalOffset < 0.22;

  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const nose = landmarks[1];
  const eyeCenterX = leftEye && rightEye ? (leftEye.x + rightEye.x) / 2 : centerX;
  const noseOffset = faceWidth > 0 ? Math.abs((nose?.x ?? centerX) - eyeCenterX) / faceWidth : 0.5;
  const cameraAttention = centered && noseOffset < 0.06 ? "Strong" : centered && noseOffset < 0.12 ? "Moderate" : "Low";

  const categories = result.faceBlendshapes?.[0]?.categories ?? [];
  const smileScore =
    (categories.find((item) => item.categoryName === "mouthSmileLeft")?.score ?? 0) +
    (categories.find((item) => item.categoryName === "mouthSmileRight")?.score ?? 0);
  const mouthPress =
    (categories.find((item) => item.categoryName === "mouthPressLeft")?.score ?? 0) +
    (categories.find((item) => item.categoryName === "mouthPressRight")?.score ?? 0);
  const expressionEngagement =
    smileScore > 0.45 ? "Engaged" : mouthPress > 0.65 ? "Low" : categories.length ? "Neutral" : "Unclear";
  const practicePresence =
    centered && cameraAttention === "Strong" && expressionEngagement !== "Low"
      ? "Strong"
      : centered && cameraAttention !== "Low"
        ? "Moderate"
        : "Needs adjustment";

  return {
    faceVisible: "Yes",
    cameraAttention,
    centering: centered ? "Centered" : "Off-center",
    expressionEngagement,
    practicePresence,
  };
}

async function createMediaPipeLandmarker() {
  const fileset = await FilesetResolver.forVisionTasks("/mediapipe/wasm");

  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: "/face_landmarker.task",
      delegate: "CPU",
    },
    outputFaceBlendshapes: true,
    runningMode: "VIDEO",
    numFaces: 1,
  });
}

function getFeedbackSpeechText(feedback: Feedback) {
  const scores = Object.entries(feedback.score_breakdown)
    .map(([key, value]) => `${categoryLabels[key as keyof Feedback["score_breakdown"]]}: ${value} out of 10`)
    .join(". ");

  return `Comprehensive communication score: ${feedback.comprehensive_communication_score} out of 10. Answer quality score: ${feedback.answer_quality_score} out of 10. Camera presentation score: ${feedback.camera_presentation_score} out of 10. ${scores}. How another person might interpret this: ${feedback.integrated_feedback.how_another_person_might_interpret_this}. Suggested revision: ${feedback.suggested_revision}. Practice tip: ${feedback.practice_tip}. Next round goal: ${feedback.next_round_goal}.`;
}

function clampScore(score: number) {
  return Math.max(1, Math.min(10, score));
}

function average(scores: number[]) {
  return Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10;
}

function scoreCameraSignal(value: string, strong: string, moderate: string) {
  if (value === strong) return 8;
  if (value === moderate) return 6;
  return 3;
}

function buildScorePreview(answer: string, cameraSignals: CameraSignals): ScorePreview {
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
  const score_breakdown: Feedback["score_breakdown"] = {
    clarity: clampScore(isShort ? 3 : hasExample ? 7 : 5),
    organization: clampScore(isShort ? 2 : hasExample && hasConnection ? 7 : 5),
    specificity: clampScore(isShort ? 2 : concreteCount >= 2 ? 8 : hasExample ? 6 : 4),
    authenticity: clampScore(isShort ? 4 : hasAuthenticMotivation ? 7 : generic && !hasExample ? 4 : hasConnection ? 6 : 5),
    memorability: clampScore(isShort ? 2 : hasDistinctiveAchievement ? 8 : concreteCount >= 2 && hasConnection ? 7 : hasExample ? 5 : 3),
    relevance: clampScore(!directlyAnswers ? 2 : hasConnection || hasExample ? 7 : 5),
    social_awareness: clampScore(harshTone ? 2 : !directlyAnswers ? 3 : isShort ? 3 : hasConnection ? 7 : 5),
    interview_readiness: clampScore(isShort ? 2 : hasExample && hasConnection && !harshTone ? 7 : 5),
    camera_attention: scoreCameraSignal(cameraSignals.cameraAttention, "Strong", "Moderate"),
    centering: cameraSignals.centering === "Centered" ? 8 : 4,
    expression_engagement: scoreCameraSignal(cameraSignals.expressionEngagement, "Engaged", "Neutral"),
    practice_presence: scoreCameraSignal(cameraSignals.practicePresence, "Strong", "Moderate"),
  };
  const answer_quality_score = average([
    score_breakdown.clarity,
    score_breakdown.organization,
    score_breakdown.specificity,
    score_breakdown.authenticity,
    score_breakdown.memorability,
    score_breakdown.relevance,
    score_breakdown.social_awareness,
    score_breakdown.interview_readiness,
  ]);
  const camera_presentation_score = average([
    score_breakdown.camera_attention,
    score_breakdown.centering,
    score_breakdown.expression_engagement,
    score_breakdown.practice_presence,
  ]);

  return {
    answer_quality_score,
    camera_presentation_score,
    comprehensive_communication_score: Math.round((answer_quality_score * 0.7 + camera_presentation_score * 0.3) * 10) / 10,
    score_breakdown,
  };
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-950">{Math.round(value)}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-200">
        <div
          className="h-2 rounded-full bg-teal-500 transition-all duration-500"
          style={{ width: `${Math.max(0, Math.min(100, value * 10))}%` }}
        />
      </div>
    </div>
  );
}

function SignalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 last:border-b-0">
      <span className="text-sm text-slate-600">{label}</span>
      <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-900">{value}</span>
    </div>
  );
}

function EvidenceQuote({ quote }: { quote: string }) {
  return (
    <blockquote className="rounded-lg border-l-4 border-teal-500 bg-teal-50 px-4 py-3 text-sm font-medium leading-6 text-slate-800">
      "{quote}"
    </blockquote>
  );
}

export default function Home() {
  const [scenario, setScenario] = useState(scenarios[0].name);
  const selectedScenario = useMemo(
    () => scenarios.find((item) => item.name === scenario) ?? scenarios[0],
    [scenario],
  );
  const [question, setQuestion] = useState(selectedScenario.questions[0]);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(emptyFeedback);
  const [loading, setLoading] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraSignals, setCameraSignals] = useState<CameraSignals>(defaultCameraSignals);
  const [demoCameraMode, setDemoCameraMode] = useState<DemoCameraMode>("auto");
  const [cameraSignalSource, setCameraSignalSource] = useState("Auto cues start after camera access.");
  const [speechMessage, setSpeechMessage] = useState("");
  const [recognitionStatus, setRecognitionStatus] = useState<SpeechRecognitionStatus>("Not recording");
  const [recognitionMessage, setRecognitionMessage] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const visibleCameraSignals = demoCameraMode === "auto" ? cameraSignals : demoCameraSignals[demoCameraMode];

  useEffect(() => {
    setQuestion(selectedScenario.questions[0]);
    setFeedback(null);
  }, [selectedScenario]);

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
      recognitionRef.current?.abort();
    };
  }, []);

  const speakText = (text: string) => {
    if (!("speechSynthesis" in window)) {
      setSpeechMessage("Text-to-speech is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.92;
    utterance.pitch = 1;
    utterance.onend = () => setSpeechMessage("");
    utterance.onerror = () => setSpeechMessage("Text-to-speech could not play in this browser.");
    setSpeechMessage("Reading aloud...");
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (!("speechSynthesis" in window)) {
      setSpeechMessage("Text-to-speech is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();
    setSpeechMessage("");
  };

  const startRecordingAnswer = () => {
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;

    if (!Recognition) {
      setRecognitionMessage("Speech recognition is not supported in this browser. Please type your answer instead.");
      setRecognitionStatus("Not recording");
      return;
    }

    recognitionRef.current?.abort();
    setRecognitionMessage("");
    setRecognitionStatus("Listening...");

    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    const startingAnswer = answer.trim();
    let finalTranscript = "";

    recognition.onstart = () => {
      setRecognitionStatus("Listening...");
    };

    recognition.onresult = (event) => {
      setRecognitionStatus("Processing speech...");
      let interimTranscript = "";

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const transcript = event.results[index][0]?.transcript ?? "";

        if (event.results[index].isFinal) {
          finalTranscript += `${transcript} `;
        } else {
          interimTranscript += transcript;
        }
      }

      const transcript = `${finalTranscript}${interimTranscript}`.trim();
      if (transcript) {
        setAnswer(startingAnswer ? `${startingAnswer} ${transcript}` : transcript);
        setFeedback(null);
      }

      setRecognitionStatus("Listening...");
    };

    recognition.onerror = () => {
      setRecognitionMessage("Speech recognition is not supported in this browser. Please type your answer instead.");
      setRecognitionStatus("Not recording");
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setRecognitionStatus("Not recording");
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const stopRecordingAnswer = () => {
    if (!recognitionRef.current) {
      setRecognitionStatus("Not recording");
      return;
    }

    setRecognitionStatus("Processing speech...");
    recognitionRef.current.stop();
  };

  useEffect(() => {
    if (!cameraOn) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setCameraSignals(defaultCameraSignals);
      setCameraSignalSource("Auto cues start after camera access.");
      return;
    }

    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | undefined;
    let landmarker: FaceLandmarkerInstance | undefined;

    async function startCamera() {
      try {
        setCameraError("");
        setCameraSignalSource("Starting automatic practice cues...");
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        try {
          landmarker = await createMediaPipeLandmarker();
          setCameraSignalSource("Auto cues are using browser-based face landmarks.");
          intervalId = setInterval(() => {
            const video = videoRef.current;
            if (!video || video.readyState < 2 || !landmarker) return;
            const result = landmarker.detectForVideo(video, performance.now());
            setCameraSignals(getSignalsFromLandmarks(result));
          }, 700);
          return;
        } catch {
          setCameraSignalSource("Face landmarks could not load. Trying basic face-box cues.");
        }

        const FaceDetector = window.FaceDetector;
        if (!FaceDetector) {
          setCameraError("Automatic cues are limited in this browser. Demo mode is available for a reliable presentation.");
          setCameraSignalSource("Auto cues unavailable here. Demo mode is active for presentations.");
          return;
        }

        const detector = new FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
        setCameraSignalSource("Auto cues are using basic browser face-box detection.");
        intervalId = setInterval(async () => {
          const video = videoRef.current;
          if (!video || video.readyState < 2) return;

          try {
            const faces = await detector.detect(video);
            if (faces[0]) {
              setCameraSignals(getSignalsFromFace(faces[0], video));
            } else {
              setCameraSignals(defaultCameraSignals);
            }
          } catch {
            setCameraSignals(defaultCameraSignals);
          }
        }, 1200);
      } catch {
        setCameraError("Camera permission was blocked or no camera was found.");
        setCameraOn(false);
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
      landmarker?.close?.();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraOn]);

  const generateQuestion = () => {
    const currentIndex = selectedScenario.questions.indexOf(question);
    const nextIndex = (currentIndex + 1) % selectedScenario.questions.length;
    setQuestion(selectedScenario.questions[nextIndex]);
    setFeedback(null);
  };

  const getFeedback = async () => {
    if (!answer.trim()) return;
    setLoading(true);
    setFeedback(null);

    try {
      const scorePreview = buildScorePreview(answer, visibleCameraSignals);
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario, question, answer, cameraSignals: visibleCameraSignals, scorePreview }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Feedback failed");
      setFeedback(data);
    } catch {
      const scorePreview = buildScorePreview(answer, visibleCameraSignals);
      setFeedback({
        ...scorePreview,
        percentile_ranking: scorePreview.comprehensive_communication_score >= 7 ? "Top 25%" : scorePreview.comprehensive_communication_score >= 5 ? "Average" : "Below Average",
        score_explanation:
          "The comprehensive score combines answer quality at 70% and camera/presentation cues at 30%. High scores require specific evidence, relevance, memorability, and steady presentation cues.",
        category_evaluations: [
          {
            category: "Clarity",
            score: scorePreview.score_breakdown.clarity,
            best_evidence_quote: answer.trim().split(/\s+/).length < 8 ? "Response is too short to quote meaningfully." : answer.trim(),
            why_this_evidence_matters: "A strict evaluator needs the central point to be immediately clear.",
            how_it_affects_the_listener: "If the point is broad or vague, the listener has less to remember.",
            score_justification: "The score reflects whether the answer's central message is clear without extra inference.",
          },
          {
            category: "Memorability",
            score: scorePreview.score_breakdown.memorability,
            best_evidence_quote: answer.trim().split(/\s+/).length < 8 ? "Response is too short to quote meaningfully." : answer.trim(),
            why_this_evidence_matters: "The answer needs a detail that would stand out after many interviews.",
            how_it_affects_the_listener: "Generic answers are easy to forget even when they sound positive.",
            score_justification: "The score reflects whether the answer contains a distinctive detail or accomplishment.",
          },
          {
            category: "Specificity",
            score: scorePreview.score_breakdown.specificity,
            best_evidence_quote: answer.trim().split(/\s+/).length < 8 ? "Response is too short to quote meaningfully." : answer.trim(),
            why_this_evidence_matters: "Claims need concrete evidence.",
            how_it_affects_the_listener: "Unsupported strengths feel less credible.",
            score_justification: "The score reflects how much observable detail supports the user's claims.",
          },
        ],
        specific_answer_evidence: [
          {
            quoted_section: answer.trim().split(/\s+/).length < 8 ? "Response is too short to quote meaningfully." : answer.trim(),
            what_it_shows: "This is the wording available for coaching.",
            why_it_matters: "The listener forms an impression from specific phrasing, not only the general idea.",
          },
        ],
        forced_weaknesses: [
          {
            weakness: "The answer needs more concrete proof.",
            evidence: answer.trim().split(/\s+/).length < 8 ? "Response is too short to quote meaningfully." : answer.trim(),
            why_it_matters: "A strict evaluator will not assume a claim is true without evidence.",
          },
          {
            weakness: "The answer may not be memorable enough.",
            evidence: answer.trim().split(/\s+/).length < 8 ? "Response is too short to quote meaningfully." : answer.trim(),
            why_it_matters: "If an interviewer hears many similar answers, this needs a sharper detail.",
          },
          {
            weakness: "The presentation cues still matter to the final impression.",
            evidence: `Camera attention: ${visibleCameraSignals.cameraAttention}. Centering: ${visibleCameraSignals.centering}.`,
            why_it_matters: "The listener responds to both content and presentation signals.",
          },
        ],
        best_sentence: {
          quoted_section: answer.trim().split(/\s+/).length < 8 ? "Response is too short to quote meaningfully." : answer.trim(),
          why_it_works: "This is the most usable wording available for coaching.",
        },
        worst_sentence: {
          quoted_section: answer.trim().split(/\s+/).length < 8 ? "Response is too short to quote meaningfully." : answer.trim(),
          why_it_hurts: "It needs more proof, detail, or question-specific relevance.",
          how_to_improve: "Add a specific action, setting, and result.",
        },
        camera_signal_analysis: {
          observed_signals: `Camera attention: ${visibleCameraSignals.cameraAttention}. Centering: ${visibleCameraSignals.centering}. Expression engagement: ${visibleCameraSignals.expressionEngagement}. Practice presence: ${visibleCameraSignals.practicePresence}.`,
          possible_listener_perception:
            "These practice cues may affect whether the listener perceives the answer as steady and prepared.",
          presentation_strength: "The camera setup gives a concrete presentation cue to practice.",
          presentation_adjustment: "Choose one visual cue to improve before the next round.",
        },
        integrated_feedback: {
          strongest_combined_signal: "The answer and presentation data together show what to practice next.",
          biggest_combined_gap: "The answer needs one specific example and one clear presentation cue.",
          how_another_person_might_interpret_this:
            "A listener may understand the basic response but still want clearer evidence and steadier presentation signals.",
          one_high_impact_fix: "Add one concrete example and deliver the first sentence while centered in frame.",
        },
        suggested_revision: "Add a specific moment, action, or result so the listener can picture what you mean.",
        improved_version:
          "I am interested in this opportunity because it connects to a specific strength I have practiced before: preparing carefully, explaining my thinking clearly, and learning from feedback. One example is a project where I had to communicate an idea, revise it with input from others, and help the final result become stronger.",
        next_round_goal: "Improve one answer detail and one presentation cue.",
        practice_tip: "Practice one short answer twice: once for content and once for presentation.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen px-4 py-6 text-slate-950 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-col gap-4 rounded-lg border border-white/70 bg-white/75 p-6 shadow-sm backdrop-blur md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.18em] text-teal-700">AI communication practice</p>
            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">Ollie Coach</h1>
            <p className="mt-3 max-w-2xl text-lg text-slate-600">Practice social situations before they happen in real life.</p>
          </div>
          <div className="rounded-lg bg-slate-950 px-4 py-3 text-sm font-medium text-white shadow-sm">
            90-second demo ready
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Practice Setup</h2>
              <span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-medium text-teal-800">Step 1</span>
            </div>

            <label className="mt-5 block text-sm font-semibold text-slate-700" htmlFor="scenario">
              Scenario
            </label>
            <select
              id="scenario"
              value={scenario}
              onChange={(event) => setScenario(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-950 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
            >
              {scenarios.map((item) => (
                <option key={item.name}>{item.name}</option>
              ))}
            </select>

            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Generated question</p>
                  <p className="mt-2 text-xl font-semibold text-slate-950">{question}</p>
                </div>
                <button
                  onClick={generateQuestion}
                  className="shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:border-teal-400 hover:text-teal-800"
                >
                  New
                </button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => speakText(question)}
                  className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
                >
                  Read Question Aloud
                </button>
                <button
                  onClick={stopSpeaking}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:border-teal-400 hover:text-teal-800"
                >
                  Stop Speaking
                </button>
              </div>
              {speechMessage ? <p className="mt-3 text-sm text-slate-600">{speechMessage}</p> : null}
            </div>

            <label className="mt-5 block text-sm font-semibold text-slate-700" htmlFor="answer">
              Your answer
            </label>
            <p className="mt-1 text-sm text-slate-600">Type your answer or speak it, then edit before generating feedback.</p>
            <textarea
              id="answer"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="Type what you would say out loud..."
              className="mt-2 min-h-48 w-full resize-y rounded-lg border border-slate-300 bg-white px-4 py-3 leading-7 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
            />
            <div className="mt-3 flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-800">Voice input</p>
                <p className="mt-1 text-sm text-slate-600">Status: {recognitionStatus}</p>
                {recognitionMessage ? <p className="mt-1 text-sm text-red-600">{recognitionMessage}</p> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={startRecordingAnswer}
                  disabled={recognitionStatus !== "Not recording"}
                  className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  Speak Answer
                </button>
                <button
                  onClick={stopRecordingAnswer}
                  disabled={recognitionStatus === "Not recording"}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:border-teal-400 hover:text-teal-800 disabled:cursor-not-allowed disabled:text-slate-400"
                >
                  Stop Recording
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {demoAnswers.map((demo) => (
                <button
                  key={demo.label}
                  onClick={() => {
                    setAnswer(demo.value);
                    setFeedback(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left transition hover:border-teal-400 hover:bg-teal-50"
                >
                  <span className="block text-sm font-bold text-slate-950">{demo.label}</span>
                  <span className="mt-1 block text-sm text-slate-600">{demo.title}</span>
                </button>
              ))}
            </div>
          </div>

          <aside className="space-y-6">
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold">Virtual Mirror</h2>
                  <p className="mt-1 text-sm text-slate-600">Use the camera to see yourself and get simple practice cues.</p>
                </div>
                <button
                  onClick={() => setCameraOn((value) => !value)}
                  className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
                >
                  {cameraOn ? "Stop" : "Activate Camera"}
                </button>
              </div>

              <div className="mt-4 flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-slate-900">
                {cameraOn ? (
                  <video ref={videoRef} autoPlay playsInline muted className="h-full w-full scale-x-[-1] object-cover" />
                ) : (
                  <div className="px-6 text-center text-sm text-slate-300">
                    Camera preview appears here. Coaching cues stay on this device.
                  </div>
                )}
              </div>
              {cameraError ? <p className="mt-3 text-sm text-red-600">{cameraError}</p> : null}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Camera Coaching Signals</h2>
                  <p className="mt-1 text-sm text-slate-600">Approximate non-clinical presentation cues for practice.</p>
                </div>
                <div className="min-w-48">
                  <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500" htmlFor="demoCamera">
                    Demo mode
                  </label>
                  <select
                    id="demoCamera"
                    value={demoCameraMode}
                    onChange={(event) => setDemoCameraMode(event.target.value as DemoCameraMode)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
                  >
                    {demoCameraOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2">
                <SignalRow label="Face visible" value={visibleCameraSignals.faceVisible} />
                <SignalRow label="Camera attention" value={visibleCameraSignals.cameraAttention} />
                <SignalRow label="Centering" value={visibleCameraSignals.centering} />
                <SignalRow label="Expression engagement" value={visibleCameraSignals.expressionEngagement} />
                <SignalRow label="Practice presence" value={visibleCameraSignals.practicePresence} />
              </div>

              <p className="mt-3 text-xs leading-5 text-slate-500">
                These are approximate practice cues, not medical or emotional certainty.
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-500">{cameraSignalSource}</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-xl font-semibold">Ready for Feedback</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Ollie turns implicit expectations into clear, specific coaching.
              </p>
              <button
                onClick={getFeedback}
                disabled={loading || !answer.trim()}
                className="mt-5 w-full rounded-lg bg-teal-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {loading ? "Generating feedback..." : "Generate Feedback"}
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-xl font-semibold">Pitch</h2>
              <div className="mt-4 space-y-3 text-sm leading-6 text-slate-700">
                <p><strong className="text-slate-950">Problem:</strong> Many students struggle because social expectations are often implicit.</p>
                <p><strong className="text-slate-950">Solution:</strong> Ollie Coach makes those expectations explicit through AI-powered communication feedback.</p>
                <p><strong className="text-slate-950">Impact:</strong> Improves confidence, communication skills, and interview readiness.</p>
                <p><strong className="text-slate-950">Future:</strong> Real-time speaking analysis, eye-contact coaching, therapist mode, and school integrations.</p>
              </div>
            </div>
          </aside>
        </section>

        <section className="mt-6">
          {feedback ? (
            <div className="grid gap-6">
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-950">Integrated Feedback Results</h2>
                    <p className="mt-1 text-sm text-slate-600">Answer quality is weighted 70%; camera presentation is weighted 30%.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => speakText(getFeedbackSpeechText(feedback))}
                      className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
                    >
                      Read Feedback Aloud
                    </button>
                    <button
                      onClick={stopSpeaking}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:border-teal-400 hover:text-teal-800"
                    >
                      Stop Speaking
                    </button>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-[0.7fr_1.3fr]">
                  <div className="flex items-center justify-center rounded-lg bg-slate-950 p-6 text-white">
                    <div className="text-center">
                      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-teal-200">Comprehensive Communication Score</p>
                      <p className="mt-2 text-6xl font-bold">{feedback.comprehensive_communication_score}</p>
                      <p className="mt-2 text-sm text-slate-300">out of 10</p>
                      <p className="mt-3 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white">
                        {feedback.percentile_ranking}
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-lg bg-slate-50 p-4">
                        <p className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Answer Quality Score</p>
                        <p className="mt-2 text-3xl font-bold text-slate-950">{feedback.answer_quality_score}/10</p>
                        <p className="mt-1 text-sm text-slate-600">70% of final score</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-4">
                        <p className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Camera / Presentation Score</p>
                        <p className="mt-2 text-3xl font-bold text-slate-950">{feedback.camera_presentation_score}/10</p>
                        <p className="mt-1 text-sm text-slate-600">
                          Approximate practice presentation cues, not a medical or ability measure.
                        </p>
                      </div>
                    </div>
                    <p className="text-sm leading-6 text-slate-700">{feedback.score_explanation}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Score Breakdown</h3>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {Object.entries(feedback.score_breakdown).map(([key, value]) => (
                    <div key={key} className="rounded-lg bg-slate-50 p-4">
                      <ScoreBar label={categoryLabels[key as keyof Feedback["score_breakdown"]]} value={value} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Evaluator Notes</h3>
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  {feedback.category_evaluations.map((item) => (
                    <div key={`${item.category}-${item.score}`} className="rounded-lg bg-slate-50 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <h4 className="font-semibold text-slate-950">{item.category}</h4>
                        <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-slate-900">{item.score}/10</span>
                      </div>
                      <div className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
                        <p><strong className="text-slate-950">Best evidence quote:</strong> {item.best_evidence_quote}</p>
                        <p><strong className="text-slate-950">Why it matters:</strong> {item.why_this_evidence_matters}</p>
                        <p><strong className="text-slate-950">Listener effect:</strong> {item.how_it_affects_the_listener}</p>
                        <p><strong className="text-slate-950">Score justification:</strong> {item.score_justification}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border-2 border-teal-200 bg-teal-50 p-5 shadow-sm">
                <p className="text-sm font-semibold uppercase tracking-[0.12em] text-teal-800">Key differentiator</p>
                <h2 className="mt-2 text-2xl font-bold text-slate-950">How Another Person Might Interpret This</h2>
                <p className="mt-4 text-base leading-7 text-slate-800">
                  {feedback.integrated_feedback.how_another_person_might_interpret_this}
                </p>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Specific Answer Evidence</h3>
                  <div className="mt-4 space-y-4">
                    {feedback.specific_answer_evidence.map((item, index) => (
                      <div key={`${item.quoted_section}-${index}`} className="space-y-3">
                        <EvidenceQuote quote={item.quoted_section} />
                        <p className="text-sm leading-6 text-slate-700">{item.what_it_shows}</p>
                        <p className="text-sm leading-6 text-slate-700">{item.why_it_matters}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Camera Signal Analysis</h3>
                  <div className="mt-4 space-y-3 text-sm leading-6 text-slate-700">
                    <p><strong className="text-slate-950">Observed signals:</strong> {feedback.camera_signal_analysis.observed_signals}</p>
                    <p><strong className="text-slate-950">Possible listener perception:</strong> {feedback.camera_signal_analysis.possible_listener_perception}</p>
                    <p><strong className="text-slate-950">Presentation strength:</strong> {feedback.camera_signal_analysis.presentation_strength}</p>
                    <p><strong className="text-slate-950">Adjustment:</strong> {feedback.camera_signal_analysis.presentation_adjustment}</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Required Weaknesses</h3>
                  <div className="mt-4 grid gap-4">
                    {feedback.forced_weaknesses.map((item) => (
                      <div key={item.weakness} className="rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                        <p className="font-semibold text-slate-950">{item.weakness}</p>
                        <p className="mt-2"><strong className="text-slate-950">Evidence:</strong> {item.evidence}</p>
                        <p><strong className="text-slate-950">Why it matters:</strong> {item.why_it_matters}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid gap-6">
                  <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Best Sentence</h3>
                    <EvidenceQuote quote={feedback.best_sentence.quoted_section} />
                    <p className="mt-3 text-sm leading-6 text-slate-700">{feedback.best_sentence.why_it_works}</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Worst Sentence</h3>
                    <EvidenceQuote quote={feedback.worst_sentence.quoted_section} />
                    <p className="mt-3 text-sm leading-6 text-slate-700">{feedback.worst_sentence.why_it_hurts}</p>
                    <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700">
                      <strong className="text-slate-950">Improve it:</strong> {feedback.worst_sentence.how_to_improve}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Strongest Combined Signal</h3>
                  <p className="mt-3 text-sm leading-6 text-slate-700">{feedback.integrated_feedback.strongest_combined_signal}</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Biggest Combined Gap</h3>
                  <p className="mt-3 text-sm leading-6 text-slate-700">{feedback.integrated_feedback.biggest_combined_gap}</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">One High-Impact Fix</h3>
                  <p className="mt-3 text-sm leading-6 text-slate-700">{feedback.integrated_feedback.one_high_impact_fix}</p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Suggested Revision</h3>
                  <p className="mt-3 text-base leading-7 text-slate-700">{feedback.suggested_revision}</p>
                  <h3 className="mt-5 text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Improved Version</h3>
                  <p className="mt-3 text-base leading-7 text-slate-700">{feedback.improved_version}</p>
                </div>
                <div className="grid gap-6">
                  <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Next Round Goal</h3>
                    <p className="mt-3 text-sm leading-6 text-slate-700">{feedback.next_round_goal}</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-500">Practice Tip</h3>
                    <p className="mt-3 text-sm leading-6 text-slate-700">{feedback.practice_tip}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white/70 p-8 text-center text-slate-600">
              Choose a scenario, try a demo answer, then generate feedback.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
