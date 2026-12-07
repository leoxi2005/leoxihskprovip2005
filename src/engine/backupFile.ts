import { exportProgress, importProgress, type ImportResult } from './storage';

/**
 * Tải tệp sao lưu về máy. Dùng chung cho Cài đặt và thẻ "Hôm nay học gì" — tệp chứa
 * toàn bộ tiến trình (`BACKED_UP`), kể cả lịch ôn, điểm và streak.
 */
export function downloadBackup(): string {
  const blob = new Blob([exportProgress()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hsk-quest-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  // Revoking immediately can cancel the download in some browsers; a tick is enough.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'Đã tải tệp sao lưu về máy ✓';
}

/** Nạp lại một tệp sao lưu. Người gọi phải `engine.init()` khi thành công. */
export async function restoreBackup(f: File): Promise<ImportResult> {
  return importProgress(await f.text());
}
