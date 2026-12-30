import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DsaPage } from '../pages/DSA/DsaPage';
import { DsaBootcampRulesPage } from '../pages/DSA/DsaBootcampRulesPage';
import { QuestionPlannerPage } from '../pages/DSA/QuestionPlannerPage';
import { SolveQuestionPage } from '../pages/DSA/SolveQuestionPage';
import { TermsAndConditionsPage } from '../pages/Legal/TermsAndConditionsPage';
import { CodeWorkbench } from '../components/dsa/CodeWorkbench';
import { api } from '../services/api';

const mockNotStartedOverview = {
  track: {
    id: 1,
    slug: 'prepos-12-week-dsa',
    title: '12-Phase Placement DSA Mastery',
    description: 'Topic-wise 12-phase plan',
    source_filename: 'planner_file_excel.xlsx',
    total_weeks: 12,
    total_days: 87,
    total_questions: 251,
    prerequisites: [{ title: 'Loops & OOPS', url: null, estimate: '2 days' }],
    resources: {
      'C++': [{ label: 'DSA Playlist', url: 'https://youtube.com/example' }],
    },
  },
  journey: {
    started: false,
    started_date: null,
    today_date: '2026-12-29',
    current_day_number: 1,
    active_day_number: 1,
    active_week_number: 1,
    progress_pct: 0,
    counts: { total: 251, solved: 0, attempted: 0, needs_revision: 0 },
  },
  active_day: {
    id: 1,
    day_number: 1,
    week_number: 1,
    day_in_week: 1,
    topic_focus: 'Math',
    week_title: 'Phase-1: Maths + Time Complexity',
    week_topic: 'Maths + Time Complexity',
    study_resources: [],
    items: [
      {
        id: 1,
        question_id: null,
        question_code: 'P01-Q01',
        day_number: 1,
        week_number: 1,
        slot_order: 1,
        target_tier: 'easy',
        original_difficulty: 'Basic',
        normalized_difficulty: 'easy',
        title: 'Addition Of Two Numbers',
        topic_name: 'Math',
        source_platform: 'GeeksforGeeks',
        external_url: 'https://practice.geeksforgeeks.org/problems/addition-of-two-numbers0812/1',
        importance: 2,
        mentor_notes: null,
        status: 'not_started',
        personal_notes: null,
        completed_at: null,
        scheduled_date: null,
      },
      {
        id: 2,
        question_id: null,
        question_code: 'P01-Q15',
        day_number: 1,
        week_number: 1,
        slot_order: 2,
        target_tier: 'moderate',
        original_difficulty: 'Medium',
        normalized_difficulty: 'moderate',
        title: 'Multiply Two Strings',
        topic_name: 'Math',
        source_platform: 'GeeksforGeeks',
        external_url: 'https://practice.geeksforgeeks.org/problems/multiply-two-strings/1',
        importance: 3,
        mentor_notes: 'Also try with trie',
        status: 'not_started',
        personal_notes: null,
        completed_at: null,
        scheduled_date: null,
      },
      {
        id: 3,
        question_id: null,
        question_code: 'P02-Q21',
        day_number: 1,
        week_number: 1,
        slot_order: 3,
        target_tier: 'hard',
        original_difficulty: 'Hard',
        normalized_difficulty: 'hard',
        title: 'Count Of Smaller Numbers After Self',
        topic_name: 'Sorting',
        source_platform: 'LeetCode',
        external_url: 'https://leetcode.com/problems/count-of-smaller-numbers-after-self/',
        importance: 4,
        mentor_notes: null,
        status: 'not_started',
        personal_notes: null,
        completed_at: null,
        scheduled_date: null,
      },
    ],
  },
  weeks: [
    {
      id: 1,
      week_number: 1,
      title: 'Phase-1: Maths + Time Complexity',
      topic_label: 'Maths + Time Complexity',
      start_day_number: 1,
      end_day_number: 6,
      question_count: 18,
      solved_count: 0,
      study_resources: [],
    },
  ],
  active_week_days: [
    {
      id: 4,
      day_number: 4,
      week_number: 1,
      day_in_week: 4,
      topic_focus: 'Hashing',
      is_locked: false,
      items: [
        {
          id: 41,
          question_id: 401,
          question_code: 'P01-Q04',
          day_number: 4,
          week_number: 1,
          slot_order: 1,
          target_tier: 'easy',
          original_difficulty: 'Easy',
          normalized_difficulty: 'easy',
          title: 'Two Sum',
          topic_name: 'Hashing',
          source_platform: 'LeetCode',
          external_url: 'https://leetcode.com/problems/two-sum/',
          importance: 3,
          mentor_notes: null,
          status: 'not_started',
          personal_notes: null,
          completed_at: null,
          scheduled_date: null,
        },
      ],
    },
    {
      id: 5,
      day_number: 5,
      week_number: 1,
      day_in_week: 5,
      topic_focus: 'Locked Preview',
      is_locked: true,
      items: [
        {
          id: 51,
          question_id: 501,
          question_code: 'P01-Q05',
          day_number: 5,
          week_number: 1,
          slot_order: 1,
          target_tier: 'moderate',
          original_difficulty: 'Medium',
          normalized_difficulty: 'moderate',
          title: 'Locked Problem',
          topic_name: 'Locked',
          source_platform: 'Locked',
          external_url: '',
          importance: 3,
          mentor_notes: null,
          status: 'not_started',
          personal_notes: null,
          completed_at: null,
          scheduled_date: null,
        },
      ],
    },
  ],
};

