export function download(name: string, content: Blob) {
  const url = URL.createObjectURL(content);
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  // The browser has the file as soon as the download starts; until this, all of it stays in memory.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
