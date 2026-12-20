const PREFIX = 'it.';

function prefix(): string {
  // Demo-Daten getrennt halten, damit sie den echten Lernstand nie überschreiben
  return sessionStorage.getItem('it.demo') === '1' ? PREFIX + 'demo.' : PREFIX;
}

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(prefix() + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T): void {
  try {
    localStorage.setItem(prefix() + key, JSON.stringify(value));
  } catch {
    // Speicher voll oder gesperrt: dann eben nur für diese Sitzung
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(prefix() + key);
  } catch {
    /* egal */
  }
}
