// Explorbot (fremder KI-Tester) für AppBüro – KI ausschließlich über Amazon Bedrock EU (Stockholm), Schlüssel aus BEDROCK_API_KEY.
// Gerät per GERAET: iphone (WebKit, iPhone 13, Standard) | android (Chromium, Pixel 7) | pc (Chromium 1366×768)
import { createAmazonBedrock } from '@ai-sdk/amazon-bedrock';
import { devices } from 'playwright';

const bedrock = createAmazonBedrock({ region: 'eu-north-1', apiKey: process.env.BEDROCK_API_KEY });
const LESE = process.env.LESE_MODELL || 'eu.anthropic.claude-haiku-4-5-20251001-v1:0';
const DENK = process.env.DENK_MODELL || 'eu.anthropic.claude-haiku-4-5-20251001-v1:0';
const geraet = process.env.GERAET || 'iphone';
const profil = {
  iphone: { browser: 'webkit', emulate: { ...devices['iPhone 13'], locale: 'de-DE' } },
  android: { browser: 'chromium', emulate: { ...devices['Pixel 7'], locale: 'de-DE' } },
  pc: { browser: 'chromium', viewport: { width: 1366, height: 768 }, windowSize: '1366x768', locale: 'de-DE' },
}[geraet];

export default {
  web: { url: 'https://dgnysr.github.io/eoffis/' },
  playwright: { show: false, timeout: 30000, waitForNavigation: 'load', waitForTimeout: 1500, ...profil },
  ai: {
    model: bedrock(LESE),
    visionModel: bedrock(LESE),
    agenticModel: bedrock(DENK),
    agents: {
      historian: { screencast: true },
      analyst: { enabled: true },
    },
  },
  reporter: { enabled: true, html: true, markdown: true },
  dirs: { knowledge: './knowledge', experience: './experience', output: './output' },
};
