import type { SupabaseClient } from '@supabase/supabase-js';
import type { ExamSlot, ExamQuestion, QuestionOption, StartedExam } from './types';

const DEFAULT_EXAM_SIZE = 60;

export async function startExam(
  supabase: SupabaseClient,
  totalQuestions: number = DEFAULT_EXAM_SIZE
): Promise<StartedExam> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error('You must be signed in to start an exam.');
  }

  const { data: slots, error: rpcError } = await supabase.rpc('generate_exam', {
    p_total: totalQuestions,
  });
  if (rpcError) {
    throw new Error(`Could not generate exam: ${rpcError.message}`);
  }

  // RPC returns q_position (position is reserved in Postgres) — map to position here.
  const examSlots: ExamSlot[] = ((slots ?? []) as any[]).map((s) => ({
    question_id: s.question_id,
    domain_id: s.domain_id,
    position: s.q_position,
  }));

  if (examSlots.length === 0) {
    throw new Error('The question pool is empty. Add questions before starting.');
  }
  if (examSlots.length < totalQuestions) {
    console.warn(
      `Pool returned ${examSlots.length}/${totalQuestions} questions. Some domains are under-stocked.`
    );
  }

  examSlots.sort((a, b) => a.position - b.position);

  const { data: attempt, error: attemptError } = await supabase
    .from('attempts')
    .insert({ user_id: user.id, total_q: examSlots.length })
    .select('id')
    .single();
  if (attemptError || !attempt) {
    throw new Error(`Could not create attempt: ${attemptError?.message}`);
  }
  const attemptId = attempt.id as string;

  const answerRows = examSlots.map((slot) => ({
    attempt_id: attemptId,
    question_id: slot.question_id,
    position: slot.position,
  }));
  const { error: answersError } = await supabase.from('attempt_answers').insert(answerRows);
  if (answersError) {
    await supabase.from('attempts').delete().eq('id', attemptId);
    throw new Error(`Could not initialize answers: ${answersError.message}`);
  }

  const questions = await hydrateQuestions(
    supabase,
    examSlots.map((s) => s.question_id)
  );

  const positionById = new Map(examSlots.map((s) => [s.question_id, s.position]));
  const ordered: ExamQuestion[] = questions
    .map((q) => ({ ...q, position: positionById.get(q.id)! }))
    .sort((a, b) => a.position - b.position);

  return { attemptId, questions: ordered };
}

async function hydrateQuestions(
  supabase: SupabaseClient,
  questionIds: string[]
): Promise<Omit<ExamQuestion, 'position'>[]> {
  const { data, error } = await supabase
    .from('questions')
    .select(`
      id,
      domain_id,
      stem,
      options ( id, label, body, sort_order )
    `)
    .in('id', questionIds);

  if (error) {
    throw new Error(`Could not load questions: ${error.message}`);
  }

  return (data ?? []).map((q: any) => ({
    id: q.id,
    domain_id: q.domain_id,
    stem: q.stem,
    options: (q.options as QuestionOption[]).sort((a, b) => a.sort_order - b.sort_order),
  }));
}
