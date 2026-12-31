import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  MapPin,
  Maximize2,
  Navigation,
  RefreshCw,
  X,
} from 'lucide-react';
import { PHOTO_SPOTS, type PhotoSpot } from '../game/worldLayout';

function triggerImageDownload(src: string, filename: string) {
  const link = document.createElement('a');
  link.href = src;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

interface GalleryModalProps {
  photos: Record<string, string>;
  onCaptureSpot: (spotId: string) => void;
  onCaptureAll: (onProgress: (done: number) => void, signal: AbortSignal) => Promise<void>;
  onSetWaypoint: (spot: PhotoSpot) => void;
  onTeleportToSpot: (spot: PhotoSpot) => void;
  onClose: () => void;
}

export function GalleryModal({
  photos,
  onCaptureSpot,
  onCaptureAll,
  onSetWaypoint,
  onTeleportToSpot,
  onClose,
}: GalleryModalProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [filter, setFilter] = useState<'all' | 'captured' | 'pending'>('all');
  const [batchProgress, setBatchProgress] = useState<number | null>(null);
  const batchRef = useRef<AbortController | null>(null);
  useEffect(() => () => batchRef.current?.abort(), []);

  const handleCaptureAll = async () => {
    if (batchRef.current) return;
    const controller = new AbortController();
    batchRef.current = controller;
    setBatchProgress(0);
    try { await onCaptureAll(setBatchProgress, controller.signal); }
    finally { batchRef.current = null; if (!controller.signal.aborted) setBatchProgress(null); }
  };
  const captureSpot = (id: string) => { if (batchProgress === null) onCaptureSpot(id); };


  const capturedList = PHOTO_SPOTS.filter((s) => Boolean(photos[s.id]));
  const capturedCount = capturedList.length;
  const capturedIndices = PHOTO_SPOTS.flatMap((spot, index) => photos[spot.id] ? [index] : []);
  const step = (delta: number) => setActiveIndex(prev => {
    if (prev === null || !capturedIndices.length) return null;
    const i = capturedIndices.indexOf(prev);
    return capturedIndices[(i + delta + capturedIndices.length) % capturedIndices.length];
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeIndex !== null) setActiveIndex(null);
        else onClose();
      } else if (activeIndex !== null && e.key === 'ArrowRight') {
        step(1);
      } else if (activeIndex !== null && e.key === 'ArrowLeft') {
        step(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, onClose, photos]);

  const handleDownloadAll = () => {
    if (downloadingAll || capturedList.length === 0) return;
    setDownloadingAll(true);
    capturedList.forEach((spot, idx) => {
      window.setTimeout(() => {
        const src = photos[spot.id];
        if (src) triggerImageDownload(src, spot.filename);
        if (idx === capturedList.length - 1) {
          setDownloadingAll(false);
        }
      }, idx * 280);
    });
  };

  const activeSpot = activeIndex !== null ? PHOTO_SPOTS[activeIndex] : null;
  const activeSrc = activeSpot ? photos[activeSpot.id] : null;

  return (
    <div className="map-modal-overlay fixed inset-0 z-30 flex items-center justify-center bg-black/85">
      <div className="gallery-panel flex h-full min-h-0 w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#090d16] shadow-2xl">
        {/* Header */}
        <div className="gallery-header flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-sky-400">
              <span>Capturas do jogo</span>
              <span className="text-slate-500">·</span>
              <span className="text-amber-300">
                {capturedCount}/{PHOTO_SPOTS.length} coletadas
              </span>
            </div>
            <h2 className="font-display text-xl font-bold italic text-white sm:text-2xl">
              Panoramas de Aramar
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCaptureAll()}
              disabled={batchProgress !== null}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
            >
              <Camera className="h-4 w-4 text-sky-300" />
              {batchProgress === null ? 'Capturar todas' : `Capturando ${batchProgress}/${PHOTO_SPOTS.length}`}
            </button>
            <button
              type="button"
              onClick={handleDownloadAll}
              disabled={downloadingAll || capturedCount === 0}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              {downloadingAll ? 'Baixando...' : `Baixar (${capturedCount})`}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar galeria"
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:border-white/30 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 border-b border-white/10 px-3 py-1.5">
          {([{id:'all',label:'Todas'},{id:'captured',label:'Capturadas'},{id:'pending',label:'Pendentes'}] as const).map(item => (
            <button key={item.id} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold ${filter === item.id ? 'bg-amber-500 text-slate-950' : 'bg-white/6 text-slate-300'}`}>{item.label}</button>
          ))}
        </div>
        <div className="gallery-grid custom-scroll grid min-h-0 flex-1 content-start grid-cols-1 gap-3 overflow-y-auto p-3 sm:grid-cols-2 lg:grid-cols-3">
          {PHOTO_SPOTS.map((spot, idx) => {
            const imgSrc = photos[spot.id];
            const isCollected = Boolean(imgSrc);
            if (filter === 'captured' && !isCollected || filter === 'pending' && isCollected) return null;
            return (
              <article
                key={spot.id}
                className={`group flex flex-col overflow-hidden rounded-xl border bg-[#0e1422] transition-colors ${
                  isCollected
                    ? 'border-emerald-400/35 hover:border-emerald-400/70'
                    : 'border-white/12 hover:border-sky-400/50'
                }`}
              >
                {isCollected && imgSrc ? (
                  <button
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className="gallery-thumb relative aspect-video w-full overflow-hidden bg-black cursor-pointer"
                    aria-label={`Ampliar ${spot.name}`}
                  >
                    <img
                      src={imgSrc}
                      alt={spot.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" decoding="async"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/30 to-transparent px-3 pb-2 pt-6">
                      <span className="flex items-center gap-1 text-[10px] font-semibold tracking-wide text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {spot.tag}
                      </span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-black/60 text-white/90">
                        <Maximize2 className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="gallery-thumb relative flex aspect-video w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0b1526] via-[#0e1c30] to-[#0a101d] px-4 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/12 text-sky-300">
                      <Camera className="h-6 w-6" />
                    </div>
                    <span className="text-[11px] font-semibold tracking-wide text-sky-300">
                      {spot.tag}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Checkpoint ainda não fotografado
                    </span>
                  </div>
                )}

                <div className="gallery-card-data flex flex-1 flex-col justify-between gap-2 p-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">{spot.name}</h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                      {spot.description}
                    </p>
                  </div>

                  {isCollected && imgSrc ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:border-white/30 cursor-pointer whitespace-nowrap"
                      >
                        <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
                        Ver
                      </button>
                      <button
                        type="button"
                        disabled={batchProgress !== null}
                        onClick={() => captureSpot(spot.id)}
                        title="Refazer foto com o horário/neblina atuais"
                        className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/22 cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Refazer
                      </button>
                      <a
                        href={imgSrc}
                        download={spot.filename}
                        className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Baixar
                      </a>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSetWaypoint(spot)}
                        className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:border-sky-400/50 cursor-pointer whitespace-nowrap"
                      >
                        <MapPin className="h-3.5 w-3.5 text-sky-400" />
                        GPS
                      </button>
                      <button
                        type="button"
                        onClick={() => onTeleportToSpot(spot)}
                        className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:border-amber-400/50 cursor-pointer whitespace-nowrap"
                      >
                        <Navigation className="h-3.5 w-3.5 text-amber-300" />
                        Ir
                      </button>
                      <button
                        type="button"
                        disabled={batchProgress !== null}
                        onClick={() => captureSpot(spot.id)}
                        className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Fotografar
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Fullscreen Lightbox Viewer */}
      {activeSpot && activeIndex !== null && activeSrc && (
        <div
          className="map-modal-overlay fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/95"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="gallery-lightbox flex h-full min-h-0 w-full max-w-6xl flex-col gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-emerald-400">{activeSpot.tag}</div>
                <h3 className="font-display truncate text-lg font-bold text-white sm:text-xl">
                  {activeSpot.name}
                </h3>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={batchProgress !== null}
                  onClick={() => captureSpot(activeSpot.id)}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="h-4 w-4" />
                  Refazer
                </button>
                <a
                  href={activeSrc}
                  download={activeSpot.filename}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  Baixar JPG
                </a>
                <button
                  type="button"
                  onClick={() => setActiveIndex(null)}
                  aria-label="Fechar visualização"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/20 text-white hover:border-white/40 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-black shadow-2xl">
              <img
                src={activeSrc}
                alt={activeSpot.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
              <button
                type="button"
                aria-label="Imagem anterior"
                onClick={() => step(-1)}
                className="absolute left-2.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/70 text-white hover:border-amber-400 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Próxima imagem"
                onClick={() => step(1)}
                className="absolute right-2.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/70 text-white hover:border-amber-400 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <p className="gallery-photo-description shrink-0 text-center text-xs text-slate-300">{activeSpot.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}
