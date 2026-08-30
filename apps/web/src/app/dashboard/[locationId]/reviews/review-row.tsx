'use client';
import { useState } from 'react';
import { timeAgo } from '@gbp/core';
import { Avatar, Stars, Chip } from '@/components/ui';
import { ActionButton, ReplyBox } from '@/components/dashboard/action-controls';
import { replyToReview, removeReply, reportReview } from '../actions';

type Review = {
  id: string;
  author_name: string;
  author_avatar: string | null;
  rating: number;
  body: string | null;
  created_at: string;
  helpful_count: number;
  review_replies: { id: string; body: string; created_at: string; is_edited: boolean } | null;
  review_media: { media: { id: string; url: string; thumbnail_url: string | null; caption: string | null } | null }[];
};

/** One review with its reply, plus the actions an owner can take on it. */
export function ReviewRow({ locationId, review }: { locationId: string; review: Review }) {
  const reply = review.review_replies;
  const [editing, setEditing] = useState(false);

  return (
    <div className="flex gap-3">
      <Avatar name={review.author_name} url={review.author_avatar} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold">{review.author_name}</span>
          <Stars value={review.rating} size={13} />
          <span className="muted text-xs">{timeAgo(review.created_at)}</span>
          {!reply ? <Chip tone="warning">Needs a reply</Chip> : null}
          {review.helpful_count > 0 ? <span className="muted text-xs">· {review.helpful_count} found this helpful</span> : null}
        </div>

        {review.body ? <p className="mt-2 text-[15px] leading-relaxed">{review.body}</p> : null}

        {review.review_media.length > 0 ? (
          <div className="mt-2 flex gap-2">
            {review.review_media.map((m) =>
              m.media ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={m.media.id} src={m.media.thumbnail_url ?? m.media.url} alt="" className="h-16 w-16 rounded-md object-cover" />
              ) : null,
            )}
          </div>
        ) : null}

        {reply && !editing ? (
          <div className="mt-3 rounded-[10px] bg-[var(--color-surface-2)] p-3">
            <p className="muted text-xs font-bold uppercase tracking-wide">
              Your reply · {timeAgo(reply.created_at)}{reply.is_edited ? ' · edited' : ''}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed">{reply.body}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>Edit</button>
              <ActionButton
                className="btn btn-ghost btn-sm text-[var(--color-danger)]"
                confirm="Delete your reply? The review will show as unanswered again."
                run={() => removeReply(locationId, review.id)}
              >
                Delete
              </ActionButton>
            </div>
          </div>
        ) : (
          <ReplyBox
            placeholder={reply ? 'Update your reply' : 'Reply publicly as the business'}
            submitLabel={reply ? 'Update reply' : 'Post reply'}
            initialValue={editing ? (reply?.body ?? '') : ''}
            run={(body) => replyToReview(locationId, review.id, body)}
            onDone={() => setEditing(false)}
          />
        )}

        {!reply ? (
          <div className="mt-2">
            <ActionButton
              className="btn btn-ghost btn-sm"
              confirm="Report this review as violating the content policy?"
              run={() => reportReview(locationId, review.id, 'off_topic')}
            >
              Report
            </ActionButton>
          </div>
        ) : null}
      </div>
    </div>
  );
}
