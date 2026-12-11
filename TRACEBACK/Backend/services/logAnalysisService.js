const MAX_STORED_EVENTS = 1500;

function extractTimestamp(text) {
  if (!text) return { date: null, raw: '' };

  // ISO 8601
  const isoMatch = text.match(/\b(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\b/);
  if (isoMatch) {
    const parsed = new Date(isoMatch[1]);
    if (!Number.isNaN(parsed.getTime())) {
      return { date: parsed, raw: isoMatch[1] };
    }
  }

  // Apache/Nginx CLF: [10/Dec/2026:10:15:30 +0000]
  const clfMatch = text.match(/\[(\d{2}\/[A-Za-z]{3}\/\d{4}:\d{2}:\d{2}:\d{2}\s[+-]\d{4})\]/);
  if (clfMatch) {
    const normalized = clfMatch[1].replace(':', ' ');
    const parsed = new Date(normalized);
    if (!Number.isNaN(parsed.getTime())) {
      return { date: parsed, raw: clfMatch[1] };
    }
  }

  // Syslog: Dec 10 10:15:30
  const syslogMatch = text.match(/^([A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})\b/);
  if (syslogMatch) {
    const currentYear = new Date().getFullYear();
    const parsed = new Date(`${syslogMatch[1]} ${currentYear}`);
    if (!Number.isNaN(parsed.getTime())) {
      return { date: parsed, raw: syslogMatch[1] };
    }
  }

  return { date: null, raw: '' };
}

function classifySeverity(rawLevel, message) {
  const levelStr = String(rawLevel || '').toUpperCase();
  const text = String(message || '').toLowerCase();

  if (
    levelStr.includes('CRIT') ||
    levelStr.includes('FATAL') ||
    levelStr.includes('EMERG') ||
    levelStr.includes('ALERT') ||
    /\b(critical|fatal|panic|out of memory|oom-killer|ransomware|breach|kernel panic)\b/.test(text)
  ) {
    return 'CRITICAL';
  }

  if (
    levelStr.includes('ERR') ||
    levelStr === 'SEVERE' ||
    /\b(error|exception|failed|failure|crash|unhandled|econnrefused|etimedout|segfault|500|502|503|504)\b/.test(
      text
    )
  ) {
    return 'ERROR';
  }

  if (
    levelStr.includes('WARN') ||
    /\b(warn|warning|deprecated|retry|throttl|rate limit|unauthorized|forbidden|401|403|404|429|timeout)\b/.test(
      text
    )
  ) {
    return 'WARNING';
  }

  if (levelStr.includes('DEBUG') || levelStr.includes('TRACE')) {
    return 'DEBUG';
  }

  return 'INFO';
}

function categorizeEvent(message, source = '') {
  const combined = `${source} ${message}`.toLowerCase();

  if (/\b(auth|login|logout|password|jwt|token|oauth|sso|session|credential|401|403|unauthorized)\b/.test(combined)) {
    return 'Authentication';
  }
  if (/\b(sql injection|xss|csrf|brute force|intrusion|malware|firewall|blocked|exploit|signature|attack)\b/.test(combined)) {
    return 'Security';
  }
  if (/\b(mongo|postgres|mysql|redis|database|query|deadlock|pool|db|sql|replica)\b/.test(combined)) {
    return 'Database';
  }
  if (/\b(socket|tcp|udp|dns|http|https|tls|ssl|gateway|proxy|econnrefused|network|latency|502|503|504)\b/.test(combined)) {
    return 'Network';
  }
  if (/\b(cpu|memory|oom|disk|storage|kernel|systemd|container|pod|process|pid|reboot)\b/.test(combined)) {
    return 'System';
  }
  if (/\b(api|controller|service|endpoint|exception|stack|nullpointer|typeerror|route|handler)\b/.test(combined)) {
    return 'Application';
  }
  return 'General';
}

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseRawLogContent(rawContent, format) {
  const text = String(rawContent || '').replace(/\r\n/g, '\n');
  const lines = text.split('\n').filter((line) => line.trim().length > 0);
  const events = [];

  if (format === 'json') {
    try {
      const parsed = JSON.parse(text);
      const records = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.logs)
          ? parsed.logs
          : Array.isArray(parsed.events)
            ? parsed.events
            : [parsed];

      records.forEach((item, idx) => {
        if (item && typeof item === 'object') {
          const tsRaw = item.timestamp || item.time || item.date || item['@timestamp'] || '';
          const tsParsed = tsRaw ? new Date(tsRaw) : null;
          const message =
            item.message || item.msg || item.error || item.event || JSON.stringify(item);
          const source = item.source || item.service || item.logger || item.host || 'json-log';
          const level = item.level || item.severity || item.status || '';
          const severity = classifySeverity(level, String(message));

          events.push({
            lineNumber: idx + 1,
            timestamp: tsParsed && !Number.isNaN(tsParsed.getTime()) ? tsParsed : null,
            rawTimestamp: String(tsRaw || ''),
            severity,
            category: item.category || categorizeEvent(String(message), String(source)),
            source: String(source).slice(0, 80),
            message: String(message).slice(0, 1200),
          });
        }
      });
      return { totalLines: records.length, events };
    } catch {
      // Fall through to NDJSON / line-by-line JSON parsing
    }
  }

  if (format === 'csv' && lines.length > 1) {
    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const tsIdx = headers.findIndex((h) => /time|date|timestamp/.test(h));
    const lvlIdx = headers.findIndex((h) => /level|severity|status|priority/.test(h));
    const srcIdx = headers.findIndex((h) => /source|service|host|component/.test(h));
    const msgIdx = headers.findIndex((h) => /message|msg|detail|error|event|description/.test(h));

    for (let i = 1; i < lines.length; i += 1) {
      const cols = parseCsvLine(lines[i]);
      const rawTs = tsIdx >= 0 ? cols[tsIdx] || '' : '';
      const tsParsed = rawTs ? new Date(rawTs) : extractTimestamp(lines[i]).date;
      const rawLvl = lvlIdx >= 0 ? cols[lvlIdx] || '' : '';
      const source = srcIdx >= 0 ? cols[srcIdx] || 'csv-log' : 'csv-log';
      const message =
        msgIdx >= 0 && cols[msgIdx] ? cols[msgIdx] : cols.filter(Boolean).join(' | ');
      const severity = classifySeverity(rawLvl, message);

      events.push({
        lineNumber: i + 1,
        timestamp: tsParsed && !Number.isNaN(tsParsed.getTime()) ? tsParsed : null,
        rawTimestamp: rawTs,
        severity,
        category: categorizeEvent(message, source),
        source: String(source).slice(0, 80),
        message: String(message).slice(0, 1200),
      });
    }
    return { totalLines: lines.length, events };
  }

  // TXT, LOG, or NDJSON
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const obj = JSON.parse(trimmed);
        const tsRaw = obj.timestamp || obj.time || obj['@timestamp'] || '';
        const tsParsed = tsRaw ? new Date(tsRaw) : null;
        const message = obj.message || obj.msg || obj.error || trimmed;
        const source = obj.source || obj.service || 'ndjson';
        const severity = classifySeverity(obj.level || obj.severity || '', String(message));
        events.push({
          lineNumber: idx + 1,
          timestamp: tsParsed && !Number.isNaN(tsParsed.getTime()) ? tsParsed : null,
          rawTimestamp: String(tsRaw),
          severity,
          category: categorizeEvent(String(message), String(source)),
          source: String(source).slice(0, 80),
          message: String(message).slice(0, 1200),
        });
        return;
      } catch {
        // Not valid JSON line; treat as standard text log
      }
    }

    const { date, raw } = extractTimestamp(trimmed);
    const levelMatch = trimmed.match(/\b(CRITICAL|FATAL|EMERG|ERROR|SEVERE|WARN(?:ING)?|INFO|DEBUG|TRACE)\b/i);
    const srcMatch = trimmed.match(/\[([a-zA-Z0-9_.-]{2,40})\]/);

    const severity = classifySeverity(levelMatch ? levelMatch[1] : '', trimmed);
    const source = srcMatch ? srcMatch[1] : 'system';

    events.push({
      lineNumber: idx + 1,
      timestamp: date,
      rawTimestamp: raw,
      severity,
      category: categorizeEvent(trimmed, source),
      source: source.slice(0, 80),
      message: trimmed.slice(0, 1200),
    });
  });

  return { totalLines: lines.length, events };
}

