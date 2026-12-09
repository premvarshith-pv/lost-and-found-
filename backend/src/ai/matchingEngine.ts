import { env } from '../config/env';

export interface ItemComparable {
  id: string;
  title: string;
  category: string;
  description: string;
  date: Date;
  locationName: string;
  latitude: number | null;
  longitude: number | null;
  color: string | null;
  brand: string | null;
  features: string | null;
  hasImage: boolean;
  aiAnalysisJson: string | null;
}

export interface MatchScoreBreakdown {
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
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'from', 'is', 'was', 'are', 'were', 'it', 'my', 'i', 'lost',
  'found', 'near', 'around', 'item', 'has', 'have', 'had', 'this', 'that',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  setA.forEach((token) => {
    if (setB.has(token)) intersection++;
  });
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

function haversineMeters(
  lat1: number | null,
  lon1: number | null,
  lat2: number | null,
  lon2: number | null
): number | null {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Weighted hybrid scoring system:
 * - Category compatibility: 15%
 * - Description similarity: 25%
 * - Image similarity: 25%
 * - Color and distinctive features: 15%
 * - Location proximity: 10%
 * - Time proximity: 10%
 */
export function computeHybridMatch(
  lost: ItemComparable,
  found: ItemComparable
): MatchScoreBreakdown {
  const reasons: string[] = [];
  const differences: string[] = [];

  // 1. Category compatibility (0..100, weight 15%)
  let categoryScore = 0;
  if (lost.category.toLowerCase() === found.category.toLowerCase()) {
    categoryScore = 100;
    reasons.push(`Same item category (${lost.category})`);
  } else {
    const related =
      (lost.category === 'Bags' && found.category === 'Accessories') ||
      (lost.category === 'Wallets and purses' && found.category === 'ID cards');
    categoryScore = related ? 40 : 0;
    differences.push(`Different categories (${lost.category} vs ${found.category})`);
  }

  // 2. Description similarity (0..100, weight 25%)
  const lostTokens = tokenize(`${lost.title} ${lost.description}`);
  const foundTokens = tokenize(`${found.title} ${found.description}`);
  const descOverlap = jaccardSimilarity(lostTokens, foundTokens);
  // Boost slightly when core title nouns match
  const titleOverlap = jaccardSimilarity(tokenize(lost.title), tokenize(found.title));
  const descriptionScore = Math.round(Math.min(100, (descOverlap * 0.65 + titleOverlap * 0.35) * 180));
  if (descriptionScore >= 60) {
    reasons.push('Strong description & item-type overlap');
  } else if (descriptionScore < 30) {
    differences.push('Descriptions have limited keyword overlap');
  }

  // 3. Image / Vision profile similarity (0..100, weight 25%)
  let imageScore = 0;
  const lostVision = safeParseVision(lost.aiAnalysisJson);
  const foundVision = safeParseVision(found.aiAnalysisJson);

  if (lost.hasImage && found.hasImage && lostVision && foundVision) {
    const visionTokensA = tokenize(
      `${lostVision.objectType || ''} ${(lostVision.colors || []).join(' ')} ${lostVision.brand || ''} ${(lostVision.distinctiveFeatures || []).join(' ')}`
    );
    const visionTokensB = tokenize(
      `${foundVision.objectType || ''} ${(foundVision.colors || []).join(' ')} ${foundVision.brand || ''} ${(foundVision.distinctiveFeatures || []).join(' ')}`
    );
    const vSim = jaccardSimilarity(visionTokensA, visionTokensB);
    imageScore = Math.round(Math.min(100, vSim * 165));
    if (imageScore >= 60) {
      reasons.push('Visual characteristics match across both uploaded images');
    } else {
      differences.push('Visual profiles show partial differences');
    }
  } else if (lostVision || foundVision) {
    // Compare available vision profile against the other item's structured text
    const activeVision = lostVision || foundVision!;
    const visionText = `${activeVision.objectType || ''} ${(activeVision.colors || []).join(' ')} ${activeVision.brand || ''} ${(activeVision.distinctiveFeatures || []).join(' ')}`;
    const otherText = lostVision
      ? `${found.title} ${found.color || ''} ${found.brand || ''} ${found.features || ''}`
      : `${lost.title} ${lost.color || ''} ${lost.brand || ''} ${lost.features || ''}`;
    const crossSim = jaccardSimilarity(tokenize(visionText), tokenize(otherText));
    imageScore = Math.round(Math.min(90, crossSim * 155));
    if (imageScore >= 55) {
      reasons.push('Uploaded image analysis aligns with reported item details');
    }
    if (!lost.hasImage || !found.hasImage) {
      differences.push('Only one report includes an uploaded image');
    }
  } else {
    imageScore = 0;
    differences.push('Neither report includes an image for visual comparison');
  }

  // 4. Color & distinctive features + brand (0..100, weight 15%)
  let featuresScore = 0;
  let featureChecks = 0;
  let featureSum = 0;

  if (lost.color && found.color) {
    featureChecks++;
    const colorMatch =
      lost.color.toLowerCase().includes(found.color.toLowerCase()) ||
      found.color.toLowerCase().includes(lost.color.toLowerCase());
    if (colorMatch) {
      featureSum += 100;
      reasons.push(`Matching color (${lost.color})`);
    } else {
      differences.push(`Color mismatch (${lost.color} vs ${found.color})`);
    }
  }

  if (lost.brand && found.brand) {
    featureChecks++;
    if (lost.brand.toLowerCase() === found.brand.toLowerCase()) {
      featureSum += 100;
      reasons.push(`Matching brand (${lost.brand})`);
    } else {
      differences.push(`Different brand (${lost.brand} vs ${found.brand})`);
    }
  }

  if (lost.features || found.features) {
    featureChecks++;
    if (lost.features && found.features) {
      const fSim = jaccardSimilarity(tokenize(lost.features), tokenize(found.features));
      const fScore = Math.round(Math.min(100, fSim * 175));
      featureSum += fScore;
      if (fScore >= 50) {
        reasons.push('Distinctive features align');
      } else {
        differences.push('One report mentions distinctive details not noted in the other');
      }
    } else {
      featureSum += 25;
      differences.push('Distinctive features provided on only one report');
    }
  }

  featuresScore = featureChecks > 0 ? Math.round(featureSum / featureChecks) : 30;

  // 5. Location proximity (0..100, weight 10%)
  let locationScore = 0;
  if (
    lost.locationName.toLowerCase() === found.locationName.toLowerCase() ||
    lost.locationName.toLowerCase().includes(found.locationName.toLowerCase()) ||
    found.locationName.toLowerCase().includes(lost.locationName.toLowerCase())
  ) {
    locationScore = 100;
    reasons.push(`Same campus location (${lost.locationName})`);
  } else {
    const dist = haversineMeters(lost.latitude, lost.longitude, found.latitude, found.longitude);
    if (dist !== null) {
      if (dist <= 200) {
        locationScore = 85;
        reasons.push('Very close campus proximity (<200m)');
      } else if (dist <= 450) {
        locationScore = 60;
        reasons.push('Nearby campus building');
      } else {
        locationScore = 25;
        differences.push(`Different campus areas (${lost.locationName} vs ${found.locationName})`);
      }
    } else {
      locationScore = 30;
    }
  }

  // 6. Time proximity (0..100, weight 10%)
  // Found date should ideally be >= lost date and within a few days
  const diffHours = (found.date.getTime() - lost.date.getTime()) / (1000 * 60 * 60);
  let timeScore = 0;
  if (diffHours >= -12 && diffHours <= 24) {
    timeScore = 100;
    reasons.push('Compatible date and time (within 24 hours)');
  } else if (diffHours > 24 && diffHours <= 72) {
    timeScore = 80;
    reasons.push('Found within 3 days of loss');
  } else if (diffHours > 72 && diffHours <= 168) {
    timeScore = 55;
  } else if (diffHours < -12) {
    timeScore = 10;
    differences.push('Found date precedes reported lost date');
  } else {
    timeScore = 25;
    differences.push('More than 7 days between lost and found dates');
  }

  // Weighted total
  const rawScore =
    categoryScore * 0.15 +
    descriptionScore * 0.25 +
    imageScore * 0.25 +
    featuresScore * 0.15 +
    locationScore * 0.1 +
    timeScore * 0.1;

  const score = Math.round(Math.max(0, Math.min(100, rawScore)));
  const confidence: 'HIGH' | 'POSSIBLE' | 'WEAK' =
    score >= env.matchThresholds.high
      ? 'HIGH'
      : score >= env.matchThresholds.possible
      ? 'POSSIBLE'
      : 'WEAK';

  const explanation = `Ranking estimate ${score}/100 (${confidence}). Weighted across category (${categoryScore}%), description (${descriptionScore}%), visual profile (${imageScore}%), features (${featuresScore}%), location (${locationScore}%), and time (${timeScore}%).`;

  return {
    score,
    confidence,
    categoryScore,
    descriptionScore,
    imageScore,
    featuresScore,
    locationScore,
    timeScore,
    matchingReasons: reasons,
    differences,
    explanation,
  };
}

interface VisionProfile {
  objectType?: string;
  colors?: string[];
  brand?: string | null;
  distinctiveFeatures?: string[];
}

function safeParseVision(raw: string | null): VisionProfile | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as VisionProfile;
  } catch {
    return null;
  }
}
