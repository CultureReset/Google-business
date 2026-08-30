import { qa, timeAgo } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, EmptyState, PageHeader, Avatar, Chip } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { AnswerBox } from './answer-box';

export const dynamic = 'force-dynamic';

export default async function QuestionsPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();
  const questions = await safe('qa:list', qa.listQuestions(db, locationId, 100), []);

  const unanswered = questions.filter((q) => q.answers.length === 0);
  const answered = questions.filter((q) => q.answers.length > 0);

  return (
    <>
      <PageHeader
        title="Questions & answers"
        description="Anyone can ask, and anyone can answer. Your answer carries an owner badge, so it is the one people trust."
      />

      {questions.length === 0 ? (
        <Card><EmptyState icon={<Icon name="help" size={28} />} title="No questions yet" description="When customers ask something on your profile, it shows up here." /></Card>
      ) : (
        <div className="space-y-5">
          {unanswered.length > 0 ? (
            <section>
              <h2 className="section-title mb-3">Unanswered <span className="muted font-normal">({unanswered.length})</span></h2>
              <ul className="space-y-3">
                {unanswered.map((q) => (
                  <li key={q.id}><Card className="px-5 py-4"><QuestionBlock locationId={locationId} question={q} /></Card></li>
                ))}
              </ul>
            </section>
          ) : null}

          {answered.length > 0 ? (
            <section>
              <h2 className="section-title mb-3">Answered <span className="muted font-normal">({answered.length})</span></h2>
              <ul className="space-y-3">
                {answered.map((q) => (
                  <li key={q.id}><Card className="px-5 py-4"><QuestionBlock locationId={locationId} question={q} /></Card></li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}

function QuestionBlock({ locationId, question }: { locationId: string; question: Awaited<ReturnType<typeof qa.listQuestions>>[number] }) {
  const hasOwnerAnswer = question.answers.some((a) => a.is_owner_answer);
  return (
    <div>
      <div className="flex items-start gap-3">
        <Avatar name={question.author_name} size={32} />
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <strong className="font-semibold">{question.author_name}</strong>
            <span className="muted"> asked {timeAgo(question.created_at)}</span>
            {question.upvotes > 0 ? <span className="muted"> · {question.upvotes} people want to know</span> : null}
          </p>
          <p className="mt-1 text-[15px]">{question.body}</p>
        </div>
      </div>

      {question.answers.length > 0 ? (
        <ul className="mt-3 space-y-3 border-l-2 border-[var(--color-line)] pl-4">
          {question.answers
            .slice()
            .sort((a, b) => Number(b.is_owner_answer) - Number(a.is_owner_answer))
            .map((a) => (
              <li key={a.id}>
                <p className="text-sm">
                  <strong className="font-semibold">{a.author_name}</strong>
                  {a.is_owner_answer ? <Chip tone="accent" className="ml-2">Owner</Chip> : null}
                  <span className="muted ml-2 text-xs">{timeAgo(a.created_at)}</span>
                </p>
                <p className="mt-1 text-[15px]">{a.body}</p>
              </li>
            ))}
        </ul>
      ) : null}

      {!hasOwnerAnswer ? <AnswerBox locationId={locationId} questionId={question.id} /> : null}
    </div>
  );
}
