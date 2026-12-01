'use client';

import { Check, ChevronRight, Circle, Loader2, Wrench } from 'lucide-react';
import { useState } from 'react';

import { ArtifactCard } from '@/components/chat/artifact-card';
import { AgentSteps } from '@/components/ui/misc';
import type { ArtifactToolOutput } from '@/lib/types';
import { cn } from '@/lib/utils';

export const TOOL_LABELS: Record<string, string> = {
  createPresentation: 'Building presentation',
  createPdf: 'Writing PDF',
  createDocument: 'Writing DOCX',
  createHtmlArtifact: 'Building HTML page',
  writeCodeFile: 'Writing code file',
  setTaskPlan: 'Updating task plan',
  listProjectFiles: 'Listing project files',
  readProjectFile: 'Reading project file',
};

export interface TaskPlan {
  goal: string;
  steps: { title: string; status: 'pending' | 'in_progress' | 'done' }[];
}

export function TaskPlanCard({ plan, className }: { plan: TaskPlan; className?: string }) {
  const done = plan.steps.filter((step) => step.status === 'done').length;
  return (
    <div
      className={cn('rise-in rounded-lg border border-accent/30 bg-accent-soft/40 p-3', className)}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="label text-accent">Task plan</span>
        <span className="ml-auto text-xs text-muted">
          {done}/{plan.steps.length} done
        </span>
      </div>
      {plan.goal && <p className="mb-2 text-[0.8125rem] text-ink">{plan.goal}</p>}
      <ul className="flex flex-col gap-1.5">
        {plan.steps.map((step, index) => (
          <li key={index} className="flex items-center gap-2 text-[0.8125rem]">
            {step.status === 'done' ? (
              <Check size={14} className="shrink-0 text-accent" />
            ) : step.status === 'in_progress' ? (
              <Loader2 size={14} className="mode-coding-spin shrink-0 text-accent" />
            ) : (
              <Circle size={14} className="shrink-0 text-muted/50" />
            )}
            <span
              className={cn(
                step.status === 'done' && 'text-muted line-through',
                step.status === 'in_progress' ? 'font-medium text-ink' : 'text-muted',
              )}
            >
              {step.title}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface ToolPartProps {
  toolName: string;
  state: string;
  output?: unknown;
  errorText?: string;
}

export function ToolPart({ toolName, state, output, errorText }: ToolPartProps) {
  const [expanded, setExpanded] = useState(false);
  const running = state === 'input-streaming' || state === 'input-available';
  const label = TOOL_LABELS[toolName] ?? toolName;

  const artifact =
    output && typeof output === 'object' && 'artifactId' in output
      ? (output as ArtifactToolOutput)
      : null;

  const plan =
    toolName === 'setTaskPlan' && output && typeof output === 'object' && 'steps' in output
      ? (output as TaskPlan)
      : null;

  return (
    <div className="my-2">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        className={cn(
          'flex w-full cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-left text-[0.8125rem] transition-colors hover:bg-raised',
          state === 'output-error' && 'border-danger/40',
        )}
      >
        {running ? <AgentSteps /> : <Wrench size={13} className="text-muted" />}
        <span className={cn('flex-1', running ? 'text-accent' : 'text-ink')}>
          {running ? `${label}…` : label}
        </span>
        {state === 'output-error' && <span className="text-xs text-danger">failed</span>}
        <ChevronRight
          size={13}
          className={cn('text-muted transition-transform', expanded && 'rotate-90')}
        />
      </button>

      {expanded && !plan && (
        <pre className="mt-1 max-h-48 overflow-auto rounded-md border border-line bg-surface p-2.5 font-mono text-[0.7rem] leading-relaxed text-muted">
          {JSON.stringify(output ?? errorText ?? { state }, null, 2)}
        </pre>
      )}

      {state === 'output-error' && errorText && (
        <p className="mt-1 text-xs text-danger">{errorText}</p>
      )}

      {plan && <TaskPlanCard plan={plan} className="mt-1" />}
      {artifact && <ArtifactCard artifact={artifact} />}
    </div>
  );
}
