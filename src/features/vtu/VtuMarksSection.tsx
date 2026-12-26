import React, { useState, useEffect } from 'react';
import {
  Award,
  Upload,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  FileText,
  Plus,
  Trash2,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { parseVtuMarksPdf, VtuSubjectMark } from './vtuPdfParser';
import { useAuthStore } from '../../store/useAuthStore';

export interface SavedVtuRecord {
  id: string;
  usn: string;
  semester: number;
  examYear: string;
  subjects: VtuSubjectMark[];
  totalObtained: number;
  totalMax: number;
  resultStatus: string;
  sourcePdfName: string;
  createdAt: number;
}

const LOCAL_VTU_KEY = 'amc_wayfinder_private_vtu_results_v1';

export const VtuMarksSection: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const [usn, setUsn] = useState(user?.usn || '');
  const [semester, setSemester] = useState<number>(4);
  const [examYear, setExamYear] = useState('2025');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState<string>('');
  const [draftSubjects, setDraftSubjects] = useState<VtuSubjectMark[]>([]);
  const [rawPreview, setRawPreview] = useState<string>('');
  const [savedRecords, setSavedRecords] = useState<SavedVtuRecord[]>([]);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    loadSavedResults();
  }, [user?.id]);

  const loadSavedResults = async () => {
    try {
      const ownerKey = `${LOCAL_VTU_KEY}_${user?.id || 'guest'}`;
      const raw = localStorage.getItem(ownerKey);
      if (raw) setSavedRecords(JSON.parse(raw));
    } catch {
      // ignore
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setParseError(null);
    setSaveFeedback(null);
    setParsing(true);
    setPdfName(file.name);

    try {
      const parsed = await parseVtuMarksPdf(file);
      if (parsed.usnDetected && !usn) {
        setUsn(parsed.usnDetected);
      }
      if (parsed.semesterDetected) {
        setSemester(parsed.semesterDetected);
      }
      setDraftSubjects(parsed.subjects);
      setRawPreview(parsed.rawTextPreview);
      if (parsed.subjects.length === 0) {
        setParseError(
          'No structured VTU subject rows matched automatically (e.g. if the PDF is a scanned image). Review extracted text below or enter your marks rows manually from your official marks card.'
        );
      }
    } catch (err: any) {
      setParseError(err?.message || 'Could not read PDF file. Ensure it is a valid VTU marks PDF.');
    } finally {
      setParsing(false);
    }
  };

  const handleAddEmptySubjectRow = () => {
    setDraftSubjects([
      ...draftSubjects,
      {
        code: '',
        name: '',
        internal: null,
        external: null,
        total: null,
        maxMarks: 100,
        result: 'PASS',
      },
    ]);
  };

  const updateRow = (idx: number, patch: Partial<VtuSubjectMark>) => {
    const next = [...draftSubjects];
    next[idx] = { ...next[idx], ...patch };
    setDraftSubjects(next);
  };

  const removeRow = (idx: number) => {
    setDraftSubjects(draftSubjects.filter((_, i) => i !== idx));
  };

  const handleSaveRecord = async () => {
    if (!usn.trim()) {
      setParseError('Please enter your VTU USN before saving.');
      return;
    }
    if (draftSubjects.length === 0) {
      setParseError('Please upload an official VTU PDF or add subject rows from your marks card first.');
      return;
    }

    const totalObtained = draftSubjects.reduce((acc, s) => acc + (s.total ?? ((s.internal || 0) + (s.external || 0))), 0);
    const totalMax = draftSubjects.reduce((acc, s) => acc + (s.maxMarks || 100), 0);
    const anyFail = draftSubjects.some((s) => s.result.toUpperCase().includes('FAIL') || s.result === 'F');
    const resultStatus = anyFail ? 'FAIL' : 'PASS';

    const newRec: SavedVtuRecord = {
      id: `vtu_${Date.now()}`,
      usn: usn.trim().toUpperCase(),
      semester,
      examYear,
      subjects: draftSubjects,
      totalObtained,
      totalMax,
      resultStatus,
      sourcePdfName: pdfName || 'Manual Verified Entry',
      createdAt: Date.now(),
    };

    const updated = [newRec, ...savedRecords];
    setSavedRecords(updated);
    try {
      const ownerKey = `${LOCAL_VTU_KEY}_${user?.id || 'guest'}`;
      localStorage.setItem(ownerKey, JSON.stringify(updated));
    } catch {
      // ignore
    }

    setSaveFeedback(`Saved Semester ${semester} (${examYear}) official marks privately to this device.`);
    setDraftSubjects([]);
    setRawPreview('');
  };

  const handleDeleteRecord = async (id: string) => {
    const updated = savedRecords.filter((r) => r.id !== id);
    setSavedRecords(updated);
    const ownerKey = `${LOCAL_VTU_KEY}_${user?.id || 'guest'}`;
    localStorage.setItem(ownerKey, JSON.stringify(updated));
  };

  return (
    <div className="space-y-6">
      {/* Header & Official VTU Policy Notice */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-heading font-extrabold text-lg text-[#0B173D]">
                VTU Marks & Semester Results
              </h2>
              <p className="text-xs text-slate-600">
                Upload your official VTU Result PDF to extract subject marks and track semester history privately.
              </p>
            </div>
          </div>

          <a
            href="https://results.vtu.ac.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-[#0B173D] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-2 shrink-0 self-start"
          >
            <span>Open Official VTU Results Portal</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <div>
            <strong>Privacy & Academic Integrity:</strong> VTU does not provide an unauthenticated API and protects results with CAPTCHA. We never ask for your VTU password, bypass CAPTCHA, or fabricate marks. Download your official marks PDF from{' '}
            <span className="font-mono font-semibold">results.vtu.ac.in</span> and upload it below.
          </div>
        </div>

        {/* USN, Semester, Year & PDF Uploader */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
          <div>
            <label className="text-[11px] font-mono font-semibold text-slate-600 block mb-1">
              VTU USN *
            </label>
            <input
              type="text"
              value={usn}
              onChange={(e) => setUsn(e.target.value.toUpperCase())}
              placeholder="e.g. 1AM22CS045"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-mono font-semibold text-slate-600 block mb-1">
              SEMESTER
            </label>
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-500"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-mono font-semibold text-slate-600 block mb-1">
              EXAM YEAR
            </label>
            <select
              value={examYear}
              onChange={(e) => setExamYear(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-500"
            >
              {['2026', '2025', '2024', '2023', '2022'].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-mono font-semibold text-slate-600 block mb-1">
              UPLOAD OFFICIAL VTU PDF
            </label>
            <label className="w-full px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
              {parsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>{parsing ? 'Reading PDF...' : 'Select Marks PDF'}</span>
              <input type="file" accept="application/pdf" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>

        {parseError && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{parseError}</span>
          </div>
        )}

        {saveFeedback && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{saveFeedback}</span>
          </div>
        )}

        {/* Parsed / Editable Subject Marks Table */}
        {(draftSubjects.length > 0 || rawPreview) && (
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-heading font-bold text-[#0B173D] flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Review Extracted Marks ({pdfName || 'Draft'})</span>
              </h3>
              <button
                type="button"
                onClick={handleAddEmptySubjectRow}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>
            </div>

            {draftSubjects.length > 0 && (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-600 font-mono text-[11px]">
                    <tr>
                      <th className="p-2.5">Code</th>
                      <th className="p-2.5">Subject Name</th>
                      <th className="p-2.5">Internal</th>
                      <th className="p-2.5">External</th>
                      <th className="p-2.5">Total</th>
                      <th className="p-2.5">Max</th>
                      <th className="p-2.5">Result</th>
                      <th className="p-2.5"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {draftSubjects.map((s, idx) => (
                      <tr key={idx} className="bg-white">
                        <td className="p-2">
                          <input
                            value={s.code}
                            onChange={(e) => updateRow(idx, { code: e.target.value })}
                            className="w-20 px-2 py-1 border border-slate-200 rounded font-mono text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            value={s.name}
                            onChange={(e) => updateRow(idx, { name: e.target.value })}
                            className="w-full min-w-[160px] px-2 py-1 border border-slate-200 rounded text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            value={s.internal ?? ''}
                            onChange={(e) => updateRow(idx, { internal: e.target.value ? Number(e.target.value) : null })}
                            className="w-14 px-2 py-1 border border-slate-200 rounded font-mono text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            value={s.external ?? ''}
                            onChange={(e) => updateRow(idx, { external: e.target.value ? Number(e.target.value) : null })}
                            className="w-14 px-2 py-1 border border-slate-200 rounded font-mono text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            value={s.total ?? ''}
                            onChange={(e) => updateRow(idx, { total: e.target.value ? Number(e.target.value) : null })}
                            className="w-14 px-2 py-1 border border-slate-200 rounded font-mono text-xs font-bold"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            value={s.maxMarks}
                            onChange={(e) => updateRow(idx, { maxMarks: Number(e.target.value) || 100 })}
                            className="w-14 px-2 py-1 border border-slate-200 rounded font-mono text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <select
                            value={s.result}
                            onChange={(e) => updateRow(idx, { result: e.target.value })}
                            className="px-2 py-1 border border-slate-200 rounded font-mono text-xs"
                          >
                            <option value="PASS">PASS</option>
                            <option value="FAIL">FAIL</option>
                            <option value="ABSENT">ABSENT</option>
                          </select>
                        </td>
                        <td className="p-2">
                          <button onClick={() => removeRow(idx)} className="text-rose-500 hover:text-rose-700 p-1">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveRecord}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white font-bold text-xs shadow-md hover:opacity-95"
              >
                Save Verified Results to Dashboard
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Saved Semester Results History */}
      <div className="space-y-4">
        <h3 className="font-heading font-bold text-base text-[#0B173D]">
          Semester-Wise Saved Results History ({savedRecords.length})
        </h3>

        {savedRecords.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center text-xs text-slate-500">
            No official VTU marks cards uploaded yet. Upload a PDF above to track your private semester performance.
          </div>
        ) : (
          savedRecords.map((rec) => (
            <div key={rec.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-extrabold text-base text-[#0B173D]">
                      Semester {rec.semester} ({rec.examYear})
                    </span>
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono text-[11px] font-bold">
                      {rec.usn}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold ${
                        rec.resultStatus === 'PASS'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {rec.resultStatus}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                    Source: {rec.sourcePdfName} • Total: {rec.totalObtained} / {rec.totalMax}
                  </div>
                </div>

                <button
                  onClick={() => handleDeleteRecord(rec.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Delete saved result"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 font-mono text-[11px]">
                    <tr>
                      <th className="p-2">Code</th>
                      <th className="p-2">Subject</th>
                      <th className="p-2">Internal</th>
                      <th className="p-2">External</th>
                      <th className="p-2">Total / Max</th>
                      <th className="p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rec.subjects.map((sub, sIdx) => (
                      <tr key={sIdx}>
                        <td className="p-2 font-mono font-bold text-[#0B173D]">{sub.code}</td>
                        <td className="p-2 text-slate-700">{sub.name}</td>
                        <td className="p-2 font-mono">{sub.internal ?? '—'}</td>
                        <td className="p-2 font-mono">{sub.external ?? '—'}</td>
                        <td className="p-2 font-mono font-bold">
                          {sub.total ?? '—'} / {sub.maxMarks}
                        </td>
                        <td className="p-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                              sub.result === 'PASS'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {sub.result}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
