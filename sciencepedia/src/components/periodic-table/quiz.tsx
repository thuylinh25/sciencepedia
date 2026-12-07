"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Award, GraduationCap, Trophy } from "lucide-react";

import {
  CATEGORY_ORDER,
  ELEMENTS,
  elementName,
  type ChemElement,
  type ElementCategory,
} from "@/lib/periodic-table/elements";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ConfigText } from "./element-detail";

type Difficulty = "beginner" | "intermediate" | "advanced";
type QType = "symbolToName" | "nameToSymbol" | "category" | "atomicNumber" | "config";

interface Question {
  type: QType;
  element: ChemElement;
  options: string[]; // giá trị thô: symbol | name-key | category-key | number | config
  answer: string;
}

interface StoredProgress {
  xp: number;
  badges: string[];
  bestStreak: number;
  rounds: number;
}

const STORAGE_KEY = "sciencepedia-ptable-quiz-v1";
const ROUND_LENGTH = 10;
const XP_PER_CORRECT = 10;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function poolFor(difficulty: Difficulty): ChemElement[] {
  if (difficulty === "beginner") return ELEMENTS.filter((e) => e.number <= 20);
  if (difficulty === "intermediate") return ELEMENTS.filter((e) => e.number <= 54);
  return ELEMENTS;
}

function makeQuestion(pool: ChemElement[], type: QType): Question {
  const element = pool[Math.floor(Math.random() * pool.length)];
  const others = shuffle(pool.filter((e) => e.number !== element.number));
  switch (type) {
    case "symbolToName": {
      const opts = shuffle([element, ...others.slice(0, 3)]);
      return { type, element, options: opts.map((e) => e.symbol), answer: element.symbol };
    }
    case "nameToSymbol": {
      const opts = shuffle([element, ...others.slice(0, 3)]);
      return { type, element, options: opts.map((e) => e.symbol), answer: element.symbol };
    }
    case "category": {
      const cats = shuffle(
        CATEGORY_ORDER.filter((c) => c !== element.category),
      ).slice(0, 3) as ElementCategory[];
      return {
        type,
        element,
        options: shuffle([element.category, ...cats]),
        answer: element.category,
      };
    }
    case "atomicNumber": {
      const deltas = shuffle([-3, -2, -1, 1, 2, 3, 10, -10]).slice(0, 3);
      const opts = new Set<number>([element.number]);
      for (const d of deltas) {
        const v = element.number + d;
        if (v >= 1 && v <= 118) opts.add(v);
      }
      while (opts.size < 4) opts.add(1 + Math.floor(Math.random() * 118));
      return {
        type,
        element,
        options: shuffle([...opts]).map(String),
        answer: String(element.number),
      };
    }
    case "config": {
      const samePeriod = others.filter((e) => e.period === element.period);
      const picks = (samePeriod.length >= 3 ? samePeriod : others).slice(0, 3);
      const opts = shuffle([element, ...picks]);
      return {
        type,
        element,
        options: opts.map((e) => e.configSemantic),
        answer: element.configSemantic,
      };
    }
  }
}

function loadProgress(): StoredProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { xp: 0, badges: [], bestStreak: 0, rounds: 0, ...JSON.parse(raw) };
  } catch {
    /* localStorage không khả dụng — chơi không lưu */
  }
  return { xp: 0, badges: [], bestStreak: 0, rounds: 0 };
}

/**
 * Chế độ học tập: vòng 10 câu trắc nghiệm, XP + huy hiệu lưu ở localStorage
 * của chính trình duyệt (không phụ thuộc tài khoản). Loại câu hỏi và độ khó
 * theo đúng đặc tả; đáp án luôn lấy từ dữ liệu thật của bảng.
 */