function normalizeMessageForDedup(message) {
  return String(message || '')
    .replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b/g, '<TS>')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '<IP>')
    .replace(/\b[0-9a-f]{8,}\b/gi, '<HEX>')
    .replace(/\b\d+\b/g, '<N>')
    .trim()
    .toLowerCase();
}

function analyzeLogContent(rawContent, format) {
  const { totalLines, events } = parseRawLogContent(rawContent, format);

  if (events.length === 0) {
    return {
      eventData: [],
      summary: {
        totalLines,
        parsedEvents: 0,
        criticalCount: 0,
        errorCount: 0,
        warningCount: 0,
        infoCount: 0,
        debugCount: 0,
        duplicateCount: 0,
        anomalyCount: 0,
        categories: {},
        anomalies: [],
        startTime: null,
        endTime: null,
      },
      overallSeverity: 'Low',
    };
  }

  // Deduplication and counts
  const seenSignatures = new Map();
  const categories = {};
  let criticalCount = 0;
  let errorCount = 0;
  let warningCount = 0;
  let infoCount = 0;
  let debugCount = 0;
  let duplicateCount = 0;

  const timestamps = [];

  events.forEach((evt) => {
    if (evt.severity === 'CRITICAL') criticalCount += 1;
    else if (evt.severity === 'ERROR') errorCount += 1;
    else if (evt.severity === 'WARNING') warningCount += 1;
    else if (evt.severity === 'DEBUG') debugCount += 1;
    else infoCount += 1;

    categories[evt.category] = (categories[evt.category] || 0) + 1;

    if (evt.timestamp) {
      timestamps.push(evt.timestamp.getTime());
    }

    const sig = `${evt.severity}|${evt.category}|${normalizeMessageForDedup(evt.message)}`;
    if (seenSignatures.has(sig)) {
      const firstEvt = seenSignatures.get(sig);
      firstEvt.duplicateCount += 1;
      evt.isDuplicate = true;
      evt.duplicateCount = firstEvt.duplicateCount;
      duplicateCount += 1;
    } else {
      evt.isDuplicate = false;
      evt.duplicateCount = 1;
      seenSignatures.set(sig, evt);
    }
  });

  // Grounded anomaly detection: ONLY report anomalies backed by observed data
  const anomalies = [];
  let flaggedAnomalyEvents = 0;

  // 1. Authentication failure spike
  const authFailures = events.filter(
    (e) =>
      (e.category === 'Authentication' || e.category === 'Security') &&
      (e.severity === 'ERROR' || e.severity === 'CRITICAL' || e.severity === 'WARNING') &&
      /\b(fail|failed|invalid|unauthorized|forbidden|denied|401|403|brute)\b/i.test(e.message)
  );
  if (authFailures.length >= 4) {
    anomalies.push({
      type: 'Authentication Failure Spike',
      severity: authFailures.length >= 10 ? 'Critical' : 'High',
      description: `Detected ${authFailures.length} authentication or authorization failures, indicating potential credential stuffing, misconfigured token/ACL, or brute-force attempts.`,
      affectedCount: authFailures.length,
    });
    authFailures.forEach((e) => {
      e.isAnomaly = true;
      e.anomalyReason = 'Part of repeated authentication failure pattern';
      flaggedAnomalyEvents += 1;
    });
  }

  // 2. Elevated error / critical rate
  const failureEvents = events.filter((e) => e.severity === 'ERROR' || e.severity === 'CRITICAL');
  const failureRate = failureEvents.length / events.length;
  if (failureEvents.length >= 3 && (failureRate >= 0.2 || criticalCount >= 1)) {
    anomalies.push({
      type: 'Elevated Failure Rate',
      severity: criticalCount > 0 || failureRate >= 0.4 ? 'Critical' : 'High',
      description: `${failureEvents.length} of ${events.length} events (${Math.round(
        failureRate * 100
      )}%) are ERROR or CRITICAL severity.`,
      affectedCount: failureEvents.length,
    });
    failureEvents.forEach((e) => {
      if (!e.isAnomaly) {
        e.isAnomaly = true;
        e.anomalyReason = 'High-severity failure event contributing to elevated error rate';
        flaggedAnomalyEvents += 1;
      }
    });
  }

  // 3. Explicit security / resource exhaustion signatures
  const signatureEvents = events.filter((e) =>
    /\b(sql injection|xss|privilege escalation|out of memory|oom-killer|kernel panic|segfault|deadlock|disk full|no space left|certificate expired|ransomware)\b/i.test(
      e.message
    )
  );
  if (signatureEvents.length > 0) {
    anomalies.push({
      type: 'Critical System or Security Indicator',
      severity: 'Critical',
      description: `Detected ${signatureEvents.length} explicit high-risk indicator(s) (e.g., resource exhaustion, deadlock, crash, or security signature).`,
      affectedCount: signatureEvents.length,
    });
    signatureEvents.forEach((e) => {
      if (!e.isAnomaly) {
        e.isAnomaly = true;
        e.anomalyReason = 'Matched critical system/security signature';
        flaggedAnomalyEvents += 1;
      }
    });
  }

  // 4. Temporal burst detection (1-minute buckets)
  if (timestamps.length >= 10) {
    const buckets = new Map();
    timestamps.forEach((ts) => {
      const minuteKey = Math.floor(ts / 60000);
      buckets.set(minuteKey, (buckets.get(minuteKey) || 0) + 1);
    });
    if (buckets.size >= 3) {
      const counts = Array.from(buckets.values());
      const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
      const maxBucketCount = Math.max(...counts);
      if (maxBucketCount >= 10 && maxBucketCount >= avg * 3) {
        anomalies.push({
          type: 'Temporal Event Burst',
          severity: 'Medium',
          description: `Observed a spike of ${maxBucketCount} events within a single 1-minute window (average ${avg.toFixed(
            1
          )} events/min).`,
          affectedCount: maxBucketCount,
        });
      }
    }
  }

  let overallSeverity = 'Low';
  if (criticalCount > 0 || anomalies.some((a) => a.severity === 'Critical')) {
    overallSeverity = 'Critical';
  } else if (errorCount >= 3 || anomalies.some((a) => a.severity === 'High')) {
    overallSeverity = 'High';
  } else if (errorCount > 0 || warningCount >= 3 || anomalies.length > 0) {
    overallSeverity = 'Medium';
  }

  const startTime = timestamps.length > 0 ? new Date(Math.min(...timestamps)) : null;
  const endTime = timestamps.length > 0 ? new Date(Math.max(...timestamps)) : null;

  return {
    eventData: events.slice(0, MAX_STORED_EVENTS),
    summary: {
      totalLines,
      parsedEvents: events.length,
      criticalCount,
      errorCount,
      warningCount,
      infoCount,
      debugCount,
      duplicateCount,
      anomalyCount: anomalies.length > 0 ? Math.max(anomalies.length, flaggedAnomalyEvents) : 0,
      categories,
      anomalies,
      startTime,
      endTime,
    },
    overallSeverity,
  };
}

module.exports = {
  analyzeLogContent,
  parseRawLogContent,
  classifySeverity,
  categorizeEvent,
};
