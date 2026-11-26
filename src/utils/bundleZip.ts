import JSZip from 'jszip';
import { GeneratedFile } from '../types/asl';

export async function downloadBundleZip(
  files: GeneratedFile[],
  nodeNumber: string
): Promise<void> {
  const zip = new JSZip();
  const folderName = `allstarlink-docker-${nodeNumber || 'node'}`;
  const root = zip.folder(folderName);

  if (!root) {
    throw new Error('Failed to create archive folder');
  }

  for (const file of files) {
    root.file(file.path, file.content, {
      unixPermissions: file.executable ? '755' : '644',
    });
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${folderName}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
