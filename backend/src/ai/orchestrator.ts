import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../config/prisma';
import { aiProvider } from './aiProvider';
import { computeHybridMatch, ItemComparable } from './matchingEngine';
import { SENSITIVE_CATEGORIES, suggestSafeHandoverLocation } from '../config/campusLocations';

export class AgentOrchestrator {
  /**
   * Runs the full multi-agent pipeline when a LostItem is submitted.
   */
  async processLostItem(lostItemId: string): Promise<{
    workflowId: string;
    matchesCreated: number;
    topMatchScore: number | null;
  }> {
    const workflowId = `wf-${uuidv4().slice(0, 8)}`;
    const lost = await prisma.lostItem.findUnique({
      where: { id: lostItemId },
      include: { images: true, user: true },
    });
    if (!lost) throw new Error('Lost item not found');

    // Step 1: Vision Detective
    const visionStart = Date.now();
    const firstImage = lost.images[0];
    const visionExec = await prisma.agentExecution.create({
      data: {
        workflowId,
        agentName: 'Vision Detective',
        task: `Analyze visual characteristics for lost item "${lost.title}"`,
        status: 'PROCESSING',
        inputJson: JSON.stringify({
          itemId: lost.id,
          title: lost.title,
          category: lost.category,
          hasImage: Boolean(firstImage),
        }),
        lostItemId: lost.id,
        aiSource: aiProvider.isLiveAI() ? 'GEMINI' : 'DEMO',
      },
    });

    const visionResult = await aiProvider.analyzeImage({
      filePath: firstImage?.filePath,
      mimeType: firstImage?.mimeType,
      title: lost.title,
      category: lost.category,
      description: lost.description,
      color: lost.color,
      brand: lost.brand,
      features: lost.distinctiveFeatures,
    });

    await prisma.lostItem.update({
      where: { id: lost.id },
      data: {
        aiAnalysisJson: JSON.stringify(visionResult),
        aiSource: visionResult.aiSource,
      },
    });

    await prisma.agentExecution.update({
      where: { id: visionExec.id },
      data: {
        status: 'COMPLETED',
        outputJson: JSON.stringify(visionResult),
        executionTimeMs: Date.now() - visionStart,
        aiSource: visionResult.aiSource,
      },
    });

    // Step 2: Semantic Matching Detective
    const matchStart = Date.now();
    const openFoundItems = await prisma.foundItem.findMany({
      where: { status: { in: ['OPEN', 'MATCHED'] } },
      include: { images: true },
    });

    const matchExec = await prisma.agentExecution.create({
      data: {
        workflowId,
        agentName: 'Semantic Matching Detective',
        task: `Compare "${lost.title}" against ${openFoundItems.length} open found-item reports`,
        status: 'PROCESSING',
        inputJson: JSON.stringify({
          lostItemId: lost.id,
          candidatePoolSize: openFoundItems.length,
          visionSummary: visionResult.structuredDescription,
        }),
        lostItemId: lost.id,
        aiSource: visionResult.aiSource,
      },
    });

    const lostComparable: ItemComparable = {
      id: lost.id,
      title: lost.title,
      category: lost.category,
      description: lost.description,
      date: lost.dateLost,
      locationName: lost.locationName,
      latitude: lost.latitude,
      longitude: lost.longitude,
      color: lost.color,
      brand: lost.brand,
      features: lost.distinctiveFeatures,
      hasImage: lost.images.length > 0,
      aiAnalysisJson: JSON.stringify(visionResult),
    };

    const createdMatches: { id: string; score: number; confidence: string; foundItemId: string }[] = [];

    for (const found of openFoundItems) {
      if (found.userId === lost.userId) continue; // Don't match user's own reports
      const foundComparable: ItemComparable = {
        id: found.id,
        title: found.title,
        category: found.category,
        description: found.description,
        date: found.dateFound,
        locationName: found.locationName,
        latitude: found.latitude,
        longitude: found.longitude,
        color: found.color,
        brand: found.brand,
        features: found.visibleFeatures,
        hasImage: found.images.length > 0,
        aiAnalysisJson: found.aiAnalysisJson,
      };

      const breakdown = computeHybridMatch(lostComparable, foundComparable);
      if (breakdown.score >= 50) {
        const match = await prisma.match.upsert({
          where: {
            lostItemId_foundItemId: { lostItemId: lost.id, foundItemId: found.id },
          },
          update: {
            score: breakdown.score,
            confidence: breakdown.confidence,
            categoryScore: breakdown.categoryScore,
            descriptionScore: breakdown.descriptionScore,
            imageScore: breakdown.imageScore,
            featuresScore: breakdown.featuresScore,
            locationScore: breakdown.locationScore,
            timeScore: breakdown.timeScore,
            matchingReasons: JSON.stringify(breakdown.matchingReasons),
            differences: JSON.stringify(breakdown.differences),
            explanation: breakdown.explanation,
            workflowId,
          },
          create: {
            lostItemId: lost.id,
            foundItemId: found.id,
            score: breakdown.score,
            confidence: breakdown.confidence,
            categoryScore: breakdown.categoryScore,
            descriptionScore: breakdown.descriptionScore,
            imageScore: breakdown.imageScore,
            featuresScore: breakdown.featuresScore,
            locationScore: breakdown.locationScore,
            timeScore: breakdown.timeScore,
            matchingReasons: JSON.stringify(breakdown.matchingReasons),
            differences: JSON.stringify(breakdown.differences),
            explanation: breakdown.explanation,
            aiSource: visionResult.aiSource,
            status: 'CANDIDATE',
            workflowId,
          },
        });

        createdMatches.push({
          id: match.id,
          score: match.score,
          confidence: match.confidence,
          foundItemId: found.id,
        });
      }
    }

    await prisma.agentExecution.update({
      where: { id: matchExec.id },
      data: {
        status: 'COMPLETED',
        outputJson: JSON.stringify({
          matchesFound: createdMatches.length,
          topScore: createdMatches.length > 0 ? Math.max(...createdMatches.map((m) => m.score)) : null,
          matches: createdMatches,
        }),
        executionTimeMs: Date.now() - matchStart,
      },
    });

    // Step 3 & 4: For candidate matches >= 60, prepare verification questions & notify
    let topScore: number | null = null;
    for (const cm of createdMatches) {
      if (topScore === null || cm.score > topScore) topScore = cm.score;
      if (cm.score >= 60) {
        await this.prepareVerificationAndNotify(cm.id, workflowId);
      }
    }

    return {
      workflowId,
      matchesCreated: createdMatches.length,
      topMatchScore: topScore,
    };
  }

