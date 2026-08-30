import type { Client } from '../supabase.js';
import type { Tables } from '../db/database.types.js';

export type Question = Tables<'questions'>;

export async function listQuestions(db: Client, locationId: string, limit = 50) {
  const { data, error } = await db
    .from('questions')
    .select('*, answers ( * )')
    .eq('location_id', locationId)
    .eq('status', 'approved')
    .is('deleted_at', null)
    .order('upvotes', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function countUnanswered(db: Client, locationId: string) {
  const { count, error } = await db
    .from('questions')
    .select('id', { count: 'exact', head: true })
    .eq('location_id', locationId)
    .eq('status', 'approved')
    .is('deleted_at', null)
    .eq('answer_count', 0);
  if (error) throw error;
  return count ?? 0;
}

export async function askQuestion(db: Client, locationId: string, authorId: string, authorName: string, body: string) {
  const { data, error } = await db
    .from('questions')
    .insert({ location_id: locationId, author_id: authorId, author_name: authorName, body })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function answerQuestion(
  db: Client,
  questionId: string,
  authorId: string,
  authorName: string,
  body: string,
  isOwner = false,
) {
  const { data, error } = await db
    .from('answers')
    .insert({ question_id: questionId, author_id: authorId, author_name: authorName, body, is_owner_answer: isOwner })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function upvoteQuestion(db: Client, questionId: string, userId: string) {
  const { error } = await db.from('question_votes').upsert({ question_id: questionId, user_id: userId });
  if (error) throw error;
}
