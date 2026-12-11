const PDFDocument = require('pdfkit');
const Investigation = require('../models/Investigation');
const Evidence = require('../models/Evidence');
const Log = require('../models/Log');
const Analysis = require('../models/Analysis');

async function buildInvestigationTimeline(investigationId) {
  const [investigation, evidenceList, logs, analyses] = await Promise.all([
    Investigation.findById(investigationId)
      .populate('createdBy', 'name email role')
      .populate('assignedUsers', 'name email role')
      .populate('notes.author', 'name email role')
      .populate('statusHistory.changedBy', 'name email role'),
    Evidence.find({ investigationId }).populate('uploadedBy', 'name email role').sort({ uploadedAt: 1 }),
    Log.find({ investigationId }).populate('uploadedBy', 'name email role').sort({ createdAt: 1 }),
    Analysis.find({ investigationId }).populate('createdBy', 'name email role').sort({ createdAt: 1 }),
  ]);

  if (!investigation) return null;

  const events = [
    {
      id: `inv-create-${investigation._id}`,
      type: 'INVESTIGATION_CREATED',
      title: `Investigation Created (${investigation.caseNumber})`,
      description: `Severity: ${investigation.severity} | Category: ${investigation.category}`,
      actor: investigation.createdBy?.name || 'System',
      timestamp: investigation.createdAt,
    },
  ];

  (investigation.statusHistory || []).forEach((sh) => {
    events.push({
      id: `status-${sh._id}`,
      type: 'STATUS_CHANGE',
      title: `Status changed: ${sh.fromStatus || 'Initial'} -> ${sh.toStatus}`,
      description: sh.reason || 'Status updated by investigator',
      actor: sh.changedBy?.name || 'Unknown',
      timestamp: sh.changedAt,
    });
  });

  (investigation.notes || []).forEach((note) => {
    events.push({
      id: `note-${note._id}`,
      type: 'INVESTIGATOR_NOTE',
      title: 'Investigator Note Added',
      description: note.content,
      actor: note.author?.name || 'Investigator',
      timestamp: note.createdAt,
    });
  });

  evidenceList.forEach((ev) => {
    events.push({
      id: `ev-${ev._id}`,
      type: 'EVIDENCE_UPLOADED',
      title: `Evidence Preserved: ${ev.originalFilename}`,
      description: `SHA-256: ${ev.sha256Hash} | Status: ${ev.verificationStatus}`,
      actor: ev.uploadedBy?.name || 'Unknown',
      timestamp: ev.uploadedAt,
    });
  });

  logs.forEach((log) => {
    events.push({
      id: `log-${log._id}`,
      type: 'LOG_ANALYZED',
      title: `Log Analyzed: ${log.sourceFilename}`,
      description: `${log.summary?.parsedEvents || 0} events parsed, ${log.summary?.errorCount || 0} errors, ${log.summary?.criticalCount || 0} criticals`,
      actor: log.uploadedBy?.name || 'Unknown',
      timestamp: log.createdAt,
    });

    (log.summary?.anomalies || []).forEach((anomaly, idx) => {
      events.push({
        id: `anom-${log._id}-${idx}`,
        type: 'ANOMALY_DETECTED',
        title: `Anomaly Detected: ${anomaly.type}`,
        description: anomaly.description,
        actor: 'TRACEBACK Log Engine',
        timestamp: log.createdAt,
      });
    });
  });

  analyses.forEach((an) => {
    events.push({
      id: `ai-${an._id}`,
      type: 'AI_ANALYSIS',
      title: `${an.aiPowered ? 'AI' : 'Correlation'} Analysis (${an.analysisType})`,
      description: an.findings?.rootCauseSummary || 'Root cause analysis completed.',
      actor: an.createdBy?.name || 'Analyst',
      timestamp: an.createdAt,
    });
  });

  events.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  return {
    investigation,
    evidenceList,
    logs,
    analyses,
    timeline: events,
  };
}

