"use client";
import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  LazyMotion,
  domAnimation,
  m,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import {
  CalendarDays,
  Download,
  MapPin,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import type { Event } from '@/lib/types';
import { displayDate } from '@/lib/dates';
import { eventPublicUrl } from '@/lib/whatsapp-invite';
import {
  createHolographicPassStory,
  formatPassNumber,
  passSerialCode,
  passStoryFilename,
} from '@/lib/holographic-pass-story';

export function HolographicPassModal({
  open,
  event,
  attendeeNumber,
  onClose,
}: {
  open: boolean;
  event: Event;
  attendeeNumber: number;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rotateY = useSpring(rawX, { stiffness: 220, damping: 22 });
  const rotateX = useSpring(rawY, { stiffness: 220, damping: 22 });

  const [glare, setGlare] = useState({ x: 50, y: 35, active: false });
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const cardRef = useRef<HTMLDivElement>(null);

  const eventUrl =
    typeof window !== 'undefined'
      ? eventPublicUrl(event.slug, window.location.href)
      : `/evento/${event.slug}`;

  useEffect(() => {
    if (!open) return;
    let mounted = true;
    setStatus('');
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(eventUrl, {
          width: 180,
          margin: 2,
          errorCorrectionLevel: 'L',
          color: { dark: '#090a10', light: '#ffffff' },
        }),
      )
      .then((url) => {
        if (mounted) setQrDataUrl(url);
      })
      .catch(() => {});

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      mounted = false;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, eventUrl, onClose]);

  // Suporte suave ao giro do celular (giroscópio) quando aberto
  useEffect(() => {
    if (!open || reduceMotion || typeof window === 'undefined') return;
    const onOrientation = (ev: DeviceOrientationEvent) => {
      if (ev.gamma === null || ev.beta === null) return;
      const clampedGamma = Math.max(-25, Math.min(25, ev.gamma));
      const clampedBeta = Math.max(-25, Math.min(25, ev.beta - 45));
      rawX.set((clampedGamma / 25) * 12);
      rawY.set((-clampedBeta / 25) * 10);
      setGlare({
        x: 50 + (clampedGamma / 25) * 38,
        y: 50 + (clampedBeta / 25) * 38,
        active: true,
      });
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [open, reduceMotion, rawX, rawY]);

  const updateTilt = (clientX: number, clientY: number) => {
    if (reduceMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (clientX - rect.left) / rect.width;
    const py = (clientY - rect.top) / rect.height;
    rawX.set((px - 0.5) * 22);
    rawY.set((0.5 - py) * 18);
    setGlare({
      x: Math.round(px * 100),
      y: Math.round(py * 100),
      active: true,
    });
  };

  const resetTilt = () => {
    rawX.set(0);
    rawY.set(0);
    setGlare((g) => ({ ...g, active: false }));
  };

  const downloadOrShareStory = async (mode: 'download' | 'share') => {
    if (busy) return;
    setBusy(true);
    setStatus('');
    try {
      const blob = await createHolographicPassStory(
        event,
        attendeeNumber,
        eventUrl,
      );
      const filename = passStoryFilename(event);
      const file = new File([blob], filename, { type: 'image/png' });

      if (
        mode === 'share' &&
        typeof navigator !== 'undefined' &&
        navigator.share &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `Eu vou: ${event.title}`,
        });
        setStatus('Menu de compartilhamento aberto!');
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        setStatus(
          mode === 'share'
            ? 'Passe baixado! Publique nos seus Stories do Instagram.'
            : 'Passe 1080×1920 baixado!',
        );
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        setStatus('Não foi possível gerar a imagem agora.');
      }
    } finally {
      setBusy(false);
    }
  };

  const cover = event.cover_url || event.gallery?.[0];

  return (
    <LazyMotion features={domAnimation} strict>
      <AnimatePresence>
        {open && (
          <m.div
            className="holo-pass-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`Passe confirmado para ${event.title}`}
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
          >
            <m.div
              className="holo-pass-shell"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 0.94, y: 12 }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 320, damping: 26 }
              }
            >
              <div className="holo-pass-modal-top">
                <span>
                  <Sparkles size={15} aria-hidden="true" /> SEU PASSE HOLOGRÁFICO
                </span>
                <button
                  type="button"
                  className="holo-pass-close"
                  aria-label="Fechar passe"
                  onClick={onClose}
                >
                  <X size={19} aria-hidden="true" />
                </button>
              </div>

              <div className="holo-pass-stage">
                <m.div
                  ref={cardRef}
                  className="holo-ticket"
                  style={
                    reduceMotion
                      ? undefined
                      : {
                          rotateX,
                          rotateY,
                          ['--glare-x' as string]: `${glare.x}%`,
                          ['--glare-y' as string]: `${glare.y}%`,
                        }
                  }
                  onPointerMove={(e) => updateTilt(e.clientX, e.clientY)}
                  onPointerLeave={resetTilt}
                >
                  <div
                    className={
                      'holo-ticket-foil' + (glare.active ? ' is-active' : '')
                    }
                    aria-hidden="true"
                  />
                  <div className="holo-ticket-glare" aria-hidden="true" />

                  <div className="holo-ticket-header">
                    <span className="holo-ticket-brand">TÁ ROLANDO · VIP</span>
                    <strong className="holo-ticket-num">
                      PRESENÇA {formatPassNumber(attendeeNumber)}
                    </strong>
                  </div>

                  <div className="holo-ticket-cover">
                    {cover ? (
                      <img src={cover} alt={event.title} />
                    ) : (
                      <div className="holo-ticket-cover-fallback">
                        <span>EU VOU!</span>
                      </div>
                    )}
                  </div>

                  <div className="holo-ticket-info">
                    <span className="eyebrow">
                      {event.categories?.name || 'Ipatinga'}
                    </span>
                    <h3>{event.title}</h3>
                    <p>
                      <CalendarDays size={14} aria-hidden="true" />{' '}
                      {displayDate(event.starts_at, event.time_tbd)}
                    </p>
                    <p>
                      <MapPin size={14} aria-hidden="true" /> {event.venue_name}
                      {event.neighborhood ? ` · ${event.neighborhood}` : ''}
                    </p>
                  </div>

                  <div className="holo-ticket-divider" aria-hidden="true">
                    <i className="notch-left" />
                    <span className="dashed-line" />
                    <i className="notch-right" />
                  </div>

                  <div className="holo-ticket-stub">
                    <div>
                      <small>CÓDIGO DE PRESENÇA</small>
                      <strong>{passSerialCode(event.id, attendeeNumber)}</strong>
                      <span>
                        {event.is_free
                          ? 'Entrada gratuita'
                          : event.price || 'Consulte ingresso oficial'}
                      </span>
                    </div>
                    {qrDataUrl && (
                      <img
                        className="holo-ticket-qr"
                        src={qrDataUrl}
                        alt="QR Code do evento"
                      />
                    )}
                  </div>
                </m.div>
              </div>

              <p className="holo-pass-hint">
                Incline com o dedo ou mouse para ver o reflexo holográfico.
                <br />
                <small>
                  Passe social colecionável — não substitui ingresso oficial.
                </small>
              </p>

              <div className="holo-pass-actions">
                <button
                  type="button"
                  className="button lime-button"
                  disabled={busy}
                  onClick={() => void downloadOrShareStory('download')}
                >
                  <Download size={16} aria-hidden="true" />
                  {busy ? 'Gerando Story…' : 'Baixar pros Stories'}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() => void downloadOrShareStory('share')}
                >
                  <Share2 size={16} aria-hidden="true" />
                  Compartilhar
                </button>
              </div>

              {status && (
                <p className="holo-pass-status" role="status">
                  {status}
                </p>
              )}
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}
