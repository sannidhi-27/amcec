import { RouteStep } from '../../data/types';

export type VoiceLang = 'en' | 'kn' | 'hi' | 'te';

export interface VoiceLanguageMeta {
  code: VoiceLang;
  label: string;
  nativeLabel: string;
  speechCode: string;
}

export const VOICE_LANGUAGES: VoiceLanguageMeta[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', speechCode: 'en-IN' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', speechCode: 'kn-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिंदी', speechCode: 'hi-IN' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', speechCode: 'te-IN' },
];

export function floorLabel(floor: number, lang: VoiceLang): string {
  if (lang === 'kn') {
    return floor === 0 ? 'ನೆಲ ಮಹಡಿ' : `${floor}ನೇ ಮಹಡಿ`;
  }
  if (lang === 'hi') {
    return floor === 0 ? 'ग्राउंड फ्लोर' : `${floor}वीं मंजिल`;
  }
  if (lang === 'te') {
    return floor === 0 ? 'గ్రౌండ్ ఫ్లోర్' : `${floor}వ అంతస్తు`;
  }
  return floor === 0 ? 'Ground Floor' : `Floor ${floor}`;
}

export function translateRouteStep(step: RouteStep, lang: VoiceLang): string {
  if (lang === 'en') return step.instruction;

  const dist = Math.max(1, Math.round(step.distance || 5));
  const targetFl = step.targetFloor !== undefined ? floorLabel(step.targetFloor, lang) : floorLabel(step.floor, lang);

  if (lang === 'kn') {
    switch (step.direction) {
      case 'left':
        return `ಎಡಕ್ಕೆ ತಿರುಗಿ ಕಾರಿಡಾರ್‌ನಲ್ಲಿ ${dist} ಮೀಟರ್ ನೇರವಾಗಿ ನಡೆಯಿರಿ.`;
      case 'right':
        return `ಬಲಕ್ಕೆ ತಿರುಗಿ ಕಾರಿಡಾರ್‌ನಲ್ಲಿ ${dist} ಮೀಟರ್ ನೇರವಾಗಿ ನಡೆಯಿರಿ.`;
      case 'up-stairs':
        return `ಮೆಟ್ಟಿಲುಗಳನ್ನು ಹತ್ತಿ ${targetFl} ಗೆ ಹೋಗಿ.`;
      case 'down-stairs':
        return `ಮೆಟ್ಟಿಲುಗಳಿಂದ ಕೆಳಗಿಳಿದು ${targetFl} ಗೆ ಹೋಗಿ.`;
      case 'lift-up':
      case 'lift-down':
        return `ಸೆಂಟ್ರಲ್ ಲಿಫ್ಟ್ ಮೂಲಕ ${targetFl} ಗೆ ಹೋಗಿ.`;
      case 'arrive':
        return `ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನವನ್ನು ತಲುಪಿದ್ದೀರಿ.`;
      default:
        return `ಕಾರಿಡಾರ್‌ನಲ್ಲಿ ${dist} ಮೀಟರ್ ನೇರವಾಗಿ ನಡೆಯಿರಿ.`;
    }
  }

  if (lang === 'hi') {
    switch (step.direction) {
      case 'left':
        return `बाएं मुड़ें और गलियारे में ${dist} मीटर सीधे चलें।`;
      case 'right':
        return `दाएं मुड़ें और गलियारे में ${dist} मीटर सीधे चलें।`;
      case 'up-stairs':
        return `सीढ़ियों से ऊपर जाकर ${targetFl} पर जाएं।`;
      case 'down-stairs':
        return `सीढ़ियों से नीचे उतरकर ${targetFl} पर जाएं।`;
      case 'lift-up':
      case 'lift-down':
        return `सेंट्रल लिफ्ट से ${targetFl} पर जाएं।`;
      case 'arrive':
        return `आप अपने गंतव्य पर पहुँच गए हैं।`;
      default:
        return `गलियारे में ${dist} मीटर सीधे चलें।`;
    }
  }

  // Telugu ('te')
  switch (step.direction) {
    case 'left':
      return `ఎడమ వైపుకు తిరిగి కారిడార్‌లో ${dist} మీటర్లు నేరుగా నడవండి.`;
    case 'right':
      return `కుడి వైపుకు తిరిగి కారిడార్‌లో ${dist} మీటర్లు నేరుగా నడవండి.`;
    case 'up-stairs':
      return `మెట్లు ఎక్కి ${targetFl} కు వెళ్లండి.`;
    case 'down-stairs':
      return `మెట్లు దిగి ${targetFl} కు వెళ్లండి.`;
    case 'lift-up':
    case 'lift-down':
      return `లిఫ్ట్ ద్వారా ${targetFl} కు వెళ్లండి.`;
    case 'arrive':
      return `మీరు మీ గమ్యస్థానానికి చేరుకున్నారు.`;
    default:
      return `కారిడార్‌లో ${dist} మీటర్లు నేరుగా నడవండి.`;
  }
}

export function speakInstruction(text: string, lang: VoiceLang): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const meta = VOICE_LANGUAGES.find((l) => l.code === lang) || VOICE_LANGUAGES[0];
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = meta.speechCode;
  utterance.rate = 0.98;
  utterance.pitch = 1.0;
  window.speechSynthesis.speak(utterance);
}