async function buildReportData(investigationId, investigatorComments = '') {
  const bundle = await buildInvestigationTimeline(investigationId);
  if (!bundle) return null;

  const { investigation, evidenceList, logs, analyses, timeline } = bundle;
  const latestAnalysis = analyses.length > 0 ? analyses[analyses.length - 1] : null;

  return {
    generatedAt: new Date().toISOString(),
    investigation: {
      id: investigation._id,
      caseNumber: investigation.caseNumber,
      title: investigation.title,
      description: investigation.description,
      category: investigation.category,
      severity: investigation.severity,
      priority: investigation.priority,
      status: investigation.status,
      createdBy: investigation.createdBy,
      assignedUsers: investigation.assignedUsers,
      createdAt: investigation.createdAt,
      updatedAt: investigation.updatedAt,
      notes: investigation.notes,
    },
    evidenceSummary: {
      totalFiles: evidenceList.length,
      items: evidenceList.map((ev) => ({
        id: ev._id,
        originalFilename: ev.originalFilename,
        mimeType: ev.mimeType,
        fileSize: ev.fileSize,
        sha256Hash: ev.sha256Hash,
        verificationStatus: ev.verificationStatus,
        uploadedAt: ev.uploadedAt,
      })),
    },
    logAnalysisSummary: {
      totalLogFiles: logs.length,
      files: logs.map((l) => ({
        id: l._id,
        sourceFilename: l.sourceFilename,
        format: l.format,
        severity: l.severity,
        analysisStatus: l.analysisStatus,
        summary: l.summary,
      })),
    },
    aiRootCauseAnalysis: latestAnalysis || null,
    timeline,
    investigatorComments: investigatorComments || '',
  };
}

