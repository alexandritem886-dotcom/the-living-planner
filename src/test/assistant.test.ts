import { describe, expect, it, vi } from 'vitest';
import type { Task } from '../types';
import { createDefaultState } from '../lib/state';
import {
  analyzeTaskFixes, applyTaskFixes, buildPlannerSnapshot, localAssistantReply, localBreakdown,
  openTasksForContext, parseSubtaskLines,
} from '../lib/taskFixes';
import {
  FREE_AI_ENDPOINT, askFreeAi, buildAssistantMessages, describeAiStatus, extractAiText,
  requestBreakdown,
} from '../lib/ai';

const TODAY = '2027-06-10';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Submit assignment',
    done: false,
    priority: 'medium',
    createdAt: '2027-06-01T08:00:00.000Z',
    ...overrides,
  };
}

function fakeResponse(body: string, init: { status?: number; contentType?: string; headers?: Record<string, string> } = {}): Response {
  const headers = new Headers({ 'content-type': init.contentType ?? 'application/json', ...(init.headers ?? {}) });
  return {
    ok: (init.status ?? 200) >= 200 && (init.status ?? 200) < 300,
    status: init.status ?? 200,
    headers,
    text: async () => body,
  } as unknown as Response;
}

describe('task fixes (works offline)', () => {
  it('suggests rescheduling overdue tasks and tidying messy titles', () => {
    const tasks = [
      makeTask({ id: 'overdue', title: '  pay   rent ', dueDate: '2027-06-01' }),
      makeTask({ id: 'clean', title: 'Read chapter', dueDate: TODAY }),
      makeTask({ id: 'done', title: '  old ', done: true, dueDate: '2027-01-01' }),
    ];
    const fixes = analyzeTaskFixes(tasks, TODAY);
    const kinds = fixes.map((f) => `${f.kind}:${f.taskId}`);
    expect(kinds).toContain('reschedule:overdue');
    expect(kinds).toContain('tidy:overdue');
    expect(kinds).not.toContain('tidy:clean');
    expect(fixes.some((f) => f.taskId === 'done')).toBe(false);
    // Reschedule suggestions come first so the most helpful fix is easy to pick.
    expect(fixes[0].kind).toBe('reschedule');
    const reschedule = fixes.find((f) => f.kind === 'reschedule')!;
    expect(reschedule).toMatchObject({ from: '2027-06-01', to: TODAY });
    const tidy = fixes.find((f) => f.kind === 'tidy')!;
    expect(tidy.to).toBe('Pay rent');
  });

  it('applies only the selected fixes and leaves everything else untouched', () => {
    const tasks = [
      makeTask({ id: 'a', title: '  messy title ', dueDate: '2027-06-01' }),
      makeTask({ id: 'b', title: 'Fine task', dueDate: TODAY }),
    ];
    const fixes = analyzeTaskFixes(tasks, TODAY);
    const onlyReschedule = fixes.filter((f) => f.kind === 'reschedule');
    const { tasks: next, applied } = applyTaskFixes(tasks, onlyReschedule);
    expect(applied).toBe(1);
    expect(next[0].dueDate).toBe(TODAY);
    expect(next[0].title).toBe('  messy title ');
    expect(next[1]).toEqual(tasks[1]);
    // Original array is not mutated.
    expect(tasks[0].dueDate).toBe('2027-06-01');
  });

  it('parses numbered and bulleted step lists, dropping chatter and duplicates', () => {
    const raw = [
      'Sure! Here are the steps:',
      '1. Gather your documents',
      '2) List your expenses',
      '- Book a short session',
      '* Book a short session',
      '**Review and submit**',
      '',
      'Done.',
    ].join('\n');
    expect(parseSubtaskLines(raw)).toEqual([
      'Gather your documents',
      'List your expenses',
      'Book a short session',
      'Review and submit',
    ]);
    expect(parseSubtaskLines('1. One\n2. Two\n3. Three\n4. Four', 2)).toEqual(['One', 'Two']);
  });

  it('offers a generic offline breakdown that names the task', () => {
    const steps = localBreakdown('Organise tax paperwork');
    expect(steps.length).toBe(4);
    expect(steps[0]).toContain('Organise tax paperwork');
  });

  it('orders open tasks for context by due date then priority', () => {
    const state = createDefaultState();
    state.tasks = [
      makeTask({ id: 'later-low', title: 'Later', dueDate: '2027-06-20', priority: 'low' }),
      makeTask({ id: 'today-high', title: 'Today high', dueDate: TODAY, priority: 'high' }),
      makeTask({ id: 'today-low', title: 'Today low', dueDate: TODAY, priority: 'low' }),
      makeTask({ id: 'done', title: 'Done', done: true, dueDate: '2027-06-01' }),
      makeTask({ id: 'nodate', title: 'No date', dueDate: undefined }),
    ];
    expect(openTasksForContext(state, TODAY, 10).map((t) => t.id)).toEqual(['today-high', 'today-low', 'later-low', 'nodate']);
  });
});

