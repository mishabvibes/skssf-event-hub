import { downloadZip } from 'client-zip';
import { TABLES, fileName, mediaPaths, type BackupData } from '../lib/backup';
import { mediaUrl } from '../lib/storage';
import { check, db } from './api';

/** Saves one zip with every table and file. Returns the files that could not be downloaded. */
export async function downloadBackup(progress: (done: number, total: number) => void) {
  const data = check(await db.rpc('backup_data')) as BackupData;
  const paths = mediaPaths(data);
  const missing: string[] = [];

  async function* files() {
    for (const table of TABLES) yield { name: `${table}.json`, input: JSON.stringify(data[table], null, 2) };
    for (const [i, path] of paths.entries()) {
      progress(i, paths.length);
      const blob = await fetch(mediaUrl(path)).then((r) => (r.ok ? r.blob() : null), () => null);
      if (blob) yield { name: `media/${fileName(path)}`, input: blob };
      else missing.push(path);
    }
  }

  const blob = await downloadZip(files()).blob();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `event-hub-backup-${new Date().toISOString().slice(0, 10)}.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return missing;
}
