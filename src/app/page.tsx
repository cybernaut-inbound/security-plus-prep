'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { startExam } from '@/lib/startExam';
import type { ExamQuestion } from '@/lib/types';

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<ExamQuestion[] | null>(null);

  async function handleStart() {
    setLoading(true);
    setError(null);
    try {
      // Ensure we have a user (anonymous is fine for now).
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        const { error: signInError } = await supabase.auth.signInAnonymously();
        if (signInError) throw new Error(signInError.message);
      }

      const exam = await startExam(supabase, 60);
      setQuestions(exam.questions);
    } catch (e: any) {
      setError(e.message ?? 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ maxWidth: 480, margin: '0 auto', padding: '2rem 1.25rem', fontFamily: 'system-ui' }}>
      <h1 style={{ fontSize: 23, fontWeight: 500, letterSpacing: '-0.03em' }}>Practice Exam</h1>
      <p style={{ color: '#6B6B6B', fontSize: 14 }}>Tap start to generate an exam from the pool.</p>

      <button
        onClick={handleStart}
        disabled={loading}
        style={{
          marginTop: 16, padding: '12px 20px', borderRadius: 980,
          background: '#111', color: '#fff', border: 'none', fontSize: 15, cursor: 'pointer',
        }}
      >
        {loading ? 'Starting…' : 'Start new exam'}
      </button>

      {error && <p style={{ color: '#b00', marginTop: 16, fontSize: 14 }}>Error: {error}</p>}

      {questions && (
        <div style={{ marginTop: 24 }}>
          <p style={{ fontSize: 13, color: '#6B6B6B' }}>Got {questions.length} question(s):</p>
          {questions.map((q) => (
            <div key={q.id} style={{ border: '0.5px solid #ccc', borderRadius: 8, padding: 14, marginTop: 10 }}>
              <p style={{ fontSize: 15, fontWeight: 500 }}>{q.stem}</p>
              {q.options.map((o) => (
                <p key={o.id} style={{ fontSize: 14, color: '#444', margin: '6px 0' }}>
                  {o.label}. {o.body}
                </p>
              ))}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