describe('Phase 2: 12-Phase DSA Course & Planner', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts 12-phase journey from Day 1, marks solved, and lists questions with topic/phase/name filters', async () => {
    const startedOverview = {
      ...mockNotStartedOverview,
      journey: {
        ...mockNotStartedOverview.journey,
        started: true,
        started_date: '2026-12-29',
      },
      active_day: {
        ...mockNotStartedOverview.active_day,
        items: mockNotStartedOverview.active_day.items.map((it, idx) => ({
          ...it,
          question_id: 100 + idx,
        })),
      },
    };

    let started = false;
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/csrf') return { data: { data: { csrf_token: 'csrf-1' } } };
      if (url === '/dsa/course') {
        return { data: { data: started ? startedOverview : mockNotStartedOverview } };
      }
      if (url === '/dsa/questions') {
        return {
          data: {
            data: {
              items: [
                {
                  id: 100,
                  question_code: 'P01-Q01',
                  title: 'Addition Of Two Numbers',
                  difficulty: 'easy',
                  topic_name: 'Math',
                  importance: 2,
                  source_platform: 'GeeksforGeeks',
                  external_url: 'https://practice.geeksforgeeks.org/problems/addition-of-two-numbers0812/1',
                  status: 'solved',
                  scheduled_date: '2026-12-29',
                  course_day_number: 1,
                  course_week_number: 1,
                  personal_notes: null,
                  completed_at: null,
                },
              ],
              total: 1,
              page: 1,
              limit: 25,
              total_pages: 1,
              meta: { topics: ['Math', 'DP'], platforms: ['GeeksforGeeks'] },
            },
          },
        };
      }
      return { data: { data: {} } };
    });

    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url: string) => {
      if (url === '/dsa/course/start') {
        started = true;
        return { data: { data: { ...startedOverview, unread_notifications: 1 } } };
      }
      if (url === '/dsa/course/deregister') {
        started = false;
        return { data: { data: { ...mockNotStartedOverview, unread_notifications: 2 } } };
      }
      return { data: { data: {} } };
    });

    const patchSpy = vi.spyOn(api, 'patch').mockResolvedValue({ data: { data: {} } });

    render(
      <MemoryRouter>
        <DsaPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^dsa bootcamp course$/i, level: 1 })).toBeInTheDocument();
      expect(screen.getByTestId('dsa-bootcamp-lock-overlay')).toBeInTheDocument();
      expect(screen.getByText(/register for dsa bootcamp course to unlock/i)).toBeInTheDocument();
    });

    // All 5 sub-tabs stay locked behind the transparent lock overlay until Register is held for 1.5s
    fireEvent.click(screen.getByRole('tab', { name: /dsa question library/i }));
    expect(screen.getByTestId('dsa-bootcamp-lock-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /daily engine/i }));

    // Register remains locked & shows caution until all 3 circular radio options are ticked
    const registerBtnBefore = screen.getByRole('button', { name: /register for dsa bootcamp course/i });
    expect(registerBtnBefore).toHaveAttribute('data-locked', 'true');
    expect(screen.getByText(/tick all the options to continue registering/i)).toBeInTheDocument();

    // Underlined links + small Rules button beside Register point to new tabs cleanly
    const rulesLinks = screen.getAllByRole('link', { name: /^rules$/i });
    const termsLink = screen.getByRole('link', { name: /^terms and conditions$/i });
    expect(rulesLinks).toHaveLength(2);
    for (const link of rulesLinks) {
      expect(link).toHaveAttribute('href', '/dsabootcampcourse/rules');
      expect(link).toHaveAttribute('target', '_blank');
    }
    expect(termsLink).toHaveAttribute('href', '/terms-and-conditions');
    expect(termsLink).toHaveAttribute('target', '_blank');

    fireEvent.click(screen.getByLabelText(/87-day timer starts automatically/i));
    fireEvent.click(screen.getByRole('checkbox', { name: /understood the rules/i }));
    expect(screen.getByRole('button', { name: /register for dsa bootcamp course/i })).toHaveAttribute('data-locked', 'true');

    fireEvent.click(screen.getByRole('checkbox', { name: /abide to the terms and conditions/i }));
    expect(screen.getByRole('button', { name: /register for dsa bootcamp course/i })).toHaveAttribute('data-locked', 'false');
    expect(screen.getByRole('tooltip')).toHaveTextContent(/^Hold to Register$/i);
    expect(screen.queryByText(/ready — hold 1\.5s/i)).not.toBeInTheDocument();

    vi.useFakeTimers({ shouldAdvanceTime: true });
    const registerBtn = screen.getByRole('button', { name: /register for dsa bootcamp course/i });
    fireEvent.pointerDown(registerBtn);
    await vi.advanceTimersByTimeAsync(1600);
    vi.useRealTimers();

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/dsa/course/start');
      expect(screen.getByText(/day 1 active/i)).toBeInTheDocument();
      expect(screen.queryByTestId('dsa-bootcamp-lock-overlay')).not.toBeInTheDocument();
    });

    expect(screen.getAllByRole('link', { name: /code in pos/i })[0]).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /go to day 1/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /go to day 4/i })).toBeInTheDocument();
    const dayInput = screen.getByLabelText(/enter day number/i);
    fireEvent.change(dayInput, { target: { value: '2' } });
    fireEvent.submit(dayInput.closest('form')!);
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/dsa/course', { params: { day: 2 } });
    });
    // Attempting to jump beyond current + 3 (Day 4) is blocked locally
    fireEvent.change(dayInput, { target: { value: '6' } });
    fireEvent.submit(dayInput.closest('form')!);
    expect(getSpy).not.toHaveBeenCalledWith('/dsa/course', { params: { day: 6 } });

    fireEvent.click(screen.getByRole('button', { name: /status for addition of two numbers/i }));
    expect(screen.getByRole('listbox')).toHaveClass('bottom-full');
    fireEvent.click(screen.getByRole('option', { name: /^solved$/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/dsa/questions/100', { status: 'solved' });
    });

    // Roadmap locks days beyond current + 3 behind frosted blur overlay
    fireEvent.click(screen.getByRole('tab', { name: /12-phase topic roadmap/i }));
    expect(screen.getByText(/day 4 · hashing/i)).toBeInTheDocument();
    expect(screen.getByTestId('roadmap-day-lock-5')).toHaveTextContent(
      /unlocks till next consecutive 3 days ahead/i
    );

    fireEvent.click(screen.getByRole('tab', { name: /dsa question library/i }));

    await waitFor(() => {
      expect(screen.getByRole('columnheader', { name: /^sl\. no\.$/i })).toBeInTheDocument();
      expect(screen.queryByRole('columnheader', { name: /phase \/ day/i })).not.toBeInTheDocument();
      expect(screen.getByLabelText(/filter by topic/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/filter by phase/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /open/i })).toHaveAttribute(
        'href',
        'https://practice.geeksforgeeks.org/problems/addition-of-two-numbers0812/1'
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /filter by topic/i }));
    fireEvent.click(screen.getByRole('option', { name: /^math$/i }));
    fireEvent.click(screen.getByRole('button', { name: /sort questions/i }));
    fireEvent.click(screen.getByRole('option', { name: /^name \(a-z\)$/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        '/dsa/questions',
        expect.objectContaining({
          params: expect.objectContaining({ topic: 'Math', sort: 'name_asc' }),
        })
      );
      expect(screen.getByRole('link', { name: /^code in pos$/i })).toHaveAttribute(
        'target',
        '_blank'
      );
    });

    // Deregistering shows warning dialog and requires 1.5s hold to confirm reset
    fireEvent.click(screen.getByRole('button', { name: /deregister/i }));
    expect(screen.getByRole('dialog', { name: /confirm dsa bootcamp deregistration/i })).toBeInTheDocument();
    expect(screen.getByText(/you will have to start all over again/i)).toBeInTheDocument();
    const confirmDeregBtn = screen.getByRole('button', { name: /yes, deregister & reset/i });
    fireEvent.click(confirmDeregBtn);
    expect(postSpy).not.toHaveBeenCalledWith('/dsa/course/deregister');

    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.pointerDown(confirmDeregBtn);
    await vi.advanceTimersByTimeAsync(1600);
    vi.useRealTimers();

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/dsa/course/deregister');
      expect(screen.getByTestId('dsa-bootcamp-lock-overlay')).toBeInTheDocument();
    });
  });

  it('allows adding a personal question on QuestionPlannerPage', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { data: { csrf_token: 'csrf-1' } } });
    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: { data: { created_count: 1, items: [] } },
    });

    render(
      <MemoryRouter>
        <QuestionPlannerPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByLabelText(/question title/i));
    fireEvent.change(screen.getByLabelText(/question title/i), { target: { value: 'LRU Cache' } });
    fireEvent.click(screen.getByRole('button', { name: /add to library/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/dsa/questions',
        expect.objectContaining({ title: 'LRU Cache' })
      );
    });
  });

  it('renders offline Java/C++/Python compiler with side-by-side LeetCode & Coding Ninjas links and runs code', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/csrf') return { data: { data: { csrf_token: 'csrf-1' } } };
      if (url === '/compiler/status') {
        return {
          data: {
            data: {
              worker_online: true,
              sandbox_url: 'http://localhost:2000',
              setup_hint: null,
              runtimes: {
                python: { available: true, version: 'Python 3.12.6' },
                java: { available: true, version: 'javac 22.0.2' },
                cpp: { available: false, version: null },
              },
            },
          },
        };
      }
      return { data: { data: {} } };
    });

    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: {
        data: {
          verdict: 'executed',
          stdout: 'Hello from Java! Input: 42\n',
          stderr: '',
          compile_output: '',
          runtime_ms: 112,
        },
      },
    });

    render(
      <MemoryRouter>
        <CodeWorkbench
          embedded
          question={{
            id: 100,
            question_code: 'P01-Q01',
            title: 'Two Sum',
            difficulty: 'easy',
            topic_name: 'Arrays',
            source_platform: 'LeetCode',
            external_url: 'https://leetcode.com/problems/two-sum/',
            status: 'not_started',
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: /solve on leetcode/i })).toHaveAttribute(
      'href',
      'https://leetcode.com/problems/two-sum/'
    );
    expect(screen.queryByRole('link', { name: /coding ninjas/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^java$/i }));
    fireEvent.click(screen.getByRole('button', { name: /run offline/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/compiler/run',
        expect.objectContaining({ language: 'java', question_id: 100 })
      );
      expect(screen.getByText(/hello from java! input: 42/i)).toBeInTheDocument();
    });
  });

  it('loads full-page SolveQuestionPage with original test cases and runs batch evaluation', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/csrf') return { data: { data: { csrf_token: 'csrf-1' } } };
      if (url === '/compiler/status') {
        return {
          data: {
            data: {
              worker_online: true,
              execution_mode: 'embedded-sandbox',
              setup_hint: null,
              runtimes: {
                python: { available: true, version: 'Python 3.12.6' },
                java: { available: true, version: 'javac 22.0.2' },
                cpp: { available: false, version: null },
              },
            },
          },
        };
      }
      if (url === '/dsa/questions/100') {
        return {
          data: {
            data: {
              question: {
                id: 100,
                question_code: 'P01-Q01',
                title: 'Addition Of Two Numbers',
                problem_statement: 'Given two integers A and B, compute and print their sum A + B.',
                input_format: 'Two space-separated integers A and B.',
                output_format: 'Single integer equal to A + B.',
                constraints_text: '-10^9 <= A, B <= 10^9',
                sample_cases: [
                  { label: 'Case 1', input: '1 2', expected_output: '3', explanation: '1 + 2 = 3' },
                  { label: 'Case 2', input: '10 20', expected_output: '30', explanation: '10 + 20 = 30' },
                ],
                hidden_cases_count: 32,
                difficulty: 'easy',
                subtopic: 'Math',
                importance: 2,
                source_platform: 'GeeksforGeeks',
                external_url: 'https://practice.geeksforgeeks.org/problems/addition-of-two-numbers0812/1',
                status: 'not_started',
                personal_notes: null,
                course_day_number: 1,
                course_week_number: 1,
                recent_attempts: [
                  {
                    id: 9,
                    language: 'cpp',
                    verdict: 'accepted',
                    passed_cases: 34,
                    total_cases: 34,
                    runtime_ms: 82,
                    duration_seconds: 125,
                    timer_used: 1,
                    attempted_at: '2026-12-29 14:15:30',
                  },
                ],
              },
            },
          },
        };
      }
      return { data: { data: {} } };
    });

    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url: string) => {
      if (url === '/dsa/questions/100/submit') {
        return {
          data: {
            data: {
              verdict: 'accepted',
              compile_output: '',
              passed_count: 34,
              total_count: 34,
              sample_total: 2,
              hidden_passed: 32,
              hidden_total: 32,
              all_passed: true,
              total_runtime_ms: 96,
              sample_results: [
                {
                  index: 0,
                  label: 'Case 1',
                  input: '1 2',
                  expected_output: '3',
                  actual_output: '3',
                  stderr: '',
                  passed: true,
                  verdict: 'passed',
                  runtime_ms: 12,
                },
                {
                  index: 1,
                  label: 'Case 2',
                  input: '10 20',
                  expected_output: '30',
                  actual_output: '30',
                  stderr: '',
                  passed: true,
                  verdict: 'passed',
                  runtime_ms: 14,
                },
              ],
              first_failure_label: null,
              first_failure_verdict: null,
              question_status: 'solved',
            },
          },
        };
      }
      return {
        data: {
          data: {
            verdict: 'accepted',
            compile_output: '',
            passed_count: 2,
            total_count: 2,
            all_passed: true,
            total_runtime_ms: 48,
            results: [
              {
                index: 0,
                label: 'Case 1',
                input: '1 2',
                expected_output: '3',
                actual_output: '3',
                stderr: '',
                passed: true,
                verdict: 'passed',
                runtime_ms: 24,
              },
              {
                index: 1,
                label: 'Case 2',
                input: '10 20',
                expected_output: '30',
                actual_output: '30',
                stderr: '',
                passed: true,
                verdict: 'passed',
                runtime_ms: 24,
              },
            ],
          },
        },
      };
    });

    render(
      <MemoryRouter initialEntries={['/dsa/solve/100']}>
        <Routes>
          <Route path="/dsa/solve/:questionId" element={<SolveQuestionPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /addition of two numbers/i, level: 1 })).toBeInTheDocument();
      expect(screen.getByText('P01-Q01')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /solve on geeksforgeeks/i })).toHaveAttribute(
        'href',
        'https://practice.geeksforgeeks.org/problems/addition-of-two-numbers0812/1'
      );
      expect(screen.getByText(/test cases \(2\)/i)).toBeInTheDocument();
      expect(screen.getByTestId('split-horizontal')).toBeInTheDocument();
      expect(screen.getByTestId('split-vertical')).toBeInTheDocument();
    });

    // Auto-Complete defaults to OFF and toggles ON
    const autoBtn = screen.getByRole('button', { name: /auto-complete: off/i });
    expect(autoBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(autoBtn);
    expect(screen.getByRole('button', { name: /auto-complete: on/i })).toHaveAttribute('aria-pressed', 'true');

    // Start Timer before running samples & submitting 34 cases
    fireEvent.click(screen.getByRole('button', { name: /start timer/i }));
    fireEvent.click(screen.getByRole('button', { name: /run samples/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/compiler/evaluate',
        expect.objectContaining({
          language: 'python',
          question_id: 100,
          duration_seconds: expect.any(Number),
        })
      );
      expect(screen.getByText(/2\/2 passed \(accepted\)/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /submit \(34 cases\)/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/dsa/questions/100/submit',
        expect.objectContaining({
          language: 'python',
          duration_seconds: expect.any(Number),
        })
      );
      expect(screen.getByText(/samples: 2\/2 · hidden: 32\/32/i)).toBeInTheDocument();
    });

    // Notes & Runs tab displays exact case count & timer duration per user attempt
    fireEvent.click(screen.getByRole('button', { name: /notes & runs/i }));
    expect(screen.getByText(/34\/34 cases passed/i)).toBeInTheDocument();
    expect(screen.getByText(/timer: 02:05/i)).toBeInTheDocument();
  });

  it('renders DsaBootcampRulesPage and TermsAndConditionsPage with category rules & POS coin policies', () => {
    render(
      <MemoryRouter>
        <DsaBootcampRulesPage />
        <TermsAndConditionsPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /official rules & pos coin policy/i })).toBeInTheDocument();
    expect(screen.getByText(/rolling 3-day forward window/i)).toBeInTheDocument();
    expect(screen.getByText(/1\.5s hold confirmation/i)).toBeInTheDocument();
    expect(screen.getByText(/pos coins gain rules/i)).toBeInTheDocument();
    expect(screen.getByText(/pos coins loss & penalty rules/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /terms & conditions/i })).toBeInTheDocument();
  });
});

