'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getServerClient } from '@/lib/supabase/server';

export interface AuthState {
  error?: string;
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!email || !password) return { error: 'Enter your email and password.' };

  const db = await getServerClient();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { error: 'That email and password do not match an account.' };

  revalidatePath('/', 'layout');
  redirect(String(formData.get('next') || '/dashboard'));
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  if (password.length < 8) return { error: 'Use a password of at least 8 characters.' };

  const db = await getServerClient();
  const { error } = await db.auth.signUp({
    email,
    password,
    options: { data: { full_name: name } },
  });
  if (error) return { error: error.message };

  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

export async function signOut() {
  const db = await getServerClient();
  await db.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/');
}
