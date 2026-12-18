import type {
  AstrologyData,
  ChakraData,
  FaceReadingData,
  HandwritingData,
  LockedCoreData,
  PalmReadingData,
  PhrasedReportSections,
  SkillId,
  VoiceAcousticData,
} from '../types/ekasa';

export interface SkillDefinitionSummary {
  id: SkillId;
  title: string;
  methodology: string;
  version: string;
  sourceFramework: string;
  mandatoryChecks: string[];
  outputContract: string[];
  markdownRulebook: string;
}

export interface ResolvedGeoMatch {
  placeLabel: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
  timezoneName: string;
  source: 'geocoding' | 'catalog';
}

export class ApiClient {
  public static async getPublicAppOriginHint(): Promise<{ sharedAppUrl?: string; appUrl?: string }> {
    const res = await fetch('/api/health');
    if (!res.ok) return {};
    const json = await res.json();
    return {
      sharedAppUrl: typeof json.sharedAppUrl === 'string' ? json.sharedAppUrl : undefined,
      appUrl: typeof json.appUrl === 'string' ? json.appUrl : undefined,
    };
  }

  public static async getSkillDefinitions(): Promise<Record<SkillId, SkillDefinitionSummary>> {
    const res = await fetch('/api/skills/definitions');
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to load skill definitions.');
    return json.definitions;
  }

  public static async overrideSkillDefinition(params: {
    skillId: SkillId;
    version: string;
    title: string;
    methodology: string;
    markdownRulebook: string;
    mandatoryChecks: string[];
  }): Promise<SkillDefinitionSummary> {
    const res = await fetch('/api/skills/override', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to sync runtime skill version.');
    return json.definition;
  }

  public static async syncSkillsFromDriveFolder(
    folderUrl: string,
    accessToken?: string | null
  ): Promise<{
    folderId: string;
    synced: Array<{ skillId: SkillId; fileName: string; version: string }>;
    definitions: Record<SkillId, SkillDefinitionSummary>;
  }> {
    const res = await fetch('/api/skills/sync-drive', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ folderUrl }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to sync skills from Google Drive folder.');
    return json;
  }

  public static async resolveBirthPlace(
    place: string,
    birthDate?: string
  ): Promise<{ matches: ResolvedGeoMatch[]; primary: ResolvedGeoMatch | null }> {
    const qs = new URLSearchParams({ place });
    if (birthDate) qs.set('date', birthDate);
    const res = await fetch(`/api/geo/resolve?${qs.toString()}`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Place lookup failed.');
    return json;
  }

  public static async reverseBirthLocation(
    lat: number,
    lon: number,
    birthDate?: string
  ): Promise<ResolvedGeoMatch> {
    const qs = new URLSearchParams({ lat: String(lat), lon: String(lon) });
    if (birthDate) qs.set('date', birthDate);
    const res = await fetch(`/api/geo/reverse?${qs.toString()}`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Location detection failed.');
    return json.resolved;
  }

  public static async parseGeniusInsightsReport(params: {
    fileName: string;
    textContent?: string;
    imageBase64?: string;
    mimeType?: string;
  }): Promise<ChakraData> {
    const res = await fetch('/api/skills/parse-genius-insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to parse Genius Insights file.');
    return json.chakra;
  }

  public static async calculateAstrology(input: {
    birthDate: string;
    birthTime: string;
    latitude: number;
    longitude: number;
    timezoneOffset: number;
  }): Promise<AstrologyData> {
    const res = await fetch('/api/engine/astrology', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Astrology engine error.');
    return json.astrology;
  }

  public static async compileLockedCore(inputs: {
    face: FaceReadingData;
    palm: PalmReadingData;
    handwriting: HandwritingData;
    astrology: AstrologyData;
    voice: VoiceAcousticData;
    chakra: ChakraData;
  }): Promise<{ coreData: LockedCoreData; integrityHash: string }> {
    const res = await fetch('/api/engine/compile-core', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inputs }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Core compilation error.');
    return json;
  }

  public static async phraseLockedReport(params: {
    clientName: string;
    gender: 'female' | 'male' | 'other';
    coreData: LockedCoreData;
    skillInputs?: {
      face?: FaceReadingData;
      palm?: PalmReadingData;
      handwriting?: HandwritingData;
      astrology?: AstrologyData;
      voice?: VoiceAcousticData;
      chakra?: ChakraData;
      notesBySkill?: Partial<Record<SkillId, string>>;
    };
  }): Promise<PhrasedReportSections> {
    const res = await fetch('/api/engine/phrase-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Report synthesis failed.');
    return json.phrasing;
  }

  public static async processAndGenerateReport(params: {
    clientName: string;
    gender: 'female' | 'male' | 'other';
    birthDetails: {
      birthDate: string;
      birthTime: string;
      latitude: number;
      longitude: number;
      timezoneOffset: number;
    };
    inputs: {
      face: FaceReadingData;
      palm: PalmReadingData;
      handwriting: HandwritingData;
      astrology: AstrologyData | null;
      voice: VoiceAcousticData;
      chakra: ChakraData;
    };
    notesBySkill?: Partial<Record<SkillId, string>>;
    recomputeAstrology?: boolean;
  }): Promise<{
    coreData: LockedCoreData;
    integrityHash: string;
    astrology: AstrologyData;
    resolvedSkills: {
      face: FaceReadingData;
      palm: PalmReadingData;
      handwriting: HandwritingData;
      astrology: AstrologyData;
      voice: VoiceAcousticData;
      chakra: ChakraData;
    };
    phrasing: PhrasedReportSections;
  }> {
    const res = await fetch('/api/engine/process-and-generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to process skills and generate EKASA report.');
    return json;
  }

  public static async sendClientThankYouEmail(params: {
    toEmail: string;
    clientName: string;
  }): Promise<{ sent: boolean; smtpConfigured: boolean; message?: string }> {
    const res = await fetch('/api/delivery/send-thank-you', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to send confirmation email.');
    return json;
  }

  public static async sendFormInviteEmail(params: {
    toEmail: string;
    clientName?: string;
    inviteUrl: string;
  }): Promise<{ sent: boolean; smtpConfigured: boolean; message?: string }> {
    const res = await fetch('/api/delivery/send-invite-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to send invite email.');
    return json;
  }

  public static async sendReportEmail(params: {
    toEmail: string;
    clientName: string;
    clientCode: string;
    htmlContent: string;
    markdownContent: string;
    warmMessage?: string;
  }): Promise<{ sent: boolean; smtpConfigured: boolean; message?: string; messageId?: string }> {
    const res = await fetch('/api/delivery/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Email delivery failed.');
    return json;
  }

  public static async proxyFetchExternalMedia(url: string): Promise<{
    base64: string;
    mimeType: string;
    fileName: string;
  }> {
    const res = await fetch('/api/media/proxy-fetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to download external file URL.');
    return json;
  }
}
