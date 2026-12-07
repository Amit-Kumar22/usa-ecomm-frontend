export function photoErrorFromBlob(blob: Blob): Promise<string | null> {
  const type = (blob.type || '').toLowerCase();
  const isImage = !type || type.startsWith('image/') || type === 'application/octet-stream';
  if (isImage && blob.size > 0) return Promise.resolve(null);

  return blob.text()
    .then((text) => {
      const trimmed = text.trim();
      if (trimmed) {
        try {
          const parsed = JSON.parse(trimmed);
          return String(parsed?.message || parsed?.detail || parsed?.error || trimmed).slice(0, 300);
        } catch {
          return trimmed.slice(0, 300);
        }
      }
      return blob.size === 0
        ? 'The photo response was empty.'
        : `Unexpected photo response type${type ? ` (${type})` : ''}.`;
    })
    .catch(() => 'The photo could not be displayed.');
}