export function Quiz() {
  const t = useTranslations("periodicTable.quiz");
  const tc = useTranslations("periodicTable");
  const locale = useLocale();
  const [progress, setProgress] = useState<StoredProgress>({
    xp: 0,
    badges: [],
    bestStreak: 0,
    rounds: 0,
  });
  const [difficulty, setDifficulty] = useState<Difficulty>("beginner");
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [roundBestStreak, setRoundBestStreak] = useState(0);
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const done = questions != null && index >= questions.length;

  useEffect(() => {
    setProgress(loadProgress());
  }, []);

  const start = useCallback(() => {
    const pool = poolFor(difficulty);
    const types: QType[] = [
      "symbolToName",
      "nameToSymbol",
      "category",
      "atomicNumber",
      "config",
    ];
    const qs = Array.from({ length: ROUND_LENGTH }, (_, i) =>
      makeQuestion(pool, types[i % types.length]),
    );
    setQuestions(shuffle(qs));
    setIndex(0);
    setPicked(null);
    setCorrectCount(0);
    setStreak(0);
    setRoundBestStreak(0);
    setNewBadges([]);
  }, [difficulty]);

  const finishRound = useCallback(
    (correct: number, bestStreak: number) => {
      setProgress((prev) => {
        const gained = correct * XP_PER_CORRECT + (correct === ROUND_LENGTH ? 20 : 0);
        const next: StoredProgress = {
          xp: prev.xp + gained,
          badges: [...prev.badges],
          bestStreak: Math.max(prev.bestStreak, bestStreak),
          rounds: prev.rounds + 1,
        };
        const earned: string[] = [];
        const award = (id: string, cond: boolean) => {
          if (cond && !next.badges.includes(id)) {
            next.badges.push(id);
            earned.push(id);
          }
        };
        award("first", true);
        award("xp100", next.xp >= 100);
        award("xp300", next.xp >= 300);
        award("perfect", correct === ROUND_LENGTH);
        award("streak5", bestStreak >= 5);
        setNewBadges(earned);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* bỏ qua nếu không lưu được */
        }
        return next;
      });
    },
    [],
  );

  const choose = (option: string) => {
    if (picked != null || !questions) return;
    const q = questions[index];
    const ok = option === q.answer;
    setPicked(option);
    if (ok) {
      setCorrectCount((c) => c + 1);
      const s = streak + 1;
      setStreak(s);
      setRoundBestStreak((b) => Math.max(b, s));
    } else {
      setStreak(0);
    }
  };

  const next = () => {
    if (!questions) return;
    const newIndex = index + 1;
    setPicked(null);
    setIndex(newIndex);
    if (newIndex >= questions.length) {
      finishRound(correctCount, roundBestStreak);
    }
  };

  const question = questions && !done ? questions[index] : null;
  const totalQuestions = questions?.length ?? 0;

  const questionText = useMemo(() => {
    if (!question) return "";
    const name = elementName(question.element, locale);
    switch (question.type) {
      case "symbolToName":
        return t("qSymbolToName", { symbol: question.element.symbol });
      case "nameToSymbol":
        return t("qNameToSymbol", { name });
      case "category":
        return t("qCategory", { name });
      case "atomicNumber":
        return t("qAtomicNumber", { name });
      case "config":
        return t("qConfig", { name });
    }
  }, [question, locale, t]);

  const renderOption = (q: Question, option: string) => {
    switch (q.type) {
      case "symbolToName": {
        const el = ELEMENTS.find((e) => e.symbol === option)!;
        return elementName(el, locale);
      }
      case "category":
        return tc(`categories.${option as ElementCategory}`);
      case "config":
        return <ConfigText config={option} />;
      default:
        return option;
    }
  };

  const answerDisplay = (q: Question) => {
    switch (q.type) {
      case "symbolToName":
        return elementName(q.element, locale);
      case "nameToSymbol":
        return q.element.symbol;
      case "category":
        return tc(`categories.${q.element.category}`);
      case "config":
        return q.element.configSemantic;
      default:
        return q.answer;
    }
  };

  return (
    <section aria-labelledby="quiz-title" className="flex flex-col gap-5">
      <div>
        <h2
          id="quiz-title"
          className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight sm:text-3xl"
        >
          <GraduationCap className="size-7 text-violet-400" aria-hidden />
          {t("title")}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>

      <div className="rounded-3xl border bg-card/70 p-5 sm:p-6">
        {/* Thanh tiến trình lưu trữ */}
        <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="size-4 text-amber-400" aria-hidden />
            {t("xpTotal")}: <strong>{progress.xp} XP</strong>
          </span>
          <span className="text-muted-foreground">
            {t("bestStreak")}: {progress.bestStreak}
          </span>
          {progress.badges.length > 0 && (
            <span className="flex flex-wrap items-center gap-1.5">
              {progress.badges.map((b) => (
                <span
                  key={b}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-500 dark:text-amber-300"
                >
                  <Award className="size-3" aria-hidden />
                  {t(`badges.${b}`)}
                </span>
              ))}
            </span>
          )}
        </div>

        {!questions && (
          <div className="flex flex-col items-start gap-4">
            <div className="inline-flex rounded-full border p-0.5" role="group">
              {(["beginner", "intermediate", "advanced"] as Difficulty[]).map(
                (d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    aria-pressed={difficulty === d}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                      difficulty === d
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t(`difficulty.${d}`)}
                  </button>
                ),
              )}
            </div>
            <Button type="button" size="lg" onClick={start}>
              {t("start")}
            </Button>
          </div>
        )}

        {question && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{t("questionOf", { current: index + 1, total: totalQuestions })}</span>
              <span>
                {t("score")}: {correctCount}
              </span>
            </div>
            <div
              className="h-1.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={index}
              aria-valuemax={totalQuestions}
            >
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${(index / totalQuestions) * 100}%` }}
              />
            </div>
            <p className="text-lg font-medium">{questionText}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {question.options.map((option) => {
                const isAnswer = option === question.answer;
                const isPicked = picked === option;
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={picked != null}
                    onClick={() => choose(option)}
                    className={cn(
                      "rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all duration-200",
                      "hover:scale-[1.01] focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none disabled:hover:scale-100",
                      picked != null && isAnswer &&
                        "border-emerald-400 bg-emerald-400/15 text-emerald-600 dark:text-emerald-300",
                      picked != null && isPicked && !isAnswer &&
                        "border-red-400 bg-red-400/15 text-red-600 dark:text-red-300",
                      picked != null && !isAnswer && !isPicked && "opacity-55",
                    )}
                  >
                    {renderOption(question, option)}
                  </button>
                );
              })}
            </div>
            {picked != null && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p role="status" className="text-sm font-medium">
                  {picked === question.answer
                    ? t("correct")
                    : t("wrong", { answer: answerDisplay(question) })}
                </p>
                <Button type="button" onClick={next}>
                  {index + 1 >= totalQuestions ? t("finish") : t("next")}
                </Button>
              </div>
            )}
          </div>
        )}

        {done && (
          <div className="flex flex-col items-start gap-3">
            <h3 className="font-display text-xl font-bold">{t("resultTitle")}</h3>
            <p className="text-sm text-muted-foreground">
              {t("resultLine", {
                correct: correctCount,
                total: totalQuestions,
                xp: correctCount * XP_PER_CORRECT + (correctCount === totalQuestions ? 20 : 0),
              })}
            </p>
            {newBadges.map((b) => (
              <p key={b} className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-500 dark:text-amber-300">
                <Award className="size-4" aria-hidden />
                {t("earnedBadge", { name: t(`badges.${b}`) })}
              </p>
            ))}
            <Button
              type="button"
              onClick={() => {
                setQuestions(null);
                setIndex(0);
              }}
            >
              {t("playAgain")}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
