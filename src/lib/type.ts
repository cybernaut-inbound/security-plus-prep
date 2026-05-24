export type DomainId = 1 | 2 | 3 | 4 | 5;

export interface QuestionOption {
  id: string;
  label: string;
  body: string;
  sort_order: number;
}

export interface ExamQuestion {
  id: string;
  domain_id: DomainId;
  stem: string;
  position: number;
  options: QuestionOption[];
}

export interface ExamSlot {
  question_id: string;
  domain_id: DomainId;
  position: number;
}

export interface StartedExam {
  attemptId: string;
  questions: ExamQuestion[];
}

export interface ResumedQuestion extends ExamQuestion {
  selectedOptionId: string | null;
  flagged: boolean;
  answered: boolean;
}

export interface ResumedExam {
  attemptId: string;
  questions: ResumedQuestion[];
  resumeAtPosition: number;
  answeredCount: number;
}