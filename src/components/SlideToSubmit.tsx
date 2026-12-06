import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { ChevronsRight, Loader2, Stamp } from 'lucide-react';

interface SlideToSubmitProps {
  isSubmitting: boolean;
  resetSignal: number;
  onTriggerSubmit: () => void;
}

const THUMB_SIZE = 46;
const TRACK_PADDING = 5;

export function SlideToSubmit({
  isSubmitting,
  resetSignal,
  onTriggerSubmit,
}: SlideToSubmitProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const prevResetSignalRef = useRef(resetSignal);
  const [maxDrag, setMaxDrag] = useState(220);
  const [isCompleted, setIsCompleted] = useState(false);

  const x = useMotionValue(0);
  const progress = useTransform(x, [0, Math.max(maxDrag, 1)], [0, 1]);
  const promptOpacity = useTransform(progress, [0, 0.45], [1, 0]);
  const readyOpacity = useTransform(progress, [0.55, 0.9], [0, 1]);

  useEffect(() => {
    const updateWidth = () => {
      if (!trackRef.current) return;
      const available = trackRef.current.clientWidth - THUMB_SIZE - TRACK_PADDING * 2;
      setMaxDrag(Math.max(80, available));
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    if (trackRef.current) {
      observer.observe(trackRef.current);
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (isSubmitting) {
      setIsCompleted(true);
      animate(x, maxDrag, { type: 'spring', stiffness: 420, damping: 30 });
    }
  }, [isSubmitting, maxDrag, x]);

  useEffect(() => {
    if (resetSignal !== prevResetSignalRef.current) {
      prevResetSignalRef.current = resetSignal;
      setIsCompleted(false);
      animate(x, 0, { type: 'spring', stiffness: 450, damping: 28 });
    }
  }, [resetSignal, x]);

  const completeSlide = () => {
    if (isSubmitting || isCompleted) return;
    setIsCompleted(true);
    animate(x, maxDrag, { type: 'spring', stiffness: 420, damping: 30 });
    onTriggerSubmit();
  };

  const handleDragEnd = () => {
    if (isSubmitting || isCompleted) return;
    if (x.get() >= maxDrag * 0.7) {
      completeSlide();
    } else {
      animate(x, 0, { type: 'spring', stiffness: 460, damping: 30 });
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      completeSlide();
    }
  };

  return (
    <div className="flex-1 w-full">
      <div
        ref={trackRef}
        className="relative h-14 w-full rounded-2xl border-2 border-slate-900 bg-white shadow-[4px_4px_0px_#0F172A] overflow-hidden select-none"
      >
        {/* Composited ink fill bar */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX: progress, transformOrigin: 'left center' }}
          className="absolute inset-0 bg-blue-600/15 pointer-events-none"
        />

        {/* Centered track prompt */}
        <motion.div
          style={{ opacity: isSubmitting || isCompleted ? 0 : promptOpacity }}
          className="absolute inset-0 flex items-center justify-center pl-10 pr-4 pointer-events-none"
        >
          <span className="font-display text-sm sm:text-[15px] font-bold text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
            <span>Slide to stamp &amp; submit</span>
            <ChevronsRight className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
          </span>
        </motion.div>

        {/* Release ready label */}
        <motion.div
          style={{ opacity: isSubmitting || isCompleted ? 1 : readyOpacity }}
          className="absolute inset-0 flex items-center justify-center pr-12 pl-4 pointer-events-none"
        >
          <span className="font-display text-sm sm:text-[15px] font-bold text-blue-700 whitespace-nowrap">
            {isSubmitting ? 'Stamping & saving pass...' : 'Release to submit'}
          </span>
        </motion.div>

        {/* Draggable Stamp Handle */}
        <motion.div
          role="slider"
          tabIndex={0}
          aria-label="Slide right to submit form"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={isCompleted || isSubmitting ? 100 : 0}
          aria-valuetext={isSubmitting ? 'Submitting form' : 'Drag right to submit'}
          onKeyDown={handleKeyDown}
          drag={isSubmitting || isCompleted ? false : 'x'}
          dragConstraints={{ left: 0, right: maxDrag }}
          dragElastic={0.04}
          dragMomentum={false}
          onDragEnd={handleDragEnd}
          whileDrag={{ scale: 1.04 }}
          style={{ x, left: TRACK_PADDING, top: 3, touchAction: 'none' }}
          className={`absolute w-[46px] h-[46px] rounded-xl border-2 border-slate-900 flex items-center justify-center shadow-[2px_2px_0px_#0F172A] transition-colors ${
            isSubmitting || isCompleted
              ? 'bg-emerald-400 text-slate-900 cursor-wait'
              : 'bg-amber-300 hover:bg-amber-400 text-slate-900 cursor-grab active:cursor-grabbing'
          } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700`}
        >
          {isSubmitting ? (
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          ) : (
            <Stamp className="w-5 h-5" aria-hidden="true" />
          )}
        </motion.div>
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500 text-center sm:text-right">
        Drag the stamp across or press <span className="font-mono-tabular font-medium">Enter</span> to submit
      </p>
    </div>
  );
}