function generateReportPdfBuffer(reportData) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const inv = reportData.investigation;

      // Header
      doc.fontSize(20).fillColor('#0F172A').text('TRACEBACK INVESTIGATION REPORT', { align: 'left' });
      doc.fontSize(10).fillColor('#475569').text(
        `Case: ${inv.caseNumber}  |  Generated: ${new Date(reportData.generatedAt).toUTCString()}`
      );
      doc.moveDown(0.5);
      doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#CBD5E1').stroke();
      doc.moveDown(1);

      // Investigation Details
      doc.fontSize(14).fillColor('#1E293B').text('1. Investigation Overview');
      doc.moveDown(0.3);
      doc.fontSize(10).fillColor('#334155');
      doc.text(`Title: ${inv.title}`);
      doc.text(`Category: ${inv.category}   |   Severity: ${inv.severity}   |   Priority: ${inv.priority}   |   Status: ${inv.status}`);
      doc.text(`Created By: ${inv.createdBy?.name || 'N/A'} (${inv.createdBy?.email || ''})`);
      doc.text(`Created At: ${new Date(inv.createdAt).toUTCString()}`);
      doc.moveDown(0.5);
      doc.fontSize(11).fillColor('#0F172A').text('Incident Description:');
      doc.fontSize(10).fillColor('#334155').text(inv.description);
      doc.moveDown(1);

      // Evidence Summary
      doc.fontSize(14).fillColor('#1E293B').text(`2. Digital Evidence Summary (${reportData.evidenceSummary.totalFiles} files)`);
      doc.moveDown(0.3);
      if (reportData.evidenceSummary.items.length === 0) {
        doc.fontSize(10).fillColor('#64748B').text('No digital evidence files attached.');
      } else {
        reportData.evidenceSummary.items.forEach((ev, idx) => {
          doc.fontSize(10).fillColor('#0F172A').text(`${idx + 1}. ${ev.originalFilename} [${ev.verificationStatus}]`);
          doc.fontSize(9).fillColor('#475569').text(`   Size: ${ev.fileSize} bytes | SHA-256: ${ev.sha256Hash}`);
        });
      }
      doc.moveDown(1);

      // Log Analysis Summary
      doc.fontSize(14).fillColor('#1E293B').text(`3. Log Analysis Results (${reportData.logAnalysisSummary.totalLogFiles} sources)`);
      doc.moveDown(0.3);
      if (reportData.logAnalysisSummary.files.length === 0) {
        doc.fontSize(10).fillColor('#64748B').text('No log files analyzed.');
      } else {
        reportData.logAnalysisSummary.files.forEach((lf, idx) => {
          const s = lf.summary || {};
          doc.fontSize(10).fillColor('#0F172A').text(`${idx + 1}. ${lf.sourceFilename} (${lf.format.toUpperCase()}) - Overall Severity: ${lf.severity}`);
          doc.fontSize(9).fillColor('#475569').text(
            `   Parsed: ${s.parsedEvents || 0} | Critical: ${s.criticalCount || 0} | Errors: ${s.errorCount || 0} | Warnings: ${s.warningCount || 0} | Anomalies: ${s.anomalyCount || 0}`
          );
          if (Array.isArray(s.anomalies) && s.anomalies.length > 0) {
            s.anomalies.forEach((an) => {
              doc.fontSize(9).fillColor('#B91C1C').text(`   - Anomaly [${an.severity}] ${an.type}: ${an.description}`);
            });
          }
        });
      }
      doc.moveDown(1);

      // AI Root Cause Findings
      doc.fontSize(14).fillColor('#1E293B').text('4. Root Cause Analysis & Recommendations');
      doc.moveDown(0.3);
      const ai = reportData.aiRootCauseAnalysis;
      if (!ai) {
        doc.fontSize(10).fillColor('#64748B').text('No root cause analysis has been run for this investigation.');
      } else {
        doc.fontSize(9).fillColor('#6366F1').text(
          `Engine: ${ai.aiPowered ? 'AI Provider' : 'Local Correlation Fallback'} (${ai.providerMetadata?.model || 'N/A'}) | Confidence: ${ai.confidence?.level} (${ai.confidence?.score}%)`
        );
        doc.moveDown(0.3);
        doc.fontSize(10).fillColor('#0F172A').text(ai.findings?.rootCauseSummary || '');
        doc.moveDown(0.4);
        if (Array.isArray(ai.suspectedRootCauses) && ai.suspectedRootCauses.length > 0) {
          doc.fontSize(11).fillColor('#0F172A').text('Suspected Root Causes:');
          ai.suspectedRootCauses.forEach((rc, i) => {
            doc.fontSize(10).fillColor('#1E293B').text(`${i + 1}. ${rc.cause} (${rc.confidenceLabel} - ${rc.confidenceScore}%)`);
            doc.fontSize(9).fillColor('#475569').text(`   ${rc.plausibilityExplanation}`);
          });
        }
        if (Array.isArray(ai.recommendations) && ai.recommendations.length > 0) {
          doc.moveDown(0.4);
          doc.fontSize(11).fillColor('#0F172A').text('Recommended Remediation Steps (Require Human Verification):');
          ai.recommendations.forEach((rec, i) => {
            doc.fontSize(9).fillColor('#334155').text(`${i + 1}. [${rec.priority}] ${rec.step}`);
          });
        }
      }
      doc.moveDown(1);

      // Timeline
      doc.fontSize(14).fillColor('#1E293B').text('5. Chronological Investigation Timeline');
      doc.moveDown(0.3);
      reportData.timeline.slice(0, 30).forEach((evt) => {
        doc.fontSize(9).fillColor('#0F172A').text(
          `[${new Date(evt.timestamp).toISOString()}] ${evt.title} (${evt.actor})`
        );
        if (evt.description) {
          doc.fontSize(8.5).fillColor('#475569').text(`   ${String(evt.description).slice(0, 220)}`);
        }
      });

      // Investigator Comments
      if (reportData.investigatorComments || (inv.notes && inv.notes.length > 0)) {
        doc.moveDown(1);
        doc.fontSize(14).fillColor('#1E293B').text('6. Investigator Notes & Comments');
        doc.moveDown(0.3);
        if (reportData.investigatorComments) {
          doc.fontSize(10).fillColor('#334155').text(reportData.investigatorComments);
          doc.moveDown(0.3);
        }
        (inv.notes || []).forEach((n) => {
          doc.fontSize(9).fillColor('#334155').text(`- ${n.author?.name || 'Investigator'} (${new Date(n.createdAt).toUTCString()}): ${n.content}`);
        });
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  buildInvestigationTimeline,
  buildReportData,
  generateReportPdfBuffer,
};
