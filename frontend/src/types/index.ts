export type Role = 'STUDENT' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
  profileImage?: string | null;
  createdAt: string;
}

export interface ItemImage {
  id: string;
  url: string;
  originalName: string;
  mimeType: string;
}

export interface LostItem {
  id: string;
  userId: string;
  title: string;
  category: string;
  description: string;
  dateLost: string;
  timeLost?: string | null;
  locationName: string;
  latitude?: number | null;
  longitude?: number | null;
  color?: string | null;
  brand?: string | null;
  distinctiveFeatures?: string | null;
  contactPreference: string;
  status: string;
  flagged: boolean;
  aiAnalysisJson?: string | null;
  aiSource: 'GEMINI' | 'DEMO';
  createdAt: string;
  images: ItemImage[];
  user?: Partial<User>;
}

export interface FoundItem {
  id: string;
  userId: string;
  title: string;
  category: string;
  description: string;
  dateFound: string;
  timeFound?: string | null;
  locationName: string;
  latitude?: number | null;
  longitude?: number | null;
  color?: string | null;
  brand?: string | null;
  visibleFeatures?: string | null;
  storageLocation: string;
  status: string;
  flagged: boolean;
  aiAnalysisJson?: string | null;
  aiSource: 'GEMINI' | 'DEMO';
  createdAt: string;
  images: ItemImage[];
  user?: Partial<User>;
}

export interface VerificationQuestion {
  id: string;
  question: string;
  hint?: string | null;
  source: string;
}

export interface VerificationAttempt {
  id: string;
  matchId: string;
  claimantId: string;
  score: number;
  passed: boolean;
  aiEvaluation: string;
  status: string;
  createdAt: string;
}

export interface RecoveryRequest {
  id: string;
  matchId: string;
  claimantId: string;
  finderId: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'HANDOVER_SCHEDULED' | 'RETURNED' | 'CONFIRMED' | 'DISPUTED';
  requiresAdminApproval: boolean;
  handoverLocation?: string | null;
  handoverTime?: string | null;
  claimantConfirmed: boolean;
  finderConfirmed: boolean;
  adminConfirmed: boolean;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  match?: {
    lostItem: { id: string; title: string; category: string; locationName: string };
    foundItem: { id: string; title: string; category: string; storageLocation: string };
  };
  claimant?: Partial<User>;
  finder?: Partial<User>;
}

export interface Match {
  id: string;
  lostItemId: string;
  foundItemId: string;
  score: number;
  confidence: 'HIGH' | 'POSSIBLE' | 'WEAK';
  categoryScore: number;
  descriptionScore: number;
  imageScore: number;
  featuresScore: number;
  locationScore: number;
  timeScore: number;
  matchingReasons: string[];
  differences: string[];
  explanation: string;
  aiSource: 'GEMINI' | 'DEMO';
  status: string;
  workflowId?: string | null;
  createdAt: string;
  lostItem: LostItem;
  foundItem: FoundItem;
  verificationQuestions: VerificationQuestion[];
  verificationAttempts: VerificationAttempt[];
  recoveryRequests: RecoveryRequest[];
}

export interface AppNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  relatedId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface AgentExecution {
  id: string;
  workflowId: string;
  agentName: string;
  task: string;
  status: 'WAITING' | 'PROCESSING' | 'COMPLETED' | 'NEEDS_REVIEW' | 'FAILED';
  inputJson: string;
  outputJson?: string | null;
  executionTimeMs?: number | null;
  aiSource: 'GEMINI' | 'DEMO';
  lostItemId?: string | null;
  foundItemId?: string | null;
  matchId?: string | null;
  createdAt: string;
}

export interface CampusLocation {
  id: string;
  name: string;
  shortName: string;
  zone: string;
  latitude: number;
  longitude: number;
  isSafeHandover: boolean;
  description: string;
}

export interface AdminAnalytics {
  totalReports: number;
  totalLost: number;
  totalFound: number;
  totalMatches: number;
  totalRecovered: number;
  recoveryRate: number;
  avgMatchScore: number;
  pendingApprovals: number;
  flaggedReports: number;
  commonCategories: { category: string; count: number }[];
}
