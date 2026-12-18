import { useState } from 'react';
import {
  Printer,
  Download,
  Copy,
  Check,
  ArrowLeft,
  Mail,
  FileCode2,
  CheckCircle2,
} from 'lucide-react';
import type { ClientAssessment, DeliveryStatus, LockedReportDocument } from '../types/ekasa';
import { ReportExporter } from '../services/ReportExporter';
import { ApiClient } from '../services/ApiClient';
import {
  formatStrengthText,
  resolveBrainDominance,
  resolveLearnerPattern,
  resolveVakProfile,
} from '../utils/ekasaReportHelpers';

interface ReportPreviewViewProps {
  assessment: ClientAssessment;
  report: LockedReportDocument | null;
  onBackToWorkbench: () => void;
  onUpdateDeliveryStatus: (status: DeliveryStatus, clientEmail: string) => Promise<void>;
}

export function ReportPreviewView({
  assessment,
  report,
  onBackToWorkbench,
  onUpdateDeliveryStatus,
}: ReportPreviewViewProps) {
  const [copied, setCopied] = useState(false);
  const [emailInput, setEmailInput] = useState(assessment.clientEmail || '');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [deliveryFeedback, setDeliveryFeedback] = useState<string | null>(null);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);

  if (!report) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">
          Report Not Compiled Yet
        </h2>
        <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
          Open the Verification Workbench and click
          &quot;Process Skills &amp; Generate EKASA Report&quot; to compile the A4 advisory report.
        </p>
        <button
          type="button"
          onClick={onBackToWorkbench}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Workbench</span>
        </button>
      </div>
    );
  }

  const { coreData, phrasing } = report;
  const brain = resolveBrainDominance(coreData);
  const vak = resolveVakProfile(coreData);
  const learner = resolveLearnerPattern(coreData);

  const brainSummary = formatStrengthText(
    phrasing.brainDominanceSummary ||
      `${assessment.clientName} demonstrates a ${brain.dominantHemisphere} processing pattern (${brain.leftBrainPct}% Left Hemisphere · ${brain.rightBrainPct}% Right Hemisphere), led by ${brain.primaryQuadrant} and ${brain.secondaryQuadrant}. ${brain.skillBasis || ''}`
  );
  const vakSummary =
    phrasing.vakSummary ||
    `${assessment.clientName} absorbs and applies information simultaneously across Visual (${vak.visualPct}%), Auditory (${vak.auditoryPct}%), and Kinesthetic (${vak.kinestheticPct}%) channels, led by ${vak.primaryModality} and reinforced by ${vak.secondaryModality}. ${vak.skillBasis}`;
  const learnerSummary =
    phrasing.learnerPatternSummary ||
    `${assessment.clientName} is classified primarily as a ${learner.primaryPattern} (${learner.scores[learner.primaryPattern === 'Cognitive Learner' ? 'cognitive' : learner.primaryPattern === 'Affective Learner' ? 'affective' : learner.primaryPattern === 'Reflective Learner' ? 'reflective' : 'integrative']}%), supported by ${learner.secondaryPattern}. ${learner.skillBasis}`;

  const handleCopyCanvaBundle = async () => {
    const bundle = ReportExporter.buildCanvaMarkdownBundle(assessment, report);
    await navigator.clipboard.writeText(bundle);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSendEmail = async () => {
    setDeliveryError(null);
    setDeliveryFeedback(null);
    if (!emailInput.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.trim())) {
      setDeliveryError('Enter a valid client email address first.');
      return;
    }

    setSendingEmail(true);
    try {
      const htmlContent = ReportExporter.buildStandaloneHtml(assessment, report);
      const markdownContent = ReportExporter.buildMarkdownReport(assessment, report);
      const res = await ApiClient.sendReportEmail({
        toEmail: emailInput.trim(),
        clientName: assessment.clientName,
        clientCode: assessment.clientCode,
        htmlContent,
        markdownContent,
      });

      if (res.sent) {
        await onUpdateDeliveryStatus('emailed', emailInput.trim());
        setDeliveryFeedback(`Report delivered to ${emailInput.trim()} via SMTP.`);
      } else {
        setDeliveryFeedback(
          res.message ||
            'SMTP is not configured yet. Download the A4 HTML or Markdown (.md) report above to send to your client.'
        );
      }
    } catch (err) {
      setDeliveryError(err instanceof Error ? err.message : 'Unable to send report email.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleMarkCounselled = async () => {
    setDeliveryError(null);
    await onUpdateDeliveryStatus('counselled', emailInput.trim());
    setDeliveryFeedback('Dossier marked as Delivered & Counselled.');
  };

  const leadershipBoxes = [
    { label: 'Relationship-Oriented', pct: coreData.leadership.relationshipOriented },
    { label: 'Concept-Driven', pct: coreData.leadership.conceptDriven },
    { label: 'Task-Oriented', pct: coreData.leadership.taskOriented },
    { label: 'Object-Driven', pct: coreData.leadership.objectDriven },
  ];

  const iacesBoxes = [
    {
      code: 'IS',
      name: 'Intellectual Strength',
      val: coreData.iaceq.iq,
      text: formatStrengthText(phrasing.iaceqExplanations.iq),
    },
    {
      code: 'AS',
      name: 'Adversity Strength',
      val: coreData.iaceq.aq,
      text: formatStrengthText(phrasing.iaceqExplanations.aq),
    },
    {
      code: 'CS',
      name: 'Creative Strength',
      val: coreData.iaceq.cq,
      text: formatStrengthText(phrasing.iaceqExplanations.cq),
    },
    {
      code: 'ES',
      name: 'Emotional Strength',
      val: coreData.iaceq.eq,
      text: formatStrengthText(phrasing.iaceqExplanations.eq),
    },
  ];

  const brainQuadrantBoxes = [
    { label: 'Upper Left (Analytical · IS)', pct: brain.quadrants.analyticalLeft },
    { label: 'Lower Left (Sequential · AS)', pct: brain.quadrants.sequentialLeft },
    { label: 'Upper Right (Conceptual · CS)', pct: brain.quadrants.conceptualRight },
    { label: 'Lower Right (Relational · ES)', pct: brain.quadrants.relationalRight },
  ];

  const vakBoxes = [
    { label: 'Visual Learner', pct: vak.visualPct, role: vak.primaryModality === 'Visual' ? 'Primary Mode' : 'Active Simultaneously' },
    { label: 'Auditory Learner', pct: vak.auditoryPct, role: vak.primaryModality === 'Auditory' ? 'Primary Mode' : 'Active Simultaneously' },
    { label: 'Kinesthetic Learner', pct: vak.kinestheticPct, role: vak.primaryModality === 'Kinesthetic' ? 'Primary Mode' : 'Active Simultaneously' },
  ];

  const learnerBoxes = [
    { label: 'Cognitive Learner', pct: learner.scores.cognitive, active: learner.primaryPattern === 'Cognitive Learner' },
    { label: 'Affective Learner', pct: learner.scores.affective, active: learner.primaryPattern === 'Affective Learner' },
    { label: 'Reflective Learner', pct: learner.scores.reflective, active: learner.primaryPattern === 'Reflective Learner' },
    { label: 'Integrative Learner', pct: learner.scores.integrative, active: learner.primaryPattern === 'Integrative Learner' },
  ];

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToWorkbench}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Workbench</span>
          </button>
          <div className="text-xs text-slate-500 font-mono truncate">
            {assessment.clientCode} · Hash {report.integrityHash.slice(0, 14)} · {assessment.deliveryStatus || 'not_sent'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyCanvaBundle()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied Markdown' : 'Copy for Canva'}</span>
          </button>
          <button
            type="button"
            onClick={() => ReportExporter.downloadMarkdownReport(assessment, report)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Download .md</span>
          </button>
          <button
            type="button"
            onClick={() => ReportExporter.downloadHtmlReport(assessment, report)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download A4 HTML</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Email & Counselling Delivery Panel */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Client Delivery &amp; Counselling Handoff
            </h2>
            <p className="text-xs text-slate-500">
              Dispatch the finalized Markdown/HTML report via SMTP or record the counselling session completion.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="client@example.com"
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-md w-56"
            />
            <button
              type="button"
              disabled={sendingEmail}
              onClick={() => void handleSendEmail()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{sendingEmail ? 'Sending...' : 'Send via SMTP'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleMarkCounselled()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark Counselled</span>
            </button>
          </div>
        </div>
        {deliveryError && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
            {deliveryError}
          </div>
        )}
        {deliveryFeedback && (
          <div className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded px-3 py-2">
            {deliveryFeedback}
          </div>
        )}
      </div>

      {/* Classic Clean A4 Print-Ready Advisory Sheet */}
      <article className="print-sheet mx-auto max-w-[210mm] bg-white border border-slate-200 rounded-lg p-7 sm:p-10 space-y-5 text-slate-900">
        {/* Clean Classic Header */}
        <header className="border-b-2 border-[#1e3a5f] pb-3.5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="text-[21px] font-bold text-[#1e3a5f] tracking-tight leading-tight">
              EKASA Global — Multi-Modal Advisory Report
            </div>
            <div className="text-[13px] text-slate-700 mt-1">
              Client: <strong className="font-semibold text-slate-900">{assessment.clientName}</strong> · Birth: {assessment.birthDate} {assessment.birthTime} ({assessment.birthPlace})
            </div>
          </div>
          <div className="text-xs text-slate-600 sm:text-right font-mono tabular-nums shrink-0">
            <div>Case: {assessment.clientCode}</div>
            <div>Verification Hash: {report.integrityHash.slice(0, 14)}</div>
          </div>
        </header>

        {/* 01. Personality Type */}
        <section className="print-break-inside-avoid space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            01. Personality Type (Four-Bird Framework)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] font-semibold text-slate-600">Primary (Inner Personality)</div>
              <div className="text-[20px] font-bold text-slate-900 mt-0.5">
                {coreData.innerBird}
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] font-semibold text-slate-600">Secondary (Outer Personality)</div>
              <div className="text-[20px] font-bold text-slate-900 mt-0.5">
                {coreData.outerBird}
              </div>
            </div>
          </div>
        </section>

        {/* 02. Core Personality Traits */}
        <section className="print-break-inside-avoid space-y-2">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            02. Core Personality Traits ({coreData.personalityTraits.length})
          </h2>
          <ul className="list-disc pl-5 space-y-1 text-[13px] text-slate-800">
            {coreData.personalityTraits.map((trait) => (
              <li key={trait}>{trait}</li>
            ))}
          </ul>
        </section>

        {/* 03. Leadership Style Distribution */}
        <section className="print-break-inside-avoid space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            03. Leadership Style Distribution
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {leadershipBoxes.map((item) => (
              <div key={item.label} className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-[11px] font-semibold text-slate-600">{item.label}</div>
                <div className="text-[20px] font-bold text-slate-900 mt-0.5 tabular-nums">{item.pct}%</div>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-slate-800 leading-relaxed">
            {phrasing.leadershipSummary}
          </p>
        </section>

        {/* 04. Brain Dominance Profile */}
        <section className="print-break-inside-avoid space-y-3">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            04. Left &amp; Right Brain Dominance Profile — Left {brain.leftBrainPct}% · Right {brain.rightBrainPct}% ({brain.dominantHemisphere})
          </h2>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
              <span className="text-[#1e3a5f]">Left Brain: {brain.leftBrainPct}% (Analytical &amp; Sequential)</span>
              <span className="text-teal-800">Right Brain: {brain.rightBrainPct}% (Conceptual &amp; Relational)</span>
            </div>
            <svg
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              className="w-full h-3 rounded overflow-hidden bg-slate-200"
              role="img"
              aria-label={`Left Brain ${brain.leftBrainPct} percent versus Right Brain ${brain.rightBrainPct} percent`}
            >
              <rect x="0" y="0" width={brain.leftBrainPct} height="6" fill="#1e3a5f" />
              <rect x={brain.leftBrainPct} y="0" width={brain.rightBrainPct} height="6" fill="#0f766e" />
            </svg>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] font-semibold text-slate-600">Left Hemisphere (Logical &amp; Sequential)</div>
              <div className="text-[20px] font-bold text-[#1e3a5f] mt-0.5 tabular-nums">
                {brain.leftBrainPct}%
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                Analytical (IS) {brain.quadrants.analyticalLeft}% + Sequential (AS) {brain.quadrants.sequentialLeft}%
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] font-semibold text-slate-600">Right Hemisphere (Conceptual &amp; Relational)</div>
              <div className="text-[20px] font-bold text-teal-800 mt-0.5 tabular-nums">
                {brain.rightBrainPct}%
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                Conceptual (CS) {brain.quadrants.conceptualRight}% + Relational (ES) {brain.quadrants.relationalRight}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {brainQuadrantBoxes.map((q) => (
              <div key={q.label} className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-[11px] font-semibold text-slate-600">{q.label}</div>
                <div className="text-[18px] font-bold text-slate-900 mt-0.5 tabular-nums">{q.pct}%</div>
              </div>
            ))}
          </div>

          {brain.skillContributions && brain.skillContributions.length > 0 && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="border border-slate-200 py-1.5 px-2 font-semibold">Verified Client Skill</th>
                  <th className="border border-slate-200 py-1.5 px-2 font-semibold">Observed Client Input</th>
                  <th className="border border-slate-200 py-1.5 px-2 font-semibold text-right">Left Brain</th>
                  <th className="border border-slate-200 py-1.5 px-2 font-semibold text-right">Right Brain</th>
                </tr>
              </thead>
              <tbody>
                {brain.skillContributions.map((row) => (
                  <tr key={row.skill}>
                    <td className="border border-slate-200 py-1.5 px-2 font-semibold text-slate-900">{row.skill}</td>
                    <td className="border border-slate-200 py-1.5 px-2 text-slate-700">{row.observedCue}</td>
                    <td className="border border-slate-200 py-1.5 px-2 text-right font-mono font-semibold text-[#1e3a5f] tabular-nums">
                      {row.leftPct}%
                    </td>
                    <td className="border border-slate-200 py-1.5 px-2 text-right font-mono font-semibold text-teal-800 tabular-nums">
                      {row.rightPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <p className="text-[13px] text-slate-800 leading-relaxed">
            {brainSummary}
          </p>
        </section>

        {/* 05. IACES Strength Profile */}
        <section className="print-break-inside-avoid space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            05. IACES Strength Profile (IS · AS · CS · ES)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {iacesBoxes.map((s) => (
              <div key={s.code} className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-[11px] font-semibold text-slate-600">
                  {s.code} — {s.name} ({s.val}/100)
                </div>
                <p className="text-[13px] text-slate-800 leading-relaxed mt-1.5">
                  {s.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 06. VAK Learning Style */}
        <section className="print-break-inside-avoid space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            06. VAK Learning Style — Simultaneous Visual, Auditory &amp; Kinesthetic
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {vakBoxes.map((v) => (
              <div key={v.label} className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-[11px] font-semibold text-slate-600">{v.label}</div>
                <div className="text-[20px] font-bold text-slate-900 mt-0.5 tabular-nums">{v.pct}%</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{v.role}</div>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-slate-800 leading-relaxed">
            {vakSummary}
          </p>
        </section>

        {/* 07. Learner Pattern Profile */}
        <section className="print-break-inside-avoid space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            07. Learner Pattern Profile ({learner.primaryPattern})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {learnerBoxes.map((item) => (
              <div
                key={item.label}
                className={`p-2.5 rounded-md border ${
                  item.active
                    ? 'bg-slate-100 border-[#1e3a5f]/50'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="text-[11px] font-semibold text-slate-600">{item.label}</div>
                <div className="text-[20px] font-bold text-slate-900 mt-0.5 tabular-nums">{item.pct}%</div>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-slate-800 leading-relaxed">
            {learnerSummary}
          </p>
        </section>

        {/* 08. Dasha Awareness */}
        <section className="print-break-inside-avoid space-y-2">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            08. Dasha Awareness (0–80 Years Timeline)
          </h2>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-200 py-1.5 px-2 font-semibold">Planetary Period</th>
                <th className="border border-slate-200 py-1.5 px-2 font-semibold">Age Window</th>
                <th className="border border-slate-200 py-1.5 px-2 font-semibold">Calendar Years</th>
                <th className="border border-slate-200 py-1.5 px-2 font-semibold">Core Theme &amp; Guidance</th>
              </tr>
            </thead>
            <tbody>
              {coreData.dashaTimeline.map((d) => (
                <tr key={`${d.planet}-${d.startAge}`}>
                  <td className="border border-slate-200 py-1.5 px-2 font-semibold text-slate-900">{d.planet}</td>
                  <td className="border border-slate-200 py-1.5 px-2 tabular-nums">
                    {d.startAge}–{d.endAge} yrs
                  </td>
                  <td className="border border-slate-200 py-1.5 px-2 tabular-nums">
                    {d.startYear}–{d.endYear}
                  </td>
                  <td className="border border-slate-200 py-1.5 px-2 text-slate-800">
                    {d.theme} — {d.focusGuidance}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* 09. Numerology Profile */}
        <section className="print-break-inside-avoid space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            09. Numerology Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] font-semibold text-slate-600">Birth Number / Life Path Number</div>
              <div className="text-[20px] font-bold text-slate-900 mt-0.5 tabular-nums">
                {coreData.numerology.birthNumber} / {coreData.numerology.lifePathNumber}
              </div>
              <p className="text-[13px] text-slate-700 mt-1">{coreData.numerology.coreArchetype}</p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] font-semibold text-slate-600">Lucky Attributes</div>
              <p className="text-[13px] text-slate-800 mt-1.5 leading-relaxed">
                Numbers: {coreData.numerology.luckyNumbers.join(', ')} · Letters: {coreData.numerology.luckyAlphabets.join(', ')} · Colors: {coreData.numerology.luckyColors.join(', ')} · Days: {coreData.numerology.luckyDays.join(', ')}
              </p>
            </div>
          </div>
          <p className="text-[13px] text-slate-800">
            <strong>Strengths:</strong> {coreData.numerology.strengths.join('; ')}
          </p>
          <p className="text-[13px] text-slate-800">
            <strong>Challenges:</strong> {coreData.numerology.challenges.join('; ')}
          </p>
          <p className="text-[13px] text-slate-800 leading-relaxed">
            {phrasing.numerologyBehavior}
          </p>
        </section>

        {/* 10. Top 5 Hobby & Enrichment Skills */}
        <section className="print-break-inside-avoid space-y-2">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            10. Top 5 Hobby &amp; Enrichment Skills
          </h2>
          <ul className="list-disc pl-5 space-y-1 text-[13px] text-slate-800">
            {coreData.hobbySkills.map((hobby) => (
              <li key={hobby}>{hobby}</li>
            ))}
          </ul>
        </section>

        {/* 11. Subjective Skills & Career Domains (Top 10) */}
        <section className="print-break-inside-avoid space-y-2">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            11. Subjective Skills &amp; Career Domains (Top 10)
          </h2>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-200 py-1.5 px-2 font-semibold w-9">#</th>
                <th className="border border-slate-200 py-1.5 px-2 font-semibold">Career Domain</th>
                <th className="border border-slate-200 py-1.5 px-2 font-semibold">Alignment</th>
                <th className="border border-slate-200 py-1.5 px-2 font-semibold">Advisory Rationale</th>
              </tr>
            </thead>
            <tbody>
              {coreData.careerDomains.map((c, idx) => (
                <tr key={c.domain}>
                  <td className="border border-slate-200 py-1.5 px-2 tabular-nums">{idx + 1}</td>
                  <td className="border border-slate-200 py-1.5 px-2 font-semibold text-slate-900">{c.domain}</td>
                  <td className="border border-slate-200 py-1.5 px-2 tabular-nums">{c.alignmentScore}%</td>
                  <td className="border border-slate-200 py-1.5 px-2 text-slate-800">
                    {phrasing.careerRationales[idx]?.rationale || c.skillBasis}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* 12. Handwriting Analysis */}
        <section className="print-break-inside-avoid space-y-2">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            12. Handwriting Analysis
          </h2>
          <p className="text-[13px] text-slate-800 leading-relaxed">
            {phrasing.handwritingParagraph}
          </p>
        </section>

        {/* 13. Chakra Analysis */}
        <section className="print-break-inside-avoid space-y-2">
          <h2 className="text-[15px] font-bold text-[#1e3a5f] border-b border-slate-200 pb-1">
            13. Chakra Analysis
          </h2>
          {coreData.chakraProvided && coreData.chakraCenters ? (
            <div className="space-y-2.5">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800">
                    <th className="border border-slate-200 py-1.5 px-2 font-semibold">Energy Center</th>
                    <th className="border border-slate-200 py-1.5 px-2 font-semibold">Balance Score</th>
                    <th className="border border-slate-200 py-1.5 px-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {coreData.chakraCenters.map((c) => (
                    <tr key={c.name}>
                      <td className="border border-slate-200 py-1.5 px-2 font-medium text-slate-900">{c.name}</td>
                      <td className="border border-slate-200 py-1.5 px-2 tabular-nums">{c.balanceScore}/100</td>
                      <td className="border border-slate-200 py-1.5 px-2">{c.state}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[13px] text-slate-800">{phrasing.chakraNarrative}</p>
            </div>
          ) : (
            <p className="text-[13px] text-slate-800">{phrasing.chakraNarrative}</p>
          )}
        </section>

        {/* Clean Classic Footer */}
        <footer className="mt-6 pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:justify-between gap-2 text-[11px] text-slate-500">
          <span>EKASA Global Practice System · Deterministic Core {coreData.engineVersion}</span>
          <span>Confirmed by {report.lockedByName || 'Practice Counsellor'}</span>
        </footer>
      </article>
    </div>
  );
}
