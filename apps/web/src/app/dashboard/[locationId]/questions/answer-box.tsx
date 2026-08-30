'use client';
import { ReplyBox } from '@/components/dashboard/action-controls';
import { answerQuestion } from '../actions';

export function AnswerBox({ locationId, questionId }: { locationId: string; questionId: string }) {
  return (
    <ReplyBox
      placeholder="Answer as the business"
      submitLabel="Post answer"
      rows={2}
      run={(body) => answerQuestion(locationId, questionId, body)}
    />
  );
}
