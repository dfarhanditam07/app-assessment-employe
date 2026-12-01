import React from 'react';
import { CheckCircle2 } from 'lucide-react';

interface Question {
  id: number;
  text: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
}

interface AssessmentQuestionProps {
  question: Question;
  onAnswer: (answer: 'A' | 'B' | 'C' | 'D') => void;
  selectedAnswer?: 'A' | 'B' | 'C' | 'D';
}

const AssessmentQuestion: React.FC<AssessmentQuestionProps> = ({
  question,
  onAnswer,
  selectedAnswer,
}) => {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6">
        <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
          Situasi #{question.id}
        </span>
        <h3 className="mt-3 text-lg font-bold leading-relaxed text-slate-900 sm:text-xl">
          {question.text}
        </h3>
      </div>

      <div className="space-y-3">
        {Object.entries(question.options).map(([key, value]) => {
          const isSelected = selectedAnswer === key;

          return (
            <button
              key={key}
              type="button"
              onClick={() => onAnswer(key as 'A' | 'B' | 'C' | 'D')}
              className={`group flex w-full items-center justify-between gap-4 rounded-xl border px-4 py-4 text-left transition-all duration-150 sm:px-5 ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/80 text-blue-950 shadow-sm ring-2 ring-blue-600/15'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition ${
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 group-hover:bg-blue-100 group-hover:text-blue-700'
                  }`}
                >
                  {key}
                </span>
                <span className="pt-0.5 text-sm leading-relaxed sm:text-[15px]">{value}</span>
              </div>
              {isSelected && <CheckCircle2 className="shrink-0 text-blue-600" size={20} />}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default AssessmentQuestion;
