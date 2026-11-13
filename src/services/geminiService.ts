import { tr } from '../lib/t';

function getCurrentLang(): 'de' | 'en' | 'fr' | 'es' {
  try {
    const raw = localStorage.getItem('rsser-settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.language === 'en' || parsed?.language === 'fr' || parsed?.language === 'es' || parsed?.language === 'de') {
        return parsed.language;
      }
    }
  } catch (e) {}
  return 'de';
}

export async function testGeminiConnection(): Promise<string> {
  const lang = getCurrentLang();
  try {
    const response = await fetch('/api/ai/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || tr(lang, 'Server error: {status}', 'Server Fehler: {status}').replace('{status}', String(response.status)));
    }
    
    const data = await response.json();
    return data.text || tr(lang, 'No response', 'Keine Antwort');
  } catch (error: any) {
    console.error("Gemini Test Error:", error);
    if (error.message?.includes("403") || error.message?.includes("PERMISSION_DENIED") || error.message?.includes("not set")) {
      throw new Error(tr(lang, 'Gemini access denied or API key missing. Please check the secrets in AI Studio and make sure the Gemini API is enabled.', 'Gemini Zugriff verweigert oder API-Key fehlt. Bitte prüfe die Secrets in AI Studio und stelle sicher, dass die Gemini API aktiviert ist.'));
    }
    throw new Error(tr(lang, 'Gemini connection error: {msg}', 'Gemini Verbindungsfehler: {msg}').replace('{msg}', String(error.message)));
  }
}

export async function translateContent(text: string, targetLangs: string[]): Promise<Record<string, string>> {
  if (targetLangs.length === 0) return {};
  const lang = getCurrentLang();
  try {
    const response = await fetch('/api/ai/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, targetLangs })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || tr(lang, 'Server error: {status}', 'Server Fehler: {status}').replace('{status}', String(response.status)));
    }

    return await response.json();
  } catch (error: any) {
    console.error("Gemini Translation Error:", error);
    throw new Error(tr(lang, 'Translation error: {msg}', 'Übersetzungsfehler: {msg}').replace('{msg}', String(error.message)));
  }
}
