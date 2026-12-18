import type { ClientAssessment, LockedReportDocument } from '../types/ekasa';
import {
  formatStrengthText,
  resolveBrainDominance,
  resolveLearnerPattern,
  resolveVakProfile,
} from '../utils/ekasaReportHelpers';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class ReportExporter {
  public static buildStandaloneHtml(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): string {
    const { coreData, phrasing } = report;
    const safeName = escapeHtml(assessment.clientName);
    const safeCode = escapeHtml(assessment.clientCode);

    const brain = resolveBrainDominance(coreData);
    const vak = resolveVakProfile(coreData);
    const learner = resolveLearnerPattern(coreData);

    const brainSummary = formatStrengthText(
      phrasing.brainDominanceSummary ||
        `${assessment.clientName} exhibits a ${brain.dominantHemisphere} cognitive profile (${brain.leftBrainPct}% Left Hemisphere · ${brain.rightBrainPct}% Right Hemisphere), led by ${brain.primaryQuadrant} and ${brain.secondaryQuadrant}. ${brain.skillBasis || ''}`
    );
    const vakSummary =
      phrasing.vakSummary ||
      `${assessment.clientName} absorbs and applies information simultaneously across Visual (${vak.visualPct}%), Auditory (${vak.auditoryPct}%), and Kinesthetic (${vak.kinestheticPct}%) channels, led by ${vak.primaryModality} and reinforced by ${vak.secondaryModality}. ${vak.skillBasis}`;
    const learnerSummary =
      phrasing.learnerPatternSummary ||
      `${assessment.clientName} is classified primarily as a ${learner.primaryPattern} (${learner.scores[learner.primaryPattern === 'Cognitive Learner' ? 'cognitive' : learner.primaryPattern === 'Affective Learner' ? 'affective' : learner.primaryPattern === 'Reflective Learner' ? 'reflective' : 'integrative']}%), with ${learner.secondaryPattern} as secondary support. ${learner.skillBasis}`;

    const isText = formatStrengthText(phrasing.iaceqExplanations.iq);
    const asText = formatStrengthText(phrasing.iaceqExplanations.aq);
    const csText = formatStrengthText(phrasing.iaceqExplanations.cq);
    const esText = formatStrengthText(phrasing.iaceqExplanations.eq);

    const chakraHtml =
      coreData.chakraProvided && coreData.chakraCenters
        ? `<table>
            <thead><tr><th>Energy Center</th><th>Balance Score</th><th>Status</th></tr></thead>
            <tbody>
              ${coreData.chakraCenters
                .map(
                  (c) =>
                    `<tr><td><strong>${escapeHtml(c.name)}</strong></td><td>${c.balanceScore}/100</td><td>${escapeHtml(c.state)}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>
          <p>${escapeHtml(phrasing.chakraNarrative)}</p>`
        : `<p>${escapeHtml(phrasing.chakraNarrative)}</p>`;

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>EKASA_${safeName.replace(/\s+/g, '_')}_Report</title>
  <style>
    @page { size: A4 portrait; margin: 15mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #ffffff;
      line-height: 1.55;
      margin: 0;
      padding: 24px;
      max-width: 210mm;
      margin-inline: auto;
    }
    .header {
      border-bottom: 2px solid #1e3a5f;
      padding-bottom: 14px;
      margin-bottom: 22px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .brand { font-size: 22px; font-weight: 700; color: #1e3a5f; letter-spacing: -0.02em; }
    .meta { font-size: 12px; color: #475569; text-align: right; }
    h2 {
      font-size: 15px;
      font-weight: 700;
      color: #1e3a5f;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
      margin: 20px 0 10px;
      break-after: avoid;
    }
    .section { margin-bottom: 16px; break-inside: avoid; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .box {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10px 12px;
      background: #f8fafc;
    }
    .metric-val { font-size: 20px; font-weight: 700; color: #0f172a; }
    .metric-label { font-size: 11px; color: #475569; font-weight: 600; }
    ul { margin: 6px 0; padding-left: 18px; font-size: 13px; }
    li { margin-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
    th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
    p { font-size: 13px; margin: 6px 0; }
    .footer {
      margin-top: 28px;
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      font-size: 11px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">EKASA Global — Multi-Modal Advisory Report</div>
      <div style="font-size:13px;color:#334155;margin-top:4px;">Client: <strong>${safeName}</strong> · Birth: ${escapeHtml(assessment.birthDate)} ${escapeHtml(assessment.birthTime)} (${escapeHtml(assessment.birthPlace)})</div>
    </div>
    <div class="meta">
      <div>Case: ${safeCode}</div>
      <div>Verification Hash: ${escapeHtml(report.integrityHash.slice(0, 14))}</div>
    </div>
  </div>

  <div class="section">
    <h2>01. Personality Type (Four-Bird Framework)</h2>
    <div class="grid-2">
      <div class="box"><div class="metric-label">Primary (Inner Personality)</div><div class="metric-val">${escapeHtml(coreData.innerBird)}</div></div>
      <div class="box"><div class="metric-label">Secondary (Outer Personality)</div><div class="metric-val">${escapeHtml(coreData.outerBird)}</div></div>
    </div>
  </div>

  <div class="section">
    <h2>02. Core Personality Traits (${coreData.personalityTraits.length})</h2>
    <ul>
      ${coreData.personalityTraits.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
    </ul>
  </div>

  <div class="section">
    <h2>03. Leadership Style Distribution</h2>
    <div class="grid-4">
      <div class="box"><div class="metric-label">Relationship-Oriented</div><div class="metric-val">${coreData.leadership.relationshipOriented}%</div></div>
      <div class="box"><div class="metric-label">Concept-Driven</div><div class="metric-val">${coreData.leadership.conceptDriven}%</div></div>
      <div class="box"><div class="metric-label">Task-Oriented</div><div class="metric-val">${coreData.leadership.taskOriented}%</div></div>
      <div class="box"><div class="metric-label">Object-Driven</div><div class="metric-val">${coreData.leadership.objectDriven}%</div></div>
    </div>
    <p>${escapeHtml(phrasing.leadershipSummary)}</p>
  </div>

  <div class="section">
    <h2>04. Left &amp; Right Brain Dominance Profile — Left ${brain.leftBrainPct}% · Right ${brain.rightBrainPct}% (${escapeHtml(brain.dominantHemisphere)})</h2>
    <div class="box" style="margin-bottom:10px;">
      <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:600;margin-bottom:6px;">
        <span style="color:#1e3a5f;">Left Brain: ${brain.leftBrainPct}% (Analytical &amp; Sequential)</span>
        <span style="color:#0f766e;">Right Brain: ${brain.rightBrainPct}% (Conceptual &amp; Relational)</span>
      </div>
      <svg viewBox="0 0 100 6" preserveAspectRatio="none" style="width:100%;height:12px;border-radius:4px;display:block;background:#e2e8f0;">
        <rect x="0" y="0" width="${brain.leftBrainPct}" height="6" fill="#1e3a5f" />
        <rect x="${brain.leftBrainPct}" y="0" width="${brain.rightBrainPct}" height="6" fill="#0f766e" />
      </svg>
    </div>
    <div class="grid-2" style="margin-bottom:10px;">
      <div class="box"><div class="metric-label">Left Hemisphere (Logical &amp; Sequential)</div><div class="metric-val" style="color:#1e3a5f;">${brain.leftBrainPct}%</div></div>
      <div class="box"><div class="metric-label">Right Hemisphere (Conceptual &amp; Relational)</div><div class="metric-val" style="color:#0f766e;">${brain.rightBrainPct}%</div></div>
    </div>
    <div class="grid-4" style="margin-bottom:10px;">
      <div class="box"><div class="metric-label">Upper Left (Analytical · IS)</div><div class="metric-val">${brain.quadrants.analyticalLeft}%</div></div>
      <div class="box"><div class="metric-label">Lower Left (Sequential · AS)</div><div class="metric-val">${brain.quadrants.sequentialLeft}%</div></div>
      <div class="box"><div class="metric-label">Upper Right (Conceptual · CS)</div><div class="metric-val">${brain.quadrants.conceptualRight}%</div></div>
      <div class="box"><div class="metric-label">Lower Right (Relational · ES)</div><div class="metric-val">${brain.quadrants.relationalRight}%</div></div>
    </div>
    ${
      brain.skillContributions && brain.skillContributions.length > 0
        ? `<table style="margin-bottom:8px;">
            <thead><tr><th>Verified Client Skill</th><th>Observed Client Input</th><th style="text-align:right;">Left Brain</th><th style="text-align:right;">Right Brain</th></tr></thead>
            <tbody>
              ${brain.skillContributions
                .map(
                  (row) =>
                    `<tr><td><strong>${escapeHtml(row.skill)}</strong></td><td>${escapeHtml(row.observedCue)}</td><td style="text-align:right;font-weight:600;color:#1e3a5f;">${row.leftPct}%</td><td style="text-align:right;font-weight:600;color:#0f766e;">${row.rightPct}%</td></tr>`
                )
                .join('')}
            </tbody>
          </table>`
        : ''
    }
    <p>${escapeHtml(brainSummary)}</p>
  </div>

  <div class="section">
    <h2>05. IACES Strength Profile (IS · AS · CS · ES)</h2>
    <div class="grid-2">
      <div class="box"><div class="metric-label">IS — Intellectual Strength (${coreData.iaceq.iq}/100)</div><p>${escapeHtml(isText)}</p></div>
      <div class="box"><div class="metric-label">AS — Adversity Strength (${coreData.iaceq.aq}/100)</div><p>${escapeHtml(asText)}</p></div>
      <div class="box"><div class="metric-label">CS — Creative Strength (${coreData.iaceq.cq}/100)</div><p>${escapeHtml(csText)}</p></div>
      <div class="box"><div class="metric-label">ES — Emotional Strength (${coreData.iaceq.eq}/100)</div><p>${escapeHtml(esText)}</p></div>
    </div>
  </div>

  <div class="section">
    <h2>06. VAK Learning Style — Simultaneous Visual, Auditory &amp; Kinesthetic</h2>
    <div class="grid-3">
      <div class="box"><div class="metric-label">Visual Learner</div><div class="metric-val">${vak.visualPct}%</div><div style="font-size:11px;color:#475569;margin-top:2px;">Active simultaneously</div></div>
      <div class="box"><div class="metric-label">Auditory Learner</div><div class="metric-val">${vak.auditoryPct}%</div><div style="font-size:11px;color:#475569;margin-top:2px;">Active simultaneously</div></div>
      <div class="box"><div class="metric-label">Kinesthetic Learner</div><div class="metric-val">${vak.kinestheticPct}%</div><div style="font-size:11px;color:#475569;margin-top:2px;">Active simultaneously</div></div>
    </div>
    <p>${escapeHtml(vakSummary)}</p>
  </div>

  <div class="section">
    <h2>07. Learner Pattern Profile (${escapeHtml(learner.primaryPattern)})</h2>
    <div class="grid-4">
      <div class="box"><div class="metric-label">Cognitive Learner</div><div class="metric-val">${learner.scores.cognitive}%</div></div>
      <div class="box"><div class="metric-label">Affective Learner</div><div class="metric-val">${learner.scores.affective}%</div></div>
      <div class="box"><div class="metric-label">Reflective Learner</div><div class="metric-val">${learner.scores.reflective}%</div></div>
      <div class="box"><div class="metric-label">Integrative Learner</div><div class="metric-val">${learner.scores.integrative}%</div></div>
    </div>
    <p>${escapeHtml(learnerSummary)}</p>
  </div>

  <div class="section">
    <h2>08. Dasha Awareness (0–80 Years Timeline)</h2>
    <table>
      <thead><tr><th>Planetary Period</th><th>Age Window</th><th>Calendar Years</th><th>Core Theme &amp; Guidance</th></tr></thead>
      <tbody>
        ${coreData.dashaTimeline
          .map(
            (d) =>
              `<tr><td><strong>${escapeHtml(d.planet)}</strong></td><td>${d.startAge}–${d.endAge} yrs</td><td>${d.startYear}–${d.endYear}</td><td>${escapeHtml(d.theme)} — ${escapeHtml(d.focusGuidance)}</td></tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>09. Numerology Profile</h2>
    <div class="grid-2">
      <div class="box"><div class="metric-label">Birth Number / Life Path Number</div><div class="metric-val">${coreData.numerology.birthNumber} / ${coreData.numerology.lifePathNumber}</div><p>${escapeHtml(coreData.numerology.coreArchetype)}</p></div>
      <div class="box"><div class="metric-label">Lucky Attributes</div><p>Numbers: ${coreData.numerology.luckyNumbers.join(', ')} · Letters: ${coreData.numerology.luckyAlphabets.join(', ')} · Colors: ${escapeHtml(coreData.numerology.luckyColors.join(', '))} · Days: ${escapeHtml(coreData.numerology.luckyDays.join(', '))}</p></div>
    </div>
    <p><strong>Strengths:</strong> ${escapeHtml(coreData.numerology.strengths.join('; '))}</p>
    <p><strong>Challenges:</strong> ${escapeHtml(coreData.numerology.challenges.join('; '))}</p>
    <p>${escapeHtml(phrasing.numerologyBehavior)}</p>
  </div>

  <div class="section">
    <h2>10. Top 5 Hobby &amp; Enrichment Skills</h2>
    <ul>
      ${coreData.hobbySkills.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
    </ul>
  </div>

  <div class="section">
    <h2>11. Subjective Skills &amp; Career Domains (Top 10)</h2>
    <table>
      <thead><tr><th>#</th><th>Career Domain</th><th>Alignment</th><th>Advisory Rationale</th></tr></thead>
      <tbody>
        ${coreData.careerDomains
          .map((c, idx) => {
            const rationale = phrasing.careerRationales[idx]?.rationale || c.skillBasis;
            return `<tr><td>${idx + 1}</td><td><strong>${escapeHtml(c.domain)}</strong></td><td>${c.alignmentScore}%</td><td>${escapeHtml(rationale)}</td></tr>`;
          })
          .join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>12. Handwriting Analysis</h2>
    <p>${escapeHtml(phrasing.handwritingParagraph)}</p>
  </div>

  <div class="section">
    <h2>13. Chakra Analysis</h2>
    ${chakraHtml}
  </div>

  <div class="footer">
    <span>EKASA Global Practice System · Deterministic Core ${escapeHtml(coreData.engineVersion)}</span>
    <span>Confirmed by ${escapeHtml(report.lockedByName || 'Practice Counsellor')}</span>
  </div>
</body>
</html>`;
  }

  public static downloadHtmlReport(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): void {
    const html = this.buildStandaloneHtml(assessment, report);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `EKASA_${assessment.clientName.replace(/[^a-zA-Z0-9]+/g, '_')}_Report.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  public static buildMarkdownReport(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): string {
    const { coreData, phrasing } = report;
    const brain = resolveBrainDominance(coreData);
    const vak = resolveVakProfile(coreData);
    const learner = resolveLearnerPattern(coreData);

    const brainSummary = formatStrengthText(
      phrasing.brainDominanceSummary ||
        `${assessment.clientName} exhibits a ${brain.dominantHemisphere} cognitive profile (${brain.leftBrainPct}% Left Hemisphere · ${brain.rightBrainPct}% Right Hemisphere), led by ${brain.primaryQuadrant} and ${brain.secondaryQuadrant}. ${brain.skillBasis || ''}`
    );
    const vakSummary =
      phrasing.vakSummary ||
      `${assessment.clientName} learns simultaneously via Visual (${vak.visualPct}%), Auditory (${vak.auditoryPct}%), and Kinesthetic (${vak.kinestheticPct}%) channels.`;
    const learnerSummary =
      phrasing.learnerPatternSummary ||
      `${assessment.clientName} is classified as ${learner.primaryPattern} with ${learner.secondaryPattern} secondary support.`;

    return [
      `# EKASA Global — Multi-Modal Advisory Report`,
      ``,
      `- **Client**: ${assessment.clientName}`,
      `- **Case**: ${assessment.clientCode}`,
      `- **Birth**: ${assessment.birthDate} ${assessment.birthTime} (${assessment.birthPlace})`,
      `- **Verification Hash**: \`${report.integrityHash.slice(0, 14)}\``,
      ``,
      `---`,
      ``,
      `## 01. Personality Type (Four-Bird Framework)`,
      `- **Primary (Inner Personality)**: ${coreData.innerBird}`,
      `- **Secondary (Outer Personality)**: ${coreData.outerBird}`,
      ``,
      `## 02. Core Personality Traits (${coreData.personalityTraits.length})`,
      ...coreData.personalityTraits.map((t) => `- ${t}`),
      ``,
      `## 03. Leadership Style Distribution`,
      `- Relationship-Oriented: **${coreData.leadership.relationshipOriented}%**`,
      `- Concept-Driven: **${coreData.leadership.conceptDriven}%**`,
      `- Task-Oriented: **${coreData.leadership.taskOriented}%**`,
      `- Object-Driven: **${coreData.leadership.objectDriven}%**`,
      ``,
      phrasing.leadershipSummary,
      ``,
      `## 04. Left & Right Brain Dominance Profile (${brain.dominantHemisphere})`,
      `- **Left Hemisphere (Logical & Sequential)**: ${brain.leftBrainPct}%`,
      `- **Right Hemisphere (Conceptual & Relational)**: ${brain.rightBrainPct}%`,
      `- Upper Left (Analytical · IS): **${brain.quadrants.analyticalLeft}%** | Lower Left (Sequential · AS): **${brain.quadrants.sequentialLeft}%** | Upper Right (Conceptual · CS): **${brain.quadrants.conceptualRight}%** | Lower Right (Relational · ES): **${brain.quadrants.relationalRight}%**`,
      ...(brain.skillContributions && brain.skillContributions.length > 0
        ? [
            ``,
            `| Verified Client Skill | Observed Input | Left Brain | Right Brain |`,
            `| --- | --- | --- | --- |`,
            ...brain.skillContributions.map(
              (r) => `| ${r.skill} | ${r.observedCue} | ${r.leftPct}% | ${r.rightPct}% |`
            ),
          ]
        : []),
      ``,
      brainSummary,
      ``,
      `## 05. IACES Strength Profile (IS · AS · CS · ES)`,
      `- **IS — Intellectual Strength (${coreData.iaceq.iq}/100)**: ${formatStrengthText(phrasing.iaceqExplanations.iq)}`,
      `- **AS — Adversity Strength (${coreData.iaceq.aq}/100)**: ${formatStrengthText(phrasing.iaceqExplanations.aq)}`,
      `- **CS — Creative Strength (${coreData.iaceq.cq}/100)**: ${formatStrengthText(phrasing.iaceqExplanations.cq)}`,
      `- **ES — Emotional Strength (${coreData.iaceq.eq}/100)**: ${formatStrengthText(phrasing.iaceqExplanations.eq)}`,
      ``,
      `## 06. VAK Learning Style (Simultaneous Visual, Auditory & Kinesthetic)`,
      `- **Visual Learner**: ${vak.visualPct}% | **Auditory Learner**: ${vak.auditoryPct}% | **Kinesthetic Learner**: ${vak.kinestheticPct}%`,
      ``,
      vakSummary,
      ``,
      `## 07. Learner Pattern Profile (${learner.primaryPattern})`,
      `- **Cognitive Learner**: ${learner.scores.cognitive}% | **Affective Learner**: ${learner.scores.affective}% | **Reflective Learner**: ${learner.scores.reflective}% | **Integrative Learner**: ${learner.scores.integrative}%`,
      ``,
      learnerSummary,
      ``,
      `## 08. Dasha Awareness (0–80 Years Timeline)`,
      `| Planetary Period | Age Window | Calendar Years | Core Theme & Guidance |`,
      `| --- | --- | --- | --- |`,
      ...coreData.dashaTimeline.map(
        (d) => `| ${d.planet} | ${d.startAge}–${d.endAge} yrs | ${d.startYear}–${d.endYear} | ${d.theme} — ${d.focusGuidance} |`
      ),
      ``,
      `## 09. Numerology Profile`,
      `- **Birth Number / Life Path Number**: ${coreData.numerology.birthNumber} / ${coreData.numerology.lifePathNumber}`,
      `- **Strengths**: ${coreData.numerology.strengths.join('; ')}`,
      `- **Challenges**: ${coreData.numerology.challenges.join('; ')}`,
      `- **Lucky Numbers**: ${coreData.numerology.luckyNumbers.join(', ')}`,
      `- **Lucky Alphabets**: ${coreData.numerology.luckyAlphabets.join(', ')}`,
      `- **Lucky Colors**: ${coreData.numerology.luckyColors.join(', ')}`,
      `- **Lucky Days**: ${coreData.numerology.luckyDays.join(', ')}`,
      ``,
      phrasing.numerologyBehavior,
      ``,
      `## 10. Top 5 Hobby & Enrichment Skills`,
      ...coreData.hobbySkills.map((h) => `- ${h}`),
      ``,
      `## 11. Subjective Skills & Career Domains (Top 10)`,
      ...coreData.careerDomains.map(
        (c, i) =>
          `${i + 1}. **${c.domain}** (${c.alignmentScore}%) — ${phrasing.careerRationales[i]?.rationale || c.skillBasis}`
      ),
      ``,
      `## 12. Handwriting Analysis`,
      phrasing.handwritingParagraph,
      ``,
      `## 13. Chakra Analysis`,
      phrasing.chakraNarrative,
      ``,
      `---`,
      `*Confirmed by ${report.lockedByName || 'Practice Counsellor'} · ${coreData.engineVersion}*`,
    ].join('\n');
  }

  public static downloadMarkdownReport(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): void {
    const md = this.buildMarkdownReport(assessment, report);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `EKASA_${assessment.clientName.replace(/[^a-zA-Z0-9]+/g, '_')}_Report.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  public static buildCanvaMarkdownBundle(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): string {
    return this.buildMarkdownReport(assessment, report);
  }
}
