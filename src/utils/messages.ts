export function ui(key: string): string {
  const content = document.getElementById('kore-messages')?.textContent;
  if (!content) return key;
  return JSON.parse(content)[key] ?? key;
}
