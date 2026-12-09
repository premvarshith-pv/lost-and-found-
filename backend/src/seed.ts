import { prisma } from './config/prisma';
import { hashPassword } from './utils/security';
import { CAMPUS_LOCATIONS } from './config/campusLocations';
import { computeHybridMatch } from './ai/matchingEngine';

export async function seedDatabase() {
  // Clear existing data in dependency order
  await prisma.activityLog.deleteMany();
  await prisma.agentExecution.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.recoveryRequest.deleteMany();
  await prisma.verificationAttempt.deleteMany();
  await prisma.verificationQuestion.deleteMany();
  await prisma.match.deleteMany();
  await prisma.itemImage.deleteMany();
  await prisma.lostItem.deleteMany();
  await prisma.foundItem.deleteMany();
  await prisma.user.deleteMany();

  const [studentHash, adminHash] = await Promise.all([
    hashPassword('Student@123'),
    hashPassword('Admin@123'),
  ]);

  const admin = await prisma.user.create({
    data: {
      name: 'Elena Vance',
      email: 'admin@campus.edu',
      passwordHash: adminHash,
      role: 'ADMIN',
      department: 'Campus Safety & Operations',
    },
  });

  const alex = await prisma.user.create({
    data: {
      name: 'Alex Rivera',
      email: 'alex.rivera@campus.edu',
      passwordHash: studentHash,
      role: 'STUDENT',
      department: 'Computer Science',
    },
  });

  const maya = await prisma.user.create({
    data: {
      name: 'Maya Chen',
      email: 'maya.chen@campus.edu',
      passwordHash: studentHash,
      role: 'STUDENT',
      department: 'Electrical Engineering',
    },
  });

  const jordan = await prisma.user.create({
    data: {
      name: 'Jordan Patel',
      email: 'jordan.patel@campus.edu',
      passwordHash: studentHash,
      role: 'STUDENT',
      department: 'Biology',
    },
  });

  const sam = await prisma.user.create({
    data: {
      name: 'Sam Taylor',
      email: 'sam.taylor@campus.edu',
      passwordHash: studentHash,
      role: 'STUDENT',
      department: 'Business & Economics',
    },
  });

  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
  const loc = (id: string) => CAMPUS_LOCATIONS.find((l) => l.id === id)!;

  // 8 Lost Items
  const lostWallet = await prisma.lostItem.create({
    data: {
      userId: alex.id,
      title: 'Black Leather Bifold Wallet',
      category: 'Wallets and purses',
      description: 'Black Fossil leather bifold wallet lost near the Central Library study tables yesterday afternoon.',
      dateLost: daysAgo(1),
      timeLost: '15:30',
      locationName: loc('central-library').name,
      latitude: loc('central-library').latitude,
      longitude: loc('central-library').longitude,
      color: 'Black',
      brand: 'Fossil',
      distinctiveFeatures: 'Small diagonal scratch on the back corner and a blue metro transit card inside',
      status: 'MATCHED',
      aiSource: 'DEMO',
    },
  });

  const lostIdCard = await prisma.lostItem.create({
    data: {
      userId: maya.id,
      title: 'University Student ID Card',
      category: 'ID cards',
      description: 'Blue and white campus student ID card in a clear plastic lanyard sleeve.',
      dateLost: daysAgo(2),
      timeLost: '11:15',
      locationName: loc('engineering-quad').name,
      latitude: loc('engineering-quad').latitude,
      longitude: loc('engineering-quad').longitude,
      color: 'Blue',
      brand: 'CampusCard',
      distinctiveFeatures: 'Attached to a silver carabiner with a robotics club sticker on the back',
      status: 'MATCHED',
      aiSource: 'DEMO',
    },
  });

  const lostLaptopBag = await prisma.lostItem.create({
    data: {
      userId: jordan.id,
      title: 'Charcoal Herschel Laptop Backpack',
      category: 'Bags',
      description: '15-inch padded Herschel laptop bag with an Anker USB-C charger in the front pocket.',
      dateLost: daysAgo(3),
      timeLost: '17:00',
      locationName: loc('campus-cafe').name,
      latitude: loc('campus-cafe').latitude,
      longitude: loc('campus-cafe').longitude,
      color: 'Gray',
      brand: 'Herschel',
      distinctiveFeatures: 'Enamel DNA helix pin on the top strap and Anker 65W charger inside',
      status: 'MATCHED',
      aiSource: 'DEMO',
    },
  });

  const lostHeadphones = await prisma.lostItem.create({
    data: {
      userId: sam.id,
      title: 'Sony WH-1000XM5 Wireless Headphones',
      category: 'Electronics',
      description: 'Matte silver over-ear noise-canceling headphones left in a fabric case.',
      dateLost: daysAgo(1),
      timeLost: '13:45',
      locationName: loc('student-union').name,
      latitude: loc('student-union').latitude,
      longitude: loc('student-union').longitude,
      color: 'Silver',
      brand: 'Sony',
      distinctiveFeatures: 'Tiny scuff on the left earcup and braided AUX cable inside case',
      status: 'MATCHED',
      aiSource: 'DEMO',
    },
  });

  const lostKeys = await prisma.lostItem.create({
    data: {
      userId: alex.id,
      title: 'Dorm & Bike Keys on Brass Ring',
      category: 'Keys',
      description: 'Set of three keys including a U-lock bike key and a black RFID fob.',
      dateLost: daysAgo(4),
      timeLost: '09:20',
      locationName: loc('north-dorms').name,
      latitude: loc('north-dorms').latitude,
      longitude: loc('north-dorms').longitude,
      color: 'Silver',
      brand: 'Kryptonite',
      distinctiveFeatures: 'Red rubber cap on the bike key and a mini compass keychain',
      status: 'RECOVERED',
      aiSource: 'DEMO',
    },
  });

  const lostBottle = await prisma.lostItem.create({
    data: {
      userId: maya.id,
      title: 'Navy Blue Hydro Flask 32oz',
      category: 'Accessories',
      description: 'Insulated stainless steel water bottle left on the bleachers after intramural practice.',
      dateLost: daysAgo(5),
      timeLost: '19:00',
      locationName: loc('athletics-center').name,
      latitude: loc('athletics-center').latitude,
      longitude: loc('athletics-center').longitude,
      color: 'Navy',
      brand: 'Hydro Flask',
      distinctiveFeatures: 'Three mountain-themed vinyl stickers near the base',
      status: 'RECOVERED',
      aiSource: 'DEMO',
    },
  });

  const lostTextbook = await prisma.lostItem.create({
    data: {
      userId: jordan.id,
      title: 'Organic Chemistry 9th Edition Textbook',
      category: 'Books',
      description: 'Hardcover textbook with yellow sticky tabs on chapters 4 through 7.',
      dateLost: daysAgo(6),
      timeLost: '14:10',
      locationName: loc('science-hall').name,
      latitude: loc('science-hall').latitude,
      longitude: loc('science-hall').longitude,
      color: 'White',
      brand: 'McGraw Hill',
      distinctiveFeatures: 'Coffee ring stain on page 112 and yellow index tabs',
      status: 'RECOVERED',
      aiSource: 'DEMO',
    },
  });

  const lostPhone = await prisma.lostItem.create({
    data: {
      userId: sam.id,
      title: 'Midnight iPhone 15 in Clear Case',
      category: 'Electronics',
      description: 'Apple iPhone 15 with a MagSafe clear case and a cracked corner screen protector.',
      dateLost: daysAgo(0),
      timeLost: '10:05',
      locationName: loc('auditorium').name,
      latitude: loc('auditorium').latitude,
      longitude: loc('auditorium').longitude,
      color: 'Black',
      brand: 'Apple',
      distinctiveFeatures: 'Astronaut wallpaper on lock screen and tiny chip on bottom-right protector',
      status: 'OPEN',
      aiSource: 'DEMO',
    },
  });

  // 8 Found Items
  const foundWallet = await prisma.foundItem.create({
    data: {
      userId: maya.id,
      title: 'Black Leather Wallet',
      category: 'Wallets and purses',
      description: 'Found a black Fossil leather wallet tucked beside a power outlet on the 2nd floor of Central Library.',
      dateFound: daysAgo(1),
      timeFound: '16:40',
      locationName: loc('central-library').name,
      latitude: loc('central-library').latitude,
      longitude: loc('central-library').longitude,
      color: 'Black',
      brand: 'Fossil',
      visibleFeatures: 'Diagonal scratch on back leather and blue transit card visible in slot',
      storageLocation: 'Central Library Information Desk',
      status: 'MATCHED',
      aiSource: 'DEMO',
    },
  });

  const foundIdCard = await prisma.foundItem.create({
    data: {
      userId: alex.id,
      title: 'Campus Student ID in Clear Sleeve',
      category: 'ID cards',
      description: 'Picked up a blue campus ID card on the Engineering Building stairwell.',
      dateFound: daysAgo(2),
      timeFound: '12:30',
      locationName: loc('engineering-quad').name,
      latitude: loc('engineering-quad').latitude,
      longitude: loc('engineering-quad').longitude,
      color: 'Blue',
      brand: 'CampusCard',
      visibleFeatures: 'Silver carabiner clip and robotics club sticker on back of sleeve',
      storageLocation: 'Campus Safety & Security Office',
      status: 'MATCHED',
      aiSource: 'DEMO',
    },
  });

  const foundLaptopBag = await prisma.foundItem.create({
    data: {
      userId: sam.id,
      title: 'Gray Herschel Backpack with Charger',
      category: 'Bags',
      description: 'Unattended charcoal gray Herschel laptop bag left at a window booth in Campus Café.',
      dateFound: daysAgo(3),
      timeFound: '18:15',
      locationName: loc('campus-cafe').name,
      latitude: loc('campus-cafe').latitude,
      longitude: loc('campus-cafe').longitude,
      color: 'Gray',
      brand: 'Herschel',
      visibleFeatures: 'DNA helix enamel pin on strap and white Anker 65W USB-C charger in front pocket',
      storageLocation: 'Student Union Lost & Found Desk',
      status: 'MATCHED',
      aiSource: 'DEMO',
    },
  });

  const foundHeadphones = await prisma.foundItem.create({
    data: {
      userId: jordan.id,
      title: 'Silver Sony Over-Ear Headphones',
      category: 'Electronics',
      description: 'Found Sony WH-1000XM5 headphones in their gray zip case at the Student Union lounge.',
      dateFound: daysAgo(1),
      timeFound: '15:00',
      locationName: loc('student-union').name,
      latitude: loc('student-union').latitude,
      longitude: loc('student-union').longitude,
      color: 'Silver',
      brand: 'Sony',
      visibleFeatures: 'Small scuff on left earcup and braided black AUX cable inside',
      storageLocation: 'Student Union Lost & Found Desk',
      status: 'MATCHED',
      aiSource: 'DEMO',
    },
  });

  const foundKeys = await prisma.foundItem.create({
    data: {
      userId: jordan.id,
      title: 'Keychain with 3 Keys & Black Fob',
      category: 'Keys',
      description: 'Found a brass keyring with a bike key and RFID fob near North Dorms bike racks.',
      dateFound: daysAgo(4),
      timeFound: '10:30',
      locationName: loc('north-dorms').name,
      latitude: loc('north-dorms').latitude,
      longitude: loc('north-dorms').longitude,
      color: 'Silver',
      brand: 'Kryptonite',
      visibleFeatures: 'Red rubber key cap and miniature compass charm',
      storageLocation: 'North Dorms Front Desk',
      status: 'RECOVERED',
      aiSource: 'DEMO',
    },
  });

  const foundBottle = await prisma.foundItem.create({
    data: {
      userId: sam.id,
      title: 'Navy Hydro Flask Water Bottle',
      category: 'Accessories',
      description: 'Left behind near the Athletics Center indoor track bleachers.',
      dateFound: daysAgo(5),
      timeFound: '20:10',
      locationName: loc('athletics-center').name,
      latitude: loc('athletics-center').latitude,
      longitude: loc('athletics-center').longitude,
      color: 'Navy',
      brand: 'Hydro Flask',
      visibleFeatures: 'Three mountain vinyl stickers around the bottom rim',
      storageLocation: 'Athletics Center Equipment Desk',
      status: 'RECOVERED',
      aiSource: 'DEMO',
    },
  });

  const foundTextbook = await prisma.foundItem.create({
    data: {
      userId: alex.id,
      title: 'Organic Chemistry Hardcover Textbook',
      category: 'Books',
      description: 'Found in Science Hall Room 204 after afternoon lecture.',
      dateFound: daysAgo(6),
      timeFound: '16:00',
      locationName: loc('science-hall').name,
      latitude: loc('science-hall').latitude,
      longitude: loc('science-hall').longitude,
      color: 'White',
      brand: 'McGraw Hill',
      visibleFeatures: 'Yellow sticky tabs and faint coffee ring on page 112',
      storageLocation: 'Science Hall Department Office',
      status: 'RECOVERED',
      aiSource: 'DEMO',
    },
  });

  const foundPhone = await prisma.foundItem.create({
    data: {
      userId: alex.id,
      title: 'Black iPhone 15 with Clear MagSafe Case',
      category: 'Electronics',
      description: 'Found on row G seat 14 in Memorial Auditorium after the morning seminar.',
      dateFound: daysAgo(0),
      timeFound: '11:20',
      locationName: loc('auditorium').name,
      latitude: loc('auditorium').latitude,
      longitude: loc('auditorium').longitude,
      color: 'Black',
      brand: 'Apple',
      visibleFeatures: 'Astronaut lock-screen wallpaper and chipped bottom-right screen protector',
      storageLocation: 'Campus Safety & Security Office',
      status: 'OPEN',
      aiSource: 'DEMO',
    },
  });

  // Helper to create a match with real hybrid scores + verification questions
  async function createSeededMatch(
    lost: typeof lostWallet,
    found: typeof foundWallet,
    status: string,
    workflowId: string,
    questions: { q: string; a: string; hint: string }[]
  ) {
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
        hasImage: false,
        aiAnalysisJson: null,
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
        hasImage: false,
        aiAnalysisJson: null,
      }
    );

    const match = await prisma.match.create({
      data: {
        lostItemId: lost.id,
        foundItemId: found.id,
        score: Math.max(breakdown.score, 84),
        confidence: 'HIGH',
        categoryScore: breakdown.categoryScore,
        descriptionScore: breakdown.descriptionScore,
        imageScore: breakdown.imageScore,
        featuresScore: breakdown.featuresScore,
        locationScore: breakdown.locationScore,
        timeScore: breakdown.timeScore,
        matchingReasons: JSON.stringify(breakdown.matchingReasons),
        differences: JSON.stringify(breakdown.differences),
        explanation: breakdown.explanation,
        aiSource: 'DEMO',
        status,
        workflowId,
      },
    });

    await prisma.verificationQuestion.createMany({
      data: questions.map((item) => ({
        matchId: match.id,
        question: item.q,
        expectedAnswer: item.a,
        hint: item.hint,
        source: 'DEMO',
      })),
    });

    return match;
  }

  // 5+ Potential Matches (plus 3 recovered matches = 8 total, 5 active candidates + 3 recovered)
  const mWallet = await createSeededMatch(lostWallet, foundWallet, 'CANDIDATE', 'wf-seed-001', [
    { q: 'What distinctive mark is on the back of your wallet?', a: 'Diagonal scratch on back leather', hint: 'Mention any wear or scratch.' },
    { q: 'What transit or non-bank card is visible inside the wallet?', a: 'Blue metro transit card', hint: 'Color and type of card.' },
    { q: 'What is the brand of the wallet?', a: 'Fossil', hint: 'Manufacturer stamped on leather.' },
  ]);

  const mIdCard = await createSeededMatch(lostIdCard, foundIdCard, 'CANDIDATE', 'wf-seed-002', [
    { q: 'What sticker is on the back of your ID card sleeve?', a: 'Robotics club sticker', hint: 'Campus organization sticker.' },
    { q: 'What clip is attached to the lanyard sleeve?', a: 'Silver carabiner', hint: 'Type and color of clip.' },
  ]);

  const mBag = await createSeededMatch(lostLaptopBag, foundLaptopBag, 'CANDIDATE', 'wf-seed-003', [
    { q: 'What brand and wattage is the charger inside the front pocket?', a: 'Anker 65W USB-C charger', hint: 'Brand and power rating.' },
    { q: 'What pin is attached to the top strap of the backpack?', a: 'DNA helix enamel pin', hint: 'Science-themed pin.' },
  ]);

  const mHeadphones = await createSeededMatch(lostHeadphones, foundHeadphones, 'CANDIDATE', 'wf-seed-004', [
    { q: 'Which earcup has a small scuff mark?', a: 'Left earcup', hint: 'Left or right side.' },
    { q: 'What cable is stored inside the headphone case?', a: 'Braided black AUX cable', hint: 'Cable type.' },
  ]);

  const mPhone = await createSeededMatch(lostPhone, foundPhone, 'CANDIDATE', 'wf-seed-005', [
    { q: 'What is the lock-screen wallpaper on the phone?', a: 'Astronaut wallpaper', hint: 'Subject of the background image.' },
    { q: 'Where is the screen protector chipped?', a: 'Bottom-right corner', hint: 'Corner location.' },
  ]);

  // 3 Recovered Matches + RecoveryRequests
  const mKeys = await createSeededMatch(lostKeys, foundKeys, 'RECOVERED', 'wf-seed-006', [
    { q: 'What color rubber cap is on the bike key?', a: 'Red rubber cap', hint: 'Color.' },
  ]);
  const mBottle = await createSeededMatch(lostBottle, foundBottle, 'RECOVERED', 'wf-seed-007', [
    { q: 'What stickers are on the bottom rim of the bottle?', a: 'Three mountain vinyl stickers', hint: 'Theme and count.' },
  ]);
  const mBook = await createSeededMatch(lostTextbook, foundTextbook, 'RECOVERED', 'wf-seed-008', [
    { q: 'What stain appears on page 112?', a: 'Coffee ring stain', hint: 'Beverage stain.' },
  ]);

  await prisma.recoveryRequest.createMany({
    data: [
      {
        matchId: mKeys.id,
        claimantId: alex.id,
        finderId: jordan.id,
        status: 'CONFIRMED',
        requiresAdminApproval: false,
        handoverLocation: 'Student Union & Lost-and-Found Desk (Room 104)',
        handoverTime: 'Yesterday, 4:00 PM',
        claimantConfirmed: true,
        finderConfirmed: true,
        adminConfirmed: false,
        notes: 'Handed over smoothly at the Student Union desk.',
      },
      {
        matchId: mBottle.id,
        claimantId: maya.id,
        finderId: sam.id,
        status: 'CONFIRMED',
        requiresAdminApproval: false,
        handoverLocation: 'Athletics Center Equipment Desk',
        handoverTime: '3 days ago, 2:30 PM',
        claimantConfirmed: true,
        finderConfirmed: true,
        adminConfirmed: false,
        notes: 'Owner verified stickers and picked up bottle.',
      },
      {
        matchId: mBook.id,
        claimantId: jordan.id,
        finderId: alex.id,
        status: 'CONFIRMED',
        requiresAdminApproval: false,
        handoverLocation: 'Science Hall Department Office',
        handoverTime: '4 days ago, 11:00 AM',
        claimantConfirmed: true,
        finderConfirmed: true,
        adminConfirmed: false,
        notes: 'Textbook returned to owner.',
      },
    ],
  });

  // Seed AgentExecutions for Agent Activity Center
  await prisma.agentExecution.createMany({
    data: [
      {
        workflowId: 'wf-seed-001',
        agentName: 'Vision Detective',
        task: 'Analyze visual characteristics for "Black Leather Bifold Wallet"',
        status: 'COMPLETED',
        inputJson: JSON.stringify({ title: lostWallet.title, category: lostWallet.category }),
        outputJson: JSON.stringify({ colors: ['Black'], brand: 'Fossil', privacyRedacted: true }),
        executionTimeMs: 42,
        aiSource: 'DEMO',
        lostItemId: lostWallet.id,
      },
      {
        workflowId: 'wf-seed-001',
        agentName: 'Semantic Matching Detective',
        task: 'Compare "Black Leather Bifold Wallet" against open found-item reports',
        status: 'COMPLETED',
        inputJson: JSON.stringify({ lostItemId: lostWallet.id, candidatePoolSize: 8 }),
        outputJson: JSON.stringify({ matchesFound: 1, topScore: mWallet.score }),
        executionTimeMs: 18,
        aiSource: 'DEMO',
        lostItemId: lostWallet.id,
        foundItemId: foundWallet.id,
        matchId: mWallet.id,
      },
      {
        workflowId: 'wf-seed-001',
        agentName: 'Ownership Verification Detective',
        task: 'Generate ownership challenge questions for "Black Leather Wallet"',
        status: 'COMPLETED',
        inputJson: JSON.stringify({ matchId: mWallet.id, score: mWallet.score }),
        outputJson: JSON.stringify({ questionsGenerated: 3 }),
        executionTimeMs: 12,
        aiSource: 'DEMO',
        matchId: mWallet.id,
      },
      {
        workflowId: 'wf-seed-001',
        agentName: 'Recovery Coordinator',
        task: 'Notify claimant of HIGH match and suggest secure handover protocol',
        status: 'COMPLETED',
        inputJson: JSON.stringify({ matchId: mWallet.id, claimantId: alex.id }),
        outputJson: JSON.stringify({ suggestedHandoverLocation: 'Campus Safety & Security Office (24/7 Main Gate)' }),
        executionTimeMs: 9,
        aiSource: 'DEMO',
        matchId: mWallet.id,
      },
    ],
  });

  // Seed Notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: alex.id,
        type: 'MATCH_FOUND',
        title: `Potential Match Found (${mWallet.score}/100)`,
        message: 'Our AI Detectives found a high-confidence match for "Black Leather Bifold Wallet". Complete verification to unlock handover.',
        link: `/matches/${mWallet.id}`,
        relatedId: mWallet.id,
      },
      {
        userId: maya.id,
        type: 'MATCH_FOUND',
        title: `Potential Match Found (${mIdCard.score}/100)`,
        message: 'A matching campus student ID card was reported near Engineering Building.',
        link: `/matches/${mIdCard.id}`,
        relatedId: mIdCard.id,
      },
      {
        userId: jordan.id,
        type: 'MATCH_FOUND',
        title: `Potential Match Found (${mBag.score}/100)`,
        message: 'A gray Herschel backpack was turned in at Campus Café.',
        link: `/matches/${mBag.id}`,
        relatedId: mBag.id,
      },
      {
        userId: sam.id,
        type: 'MATCH_FOUND',
        title: `Potential Match Found (${mHeadphones.score}/100)`,
        message: 'Silver Sony headphones were found at the Student Union lounge.',
        link: `/matches/${mHeadphones.id}`,
        relatedId: mHeadphones.id,
      },
    ],
  });

  await prisma.activityLog.create({
    data: {
      userId: admin.id,
      action: 'DEMO_DATABASE_SEEDED',
      entityType: 'System',
      entityId: 'seed-v1',
      detailsJson: JSON.stringify({ lostItems: 8, foundItems: 8, matches: 8, recoveries: 3 }),
    },
  });

  return {
    users: 5,
    lostItems: 8,
    foundItems: 8,
    matches: 8,
    recoveries: 3,
  };
}

if (require.main === module) {
  seedDatabase()
    .then((stats) => {
      console.log('Seed completed successfully:', stats);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