  /**
   * Runs the full multi-agent pipeline when a FoundItem is submitted.
   */
  async processFoundItem(foundItemId: string): Promise<{
    workflowId: string;
    matchesCreated: number;
    topMatchScore: number | null;
  }> {
    const workflowId = `wf-${uuidv4().slice(0, 8)}`;
    const found = await prisma.foundItem.findUnique({
      where: { id: foundItemId },
      include: { images: true, user: true },
    });
    if (!found) throw new Error('Found item not found');

    // Step 1: Vision Detective
    const visionStart = Date.now();
    const firstImage = found.images[0];
    const visionExec = await prisma.agentExecution.create({
      data: {
        workflowId,
        agentName: 'Vision Detective',
        task: `Analyze visual characteristics for found item "${found.title}"`,
        status: 'PROCESSING',
        inputJson: JSON.stringify({
          itemId: found.id,
          title: found.title,
          category: found.category,
          hasImage: Boolean(firstImage),
        }),
        foundItemId: found.id,
        aiSource: aiProvider.isLiveAI() ? 'GEMINI' : 'DEMO',
      },
    });

    const visionResult = await aiProvider.analyzeImage({
      filePath: firstImage?.filePath,
      mimeType: firstImage?.mimeType,
      title: found.title,
      category: found.category,
      description: found.description,
      color: found.color,
      brand: found.brand,
      features: found.visibleFeatures,
    });

    await prisma.foundItem.update({
      where: { id: found.id },
      data: {
        aiAnalysisJson: JSON.stringify(visionResult),
        aiSource: visionResult.aiSource,
      },
    });

    await prisma.agentExecution.update({
      where: { id: visionExec.id },
      data: {
        status: 'COMPLETED',
        outputJson: JSON.stringify(visionResult),
        executionTimeMs: Date.now() - visionStart,
        aiSource: visionResult.aiSource,
      },
    });

    // Step 2: Semantic Matching Detective
    const matchStart = Date.now();
    const openLostItems = await prisma.lostItem.findMany({
      where: { status: { in: ['OPEN', 'MATCHED'] } },
      include: { images: true },
    });

    const matchExec = await prisma.agentExecution.create({
      data: {
        workflowId,
        agentName: 'Semantic Matching Detective',
        task: `Compare found "${found.title}" against ${openLostItems.length} open lost-item reports`,
        status: 'PROCESSING',
        inputJson: JSON.stringify({
          foundItemId: found.id,
          candidatePoolSize: openLostItems.length,
          visionSummary: visionResult.structuredDescription,
        }),
        foundItemId: found.id,
        aiSource: visionResult.aiSource,
      },
    });

    const foundComparable: ItemComparable = {
      id: found.id,
      title: found.title,
      category: found.category,
      description: found.description,
      date: found.dateFound,
      locationName: found.locationName,
      latitude: found.latitude,
      longitude: found.longitude,
      color: found.color,
      brand: found.brand,
      features: found.visibleFeatures,
      hasImage: found.images.length > 0,
      aiAnalysisJson: JSON.stringify(visionResult),
    };

    const createdMatches: { id: string; score: number; confidence: string }[] = [];

    for (const lost of openLostItems) {
      if (lost.userId === found.userId) continue;
      const lostComparable: ItemComparable = {
        id: lost.id,
        title: lost.title,
        category: lost.category,
        description: lost.description,
        date: lost.dateLost,
        locationName: lost.locationName,
        latitude: lost.latitude,
        longitude: lost.longitude,
        color: lost.color,
        brand: lost.brand,
        features: lost.distinctiveFeatures,
        hasImage: lost.images.length > 0,
        aiAnalysisJson: lost.aiAnalysisJson,
      };

      const breakdown = computeHybridMatch(lostComparable, foundComparable);
      if (breakdown.score >= 50) {
        const match = await prisma.match.upsert({
          where: {
            lostItemId_foundItemId: { lostItemId: lost.id, foundItemId: found.id },
          },
          update: {
            score: breakdown.score,
            confidence: breakdown.confidence,
            categoryScore: breakdown.categoryScore,
            descriptionScore: breakdown.descriptionScore,
            imageScore: breakdown.imageScore,
            featuresScore: breakdown.featuresScore,
            locationScore: breakdown.locationScore,
            timeScore: breakdown.timeScore,
            matchingReasons: JSON.stringify(breakdown.matchingReasons),
            differences: JSON.stringify(breakdown.differences),
            explanation: breakdown.explanation,
            workflowId,
          },
          create: {
            lostItemId: lost.id,
            foundItemId: found.id,
            score: breakdown.score,
            confidence: breakdown.confidence,
            categoryScore: breakdown.categoryScore,
            descriptionScore: breakdown.descriptionScore,
            imageScore: breakdown.imageScore,
            featuresScore: breakdown.featuresScore,
            locationScore: breakdown.locationScore,
            timeScore: breakdown.timeScore,
            matchingReasons: JSON.stringify(breakdown.matchingReasons),
            differences: JSON.stringify(breakdown.differences),
            explanation: breakdown.explanation,
            aiSource: visionResult.aiSource,
            status: 'CANDIDATE',
            workflowId,
          },
        });
        createdMatches.push({ id: match.id, score: match.score, confidence: match.confidence });
      }
    }

    await prisma.agentExecution.update({
      where: { id: matchExec.id },
      data: {
        status: 'COMPLETED',
        outputJson: JSON.stringify({
          matchesFound: createdMatches.length,
          topScore: createdMatches.length > 0 ? Math.max(...createdMatches.map((m) => m.score)) : null,
          matches: createdMatches,
        }),
        executionTimeMs: Date.now() - matchStart,
      },
    });

    let topScore: number | null = null;
    for (const cm of createdMatches) {
      if (topScore === null || cm.score > topScore) topScore = cm.score;
      if (cm.score >= 60) {
        await this.prepareVerificationAndNotify(cm.id, workflowId);
      }
    }

    return {
      workflowId,
      matchesCreated: createdMatches.length,
      topMatchScore: topScore,
    };
  }