describe('offline assistant helper', () => {
  it('gives a tax organising checklist with a clear not-professional-advice disclaimer', () => {
    const state = createDefaultState();
    const reply = localAssistantReply('How do I fix my taxes?', state, TODAY);
    expect(reply).toMatch(/not professional tax advice/i);
    expect(reply).toMatch(/qualified/i);
  });

  it('summarises task fixes and today’s gentle plan from real data', () => {
    const state = createDefaultState();
    state.tasks = [makeTask({ id: 'over', title: 'Late thing', dueDate: '2027-06-01' })];
    const fixReply = localAssistantReply('fix my overdue tasks', state, TODAY);
    expect(fixReply).toContain('Late thing');
    expect(fixReply).toMatch(/nothing changes unless/i);

    const planReply = localAssistantReply('help me plan today', state, TODAY);
    expect(planReply).toContain('Late thing');
    expect(planReply).toMatch(/no streaks/i);
  });

  it('builds a compact snapshot without private journal or proof content', () => {
    const state = createDefaultState();
    state.tasks = [
      makeTask({ id: 'over', title: 'Overdue thing', dueDate: '2027-06-01' }),
      makeTask({ id: 'today', title: 'Today thing', dueDate: TODAY }),
      makeTask({ id: 'done', title: 'Done thing', done: true }),
    ];
    state.journal = [{
      id: 'j1', title: 'Secret diary', content: 'Very private words', type: 'reflection', date: TODAY, tags: [],
      isPrivate: true, createdAt: '', updatedAt: '',
    }];
    const snapshot = buildPlannerSnapshot(state, TODAY);
    expect(snapshot).toContain(`Today is ${TODAY}`);
    expect(snapshot).toContain('Open tasks: 2 (1 overdue, 1 due today)');
    expect(snapshot).toContain('Overdue thing');
    expect(snapshot).not.toContain('Secret diary');
    expect(snapshot).not.toContain('Very private words');
  });
});

describe('free AI client', () => {
  it('extracts text from JSON, SSE and plain responses', () => {
    expect(extractAiText(JSON.stringify({ choices: [{ message: { content: 'Hello' } }] }), 'application/json')).toBe('Hello');
    const sse = 'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\ndata: {"choices":[{"delta":{"content":"lo"}}]}\n\ndata: [DONE]';
    expect(extractAiText(sse, 'text/event-stream')).toBe('Hello');
    expect(extractAiText('```\nPlain answer\n```', 'text/plain')).toBe('Plain answer');
    expect(extractAiText('   ', 'text/plain')).toBe('');
  });

  it('posts to the keyless free endpoint and returns the reply', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(fakeResponse(JSON.stringify({ choices: [{ message: { content: 'Be gentle.' } }] })));
    const result = await askFreeAi([{ role: 'user', content: 'Hi' }], { fetchImpl });
    expect(result).toEqual({ ok: true, text: 'Be gentle.' });
    expect(fetchImpl).toHaveBeenCalledWith(FREE_AI_ENDPOINT, expect.objectContaining({ method: 'POST' }));
    const body = JSON.parse((fetchImpl.mock.calls[0][1] as RequestInit).body as string) as Record<string, unknown>;
    expect(body.messages).toEqual([{ role: 'user', content: 'Hi' }]);
    expect(JSON.stringify(body)).not.toMatch(/api[_-]?key|authorization/i);
  });

  it('maps FREE_LIMIT / 429 responses to a rate limit with retry hint', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(fakeResponse(
      JSON.stringify({ error: 'FREE_LIMIT', message: 'Too many requests' }),
      { status: 429, headers: { 'retry-after': '30' } },
    ));
    const result = await askFreeAi([{ role: 'user', content: 'Hi' }], { fetchImpl });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('rate_limited');
      expect(result.retryAfterSeconds).toBe(30);
      expect(result.message).toMatch(/cooling down/i);
    }

    const quota = await askFreeAi([{ role: 'user', content: 'Hi' }], {
      fetchImpl: vi.fn().mockResolvedValue(fakeResponse(JSON.stringify({ error: 'FREE_LIMIT' }), { status: 402 })),
    });
    expect(quota).toMatchObject({ ok: false, reason: 'rate_limited', retryAfterSeconds: 45 });
  });

  it('reports offline, empty and server failures honestly', async () => {
    const offline = await askFreeAi([{ role: 'user', content: 'Hi' }], { fetchImpl: vi.fn().mockRejectedValue(new Error('network down')) });
    expect(offline).toMatchObject({ ok: false, reason: 'offline' });

    const empty = await askFreeAi([{ role: 'user', content: 'Hi' }], { fetchImpl: vi.fn().mockResolvedValue(fakeResponse('   ')) });
    expect(empty).toMatchObject({ ok: false, reason: 'empty' });

    const server = await askFreeAi([{ role: 'user', content: 'Hi' }], {
      fetchImpl: vi.fn().mockResolvedValue(fakeResponse('oops', { status: 500, contentType: 'text/plain' })),
    });
    expect(server).toMatchObject({ ok: false, reason: 'error' });
    expect(!server.ok && server.message).toMatch(/HTTP 500/);
  });

  it('turns a reply into subtasks and maps failures for the breakdown panel', async () => {
    const ok = await requestBreakdown('Organise tax paperwork', undefined, {
      fetchImpl: vi.fn().mockResolvedValue(fakeResponse(JSON.stringify({
        choices: [{ message: { content: '1. Collect receipts\n2. List income sources\n3. Check the deadline' } }],
      }))),
    });
    expect(ok).toEqual({ ok: true, subtasks: ['Collect receipts', 'List income sources', 'Check the deadline'] });

    const fail = await requestBreakdown('Organise tax paperwork', undefined, {
      fetchImpl: vi.fn().mockRejectedValue(new Error('offline')),
    });
    expect(fail).toMatchObject({ ok: false, reason: 'offline' });
    if (!fail.ok) expect(describeAiStatus(fail.reason)).toMatch(/offline helper answered/i);
  });

  it('builds messages with the planner snapshot and only the last ten turns', () => {
    const history = Array.from({ length: 14 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `turn ${i}`,
    }));
    const messages = buildAssistantMessages(history, 'SNAPSHOT-BODY');
    expect(messages[0].role).toBe('system');
    expect(messages[0].content).toContain('SNAPSHOT-BODY');
    expect(messages).toHaveLength(11);
    expect(messages[1].content).toBe('turn 4');
    expect(messages[10].content).toBe('turn 13');
  });
});
