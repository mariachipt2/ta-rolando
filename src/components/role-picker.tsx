"use client";
import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Sparkles,
  ArrowUpRight,
  ArrowLeft,
  X,
  Check,
  Compass,
  Dices,
  MessageCircle,
  Copy,
} from "lucide-react";
import { useNow } from "@/lib/use-now";
import type { Category, Event } from "@/lib/types";
import {
  pickEvents,
  pickerDefaults,
  type PickerAnswers,
} from "@/lib/role-picker";
import {
  buildWhatsappInvite,
  buildWhatsappShareUrl,
  eventPublicUrl,
} from "@/lib/whatsapp-invite";
import { EventCard } from "./event-card";

const questions = [
  {
    key: "when",
    title: "Quando você quer sair?",
    hint: "Escolha o período do seu próximo rolê.",
    options: [
      ["today", "Hoje", "A boa de agora"],
      ["tomorrow", "Amanhã", "Já deixa combinado"],
      ["weekend", "Fim de semana", "De sexta a domingo"],
      ["week", "Próximos 7 dias", "Planeje a semana"],
      ["all", "Qualquer dia", "Quero conhecer as opções"],
    ],
  },
  {
    key: "budget",
    title: "Quanto quer gastar na entrada?",
    hint: "O limite considera a entrada, sem consumo ou transporte.",
    options: [
      ["free", "Só gratuitos", "Sem cobrar entrada"],
      ["30", "Até R$ 30", "Entrada divulgada até esse valor"],
      ["60", "Até R$ 60", "Um pouco mais de opções"],
      ["any", "Sem limite definido", "Eu confiro o preço depois"],
    ],
  },
  {
    key: "vibe",
    title: "Qual é a sua vibe?",
    hint: "Escolha o que combina com seu momento.",
    options: [
      ["any", "Me surpreenda", "Todos os tipos de rolê"],
      ["music", "Shows e música", "Para curtir um som"],
      ["nightlife", "Bares e festas", "Para encontrar a turma"],
      ["culture", "Cultura e cinema", "Para sair da rotina"],
      ["family", "Com crianças", "Só os cadastrados para crianças"],
      ["faith", "Eventos religiosos", "Um encontro de fé"],
    ],
  },
] as const;

const springTransition = {
  type: "spring" as const,
  stiffness: 340,
  damping: 28,
  mass: 0.9,
};

