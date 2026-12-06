import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import {
  AlertCircle,
  ChevronsRight,
  GripVertical,
  Loader2,
  RotateCcw,
  Scissors,
} from 'lucide-react';
import type { FormErrors, FormField, FormSubmission, FormValues } from '../types/form.ts';
import {
  EMPTY_FORM_VALUES,
  hasAnyFormInput,
  validateField,
  validateForm,
} from '../utils/formValidation.ts';
import { getInitials, getPassPalette } from './StudentPassCard.tsx';

interface RegistrationFormProps {
  onSuccess: (submission: FormSubmission) => void;
}

const TEAR_THRESHOLD_PX = 64;

export function RegistrationForm({ onSuccess }: RegistrationFormProps) {
  const [values, setValues] = useState<FormValues>(EMPTY_FORM_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [errorShakeKey, setErrorShakeKey] = useState(0);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRipped, setIsRipped] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const nimInputRef = useRef<HTMLInputElement>(null);
  const univInputRef = useRef<HTMLInputElement>(null);
  const kelasInputRef = useRef<HTMLInputElement>(null);
  const kesanInputRef = useRef<HTMLTextAreaElement>(null);

  const stubX = useMotionValue(0);
  const stubY = useMotionValue(0);
  const stubOpacity = useMotionValue(1);
  const stubRotate = useTransform(stubX, [0, 120], [0, 10]);
  const tearProgress = useTransform(stubX, [0, TEAR_THRESHOLD_PX], [0, 1]);

  const palette = getPassPalette(values.name);
  const initials = getInitials(values.name);
  const completedCount = [
    values.name,
    values.nim,
    values.univ,
    values.kelas,
    values.kesanPesan,
  ].filter((v) => v.trim().length > 0).length;

  useEffect(() => {
    // Only auto-focus on desktop so mobile soft keyboard doesn't jump on initial load
    if (window.matchMedia('(min-width: 768px)').matches) {
      nameInputRef.current?.focus();
    }
  }, []);

  const resetStubPosition = () => {
    setIsRipped(false);
    animate(stubX, 0, { type: 'spring', stiffness: 460, damping: 28 });
    animate(stubY, 0, { type: 'spring', stiffness: 460, damping: 28 });
    animate(stubOpacity, 1, { duration: 0.18 });
  };

  const focusFirstError = (nextErrors: FormErrors) => {
    const order: Array<{
      field: FormField;
      ref: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
    }> = [
      { field: 'name', ref: nameInputRef },
      { field: 'nim', ref: nimInputRef },
      { field: 'univ', ref: univInputRef },
      { field: 'kelas', ref: kelasInputRef },
      { field: 'kesanPesan', ref: kesanInputRef },
    ];
    for (const item of order) {
      if (nextErrors[item.field]) {
        item.ref.current?.focus();
        break;
      }
    }
  };

  const handleFieldChange = (field: FormField, nextValue: string) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setServerError(null);

    if (touched[field] || submitAttempted || errors[field]) {
      const fieldError = validateField(field, nextValue);
      setErrors((prev) => {
        const updated = { ...prev };
        if (fieldError) {
          updated[field] = fieldError;
        } else {
          delete updated[field];
        }
        return updated;
      });
    }
  };

  const handleFieldBlur = (field: FormField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const fieldError = validateField(field, values[field]);
    setErrors((prev) => {
      const updated = { ...prev };
      if (fieldError) {
        updated[field] = fieldError;
      } else {
        delete updated[field];
      }
      return updated;
    });
  };

  const triggerRipAndSubmit = async () => {
    if (isSubmitting) return;

    setSubmitAttempted(true);
    setServerError(null);

    const validation = validateForm(values);
    if (!validation.valid) {
      setErrors(validation.errors);
      setErrorShakeKey((k) => k + 1);
      resetStubPosition();
      focusFirstError(validation.errors);
      return;
    }

    setErrors({});
    setIsRipped(true);
    setIsSubmitting(true);

    // Animate right-hand ticket stub tearing off and away
    animate(stubX, 160, { duration: 0.24, ease: [0.16, 1, 0.3, 1] });
    animate(stubY, 28, { duration: 0.24, ease: [0.16, 1, 0.3, 1] });
    animate(stubOpacity, 0, { duration: 0.22, ease: 'easeOut' });

    let succeeded = false;

    try {
      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.normalized),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data?.errors && typeof data.errors === 'object') {
          setErrors(data.errors as FormErrors);
          setErrorShakeKey((k) => k + 1);
          focusFirstError(data.errors as FormErrors);
        }
        setServerError(data?.error || 'Could not submit your pass. Please review your entries.');
        resetStubPosition();
        return;
      }

      succeeded = true;
      onSuccess(data.submission as FormSubmission);
    } catch {
      setServerError('Network error while saving your pass. Please check your connection and try again.');
      resetStubPosition();
    } finally {
      if (!succeeded) {
        setIsSubmitting(false);
      }
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void triggerRipAndSubmit();
  };

  const handleStubDragEnd = () => {
    if (isSubmitting || isRipped) return;
    if (stubX.get() >= TEAR_THRESHOLD_PX) {
      void triggerRipAndSubmit();
    } else {
      resetStubPosition();
    }
  };

  const handleStubKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      void triggerRipAndSubmit();
    }
  };

  const handleClearConfirmed = () => {
    setValues(EMPTY_FORM_VALUES);
    setErrors({});
    setTouched({});
    setSubmitAttempted(false);
    setServerError(null);
    setShowClearConfirm(false);
    resetStubPosition();
  };

  const handleClearClick = () => {
    if (!hasAnyFormInput(values)) {
      handleClearConfirmed();
      return;
    }
    setShowClearConfirm(true);
  };

  const hasErrors = Object.keys(errors).length > 0;
  const hasAnyInput = hasAnyFormInput(values);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20, scale: 0.96 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-4xl mx-auto w-full"
    >
      {/* Compact Header Strip */}
      <div className="mb-3.5 sm:mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-1.5">
        <div>
          <h1 className="font-display text-xl sm:text-[30px] font-extrabold tracking-tight text-slate-900 leading-tight text-balance">
            Student Check-In Pass
          </h1>
          <p className="mt-0.5 text-xs sm:text-[15px] text-slate-600">
            Fill the ticket directly, then rip the right stub off to submit.
          </p>
        </div>
        <span className="text-[11px] sm:text-xs text-slate-500 whitespace-nowrap shrink-0">
          <span className="text-red-600 font-bold" aria-hidden="true">*</span> Required field
        </span>
      </div>

      {/* Horizontal Ticket Card with Always-Right Rip-Off Stub (Phone & Desktop) */}
      <form onSubmit={handleSubmit} noValidate>
        <motion.div
          key={`ticket-shake-${errorShakeKey}`}
          animate={
            submitAttempted && (hasErrors || Boolean(serverError))
              ? { x: [0, -6, 6, -4, 4, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.34 }}
          className="flex flex-row items-stretch relative"
        >
          {/* Main Fillable Pass Body (Left) */}
          <section
            aria-label="Fillable student check-in card"
            className="flex-1 min-w-0 bg-white border-2 border-slate-900 rounded-l-2xl shadow-[4px_4px_0px_#0F172A] sm:shadow-[6px_6px_0px_#0F172A] flex flex-col overflow-hidden relative z-10"
          >
            {/* Dynamic Top Color Band */}
            <div
              className="px-3.5 sm:px-5 py-3 sm:py-4 border-b-2 border-slate-900 flex items-center justify-between gap-2 transition-colors duration-300"
              style={{ backgroundColor: palette.bg }}
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div
                  className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl border-2 border-slate-900 flex items-center justify-center font-display font-extrabold text-sm sm:text-base shrink-0 bg-white shadow-[2px_2px_0px_#0F172A]"
                  style={{ color: palette.fg }}
                >
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="font-mono-tabular text-[10px] sm:text-[11px] font-semibold text-slate-700 truncate">
                    CHECK-IN PASS
                  </p>
                  <p className="font-display text-xs sm:text-base font-bold text-slate-900 truncate">
                    Student Card
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {hasAnyInput && (
                  <button
                    type="button"
                    onClick={handleClearClick}
                    disabled={isSubmitting}
                    aria-label="Clear card fields"
                    className="min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-3 py-1 text-xs font-semibold text-slate-800 bg-white/90 hover:bg-white border-2 border-slate-900 rounded-lg shadow-[2px_2px_0px_#0F172A] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Clear</span>
                  </button>
                )}

                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 36 36"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0 hidden sm:block"
                >
                  <circle cx="18" cy="18" r="15" fill="white" stroke="#0F172A" strokeWidth="2" />
                  <path
                    d="M18 7L21.5 14.5L29 18L21.5 21.5L18 29L14.5 21.5L7 18L14.5 14.5L18 7Z"
                    fill={palette.shape}
                    stroke="#0F172A"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            {/* Direct Card Inputs */}
            <div className="p-3.5 sm:p-5 flex-1 space-y-3 sm:space-y-4">
              {(serverError || (submitAttempted && hasErrors)) && (
                <div
                  role="alert"
                  className="bg-red-50 border-2 border-red-600 rounded-xl px-3 py-2 flex items-start gap-2 text-xs text-red-900"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="font-semibold leading-snug">
                    {serverError || 'Please enter your Name before ripping the ticket stub.'}
                  </p>
                </div>
              )}

              {/* 01 · NAME (Required) */}
              <div>
                <label
                  htmlFor="field-name"
                  className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-tabular font-semibold text-slate-500"
                >
                  <span>
                    01 · NAME <span className="text-red-600 font-bold" aria-hidden="true">*</span>
                  </span>
                  <span className="text-blue-700 font-sans font-medium">Required</span>
                </label>
                <input
                  ref={nameInputRef}
                  id="field-name"
                  name="name"
                  type="text"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'field-name-error' : undefined}
                  autoComplete="name"
                  placeholder="Your full name"
                  value={values.name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  onBlur={() => handleFieldBlur('name')}
                  className={`mt-1 w-full min-h-[44px] px-3 py-2 font-display text-base sm:text-lg font-bold text-slate-900 rounded-xl border-2 transition-colors placeholder:font-sans placeholder:font-normal placeholder:text-sm sm:placeholder:text-base placeholder:text-slate-400 focus:outline-none ${
                    errors.name
                      ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600'
                      : 'bg-slate-50/80 border-slate-300 focus:bg-white focus:border-blue-600'
                  }`}
                />
                {errors.name && (
                  <p
                    id="field-name-error"
                    role="alert"
                    className="mt-1 flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-red-600"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{errors.name}</span>
                  </p>
                )}
              </div>

              {/* 02 · NIM & 04 · KELAS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                <div>
                  <label
                    htmlFor="field-nim"
                    className="block text-[10px] sm:text-[11px] font-mono-tabular font-semibold text-slate-500"
                  >
                    02 · NIM <span className="font-sans font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    ref={nimInputRef}
                    id="field-nim"
                    name="nim"
                    type="text"
                    inputMode="text"
                    aria-invalid={Boolean(errors.nim)}
                    aria-describedby={errors.nim ? 'field-nim-error' : undefined}
                    placeholder="e.g., 13522048"
                    value={values.nim}
                    onChange={(e) => handleFieldChange('nim', e.target.value)}
                    onBlur={() => handleFieldBlur('nim')}
                    className={`mt-1 w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono-tabular font-medium text-slate-900 rounded-xl border-2 transition-colors placeholder:font-sans placeholder:font-normal placeholder:text-sm placeholder:text-slate-400 focus:outline-none ${
                      errors.nim
                        ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600'
                        : 'bg-slate-50/80 border-slate-300 focus:bg-white focus:border-blue-600'
                    }`}
                  />
                  {errors.nim && (
                    <p
                      id="field-nim-error"
                      role="alert"
                      className="mt-1 flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-red-600"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.nim}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="field-kelas"
                    className="block text-[10px] sm:text-[11px] font-mono-tabular font-semibold text-slate-500"
                  >
                    04 · KELAS <span className="font-sans font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    ref={kelasInputRef}
                    id="field-kelas"
                    name="kelas"
                    type="text"
                    aria-invalid={Boolean(errors.kelas)}
                    aria-describedby={errors.kelas ? 'field-kelas-error' : undefined}
                    placeholder="e.g., IF-45-01"
                    value={values.kelas}
                    onChange={(e) => handleFieldChange('kelas', e.target.value)}
                    onBlur={() => handleFieldBlur('kelas')}
                    className={`mt-1 w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-medium text-slate-900 rounded-xl border-2 transition-colors placeholder:font-normal placeholder:text-sm placeholder:text-slate-400 focus:outline-none ${
                      errors.kelas
                        ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600'
                        : 'bg-slate-50/80 border-slate-300 focus:bg-white focus:border-blue-600'
                    }`}
                  />
                  {errors.kelas && (
                    <p
                      id="field-kelas-error"
                      role="alert"
                      className="mt-1 flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-red-600"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.kelas}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* 03 · UNIV */}
              <div>
                <label
                  htmlFor="field-univ"
                  className="block text-[10px] sm:text-[11px] font-mono-tabular font-semibold text-slate-500"
                >
                  03 · UNIV <span className="font-sans font-normal text-slate-400">(Optional)</span>
                </label>
                <input
                  ref={univInputRef}
                  id="field-univ"
                  name="univ"
                  type="text"
                  autoComplete="organization"
                  aria-invalid={Boolean(errors.univ)}
                  aria-describedby={errors.univ ? 'field-univ-error' : undefined}
                  placeholder="e.g., Institut Teknologi Bandung"
                  value={values.univ}
                  onChange={(e) => handleFieldChange('univ', e.target.value)}
                  onBlur={() => handleFieldBlur('univ')}
                  className={`mt-1 w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-medium text-slate-900 rounded-xl border-2 transition-colors placeholder:font-normal placeholder:text-sm placeholder:text-slate-400 focus:outline-none ${
                    errors.univ
                      ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600'
                      : 'bg-slate-50/80 border-slate-300 focus:bg-white focus:border-blue-600'
                  }`}
                />
                {errors.univ && (
                  <p
                    id="field-univ-error"
                    role="alert"
                    className="mt-1 flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-red-600"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{errors.univ}</span>
                  </p>
                )}
              </div>

              {/* 05 · KESAN & PESAN */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="field-kesan"
                    className="block text-[10px] sm:text-[11px] font-mono-tabular font-semibold text-slate-500"
                  >
                    05 · KESAN &amp; PESAN{' '}
                    <span className="font-sans font-normal text-slate-400">(Optional)</span>
                  </label>
                  <span className="font-mono-tabular text-[10px] sm:text-[11px] text-slate-400">
                    {values.kesanPesan.length}/500
                  </span>
                </div>
                <textarea
                  ref={kesanInputRef}
                  id="field-kesan"
                  name="kesanPesan"
                  rows={2}
                  maxLength={520}
                  aria-invalid={Boolean(errors.kesanPesan)}
                  aria-describedby={errors.kesanPesan ? 'field-kesan-error' : undefined}
                  placeholder="Tuliskan kesan & pesanmu..."
                  value={values.kesanPesan}
                  onChange={(e) => handleFieldChange('kesanPesan', e.target.value)}
                  onBlur={() => handleFieldBlur('kesanPesan')}
                  className={`mt-1 w-full px-3 py-2 text-base sm:text-sm text-slate-900 rounded-xl border-2 transition-colors placeholder:text-sm placeholder:text-slate-400 focus:outline-none resize-y min-h-[72px] sm:min-h-[82px] ${
                    errors.kesanPesan
                      ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600'
                      : 'bg-slate-50/80 border-slate-300 focus:bg-white focus:border-blue-600'
                  }`}
                />
                {errors.kesanPesan && (
                  <p
                    id="field-kesan-error"
                    role="alert"
                    className="mt-1 flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-red-600"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{errors.kesanPesan}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Bottom Punch Meter */}
            <div className="px-3.5 sm:px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
              <span className="text-slate-600">
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {completedCount}/5
                </span>{' '}
                filled
              </span>

              <div className="flex items-center gap-1 sm:gap-1.5" aria-hidden="true">
                {[
                  values.name,
                  values.nim,
                  values.univ,
                  values.kelas,
                  values.kesanPesan,
                ].map((val, idx) => {
                  const filled = val.trim().length > 0;
                  return (
                    <motion.span
                      key={idx}
                      animate={{ scale: filled ? [1, 1.25, 1] : 1 }}
                      transition={{ duration: 0.25 }}
                      className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border-2 border-slate-900 transition-colors ${
                        filled ? 'bg-amber-400' : 'bg-white'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          {/* Right Detachable Ticket Stub — Always on the Right (Phone & Desktop) */}
          <div className="w-[88px] sm:w-52 md:w-64 shrink-0 relative flex">
            {/* Underlying Torn Slot Backdrop revealed as the stub is pulled right */}
            <div
              aria-hidden="true"
              className="absolute inset-0 border-2 border-dashed border-slate-400 bg-slate-200/65 rounded-r-2xl flex flex-col items-center justify-center p-2 sm:p-4 text-center"
            >
              {isSubmitting ? (
                <div className="flex flex-col items-center gap-1.5 text-emerald-800">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="font-display text-[11px] sm:text-xs font-bold leading-tight">
                    Sending...
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 text-slate-500">
                  <Scissors className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="font-display text-[10px] sm:text-xs font-bold uppercase tracking-wider leading-tight">
                    Release
                  </span>
                </div>
              )}
            </div>

            {/* Draggable Tear-Off Ticket Stub */}
            <motion.div
              role="button"
              tabIndex={0}
              aria-label="Right ticket stub. Drag right or press Enter to rip off and submit"
              onKeyDown={handleStubKeyDown}
              drag={isSubmitting || isRipped ? false : 'x'}
              dragConstraints={{ left: 0, right: 120 }}
              dragElastic={{ left: 0.02, right: 0.25 }}
              dragMomentum={false}
              onDragEnd={handleStubDragEnd}
              whileDrag={{ scale: 1.02 }}
              style={{
                x: stubX,
                y: stubY,
                rotate: stubRotate,
                opacity: stubOpacity,
                transformOrigin: 'top left',
                touchAction: 'pan-y',
              }}
              className={`relative z-20 w-full bg-white border-2 border-l-0 border-slate-900 rounded-r-2xl shadow-[4px_4px_0px_#0F172A] sm:shadow-[6px_6px_0px_#0F172A] flex flex-col justify-between select-none ${
                isSubmitting ? 'cursor-wait' : 'cursor-grab active:cursor-grabbing'
              } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700`}
            >
              {/* Vertical Perforated Tear Seam */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-0 border-l-2 border-dashed border-slate-400 flex flex-col items-center justify-between pointer-events-none"
              >
                <div className="w-4 h-4 sm:w-5 sm:h-5 -mt-2.5 -ml-2 sm:-ml-2.5 rounded-full bg-[#F6F7FB] border-2 border-slate-900 shrink-0" />
                <div className="flex items-center justify-center w-6 h-6 -ml-3 rounded-full bg-amber-300 border-2 border-slate-900 text-slate-900 shadow-[1px_1px_0px_#0F172A]">
                  <Scissors className="w-3 h-3" />
                </div>
                <div className="w-4 h-4 sm:w-5 sm:h-5 -mb-2.5 -ml-2 sm:-ml-2.5 rounded-full bg-[#F6F7FB] border-2 border-slate-900 shrink-0" />
              </div>

              {/* Tear Progress Highlight Overlay */}
              <motion.div
                aria-hidden="true"
                style={{ opacity: tearProgress }}
                className="absolute inset-0 bg-emerald-400/15 pointer-events-none rounded-r-2xl"
              />

              {/* Stub Header Band */}
              <div className="bg-amber-300 border-b-2 border-slate-900 px-2.5 sm:px-4 pl-3.5 sm:pl-5 py-3 sm:py-3.5 flex items-center justify-between gap-1 rounded-tr-[14px]">
                <div className="min-w-0">
                  <p className="font-mono-tabular text-[9px] sm:text-[10px] font-bold tracking-wider text-slate-800 truncate">
                    STUB
                  </p>
                  <p className="font-display text-[11px] sm:text-sm font-extrabold text-slate-900 truncate">
                    ADMIT
                  </p>
                </div>
                <GripVertical className="w-4 h-4 text-slate-800 shrink-0" aria-hidden="true" />
              </div>

              {/* Mobile Vertical Stub Body + Desktop Detailed Stub Body */}
              <div className="p-2 sm:p-4 pl-3 sm:pl-5 flex-1 flex flex-col justify-between gap-3">
                {/* Desktop/Tablet Stub Summary (hidden on ultra-narrow mobile to keep stub clean) */}
                <div className="hidden sm:block space-y-2">
                  <div>
                    <p className="text-[10px] font-mono-tabular text-slate-400">HOLDER</p>
                    <p className="font-display text-sm font-bold text-slate-900 truncate">
                      {values.name.trim() || 'Your Name'}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    <div>
                      <p className="text-[10px] font-mono-tabular text-slate-400">NIM</p>
                      <p className="font-mono-tabular text-xs font-medium text-slate-700 truncate">
                        {values.nim.trim() || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-mono-tabular text-slate-400">KELAS</p>
                      <p className="text-xs font-medium text-slate-700 truncate">
                        {values.kelas.trim() || '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Mobile Compact Vertical Rip Prompt & Barcode */}
                <div className="flex-1 flex sm:hidden flex-col items-center justify-center gap-2 py-2">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border-2 border-slate-900 flex items-center justify-center text-blue-700 shadow-[2px_2px_0px_#0F172A]">
                    <ChevronsRight className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <p className="font-display text-[11px] font-extrabold text-slate-900 text-center leading-tight">
                    Rip right to send
                  </p>
                  <p className="font-mono-tabular text-[9px] text-slate-500 text-center">
                    {completedCount}/5
                  </p>
                </div>

                {/* Tactile Barcode SVG (Desktop) */}
                <div className="hidden sm:block pt-2 border-t border-dashed border-slate-200">
                  <svg
                    viewBox="0 0 180 26"
                    className="w-full h-6 text-slate-900"
                    aria-hidden="true"
                  >
                    {[
                      2, 6, 9, 14, 17, 22, 27, 30, 36, 40, 44, 50, 54, 57, 63, 68, 72, 78, 82, 87,
                      92, 95, 101, 106, 110, 116, 121, 126, 130, 136, 141, 145, 151, 156, 161, 166,
                      171, 175,
                    ].map((xPos, i) => (
                      <rect
                        key={xPos}
                        x={xPos}
                        y={0}
                        width={i % 3 === 0 ? 3 : i % 2 === 0 ? 2 : 1.5}
                        height={26}
                        fill="currentColor"
                      />
                    ))}
                  </svg>
                  <p className="mt-1 font-mono-tabular text-[10px] text-slate-400 text-center">
                    {completedCount}/5 READY
                  </p>
                </div>

                {/* Rip Instruction + Accessible Tap Button */}
                <div className="space-y-1.5 sm:space-y-2">
                  <div className="hidden sm:flex items-center justify-center gap-1 text-xs font-display font-bold text-blue-700">
                    <Scissors className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Drag right to rip</span>
                    <ChevronsRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => void triggerRipAndSubmit()}
                    aria-label="Tear stub and submit pass"
                    className="w-full min-h-[44px] px-1.5 sm:px-3 py-2 text-[11px] sm:text-xs font-display font-bold text-white bg-slate-900 hover:bg-blue-700 border-2 border-slate-900 rounded-xl shadow-[2px_2px_0px_#1D4ED8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                        <span className="hidden sm:inline">Sending...</span>
                      </>
                    ) : (
                      <>
                        <Scissors className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="sm:hidden">Send</span>
                        <span className="hidden sm:inline">Tear &amp; Submit</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>

        {/* Hidden native submit trigger so pressing Enter inside single-line inputs submits cleanly */}
        <button type="submit" className="sr-only" tabIndex={-1}>
          Submit
        </button>
      </form>

      {/* Clear Card Confirmation Dialog */}
      {showClearConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-dialog-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-2xl border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] max-w-sm w-full p-6"
          >
            <h2 id="clear-dialog-title" className="font-display text-lg font-bold text-slate-900">
              Clear ticket card?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              This will wipe all entries written on your check-in pass.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearConfirmed}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 border-2 border-slate-900 rounded-xl shadow-[2px_2px_0px_#0F172A] transition-colors cursor-pointer"
              >
                Clear card
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
