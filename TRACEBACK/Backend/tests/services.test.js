const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const { analyzeLogContent } = require('../services/logAnalysisService');
const { runRootCauseAnalysis } = require('../services/rootCauseService');

describe('Log Analysis & AI Provider Integration Unit Tests', () => {
  const originalKey = process.env.AI_API_KEY;

  afterEach(() => {
    process.env.AI_API_KEY = originalKey;
  });

  it('does NOT fabricate anomalies when logs only contain normal INFO entries', () => {
    const cleanLog = [
      '2026-12-10T09:00:00Z INFO [worker] Health check passed',
      '2026-12-10T09:01:00Z INFO [worker] Scheduled cache refresh completed',
      '2026-12-10T09:02:00Z INFO [worker] Metrics exported',
    ].join('\n');

    const result = analyzeLogContent(cleanLog, 'log');
    assert.equal(result.summary.parsedEvents, 3);
    assert.equal(result.summary.errorCount, 0);
    assert.equal(result.summary.criticalCount, 0);
    assert.equal(result.summary.anomalyCount, 0);
    assert.deepEqual(result.summary.anomalies, []);
    assert.equal(result.overallSeverity, 'Low');
  });

  it('parses CSV logs and identifies duplicate events accurately', () => {
    const csv = [
      'timestamp,level,source,message',
      '2026-12-10T10:00:00Z,ERROR,api-gw,Upstream timeout on node 10.0.0.1',
      '2026-12-10T10:00:05Z,ERROR,api-gw,Upstream timeout on node 10.0.0.2',
      '2026-12-10T10:00:10Z,ERROR,api-gw,Upstream timeout on node 10.0.0.3',
    ].join('\n');

    const result = analyzeLogContent(csv, 'csv');
    assert.equal(result.summary.parsedEvents, 3);
    assert.equal(result.summary.errorCount, 3);
    assert.equal(result.summary.duplicateCount, 2);
  });

  it('uses configured AI provider via mocked fetch and preserves human verification flags', async () => {
    process.env.AI_API_KEY = 'sk-test-mock-key-12345';

    const mockFetch = async () => ({
      ok: true,
      json: async () => ({
        model: 'mock-gpt-4o-mini',
        choices: [
          {
            message: {
              content: JSON.stringify({
                findings: {
                  rootCauseSummary: 'Mocked AI identified database connection pool exhaustion.',
                  identifiedSymptoms: ['502 errors', 'DB timeout'],
                  supportingEvidence: ['app.log'],
                  eventTimeline: [{ timestamp: '10:00Z', event: 'Pool full', significance: 'High' }],
                  contributingFactors: ['Unclosed DB connections'],
                },
                suspectedRootCauses: [
                  {
                    cause: 'Connection Pool Leak',
                    plausibilityExplanation: 'Repeated timeouts after traffic spike.',
                    confidenceScore: 84,
                    confidenceLabel: 'High',
                    evidenceRefs: ['app.log'],
                  },
                ],
                confidence: {
                  score: 84,
                  level: 'High',
                  uncertaintyNote: 'Confirm against DB metrics.',
                },
                recommendations: [
                  {
                    step: 'Check active connection count in MongoDB Atlas.',
                    priority: 'Immediate',
                    category: 'Database',
                  },
                ],
              }),
            },
          },
        ],
      }),
    });

    const result = await runRootCauseAnalysis(
      {
        investigation: {
          caseNumber: 'TB-MOCK-1',
          title: 'Mocked DB Outage',
          description: 'API timeouts',
          category: 'Application Error',
          severity: 'High',
          status: 'Open',
        },
        evidenceList: [],
        logs: [],
      },
      { fetch: mockFetch }
    );

    assert.equal(result.aiPowered, true);
    assert.equal(result.providerMetadata.fallbackUsed, false);
    assert.equal(result.providerMetadata.model, 'mock-gpt-4o-mini');
    assert.equal(result.providerMetadata.humanVerificationRequired, true);
    assert.equal(result.confidence.score, 84);
  });

  it('falls back gracefully when AI provider returns an HTTP error', async () => {
    process.env.AI_API_KEY = 'sk-test-mock-key-12345';

    const failingFetch = async () => ({
      ok: false,
      status: 503,
      text: async () => 'Upstream AI unavailable',
    });

    const result = await runRootCauseAnalysis(
      {
        investigation: {
          caseNumber: 'TB-MOCK-2',
          title: 'Fallback Test',
          description: 'Testing fallback path',
          category: 'System Failure',
          severity: 'Medium',
          status: 'Open',
        },
        evidenceList: [],
        logs: [],
      },
      { fetch: failingFetch }
    );

    assert.equal(result.aiPowered, false);
    assert.equal(result.providerMetadata.fallbackUsed, true);
    assert.match(result.providerMetadata.fallbackReason, /503/);
    assert.equal(result.providerMetadata.humanVerificationRequired, true);
  });
});
