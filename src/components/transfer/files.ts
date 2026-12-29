import {
  Archive,
  File as FileIcon,
  FileCode,
  FileText,
  Film,
  Image as ImageIcon,
  Music,
  Sheet,
  type LucideIcon,
} from "lucide-react";

export type PickedFile = { id: string; file: File; path: string };

let counter = 0;
function toPicked(file: File, path: string): PickedFile {
  counter += 1;
  return { id: `f${counter}`, file, path };
}

export function fromFileList(list: FileList | null): PickedFile[] {
  if (!list) return [];
  return Array.from(list, (f) => toPicked(f, f.webkitRelativePath || f.name));
}

function readAllEntries(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  return new Promise((resolve) => {
    const all: FileSystemEntry[] = [];
    const next = () =>
      reader.readEntries(
        (batch) => {
          if (batch.length === 0) resolve(all);
          else {
            all.push(...batch);
            next();
          }
        },
        () => resolve(all),
      );
    next();
  });
}

async function walk(entry: FileSystemEntry, prefix: string): Promise<PickedFile[]> {
  if (entry.isFile) {
    return new Promise((resolve) =>
      (entry as FileSystemFileEntry).file(
        (f) => resolve([toPicked(f, prefix + f.name)]),
        () => resolve([]),
      ),
    );
  }
  const children = await readAllEntries((entry as FileSystemDirectoryEntry).createReader());
  const nested = await Promise.all(children.map((c) => walk(c, `${prefix}${entry.name}/`)));
  return nested.flat();
}

/** Reads dropped files and folders (recursively) with the File and Directory Entries API. */
export async function fromDataTransfer(dt: DataTransfer): Promise<PickedFile[]> {
  const entries = Array.from(dt.items)
    .map((item) => (item.kind === "file" ? item.webkitGetAsEntry() : null))
    .filter((e): e is FileSystemEntry => e !== null);
  if (entries.length === 0) return fromFileList(dt.files);
  const nested = await Promise.all(entries.map((e) => walk(e, "")));
  return nested.flat();
}

export function mergeFiles(current: PickedFile[], added: PickedFile[]): PickedFile[] {
  const seen = new Set(current.map((f) => `${f.path}:${f.file.size}`));
  const fresh = added.filter((f) => {
    const key = `${f.path}:${f.file.size}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return [...current, ...fresh];
}

export function totalSize(files: PickedFile[]): number {
  return files.reduce((sum, f) => sum + f.file.size, 0);
}

const EXT: Record<string, LucideIcon> = {
  zip: Archive, rar: Archive, "7z": Archive, tar: Archive, gz: Archive,
  pdf: FileText, doc: FileText, docx: FileText, txt: FileText, md: FileText,
  xls: Sheet, xlsx: Sheet, csv: Sheet,
  js: FileCode, ts: FileCode, tsx: FileCode, jsx: FileCode, json: FileCode, html: FileCode, css: FileCode, py: FileCode,
};

export function iconFor(file: File): LucideIcon {
  if (file.type.startsWith("image/")) return ImageIcon;
  if (file.type.startsWith("video/")) return Film;
  if (file.type.startsWith("audio/")) return Music;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXT[ext] ?? FileIcon;
}

export function kindLabel(file: File): string {
  const ext = file.name.includes(".") ? file.name.split(".").pop() : undefined;
  return ext ? ext.toUpperCase() : "FILE";
}
