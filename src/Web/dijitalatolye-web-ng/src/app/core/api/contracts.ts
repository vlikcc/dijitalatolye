// Backend kontratlarına birebir karşılık gelen TS tipleri.
// Tek kaynak: bu dosya değiştiğinde tüm kullanım yerleri ayarlanır.

export interface LoginRequest { email: string; password: string; }
export interface RegisterRequest { email: string; password: string; displayName: string; }
/** Login/refresh yanıtı. Refresh token gövdede dönmez; HttpOnly çerezdedir. */
export interface AuthSessionResponse { accessToken: string; accessTokenExpiresAtUtc?: string; roles?: string[]; }

export type ContentState =
  | 'Draft' | 'GuardScanning' | 'Submitted' | 'AIReviewing' | 'AIReviewed'
  | 'EditorReviewing' | 'Approved' | 'Rejected' | 'AutoRejected'
  | 'RevisionRequested' | 'Published' | 'Unpublished';

/** İçerik türü ayrımı: Oyun · Dijital İçerik · e-Kitap. */
export type ContentType = 'Game' | 'DigitalContent' | 'EBook';

export interface ContentSummary {
  id: string;
  title: string;
  type?: ContentType;
  state: ContentState;
  subjects?: string[];
  gradeLevels?: number[];
  createdAtUtc: string;
  updatedAtUtc: string;
}

/** Ders listesini görüntüleme metnine çevirir. */
export function formatContentSubjects(subjects?: string[] | null): string {
  return subjects?.length ? subjects.join(', ') : '—';
}

/** Sınıf seviyelerini görüntüleme metnine çevirir. */
export function formatContentGradeLevels(gradeLevels?: number[] | null): string {
  if (!gradeLevels?.length) return 'Tüm Seviyeler';
  return gradeLevels.map((g) => (g <= 0 ? 'Okul Öncesi' : `${g}. Sınıf`)).join(', ');
}

export interface ContentDetail extends ContentSummary {
  description?: string | null;
  autoRejectReason?: string | null;
  /** Editörün son revizyon/red notu (yeniden gönderilince veya onaylanınca temizlenir). */
  editorNote?: string | null;
  difficulty?: string | null;
  durationMinutes?: number | null;
  outcomeCodes: string[];
  tags: string[];
  /** Oyun türü (yalnızca oyun). */
  gameKind?: string | null;
  /** MEB tema/ünite adı ve konu (yalnızca ders içeriği). */
  theme?: string | null;
  topic?: string | null;
  currentVersionId?: string | null;
  coverImageBucket?: string | null;
  coverImageKey?: string | null;
  aiSuggestionJson?: string | null;
  /** Yükleme mi, AI Oyun Stüdyosu üretimi mi. */
  source?: 'Upload' | 'AiStudio';
  generatedByModel?: string | null;
}

export interface AiSuggestionInput {
  subject?: string | null;
  gradeLevel?: number | null;
  durationMinutes?: number | null;
  difficulty?: string | null;
  outcomeCodes: string[];
  tags: string[];
  confidence: number;
  gradeLevels?: number[];
  gameKind?: string | null;
  theme?: string | null;
  topic?: string | null;
}

export interface CreateContentRequest {
  title: string;
  type?: ContentType;
  description?: string | null;
  subjects: string[];
  gradeLevels: number[];
  outcomeCodes: string[];
  tags: string[];
  targetAge?: number | null;
  durationMinutes?: number | null;
  difficulty?: string | null;
  coverImageBucket?: string | null;
  coverImageKey?: string | null;
  aiSuggestion?: AiSuggestionInput | null;
}

export interface AddVersionRequest {
  bucket: string;
  key: string;
  manifestEntry?: string | null;
  manifestJson?: string | null;
  fileSizeBytes: number;
  sha256?: string | null;
  changeLog?: string | null;
}

export interface UpdateMetadataRequest {
  title?: string | null;
  type?: ContentType | null;
  description?: string | null;
  subjects?: string[];
  gradeLevels?: number[];
  outcomeCodes?: string[];
  tags?: string[];
  /** null/yok: değişmez, boş metin: temizler. */
  gameKind?: string | null;
  theme?: string | null;
  topic?: string | null;
  durationMinutes?: number | null;
  difficulty?: string | null;
  aiSuggestion?: AiSuggestionInput | null;
}

export interface BundleUploadResponse {
  contentId: string;
  versionId: string;
  bucket: string;
  key: string;
  manifestEntry: string;
  fileSizeBytes: number;
  sha256: string;
  guardScanStatus: string | null;
  type: ContentType;
}

/** POST /contents/bundle-upload/sessions yanıtı (parçalı yükleme oturumu). */
export interface ChunkedUploadSessionResponse {
  uploadId: string;
  chunkSize: number;
  chunkCount: number;
}

export interface ContentProcessingStatusResponse {
  contentId: string;
  state: string;
  guardScanStatus: string | null;
  guardRejected: boolean;
  canExtractMetadata: boolean;
}

export interface MetadataExtractResponse {
  bucket: string;
  key: string;
  manifestEntry: string;
  fileSizeBytes: number;
  sha256: string;
  metadata: AiExtractedMetadataDto;
  filesScanned: number;
}

export interface AiExtractedMetadataDto {
  title: string | null;
  description: string | null;
  gradeLevels: number[];
  /** Yalnızca oyun. */
  gameKind: string | null;
  /** Ders, tema, konu ve kazanım yalnızca ders içeriğinde dolar. */
  subject: string | null;
  theme: string | null;
  topic: string | null;
  outcomeCodes: string[];
  confidence: number;
  candidateOutcomeCount: number;
  rawDraftResponse?: string | null;
  rawOutcomesResponse?: string | null;
}

export interface AiExtractResponse {
  bucket: string;
  key: string;
  manifestEntry: string;
  fileSizeBytes: number;
  sha256: string;
  metadata: AiExtractedMetadataDto;
  filesScanned: number;
}

export interface CatalogOutcome { code: string; description: string; }
/** grades: dersin kazanımı olan 1-12 sınıf seviyeleri (seçmeli dersler 5-8 / 9-12). */
export interface CatalogSubject { id: string; code: string; name: string; grades?: number[]; /** Temel ders mi (seçmeli ve müzik/spor okulu programları değil)? */ core?: boolean; }
export interface CatalogGrade { id: number; code: string; name: string; educationStage?: string | null; }
export interface CatalogTag { id: string; slug: string; displayName: string; status: string; usageCount: number; }

export interface PresignedUploadRequest { fileName: string; contentType: string; purpose: 'content' | 'avatar'; }
export interface PresignedUploadResponse { url: string; bucket: string; key: string; expiresAtUtc: string; }