export function RolePicker({
  events,
  categories,
  error = false,
}: {
  events: Event[];
  categories: Category[];
  error?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [step, setStep] = useState(0),
    [direction, setDirection] = useState(1),
    [answers, setAnswers] = useState<PickerAnswers>(pickerDefaults),
    [spinning, setSpinning] = useState(false),
    [rouletteIndex, setRouletteIndex] = useState<number | null>(null),
    [drawnId, setDrawnId] = useState<string | null>(null),
    [copiedId, setCopiedId] = useState<string | null>(null),
    [pageHref, setPageHref] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    heading = useRef<HTMLHeadingElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    spinTimers = useRef<ReturnType<typeof setTimeout>[]>([]),
    id = useId(),
    reduced = useReducedMotion(),
    now = useNow();

  const clearSpin = () => {
    for (const timer of spinTimers.current) clearTimeout(timer);
    spinTimers.current = [];
    setSpinning(false);
  };

  useEffect(() => {
    setPageHref(typeof window !== "undefined" ? window.location.href : "");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = dialog.current;
    if (!el) return;
    const overflow = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      clearSpin();
      el.close();
      document.body.style.overflow = overflow;
      trigger.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      heading.current?.focus();
      if (dialog.current) dialog.current.scrollTop = 0;
    }
    if (step !== 3) {
      clearSpin();
      setRouletteIndex(null);
      setDrawnId(null);
      setCopiedId(null);
    }
  }, [open, step]);

  const results = pickEvents(events, answers, new Date(now), categories),
    question = questions[step];
  const close = () => setOpen(false);

  const goStep = (next: number) => {
    setDirection(next >= step ? 1 : -1);
    setStep(next);
  };

  const spinRoulette = () => {
    if (results.length < 2 || spinning) return;
    clearSpin();

    const pool = results
      .map((_, index) => index)
      .filter((index) => results[index].event.id !== drawnId);
    const chosenIndex =
      pool[Math.floor(Math.random() * pool.length)] ??
      Math.floor(Math.random() * results.length);

    if (reduced) {
      setRouletteIndex(chosenIndex);
      setDrawnId(results[chosenIndex].event.id);
      return;
    }

    setSpinning(true);
    setDrawnId(null);
    const ticks = [65, 75, 90, 110, 135, 165, 200];
    let elapsed = 0;
    let cursor = rouletteIndex ?? 0;

    ticks.forEach((delay, idx) => {
      elapsed += delay;
      const isLast = idx === ticks.length - 1;
      const nextIndex = isLast ? chosenIndex : (cursor + idx + 1) % results.length;
      const timer = setTimeout(() => {
        setRouletteIndex(nextIndex);
        if (isLast) {
          setDrawnId(results[chosenIndex].event.id);
          setSpinning(false);
        }
      }, elapsed);
      spinTimers.current.push(timer);
    });
  };

  const copyInvite = async (event: Event) => {
    const invite = buildWhatsappInvite(
      event,
      eventPublicUrl(event.slug, pageHref || undefined),
    );
    try {
      await navigator.clipboard.writeText(invite);
      setCopiedId(event.id);
      setTimeout(() => {
        setCopiedId((current) => (current === event.id ? null : current));
      }, 2200);
    } catch {
      window.prompt("Copie o convite:", invite);
    }
  };

  return (
    <section className="role-picker-feature" aria-labelledby={id + "-banner"}>
      <div className="role-picker-orbit" aria-hidden="true">
        <Compass size={30} />
        <span>?</span>
      </div>
      <div className="role-picker-intro">
        <span className="eyebrow">SEU PRÓXIMO ROLÊ COMEÇA AQUI</span>
        <h2 id={id + "-banner"}>Tá na dúvida? A gente ajuda.</h2>
        <p>3 respostas rápidas. Até 3 ideias para você sair da rotina.</p>
      </div>
      <motion.button
        ref={trigger}
        type="button"
        className="button role-picker-cta"
        aria-haspopup="dialog"
        whileTap={reduced ? undefined : { scale: 0.97 }}
        onClick={() => {
          setDirection(1);
          setStep(0);
          setAnswers(pickerDefaults);
          setOpen(true);
        }}
      >
        Me ajuda a escolher <ArrowUpRight size={19} />
      </motion.button>
      {open && (
        <dialog
          ref={dialog}
          className={
            "role-picker-dialog" + (step === 3 ? " showing-results" : "")
          }
          aria-labelledby={id + "-title"}
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="role-picker-dialog-top">
            <span>
              <Sparkles size={16} /> ME AJUDA A ESCOLHER
            </span>
            <button
              className="role-picker-close"
              type="button"
              aria-label="Fechar ajuda para escolher"
              onClick={close}
            >
              <X size={21} />
            </button>
          </div>
          <div
            className="role-picker-progress"
            aria-label={
              step < 3 ? `Pergunta ${step + 1} de 3` : "Respostas concluídas"
            }
          >
            {[0, 1, 2].map((n) => (
              <span key={n} className={n <= step ? "is-filled" : ""}>
                <motion.i
                  initial={false}
                  animate={{ scaleX: n <= step ? 1 : 0 }}
                  transition={reduced ? { duration: 0 } : springTransition}
                />
              </span>
            ))}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={
                reduced
                  ? false
                  : { opacity: 0, x: direction * 18, scale: 0.99 }
              }
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0, x: direction * -14 }}
              transition={reduced ? { duration: 0 } : springTransition}
            >
              <p className="role-picker-step" aria-live="polite">
                {step < 3 ? `PERGUNTA ${step + 1} DE 3` : "SUAS IDEIAS DE ROLÊ"}
              </p>
              <h2 ref={heading} tabIndex={-1} id={id + "-title"}>
                {question?.title || "Encontramos sua próxima boa?"}
              </h2>
              {question ? (
                <>
                  <p className="role-picker-hint">{question.hint}</p>
                  <div
                    className="role-picker-options"
                    role="group"
                    aria-label={question.title}
                  >
                    {question.options.map(([value, label, detail], idx) => (
                      <motion.button
                        key={value}
                        type="button"
                        aria-pressed={answers[question.key] === value}
                        initial={reduced ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { ...springTransition, delay: idx * 0.03 }
                        }
                        whileTap={reduced ? undefined : { scale: 0.985 }}
                        onClick={() => {
                          setAnswers((old) => ({
                            ...old,
                            [question.key]: value,
                          }));
                          goStep(step + 1);
                        }}
                      >
                        <span>
                          <strong>{label}</strong>
                          <small>{detail}</small>
                        </span>
                        {answers[question.key] === value ? (
                          <Check size={18} />
                        ) : (
                          <ArrowUpRight size={18} />
                        )}
                      </motion.button>
                    ))}
                  </div>
                  {step === 1 && (
                    <p className="role-picker-footnote">
                      Preços não informados ou com condições especiais ficam fora
                      dos limites de R$ 30 e R$ 60.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="role-picker-answer-summary">
                    {questions.map((q) => (
                      <button
                        type="button"
                        key={q.key}
                        onClick={() => goStep(questions.indexOf(q))}
                      >
                        {q.options.find((o) => o[0] === answers[q.key])?.[1]}
                      </button>
                    ))}
                  </div>
                  {error ? (
                    <div className="role-picker-empty" role="status">
                      <Compass size={30} />
                      <h3>A agenda não carregou desta vez.</h3>
                      <p>
                        Feche esta janela e atualize o site para consultar os
                        eventos.
                      </p>
                    </div>
                  ) : results.length ? (
                    <>
                      <div className="role-picker-result-bar">
                        <p className="role-picker-hint">
                          {results.length === 1
                            ? "Esta opção combina"
                            : "Estas opções combinam"}{" "}
                          com suas respostas. Confira os detalhes antes de sair.
                        </p>
                        {results.length > 1 && (
                          <motion.button
                            type="button"
                            className="button lime-button role-picker-spin"
                            disabled={spinning}
                            whileTap={reduced ? undefined : { scale: 0.96 }}
                            onClick={spinRoulette}
                          >
                            <Dices
                              size={17}
                              className={spinning ? "is-spinning" : undefined}
                              aria-hidden="true"
                            />
                            {spinning
                              ? "Sorteando…"
                              : drawnId
                                ? "Sortear outro"
                                : "Sortear 1 rolê"}
                          </motion.button>
                        )}
                      </div>
                      <div className="role-picker-results" aria-live="polite">
                        {results.map(({ event, reasons }, idx) => {
                          const isHighlighted = rouletteIndex === idx;
                          const isWinner = !spinning && drawnId === event.id;
                          const isDimmed =
                            (spinning || !!drawnId) && !isHighlighted;
                          const inviteText = buildWhatsappInvite(
                            event,
                            eventPublicUrl(event.slug, pageHref || undefined),
                          );
                          return (
                            <motion.div
                              key={event.id}
                              className={
                                "role-picker-result-item" +
                                (isWinner
                                  ? " is-winner"
                                  : isHighlighted
                                    ? " is-spinning-focus"
                                    : "") +
                                (isDimmed ? " is-dimmed" : "")
                              }
                              initial={
                                reduced ? false : { opacity: 0, y: 14, scale: 0.97 }
                              }
                              animate={{
                                opacity: isDimmed ? 0.55 : 1,
                                y: isWinner ? -4 : 0,
                                scale: isWinner
                                  ? 1.02
                                  : isHighlighted && spinning
                                    ? 1.015
                                    : 1,
                              }}
                              transition={
                                reduced
                                  ? { duration: 0 }
                                  : {
                                      ...springTransition,
                                      delay: spinning || drawnId ? 0 : idx * 0.06,
                                    }
                              }
                            >
                              <div className="role-picker-reasons">
                                {isWinner && (
                                  <span className="role-picker-winner-badge">
                                    <Sparkles size={12} aria-hidden="true" />
                                    Sorteado pra você
                                  </span>
                                )}
                                {reasons.map((reason) => (
                                  <span key={reason}>
                                    <Check size={12} />
                                    {reason}
                                  </span>
                                ))}
                              </div>
                              <EventCard event={event} />
                              <div className="role-picker-invite-actions">
                                <a
                                  className="button secondary role-picker-invite-wa"
                                  href={buildWhatsappShareUrl(inviteText)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <MessageCircle size={15} aria-hidden="true" />
                                  Convidar no WhatsApp
                                </a>
                                <button
                                  type="button"
                                  className="button secondary role-picker-invite-copy"
                                  onClick={() => void copyInvite(event)}
                                >
                                  {copiedId === event.id ? (
                                    <Check size={15} aria-hidden="true" />
                                  ) : (
                                    <Copy size={15} aria-hidden="true" />
                                  )}
                                  {copiedId === event.id
                                    ? "Copiado!"
                                    : "Copiar convite"}
                                </button>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="role-picker-empty" role="status">
                      <Compass size={30} />
                      <h3>Ainda não achei essa combinação.</h3>
                      <p>
                        Tente outro período, orçamento ou tipo de rolê. Não
                        trocamos suas preferências por opções diferentes.
                      </p>
                      <button
                        className="button secondary"
                        type="button"
                        onClick={() => goStep(0)}
                      >
                        Mudar minhas respostas
                      </button>
                    </div>
                  )}
                  <p className="role-picker-footnote">
                    Sugestões com base nos cadastros da agenda. Entrada,
                    disponibilidade e programação podem mudar.
                  </p>
                </>
              )}
            </motion.div>
          </AnimatePresence>
          <div className="role-picker-footer">
            {step > 0 && (
              <button
                type="button"
                className="role-picker-back"
                onClick={() => goStep(step - 1)}
              >
                <ArrowLeft size={16} />
                Voltar
              </button>
            )}
            {step === 3 && (
              <button
                className="role-picker-back"
                type="button"
                onClick={() => {
                  setAnswers(pickerDefaults);
                  goStep(0);
                }}
              >
                Começar de novo
              </button>
            )}
          </div>
        </dialog>
      )}
    </section>
  );
}
