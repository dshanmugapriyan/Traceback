export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(num) / Math.log(1024)));
  return `${(num / 1024 ** i).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

export function getSeverityVariant(severity) {
  switch (String(severity || '').toLowerCase()) {
    case 'critical':
      return 'critical';
    case 'high':
    case 'error':
    case 'urgent':
      return 'high';
    case 'medium':
    case 'warning':
      return 'medium';
    case 'low':
    case 'info':
      return 'low';
    default:
      return 'neutral';
  }
}

export function getStatusVariant(status) {
  switch (status) {
    case 'Open':
      return 'info';
    case 'In Progress':
      return 'warning';
    case 'Under Review':
      return 'violet';
    case 'Resolved':
    case 'Verified':
      return 'success';
    case 'Closed':
      return 'neutral';
    case 'Tampered':
    case 'Missing':
      return 'critical';
    default:
      return 'neutral';
  }
}
