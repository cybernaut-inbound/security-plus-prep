import type { SupabaseClient } from '@supabase/supabase-js';
import type { DomainId } from './types';

export async function recordAnswer(
  supabase: SupabaseClient,
  attemptId: string,
  questionId: string,
  optionId: string | null,
  flagged: boolean = false
): Promise<void> {
  const { error } = await supabase.rpc('record_answer', {
    p_attempt_id: attemptId,
    p_question_id: questionId,
    p_option_id: optionId,
    p_flagged: flagged,
  });
  if (error) {
    throw new Error(`Could not save answer: ${error.message}`);
  }
}

export interface ExamResult {
  scorePct: number;
  correctQ: number;
  totalQ: number;
  timeUsedSec: number;
}

export async function submitExam(
  supabase: SupabaseClient,
  attemptId: string
): Promise<ExamResult> {
  const { data, error } = await supabase
    .rpc('submit_exam', { p_attempt_id: attemptId })
    .single();
  if (error || !data) {
    throw new Error(`Could not submit exam: ${error?.message}`);
  }
  const row = data as {
    score_pct: number;
    correct_q: number;
    total_q: number;
    time_used_sec: number;
  };
  return {
    scorePct: Number(row.score_pct),
    correctQ: row.correct_q,
    totalQ: row.total_q,
    timeUsedSec: row.time_used_sec,
  };
}

export interface DomainResult {
  domainId: DomainId;
  name: string;
  answered: number;
  correct: number;
  pct: number;
}

export async function getDomainBreakdown(
  supabase: SupabaseClient,
  attemptId: string
): Promise<DomainResult[]> {
  const { data, error } = await supabase
    .from('attempt_answers')
    .select(`
      is_correct,
      questions (
        domain_id,
        domains ( id, name )
      )
    `)
    .eq('attempt_id', attemptId);

  if (error) {
    throw new Error(`Could not load breakdown: ${error.message}`);
  }

  const acc = new Map<DomainId, DomainResult>();
  for (const row of (data ?? []) as any[]) {
    const d = row.questions?.domains;
    if (!d) continue;
    const id = d.id as DomainId;
    const entry =
      acc.get(id) ??
      { domainId: id, name: d.name as string, answered: 0, correct: 0, pct: 0 };
    entry.answered += 1;
    if (row.is_correct === true) entry.correct += 1;
    acc.set(id, entry);
  }

  const results = [...acc.values()].map((e) => ({
    ...e,
    pct: e.answered ? Math.round((100 * e.correct) / e.answered) : 0,
  }));
  results.sort((a, b) => b.pct - a.pct);
  return results;
}