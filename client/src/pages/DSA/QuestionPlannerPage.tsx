import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileSpreadsheet, ListPlus, PlusCircle, Upload } from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useToastStore } from '../../store/toastStore';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';

export function QuestionPlannerPage() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);

  // Excel 12-week workbook upload state
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [courseTitle, setCourseTitle] = useState('My Custom 12-Week DSA Course');
  const [uploadingExcel, setUploadingExcel] = useState(false);

  // Single question form state
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'moderate' | 'hard'>('moderate');
  const [topic, setTopic] = useState('Arrays');
  const [platform, setPlatform] = useState('LeetCode');
  const [externalUrl, setExternalUrl] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [savingSingle, setSavingSingle] = useState(false);

  // Bulk import state
  const [bulkText, setBulkText] = useState('');
  const [savingBulk, setSavingBulk] = useState(false);

  const handleExcelUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!excelFile) {
      pushToast({ variant: 'error', title: 'Select an .xlsx file first' });
      return;
    }

    setUploadingExcel(true);
    try {
      await ensureCsrfToken();
      const formData = new FormData();
      formData.append('file', excelFile);
      formData.append('title', courseTitle.trim() || '12-Week DSA Course');

      await api.post('/dsa/course/import', formData);
      pushToast({
        variant: 'success',
        title: '12-Week Course Ready!',
        description: 'Questions scheduled week-by-week (1 Easy, 1 Medium, 1 Hard/day). Day 1 started!',
      });
      navigate('/dsa');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not parse workbook.';
      pushToast({ variant: 'error', title: 'Import failed', description: msg });
    } finally {
      setUploadingExcel(false);
    }
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast({ variant: 'error', title: 'Question title is required' });
      return;
    }

    setSavingSingle(true);
    try {
      await ensureCsrfToken();
      await api.post('/dsa/questions', {
        title: title.trim(),
        difficulty,
        topic: topic.trim(),
        source_platform: platform.trim(),
        external_url: externalUrl.trim(),
        scheduled_date: scheduledDate || undefined,
      });
      pushToast({ variant: 'success', title: 'Question added to library' });
      setTitle('');
      setExternalUrl('');
    } catch {
      pushToast({ variant: 'error', title: 'Could not save question' });
    } finally {
      setSavingSingle(false);
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkText.trim()) {
      pushToast({ variant: 'error', title: 'Paste at least one line to import' });
      return;
    }

    setSavingBulk(true);
    try {
      await ensureCsrfToken();
      const res = await api.post('/dsa/questions', { bulk_text: bulkText });
      const count = res.data?.data?.created_count ?? 0;
      pushToast({
        variant: 'success',
        title: `Imported ${count} question(s)`,
      });
      setBulkText('');
    } catch {
      pushToast({ variant: 'error', title: 'Bulk import failed' });
    } finally {
      setSavingBulk(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-main tracking-tight">Question & Course Planner</h1>
        <p className="text-sm text-muted mt-1">
          Upload a 12-week Excel DSA workbook (saved to <code>server/storage/uploads/planners/</code>) or add custom questions.
        </p>
      </div>

      {/* Upload 12-Week XLSX Workbook */}
      <Card className="border-primary/25 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-primary/15 text-primary">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-main">Upload Weekly Excel DSA Sheet (.xlsx)</h2>
            <p className="text-xs text-muted">
              Automatically organizes <code>Week-1</code>..<code>Week-12</code> tabs into consecutive days (~1 Easy, 1 Medium, 1 Hard per day) starting Day 1 today.
            </p>
          </div>
        </div>

        <form onSubmit={handleExcelUpload} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
          <Input
            id="planner-course-title"
            label="Course Track Title"
            value={courseTitle}
            onChange={(e) => setCourseTitle(e.target.value)}
            placeholder="e.g. 12-Week Placement DSA Mastery"
          />

          <div className="space-y-1">
            <label htmlFor="planner-workbook-file" className="block text-xs font-medium text-muted">Workbook File (.xlsx, max 10 MB)</label>
            <input
              id="planner-workbook-file"
              type="file"
              accept=".xlsx"
              onChange={(e) => setExcelFile(e.target.files?.[0] ?? null)}
              className="w-full px-3 py-2 text-xs rounded-xl bg-app border border-subtle text-main file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-primary/15 file:text-primary file:font-semibold"
            />
          </div>

          <Button type="submit" loading={uploadingExcel}>
            <Upload className="w-4 h-4 mr-1.5" />
            Import & Schedule
          </Button>
        </form>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Add Single Custom Question */}
        <Card className="space-y-4">
          <h2 className="text-base font-bold text-main flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-primary" />
            Add Personal Question
          </h2>

          <form onSubmit={handleAddSingle} className="space-y-3">
            <Input
              id="planner-q-title"
              label="Question Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. LRU Cache"
              required
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="planner-q-difficulty" className="block text-xs font-medium text-muted">Difficulty</label>
                <select
                  id="planner-q-difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as 'easy' | 'moderate' | 'hard')}
                  className="w-full px-3 py-2.5 text-sm rounded-xl bg-app border border-subtle text-main"
                >
                  <option value="easy">Easy</option>
                  <option value="moderate">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <Input
                id="planner-q-topic"
                label="Topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Graphs / DP / Trees"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                id="planner-q-platform"
                label="Platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                placeholder="LeetCode / GFG"
              />
              <Input
                id="planner-q-date"
                label="Scheduled Date (Optional)"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
            </div>

            <Input
              id="planner-q-url"
              label="Problem URL"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://leetcode.com/problems/lru-cache/"
            />

            <Button type="submit" loading={savingSingle} className="w-full">
              Add to Library
            </Button>
          </form>
        </Card>

        {/* Bulk Text / CSV / Markdown Importer */}
        <Card className="space-y-4">
          <h2 className="text-base font-bold text-main flex items-center gap-2">
            <ListPlus className="w-4 h-4 text-primary" />
            Bulk Import (CSV / Markdown / Lines)
          </h2>

          <form onSubmit={handleBulkImport} className="space-y-3">
            <p className="text-xs text-muted">
              One question per line using <code>Title | Difficulty | Topic | URL</code> or CSV format:
            </p>
            <textarea
              rows={8}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={
                'Two Sum | Easy | Arrays | https://leetcode.com/problems/two-sum/\n' +
                'Course Schedule | Medium | Graphs | https://leetcode.com/problems/course-schedule/\n' +
                'N-Queens | Hard | Backtracking | https://leetcode.com/problems/n-queens/'
              }
              className="w-full px-3 py-2.5 text-xs font-mono rounded-xl bg-app border border-subtle text-main focus:outline-none focus:border-primary"
            />
            <Button type="submit" variant="secondary" loading={savingBulk} className="w-full">
              Import Lines
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