  /**
   * Agent 3 (Ownership Verification Detective) + Agent 4 (Recovery Coordinator notification)
   */
  async prepareVerificationAndNotify(matchId: string, existingWorkflowId?: string): Promise<void> {
    const workflowId = existingWorkflowId || `wf-${uuidv4().slice(0, 8)}`;
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        lostItem: true,
        foundItem: true,
        verificationQuestions: true,
      },
    });
    if (!match) return;

    // Generate questions if none exist yet
    if (match.verificationQuestions.length === 0) {
      const qStart = Date.now();
      const qExec = await prisma.agentExecution.create({
        data: {
          workflowId,
          agentName: 'Ownership Verification Detective',
          task: `Generate ownership challenge questions for "${match.foundItem.title}"`,
          status: 'PROCESSING',
          inputJson: JSON.stringify({
            matchId: match.id,
            score: match.score,
            foundItemCategory: match.foundItem.category,
          }),
          matchId: match.id,
          lostItemId: match.lostItemId,
          foundItemId: match.foundItemId,
          aiSource: aiProvider.isLiveAI() ? 'GEMINI' : 'DEMO',
        },
      });

      const drafts = await aiProvider.generateVerificationQuestions({
        category: match.foundItem.category,
        title: match.foundItem.title,
        description: match.foundItem.description,
        color: match.foundItem.color,
        brand: match.foundItem.brand,
        visibleFeatures: match.foundItem.visibleFeatures,
        storageLocation: match.foundItem.storageLocation,
      });

      await prisma.verificationQuestion.createMany({
        data: drafts.map((d) => ({
          matchId: match.id,
          question: d.question,
          expectedAnswer: d.expectedAnswer,
          hint: d.hint,
          source: d.source,
        })),
      });

      await prisma.agentExecution.update({
        where: { id: qExec.id },
        data: {
          status: 'COMPLETED',
          outputJson: JSON.stringify({
            questionsGenerated: drafts.length,
            promptsOnly: drafts.map((d) => d.question),
          }),
          executionTimeMs: Date.now() - qStart,
          aiSource: drafts[0]?.source || 'DEMO',
        },
      });
    }

    // Recovery Coordinator: notify claimant
    const rStart = Date.now();
    const rExec = await prisma.agentExecution.create({
      data: {
        workflowId,
        agentName: 'Recovery Coordinator',
        task: `Notify claimant of ${match.confidence} match (${match.score}/100) and suggest handover protocol`,
        status: 'PROCESSING',
        inputJson: JSON.stringify({
          matchId: match.id,
          claimantId: match.lostItem.userId,
          score: match.score,
        }),
        matchId: match.id,
        aiSource: 'DEMO',
      },
    });

    const suggestedLocation = suggestSafeHandoverLocation(match.lostItem.category);
    await prisma.notification.create({
      data: {
        userId: match.lostItem.userId,
        type: 'MATCH_FOUND',
        title: `Potential Match Found (${match.score}/100)`,
        message: `Our AI Detectives found a ${match.confidence.toLowerCase()} match for "${match.lostItem.title}". Complete ownership verification to unlock handover.`,
        link: `/matches/${match.id}`,
        relatedId: match.id,
      },
    });

    await prisma.lostItem.update({
      where: { id: match.lostItemId },
      data: { status: 'MATCHED' },
    });

    await prisma.agentExecution.update({
      where: { id: rExec.id },
      data: {
        status: 'COMPLETED',
        outputJson: JSON.stringify({
          notificationSentTo: match.lostItem.userId,
          suggestedHandoverLocation: suggestedLocation,
          requiresAdminApproval: SENSITIVE_CATEGORIES.has(match.lostItem.category),
        }),
        executionTimeMs: Date.now() - rStart,
      },
    });
  }

  /**
   * Evaluates claimant answers and triggers Recovery Coordinator when passed.
   */
  async evaluateVerification(
    matchId: string,
    claimantId: string,
    answers: string[]
  ) {
    const workflowId = `wf-${uuidv4().slice(0, 8)}`;
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        lostItem: true,
        foundItem: true,
        verificationQuestions: true,
      },
    });
    if (!match) throw new Error('Match not found');
    if (match.verificationQuestions.length === 0) {
      throw new Error('No verification questions found for this match');
    }

    const evalStart = Date.now();
    const evalExec = await prisma.agentExecution.create({
      data: {
        workflowId,
        agentName: 'Ownership Verification Detective',
        task: `Evaluate ownership answers for match ${match.id.slice(0, 8)}`,
        status: 'PROCESSING',
        inputJson: JSON.stringify({ matchId, claimantId, answerCount: answers.length }),
        matchId,
        aiSource: aiProvider.isLiveAI() ? 'GEMINI' : 'DEMO',
      },
    });

    const result = await aiProvider.evaluateAnswers({
      questions: match.verificationQuestions.map((q) => ({
        question: q.question,
        expectedAnswer: q.expectedAnswer,
      })),
      answers,
    });

    const isSensitive = SENSITIVE_CATEGORIES.has(match.foundItem.category);
    const attemptStatus = result.passed
      ? isSensitive
        ? 'NEEDS_ADMIN_REVIEW'
        : 'PASSED'
      : 'FAILED';

    const attempt = await prisma.verificationAttempt.create({
      data: {
        matchId,
        claimantId,
        answersJson: JSON.stringify(answers),
        score: result.score,
        passed: result.passed,
        aiEvaluation: result.evaluation,
        status: attemptStatus,
      },
    });

    await prisma.agentExecution.update({
      where: { id: evalExec.id },
      data: {
        status: attemptStatus === 'NEEDS_ADMIN_REVIEW' ? 'NEEDS_REVIEW' : 'COMPLETED',
        outputJson: JSON.stringify({
          score: result.score,
          passed: result.passed,
          status: attemptStatus,
          evaluation: result.evaluation,
        }),
        executionTimeMs: Date.now() - evalStart,
        aiSource: result.aiSource,
      },
    });

    // Update match & trigger Recovery Coordinator if passed
    let recoveryRequest = null;
    if (result.passed) {
      await prisma.match.update({
        where: { id: matchId },
        data: { status: isSensitive ? 'VERIFICATION_PENDING' : 'VERIFIED' },
      });

      const recStart = Date.now();
      const recExec = await prisma.agentExecution.create({
        data: {
          workflowId,
          agentName: 'Recovery Coordinator',
          task: `Initiate recovery request for verified match "${match.lostItem.title}"`,
          status: 'PROCESSING',
          inputJson: JSON.stringify({ matchId, isSensitive }),
          matchId,
          aiSource: 'DEMO',
        },
      });

      const handoverLoc = suggestSafeHandoverLocation(match.foundItem.category);
      recoveryRequest = await prisma.recoveryRequest.create({
        data: {
          matchId,
          claimantId,
          finderId: match.foundItem.userId,
          status: isSensitive ? 'PENDING_APPROVAL' : 'APPROVED',
          requiresAdminApproval: isSensitive,
          handoverLocation: handoverLoc,
          notes: isSensitive
            ? 'High-value or sensitive item: awaiting Campus Administrator approval before handover.'
            : 'Ownership verified! Ready to schedule campus handover.',
        },
      });

      await prisma.notification.createMany({
        data: [
          {
            userId: claimantId,
            type: 'VERIFICATION_RESULT',
            title: isSensitive ? 'Verification Passed — Pending Admin Approval' : 'Ownership Verified!',
            message: isSensitive
              ? `Your answers scored ${result.score}%. Because "${match.foundItem.title}" is a sensitive/high-value item, a Campus Admin will review before handover.`
              : `Your answers scored ${result.score}%. You can now schedule a safe handover at ${handoverLoc}.`,
            link: `/recovery`,
            relatedId: recoveryRequest.id,
          },
          {
            userId: match.foundItem.userId,
            type: 'RECOVERY_UPDATE',
            title: 'Owner Verified for Found Item',
            message: `A claimant passed ownership verification for "${match.foundItem.title}". Handover coordination is underway.`,
            link: `/recovery`,
            relatedId: recoveryRequest.id,
          },
        ],
      });

      await prisma.agentExecution.update({
        where: { id: recExec.id },
        data: {
          status: isSensitive ? 'NEEDS_REVIEW' : 'COMPLETED',
          outputJson: JSON.stringify({
            recoveryRequestId: recoveryRequest.id,
            status: recoveryRequest.status,
            handoverLocation: handoverLoc,
          }),
          executionTimeMs: Date.now() - recStart,
        },
      });
    } else {
      await prisma.notification.create({
        data: {
          userId: claimantId,
          type: 'VERIFICATION_RESULT',
          title: 'Verification Needs More Detail',
          message: `Your verification score was ${result.score}%. Please review the match or contact Campus Security if you believe this is your item.`,
          link: `/matches/${matchId}`,
          relatedId: matchId,
        },
      });
    }

    return { attempt, recoveryRequest, workflowId };
  }

  /**
   * One-click Demo Pipeline: compares a chosen LostItem and FoundItem directly,
   * supporting both positive matches and negative (no-match) cases.
   */
  async runDemoDetective(lostItemId: string, foundItemId: string) {
    const workflowId = `wf-demo-${uuidv4().slice(0, 8)}`;
    const [lost, found] = await Promise.all([
      prisma.lostItem.findUnique({ where: { id: lostItemId }, include: { images: true } }),
      prisma.foundItem.findUnique({ where: { id: foundItemId }, include: { images: true } }),
    ]);
    if (!lost || !found) throw new Error('Selected lost or found item not found');

    // 1. Vision Detective
    const vStart = Date.now();
    const vExec = await prisma.agentExecution.create({
      data: {
        workflowId,
        agentName: 'Vision Detective',
        task: `Inspect visual profiles for "${lost.title}" vs "${found.title}"`,
        status: 'PROCESSING',
        inputJson: JSON.stringify({ lostItemId, foundItemId }),
        lostItemId,
        foundItemId,
        aiSource: aiProvider.isLiveAI() ? 'GEMINI' : 'DEMO',
      },
    });

    const [lostVision, foundVision] = await Promise.all([
      aiProvider.analyzeImage({
        filePath: lost.images[0]?.filePath,
        mimeType: lost.images[0]?.mimeType,
        title: lost.title,
        category: lost.category,
        description: lost.description,
        color: lost.color,
        brand: lost.brand,
        features: lost.distinctiveFeatures,
      }),
      aiProvider.analyzeImage({
        filePath: found.images[0]?.filePath,
        mimeType: found.images[0]?.mimeType,
        title: found.title,
        category: found.category,
        description: found.description,
        color: found.color,
        brand: found.brand,
        features: found.visibleFeatures,
      }),
    ]);

    await prisma.agentExecution.update({
      where: { id: vExec.id },
      data: {
        status: 'COMPLETED',
        outputJson: JSON.stringify({ lostVision, foundVision }),
        executionTimeMs: Date.now() - vStart,
        aiSource: lostVision.aiSource,
      },
    });

    // 2. Semantic Matching Detective
    const mStart = Date.now();
    const mExec = await prisma.agentExecution.create({
      data: {
        workflowId,
        agentName: 'Semantic Matching Detective',
        task: `Run weighted hybrid scoring on "${lost.title}" & "${found.title}"`,
        status: 'PROCESSING',
        inputJson: JSON.stringify({ lostTitle: lost.title, foundTitle: found.title }),
        lostItemId,
        foundItemId,
        aiSource: lostVision.aiSource,
      },
    });

    const breakdown = computeHybridMatch(
      {
        id: lost.id,
        title: lost.title,
        category: lost.category,
        description: lost.description,
        date: lost.dateLost,
        locationName: lost.locationName,
        latitude: lost.latitude,
        longitude: lost.longitude,
        color: lost.color,
        brand: lost.brand,
        features: lost.distinctiveFeatures,
        hasImage: lost.images.length > 0,
        aiAnalysisJson: JSON.stringify(lostVision),
      },
      {
        id: found.id,
        title: found.title,
        category: found.category,
        description: found.description,
        date: found.dateFound,
        locationName: found.locationName,
        latitude: found.latitude,
        longitude: found.longitude,
        color: found.color,
        brand: found.brand,
        features: found.visibleFeatures,
        hasImage: found.images.length > 0,
        aiAnalysisJson: JSON.stringify(foundVision),
      }
    );

    let savedMatch = null;
    if (breakdown.score >= 50) {
      savedMatch = await prisma.match.upsert({
        where: { lostItemId_foundItemId: { lostItemId, foundItemId } },
        update: {
          score: breakdown.score,
          confidence: breakdown.confidence,
          categoryScore: breakdown.categoryScore,
          descriptionScore: breakdown.descriptionScore,
          imageScore: breakdown.imageScore,
          featuresScore: breakdown.featuresScore,
          locationScore: breakdown.locationScore,
          timeScore: breakdown.timeScore,
          matchingReasons: JSON.stringify(breakdown.matchingReasons),
          differences: JSON.stringify(breakdown.differences),
          explanation: breakdown.explanation,
          workflowId,
        },
        create: {
          lostItemId,
          foundItemId,
          score: breakdown.score,
          confidence: breakdown.confidence,
          categoryScore: breakdown.categoryScore,
          descriptionScore: breakdown.descriptionScore,
          imageScore: breakdown.imageScore,
          featuresScore: breakdown.featuresScore,
          locationScore: breakdown.locationScore,
          timeScore: breakdown.timeScore,
          matchingReasons: JSON.stringify(breakdown.matchingReasons),
          differences: JSON.stringify(breakdown.differences),
          explanation: breakdown.explanation,
          aiSource: lostVision.aiSource,
          status: 'CANDIDATE',
          workflowId,
        },
      });
    }

    await prisma.agentExecution.update({
      where: { id: mExec.id },
      data: {
        status: 'COMPLETED',
        matchId: savedMatch?.id || null,
        outputJson: JSON.stringify({
          score: breakdown.score,
          confidence: breakdown.confidence,
          matched: breakdown.score >= 50,
          matchingReasons: breakdown.matchingReasons,
          differences: breakdown.differences,
        }),
        executionTimeMs: Date.now() - mStart,
      },
    });

    if (savedMatch && breakdown.score >= 60) {
      await this.prepareVerificationAndNotify(savedMatch.id, workflowId);
    }

    const executions = await prisma.agentExecution.findMany({
      where: { workflowId },
      orderBy: { createdAt: 'asc' },
    });

    return {
      workflowId,
      matched: breakdown.score >= 50,
      breakdown,
      match: savedMatch,
      executions,
    };
  }
}

export const orchestrator = new AgentOrchestrator();
