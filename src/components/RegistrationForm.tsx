import { useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import type { FormErrors, FormField, FormSubmission, FormValues } from '../types/form.ts';
import {
  EMPTY_FORM_VALUES,
  hasAnyFormInput,
  validateField,
  validateForm,
} from '../utils/formValidation.ts';
import { SlideToSubmit } from './SlideToSubmit.tsx';
import { StudentPassCard } from './StudentPassCard.tsx';

interface RegistrationFormProps {
  onSuccess: (submission: FormSubmission) => void;
}

export function RegistrationForm({ onSuccess }: RegistrationFormProps) {
  const [values, setValues] = useState<FormValues>(EMPTY_FORM_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [errorShakeKey, setErrorShakeKey] = useState(0);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [slideResetSignal, setSlideResetSignal] = useState(0);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const nimInputRef = useRef<HTMLInputElement>(null);
  const univInputRef = useRef<HTMLInputElement>(null);
  const kelasInputRef = useRef<HTMLInputElement>(null);

  const focusFirstError = (nextErrors: FormErrors) => {
    const order: Array<{ field: FormField; ref: React.RefObject<HTMLInputElement | null> }> = [
      { field: 'name', ref: nameInputRef },
      { field: 'nim', ref: nimInputRef },
      { field: 'univ', ref: univInputRef },
      { field: 'kelas', ref: kelasInputRef },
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

  const submitForm = async () => {
    if (isSubmitting) return;

    setSubmitAttempted(true);
    setServerError(null);

    const validation = validateForm(values);
    if (!validation.valid) {
      setErrors(validation.errors);
      setErrorShakeKey((k) => k + 1);
      setSlideResetSignal((s) => s + 1);
      focusFirstError(validation.errors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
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
        setServerError(data?.error || 'Could not submit your response. Please review your entries.');
        setSlideResetSignal((s) => s + 1);
        return;
      }

      succeeded = true;
      onSuccess(data.submission as FormSubmission);
    } catch {
      setServerError('Network error while saving your response. Please check your connection and try again.');
      setSlideResetSignal((s) => s + 1);
    } finally {
      if (!succeeded) {
        setIsSubmitting(false);
      }
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void submitForm();
  };

  const handleClearConfirmed = () => {
    setValues(EMPTY_FORM_VALUES);
    setErrors({});
    setTouched({});
    setSubmitAttempted(false);
    setServerError(null);
    setShowClearConfirm(false);
    nameInputRef.current?.focus();
  };

  const handleClearClick = () => {
    if (!hasAnyFormInput(values)) {
      handleClearConfirmed();
      return;
    }
    setShowClearConfirm(true);
  };

  const hasErrors = Object.keys(errors).length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -28, scale: 0.96, rotate: -1 }}
      transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto w-full"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start">
        {/* Main Form Deck */}
        <div className="lg:col-span-7 space-y-4">
          {/* Header Card */}
          <section className="bg-white rounded-2xl border-2 border-slate-900 overflow-hidden shadow-[6px_6px_0px_#0F172A]">
            <div className="h-3.5 bg-blue-600 border-b-2 border-slate-900 flex" aria-hidden="true">
              <div className="w-1/3 bg-amber-300 border-r-2 border-slate-900" />
              <div className="w-1/6 bg-emerald-400 border-r-2 border-slate-900" />
            </div>
            <div className="p-5 sm:p-7">
              <h1 className="font-display text-2xl sm:text-[32px] font-extrabold tracking-tight text-slate-900 leading-tight text-balance">
                Student Check-In Form
              </h1>
              <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-slate-600">
                Drop your student details into the deck below. Watch your live pass build as you
                type—no account or sign-in needed.
              </p>
              <div className="mt-4 pt-3.5 border-t border-slate-200 text-xs text-slate-500">
                <span>
                  <span className="text-red-600 font-bold" aria-hidden="true">*</span>{' '}
                  Required field
                </span>
              </div>
            </div>
          </section>

          {/* Validation / Server Error Banner */}
          {(serverError || (submitAttempted && hasErrors)) && (
            <motion.div
              key={`banner-${errorShakeKey}`}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0, x: [0, -5, 5, -3, 3, 0] }}
              transition={{ duration: 0.35 }}
              role="alert"
              className="bg-red-50 border-2 border-red-600 rounded-xl px-4 py-3.5 flex items-start gap-3 text-sm text-red-900 shadow-[4px_4px_0px_#DC2626]"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-semibold">
                {serverError || 'Please complete all required fields before submitting.'}
              </p>
            </motion.div>
          )}

          {/* Form Fields */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Field 01: Name (Required) */}
            <motion.div
              key={errors.name ? `name-err-${errorShakeKey}` : 'name-ok'}
              animate={errors.name && submitAttempted ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
              transition={{ duration: 0.3 }}
              className={`bg-white rounded-2xl border-2 p-5 sm:p-6 transition-all ${
                errors.name
                  ? 'border-red-600 shadow-[4px_4px_0px_#DC2626]'
                  : 'border-slate-900 shadow-[4px_4px_0px_#0F172A] focus-within:-translate-y-0.5 focus-within:shadow-[6px_6px_0px_#1D4ED8]'
              }`}
            >
              <label
                htmlFor="field-name"
                className="flex items-baseline gap-2 font-display text-base sm:text-lg font-bold text-slate-900"
              >
                <span className="font-mono-tabular text-xs font-bold text-blue-700">01.</span>
                <span>
                  Name <span className="text-red-600" aria-hidden="true">*</span>
                </span>
              </label>
              <p id="field-name-help" className="mt-1 text-xs sm:text-sm text-slate-500">
                Enter your full name.
              </p>
              <input
                ref={nameInputRef}
                id="field-name"
                name="name"
                type="text"
                required
                aria-required="true"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'field-name-error field-name-help' : 'field-name-help'}
                autoComplete="name"
                placeholder="Your full name"
                value={values.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                onBlur={() => handleFieldBlur('name')}
                className={`mt-3.5 w-full min-h-[48px] px-3.5 py-2.5 text-base sm:text-[15px] text-slate-900 rounded-xl border-2 transition-colors placeholder:text-slate-400 focus:outline-none ${
                  errors.name
                    ? 'bg-red-50/40 border-red-400 focus:bg-white focus:border-red-600'
                    : 'bg-slate-50 border-slate-300 focus:bg-white focus:border-blue-600'
                }`}
              />
              {errors.name && (
                <p
                  id="field-name-error"
                  role="alert"
                  className="mt-2 flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-red-600"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{errors.name}</span>
                </p>
              )}
            </motion.div>

            {/* Field 02: NIM (Optional) */}
            <div
              className={`bg-white rounded-2xl border-2 p-5 sm:p-6 transition-all ${
                errors.nim
                  ? 'border-red-600 shadow-[4px_4px_0px_#DC2626]'
                  : 'border-slate-900 shadow-[4px_4px_0px_#0F172A] focus-within:-translate-y-0.5 focus-within:shadow-[6px_6px_0px_#1D4ED8]'
              }`}
            >
              <label
                htmlFor="field-nim"
                className="flex items-baseline gap-2 font-display text-base sm:text-lg font-bold text-slate-900"
              >
                <span className="font-mono-tabular text-xs font-bold text-slate-500">02.</span>
                <span>
                  NIM{' '}
                  <span className="ml-1 font-sans text-xs font-normal text-slate-500">
                    (Optional)
                  </span>
                </span>
              </label>
              <p id="field-nim-help" className="mt-1 text-xs sm:text-sm text-slate-500">
                Student Identification Number (Nomor Induk Mahasiswa).
              </p>
              <input
                ref={nimInputRef}
                id="field-nim"
                name="nim"
                type="text"
                inputMode="text"
                aria-invalid={Boolean(errors.nim)}
                aria-describedby={errors.nim ? 'field-nim-error field-nim-help' : 'field-nim-help'}
                placeholder="e.g., 13522048"
                value={values.nim}
                onChange={(e) => handleFieldChange('nim', e.target.value)}
                onBlur={() => handleFieldBlur('nim')}
                className={`mt-3.5 w-full min-h-[48px] px-3.5 py-2.5 text-base sm:text-[15px] font-mono-tabular text-slate-900 rounded-xl border-2 transition-colors placeholder:font-sans placeholder:text-slate-400 focus:outline-none ${
                  errors.nim
                    ? 'bg-red-50/40 border-red-400 focus:bg-white focus:border-red-600'
                    : 'bg-slate-50 border-slate-300 focus:bg-white focus:border-blue-600'
                }`}
              />
              {errors.nim && (
                <p
                  id="field-nim-error"
                  role="alert"
                  className="mt-2 flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-red-600"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{errors.nim}</span>
                </p>
              )}
            </div>

            {/* Field 03: Univ (Optional) */}
            <div
              className={`bg-white rounded-2xl border-2 p-5 sm:p-6 transition-all ${
                errors.univ
                  ? 'border-red-600 shadow-[4px_4px_0px_#DC2626]'
                  : 'border-slate-900 shadow-[4px_4px_0px_#0F172A] focus-within:-translate-y-0.5 focus-within:shadow-[6px_6px_0px_#1D4ED8]'
              }`}
            >
              <label
                htmlFor="field-univ"
                className="flex items-baseline gap-2 font-display text-base sm:text-lg font-bold text-slate-900"
              >
                <span className="font-mono-tabular text-xs font-bold text-slate-500">03.</span>
                <span>
                  Univ{' '}
                  <span className="ml-1 font-sans text-xs font-normal text-slate-500">
                    (Optional)
                  </span>
                </span>
              </label>
              <p id="field-univ-help" className="mt-1 text-xs sm:text-sm text-slate-500">
                University, campus, or institution name.
              </p>
              <input
                ref={univInputRef}
                id="field-univ"
                name="univ"
                type="text"
                autoComplete="organization"
                aria-invalid={Boolean(errors.univ)}
                aria-describedby={errors.univ ? 'field-univ-error field-univ-help' : 'field-univ-help'}
                placeholder="e.g., Institut Teknologi Bandung"
                value={values.univ}
                onChange={(e) => handleFieldChange('univ', e.target.value)}
                onBlur={() => handleFieldBlur('univ')}
                className={`mt-3.5 w-full min-h-[48px] px-3.5 py-2.5 text-base sm:text-[15px] text-slate-900 rounded-xl border-2 transition-colors placeholder:text-slate-400 focus:outline-none ${
                  errors.univ
                    ? 'bg-red-50/40 border-red-400 focus:bg-white focus:border-red-600'
                    : 'bg-slate-50 border-slate-300 focus:bg-white focus:border-blue-600'
                }`}
              />
              {errors.univ && (
                <p
                  id="field-univ-error"
                  role="alert"
                  className="mt-2 flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-red-600"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{errors.univ}</span>
                </p>
              )}
            </div>

            {/* Field 04: Kelas (Optional) */}
            <div
              className={`bg-white rounded-2xl border-2 p-5 sm:p-6 transition-all ${
                errors.kelas
                  ? 'border-red-600 shadow-[4px_4px_0px_#DC2626]'
                  : 'border-slate-900 shadow-[4px_4px_0px_#0F172A] focus-within:-translate-y-0.5 focus-within:shadow-[6px_6px_0px_#1D4ED8]'
              }`}
            >
              <label
                htmlFor="field-kelas"
                className="flex items-baseline gap-2 font-display text-base sm:text-lg font-bold text-slate-900"
              >
                <span className="font-mono-tabular text-xs font-bold text-slate-500">04.</span>
                <span>
                  Kelas{' '}
                  <span className="ml-1 font-sans text-xs font-normal text-slate-500">
                    (Optional)
                  </span>
                </span>
              </label>
              <p id="field-kelas-help" className="mt-1 text-xs sm:text-sm text-slate-500">
                Class section, cohort, or group code.
              </p>
              <input
                ref={kelasInputRef}
                id="field-kelas"
                name="kelas"
                type="text"
                aria-invalid={Boolean(errors.kelas)}
                aria-describedby={errors.kelas ? 'field-kelas-error field-kelas-help' : 'field-kelas-help'}
                placeholder="e.g., IF-45-01"
                value={values.kelas}
                onChange={(e) => handleFieldChange('kelas', e.target.value)}
                onBlur={() => handleFieldBlur('kelas')}
                className={`mt-3.5 w-full min-h-[48px] px-3.5 py-2.5 text-base sm:text-[15px] text-slate-900 rounded-xl border-2 transition-colors placeholder:text-slate-400 focus:outline-none ${
                  errors.kelas
                    ? 'bg-red-50/40 border-red-400 focus:bg-white focus:border-red-600'
                    : 'bg-slate-50 border-slate-300 focus:bg-white focus:border-blue-600'
                }`}
              />
              {errors.kelas && (
                <p
                  id="field-kelas-error"
                  role="alert"
                  className="mt-2 flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-red-600"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{errors.kelas}</span>
                </p>
              )}
            </div>

            {/* Hidden native submit trigger so pressing Enter inside any input submits cleanly */}
            <button type="submit" className="sr-only" tabIndex={-1}>
              Submit
            </button>

            {/* Form Actions */}
            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-start gap-3">
              <button
                type="button"
                onClick={handleClearClick}
                disabled={isSubmitting}
                className="min-h-[56px] px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border-2 border-slate-900 rounded-2xl shadow-[4px_4px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Clear form</span>
              </button>

              <SlideToSubmit
                isSubmitting={isSubmitting}
                resetSignal={slideResetSignal}
                onTriggerSubmit={() => void submitForm()}
              />
            </div>
          </form>
        </div>

        {/* Live Student Pass Preview Column */}
        <div className="lg:col-span-5 lg:sticky lg:top-20">
          <StudentPassCard values={values} isSubmitting={isSubmitting} />
        </div>
      </div>

      {/* Clear Form Confirmation Dialog */}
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
              Clear form?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              This will wipe your entries from all fields and reset your live pass preview.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="min-h-[42px] px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearConfirmed}
                className="min-h-[42px] px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 border-2 border-slate-900 rounded-xl shadow-[2px_2px_0px_#0F172A] transition-colors cursor-pointer"
              >
                Clear form
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
