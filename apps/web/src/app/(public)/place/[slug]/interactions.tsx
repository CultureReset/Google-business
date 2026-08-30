'use client';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Stars } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { submitReview, askQuestion, messageBusiness, answerQuestionPublicly, toggleSaved } from './actions';

/** A panel that asks the visitor to sign in, used wherever an action needs one. */
function SignInPrompt({ what }: { what: string }) {
  return (
    <div className="rounded-[10px] bg-[var(--color-surface-2)] p-4 text-center">
      <p className="text-sm font-semibold">Sign in to {what}</p>
      <Link href="/signin" className="btn btn-primary btn-sm mt-2">Sign in</Link>
    </div>
  );
}

function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const call = (fn: () => Promise<{ ok: boolean; error?: string }>, onOk?: () => void) => {
    setError(null);
    start(async () => {
      const result = await fn();
      if (result.ok) { setDone(true); onOk?.(); }
      else setError(result.error ?? 'Something went wrong.');
    });
  };
  return { pending, error, done, call };
}

/* -------------------------------------------------------------- write a review */
export function ReviewComposer({
  locationId, slug, signedIn, alreadyReviewed, autoOpen,
}: {
  locationId: string; slug: string; signedIn: boolean; alreadyReviewed: boolean; autoOpen?: boolean;
}) {
  const [open, setOpen] = useState(Boolean(autoOpen));
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [body, setBody] = useState('');
  const { pending, error, done, call } = useAction();

  if (!signedIn) return <SignInPrompt what="write a review" />;
  if (alreadyReviewed) {
    return <p className="muted rounded-[10px] bg-[var(--color-surface-2)] p-3 text-center text-sm">You have already reviewed this business.</p>;
  }
  if (done) {
    return <p className="rounded-[10px] bg-[var(--color-success-soft)] p-3 text-center text-sm text-[var(--color-success)]">Thanks — your review is live.</p>;
  }
  if (!open) {
    return <button type="button" className="btn btn-primary w-full" onClick={() => setOpen(true)}>Write a review</button>;
  }

  const shown = hovered || rating;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => { e.preventDefault(); call(() => submitReview(locationId, slug, rating, body)); }}
    >
      <fieldset>
        <legend className="label">How was it?</legend>
        <div className="flex gap-1" onMouseLeave={() => setHovered(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
              aria-pressed={rating === n}
              className="p-0.5"
              onMouseEnter={() => setHovered(n)}
              onFocus={() => setHovered(n)}
              onClick={() => setRating(n)}
            >
              <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9z"
                  fill={shown >= n ? 'var(--color-star)' : 'var(--color-line-strong)'}
                />
              </svg>
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="review-body">Tell people what it was like (optional)</label>
        <textarea id="review-body" className="textarea" rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
      </div>

      {error ? <p role="alert" className="text-sm text-[var(--color-danger)]">{error}</p> : null}

      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending || rating === 0}>
          {pending ? 'Posting…' : 'Post review'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      <p className="hint">Your name and photo show with the review. The owner can reply publicly.</p>
    </form>
  );
}

/* ------------------------------------------------------------ ask a question */
export function QuestionComposer({ locationId, slug, signedIn }: { locationId: string; slug: string; signedIn: boolean }) {
  const [body, setBody] = useState('');
  const { pending, error, done, call } = useAction();

  if (!signedIn) return <SignInPrompt what="ask a question" />;
  if (done) return <p className="rounded-[10px] bg-[var(--color-success-soft)] p-3 text-sm text-[var(--color-success)]">Asked. The owner and other customers can answer.</p>;

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => { e.preventDefault(); call(() => askQuestion(locationId, slug, body)); }}
    >
      <label className="label" htmlFor="question-body">Ask the business something</label>
      <textarea
        id="question-body"
        className="textarea"
        rows={2}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Do you have oat milk? Is there parking nearby?"
      />
      {error ? <p role="alert" className="text-sm text-[var(--color-danger)]">{error}</p> : null}
      <button type="submit" className="btn btn-primary btn-sm" disabled={pending || !body.trim()}>
        {pending ? 'Asking…' : 'Ask'}
      </button>
    </form>
  );
}

/* ------------------------------------------------------- answer someone else's */
export function AnswerComposer({ questionId, slug, signedIn }: { questionId: string; slug: string; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const { pending, error, done, call } = useAction();

  if (!signedIn || done) return null;
  if (!open) {
    return <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setOpen(true)}>Answer this</button>;
  }
  return (
    <form
      className="mt-2 space-y-2"
      onSubmit={(e) => { e.preventDefault(); call(() => answerQuestionPublicly(questionId, slug, body)); }}
    >
      <label className="sr-only" htmlFor={`answer-${questionId}`}>Your answer</label>
      <textarea id={`answer-${questionId}`} className="textarea" rows={2} value={body} onChange={(e) => setBody(e.target.value)} />
      {error ? <p role="alert" className="text-xs text-[var(--color-danger)]">{error}</p> : null}
      <button type="submit" className="btn btn-secondary btn-sm" disabled={pending || !body.trim()}>
        {pending ? 'Posting…' : 'Post answer'}
      </button>
    </form>
  );
}

/* -------------------------------------------------------- message the business */
export function MessagePanel({
  locationId, slug, signedIn, welcome,
}: {
  locationId: string; slug: string; signedIn: boolean; welcome: string | null;
}) {
  const [body, setBody] = useState('');
  const { pending, error, done, call } = useAction();

  if (!signedIn) return <SignInPrompt what="message this business" />;
  if (done) {
    return (
      <div className="rounded-[10px] bg-[var(--color-success-soft)] p-3 text-sm text-[var(--color-success)]">
        Sent. They will reply here, and you will get a notification.
      </div>
    );
  }

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => { e.preventDefault(); call(() => messageBusiness(locationId, slug, body)); }}
    >
      {welcome ? <p className="muted rounded-[10px] bg-[var(--color-surface-2)] p-3 text-sm">{welcome}</p> : null}
      <label className="label" htmlFor="message-body">Your message</label>
      <textarea id="message-body" className="textarea" rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
      {error ? <p role="alert" className="text-sm text-[var(--color-danger)]">{error}</p> : null}
      <button type="submit" className="btn btn-primary" disabled={pending || !body.trim()}>
        {pending ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}

/* --------------------------------------------------------------------- save */
export function SaveButton({
  locationId, slug, signedIn, saved,
}: {
  locationId: string; slug: string; signedIn: boolean; saved: boolean;
}) {
  const [isSaved, setIsSaved] = useState(saved);
  const { pending, call } = useAction();

  return (
    <button
      type="button"
      className={`btn ${isSaved ? 'btn-primary' : 'btn-secondary'}`}
      disabled={pending}
      onClick={() => {
        if (!signedIn) { window.location.href = '/signin'; return; }
        setIsSaved((v) => !v);
        call(() => toggleSaved(locationId, slug));
      }}
    >
      <Icon name="bookmark" size={16} />
      {isSaved ? 'Saved' : 'Save'}
    </button>
  );
}
