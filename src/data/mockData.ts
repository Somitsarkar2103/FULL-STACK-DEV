import { Book, BookCopy, CategoryItem, ExtractedBookCandidate, ProcessingRecord, SystemSettings } from '../types/library';
import { createAcademicCoverSvg } from '../utils/coverGenerator';

function makeCopies(prefix: string, total: number, available: number, updatedAt = '2026-12-04 09:30'): BookCopy[] {
  return Array.from({ length: total }, (_, idx) => ({
    id: `${prefix}-c${idx + 1}`,
    accessionNumber: `${prefix}-${String(101 + idx)}`,
    status: idx < available ? 'Available' : 'Issued',
    updatedAt,
    note: idx < available ? 'Ready for issue' : 'Issued to student / faculty',
  }));
}

export const INITIAL_CATEGORIES: CategoryItem[] = [
  {
    id: 'cat-cs',
    name: 'Computer Science',
    code: 'CS',
    description: 'Algorithms, systems architecture, operating systems, databases, and software engineering.',
    color: '#4F46E5',
    createdAt: '2025-08-14',
  },
  {
    id: 'cat-math',
    name: 'Mathematics',
    code: 'MATH',
    description: 'Linear algebra, calculus, probability theory, discrete mathematics, and numerical methods.',
    color: '#1D4ED8',
    createdAt: '2025-08-14',
  },
  {
    id: 'cat-phy',
    name: 'Physics',
    code: 'PHY',
    description: 'Quantum mechanics, electromagnetism, thermodynamics, optics, and solid-state physics.',
    color: '#0F766E',
    createdAt: '2025-08-16',
  },
  {
    id: 'cat-chem',
    name: 'Chemistry',
    code: 'CHEM',
    description: 'Organic chemistry, physical chemistry, analytical methods, and chemical thermodynamics.',
    color: '#0369A1',
    createdAt: '2025-08-18',
  },
  {
    id: 'cat-ece',
    name: 'Electronics',
    code: 'ECE',
    description: 'VLSI design, digital signal processing, embedded microcontrollers, and communication systems.',
    color: '#4338CA',
    createdAt: '2025-08-20',
  },
  {
    id: 'cat-mech',
    name: 'Mechanical Engineering',
    code: 'MECH',
    description: 'Fluid mechanics, machine design, heat transfer, robotics kinematics, and manufacturing.',
    color: '#334155',
    createdAt: '2025-08-22',
  },
  {
    id: 'cat-civil',
    name: 'Civil Engineering',
    code: 'CIVIL',
    description: 'Structural analysis, geotechnical engineering, transportation systems, and concrete technology.',
    color: '#1E40AF',
    createdAt: '2025-08-24',
  },
  {
    id: 'cat-ai',
    name: 'Data Science & AI',
    code: 'DSAI',
    description: 'Machine learning, deep neural networks, natural language processing, and statistical learning.',
    color: '#6366F1',
    createdAt: '2025-09-02',
  },
];

export const INITIAL_BOOKS: Book[] = [
  {
    id: 'bk-1',
    title: 'Introduction to Algorithms',
    author: 'Thomas H. Cormen, Charles E. Leiserson',
    publisher: 'MIT Press',
    isbn: '978-0262046305',
    category: 'Computer Science',
    subject: 'Algorithms & Complexity',
    coverUrl: createAcademicCoverSvg({
      title: 'Introduction to Algorithms',
      author: 'Thomas H. Cormen',
      publisher: 'MIT Press',
      category: 'Computer Science',
      primaryColor: '#1E3A8A',
      accentColor: '#6366F1',
      edition: '4th Edition',
    }),
    copies: makeCopies('ACC-CS', 6, 4, '2026-12-04 10:15'),
    addedAt: '2026-12-04',
    lastScannedAt: '2026-12-04 10:12',
    confidenceScore: 98.4,
    isRecentScan: true,
  },
  {
    id: 'bk-2',
    title: 'Linear Algebra and Its Applications',
    author: 'Gilbert Strang',
    publisher: 'Cengage Learning',
    isbn: '978-0030105678',
    category: 'Mathematics',
    subject: 'Linear Algebra',
    coverUrl: createAcademicCoverSvg({
      title: 'Linear Algebra and Its Applications',
      author: 'Gilbert Strang',
      publisher: 'Cengage Learning',
      category: 'Mathematics',
      primaryColor: '#172554',
      accentColor: '#3B82F6',
      edition: '5th Edition',
    }),
    copies: makeCopies('ACC-MA', 5, 3, '2026-12-03 16:40'),
    addedAt: '2026-12-03',
    lastScannedAt: '2026-12-03 16:35',
    confidenceScore: 96.8,
    isRecentScan: true,
  },
  {
    id: 'bk-3',
    title: 'Introduction to Electrodynamics',
    author: 'David J. Griffiths',
    publisher: 'Cambridge University Press',
    isbn: '978-1108420419',
    category: 'Physics',
    subject: 'Electromagnetism',
    coverUrl: createAcademicCoverSvg({
      title: 'Introduction to Electrodynamics',
      author: 'David J. Griffiths',
      publisher: 'Cambridge Univ. Press',
      category: 'Physics',
      primaryColor: '#134E4A',
      accentColor: '#14B8A6',
      edition: '4th Edition',
    }),
    copies: makeCopies('ACC-PH', 4, 2, '2026-12-03 11:20'),
    addedAt: '2026-12-02',
    lastScannedAt: '2026-12-03 11:18',
    confidenceScore: 95.2,
    isRecentScan: true,
  },
  {
    id: 'bk-4',
    title: 'Pattern Recognition and Machine Learning',
    author: 'Christopher M. Bishop',
    publisher: 'Springer',
    isbn: '978-0387310732',
    category: 'Data Science & AI',
    subject: 'Statistical Machine Learning',
    coverUrl: createAcademicCoverSvg({
      title: 'Pattern Recognition and Machine Learning',
      author: 'Christopher M. Bishop',
      publisher: 'Springer Academic',
      category: 'Data Science & AI',
      primaryColor: '#312E81',
      accentColor: '#818CF8',
      edition: '2nd Printing',
    }),
    copies: makeCopies('ACC-AI', 4, 0, '2026-12-04 09:05'),
    addedAt: '2026-12-01',
    lastScannedAt: '2026-12-04 09:02',
    confidenceScore: 97.6,
    isRecentScan: true,
  },
  {
    id: 'bk-5',
    title: 'Microelectronic Circuits',
    author: 'Adel S. Sedra, Kenneth C. Smith',
    publisher: 'Oxford University Press',
    isbn: '978-0190853464',
    category: 'Electronics',
    subject: 'Analog & Digital Circuits',
    coverUrl: createAcademicCoverSvg({
      title: 'Microelectronic Circuits',
      author: 'Sedra & Smith',
      publisher: 'Oxford Univ. Press',
      category: 'Electronics',
      primaryColor: '#1E1B4B',
      accentColor: '#6366F1',
      edition: '8th Edition',
    }),
    copies: makeCopies('ACC-EC', 5, 4, '2026-11-30 14:12'),
    addedAt: '2026-11-30',
    lastScannedAt: '2026-11-30 14:10',
    confidenceScore: 94.9,
  },
  {
    id: 'bk-6',
    title: 'Organic Chemistry: Structure and Function',
    author: 'K. Peter C. Vollhardt, Neil E. Schore',
    publisher: 'W. H. Freeman',
    isbn: '978-1319079451',
    category: 'Chemistry',
    subject: 'Organic Synthesis',
    coverUrl: createAcademicCoverSvg({
      title: 'Organic Chemistry: Structure and Function',
      author: 'Vollhardt & Schore',
      publisher: 'W. H. Freeman',
      category: 'Chemistry',
      primaryColor: '#0C4A6E',
      accentColor: '#38BDF8',
      edition: '8th Edition',
    }),
    copies: makeCopies('ACC-CH', 4, 3, '2026-11-28 10:45'),
    addedAt: '2026-11-28',
    confidenceScore: 93.7,
  },
  {
    id: 'bk-7',
    title: 'Shigley’s Mechanical Engineering Design',
    author: 'Richard G. Budynas, J. Keith Nisbett',
    publisher: 'McGraw-Hill Education',
    isbn: '978-0073398204',
    category: 'Mechanical Engineering',
    subject: 'Machine Element Design',
    coverUrl: createAcademicCoverSvg({
      title: 'Shigley Mechanical Engineering Design',
      author: 'Budynas & Nisbett',
      publisher: 'McGraw-Hill',
      category: 'Mechanical Eng.',
      primaryColor: '#1E293B',
      accentColor: '#64748B',
      edition: '11th Edition',
    }),
    copies: makeCopies('ACC-ME', 6, 5, '2026-11-27 15:00'),
    addedAt: '2026-11-27',
    confidenceScore: 95.8,
  },
  {
    id: 'bk-8',
    title: 'Structural Analysis',
    author: 'Russell C. Hibbeler',
    publisher: 'Pearson Higher Ed',
    isbn: '978-0134610672',
    category: 'Civil Engineering',
    subject: 'Structural Mechanics',
    coverUrl: createAcademicCoverSvg({
      title: 'Structural Analysis',
      author: 'R. C. Hibbeler',
      publisher: 'Pearson Education',
      category: 'Civil Engineering',
      primaryColor: '#172554',
      accentColor: '#60A5FA',
      edition: '10th Edition',
    }),
    copies: makeCopies('ACC-CE', 4, 2, '2026-11-25 12:15'),
    addedAt: '2026-11-25',
    confidenceScore: 96.1,
  },
  {
    id: 'bk-9',
    title: 'Operating System Concepts',
    author: 'Abraham Silberschatz, Peter B. Galvin',
    publisher: 'Wiley',
    isbn: '978-1119800361',
    category: 'Computer Science',
    subject: 'Operating Systems',
    coverUrl: createAcademicCoverSvg({
      title: 'Operating System Concepts',
      author: 'Silberschatz & Galvin',
      publisher: 'John Wiley & Sons',
      category: 'Computer Science',
      primaryColor: '#0F172A',
      accentColor: '#4F46E5',
      edition: '10th Edition',
    }),
    copies: makeCopies('ACC-CS2', 5, 1, '2026-11-22 09:50'),
    addedAt: '2026-11-22',
    confidenceScore: 97.2,
  },
  {
    id: 'bk-10',
    title: 'Deep Learning',
    author: 'Ian Goodfellow, Yoshua Bengio, Aaron Courville',
    publisher: 'MIT Press',
    isbn: '978-0262035613',
    category: 'Data Science & AI',
    subject: 'Neural Networks & Optimization',
    coverUrl: createAcademicCoverSvg({
      title: 'Deep Learning',
      author: 'Goodfellow, Bengio',
      publisher: 'MIT Press',
      category: 'Data Science & AI',
      primaryColor: '#1E1B4B',
      accentColor: '#818CF8',
      edition: 'Adaptive Comp.',
    }),
    copies: makeCopies('ACC-AI2', 3, 2, '2026-11-20 17:10'),
    addedAt: '2026-11-20',
    confidenceScore: 98.1,
  },
  {
    id: 'bk-11',
    title: 'Digital Signal Processing',
    author: 'John G. Proakis, Dimitris G. Manolakis',
    publisher: 'Pearson',
    isbn: '978-0131873742',
    category: 'Electronics',
    subject: 'Signal & Systems Processing',
    coverUrl: createAcademicCoverSvg({
      title: 'Digital Signal Processing',
      author: 'Proakis & Manolakis',
      publisher: 'Pearson Academic',
      category: 'Electronics',
      primaryColor: '#1E3A8A',
      accentColor: '#6366F1',
      edition: '4th Edition',
    }),
    copies: makeCopies('ACC-EC2', 3, 3, '2026-11-18 11:05'),
    addedAt: '2026-11-18',
    confidenceScore: 94.4,
  },
  {
    id: 'bk-12',
    title: 'Discrete Mathematics and Its Applications',
    author: 'Kenneth H. Rosen',
    publisher: 'McGraw-Hill Education',
    isbn: '978-1259676512',
    category: 'Mathematics',
    subject: 'Discrete Structures',
    coverUrl: createAcademicCoverSvg({
      title: 'Discrete Mathematics and Its Applications',
      author: 'Kenneth H. Rosen',
      publisher: 'McGraw-Hill',
      category: 'Mathematics',
      primaryColor: '#0F1B3D',
      accentColor: '#4F46E5',
      edition: '8th Edition',
    }),
    copies: makeCopies('ACC-MA2', 4, 4, '2026-11-15 13:30'),
    addedAt: '2026-11-15',
    confidenceScore: 96.5,
  },
];

export const INITIAL_PROCESSING_HISTORY: ProcessingRecord[] = [
  {
    id: 'proc-101',
    timestamp: '2026-12-04 10:12',
    coverUrl: INITIAL_BOOKS[0].coverUrl,
    detectedTitle: 'Introduction to Algorithms',
    isbn: '978-0262046305',
    predictedCategory: 'Computer Science',
    confidenceScore: 98.4,
    status: 'Verified',
    operatorName: 'Dr. Elena Vance',
    durationMs: 1420,
    ocrSummary: '4th Ed. | Cormen, Leiserson, Rivest, Stein | The MIT Press | ISBN 978-0262046305',
  },
  {
    id: 'proc-102',
    timestamp: '2026-12-04 09:02',
    coverUrl: INITIAL_BOOKS[3].coverUrl,
    detectedTitle: 'Pattern Recognition and Machine Learning',
    isbn: '978-0387310732',
    predictedCategory: 'Data Science & AI',
    confidenceScore: 97.6,
    status: 'Verified',
    operatorName: 'Dr. Elena Vance',
    durationMs: 1580,
    ocrSummary: 'Information Science and Statistics | Christopher M. Bishop | Springer',
  },
  {
    id: 'proc-103',
    timestamp: '2026-12-03 16:35',
    coverUrl: INITIAL_BOOKS[1].coverUrl,
    detectedTitle: 'Linear Algebra and Its Applications',
    isbn: '978-0030105678',
    predictedCategory: 'Mathematics',
    confidenceScore: 96.8,
    status: 'Corrected & Saved',
    operatorName: 'Marcus Chen',
    durationMs: 1690,
    ocrSummary: 'Gilbert Strang | Fifth Edition | Cengage Learning | Corrected publisher imprint',
  },
  {
    id: 'proc-104',
    timestamp: '2026-12-03 11:18',
    coverUrl: INITIAL_BOOKS[2].coverUrl,
    detectedTitle: 'Introduction to Electrodynamics',
    isbn: '978-1108420419',
    predictedCategory: 'Physics',
    confidenceScore: 95.2,
    status: 'Verified',
    operatorName: 'Dr. Elena Vance',
    durationMs: 1490,
    ocrSummary: 'David J. Griffiths | 4th Edition | Cambridge University Press',
  },
];

export interface SampleScanPreset {
  id: string;
  label: string;
  imageName: string;
  candidate: Omit<ExtractedBookCandidate, 'processingTimeMs'>;
}

export const SAMPLE_SCAN_PRESETS: SampleScanPreset[] = [
  {
    id: 'preset-compilers',
    label: 'Compilers: Principles, Techniques & Tools',
    imageName: 'dragon-book-cover-capture.png',
    candidate: {
      imageUrl: createAcademicCoverSvg({
        title: 'Compilers: Principles, Techniques & Tools',
        author: 'Alfred V. Aho, Monica S. Lam',
        publisher: 'Pearson Addison-Wesley',
        category: 'Computer Science',
        primaryColor: '#1E3A8A',
        accentColor: '#6366F1',
        edition: '2nd Edition',
      }),
      imageName: 'dragon-book-cover-capture.png',
      title: 'Compilers: Principles, Techniques, and Tools',
      author: 'Alfred V. Aho, Monica S. Lam, Ravi Sethi, Jeffrey D. Ullman',
      publisher: 'Pearson Addison-Wesley',
      isbn: '978-0321486813',
      predictedSubject: 'Compiler Design & Formal Languages',
      predictedCategory: 'Computer Science',
      confidenceScore: 97.3,
      fieldConfidence: {
        title: 98.6,
        author: 96.4,
        publisher: 97.0,
        isbn: 99.1,
        classification: 95.5,
      },
      rawOcrLines: [
        'COMPILERS',
        'Principles, Techniques, & Tools',
        'SECOND EDITION',
        'Alfred V. Aho • Monica S. Lam • Ravi Sethi • Jeffrey D. Ullman',
        'PEARSON ADDISON-WESLEY',
        'ISBN-13: 978-0-321-48681-3',
      ],
    },
  },
  {
    id: 'preset-quantum',
    label: 'Principles of Quantum Mechanics',
    imageName: 'shankar-quantum-scan.png',
    candidate: {
      imageUrl: createAcademicCoverSvg({
        title: 'Principles of Quantum Mechanics',
        author: 'R. Shankar',
        publisher: 'Springer Nature',
        category: 'Physics',
        primaryColor: '#0F766E',
        accentColor: '#2DD4BF',
        edition: '2nd Edition',
      }),
      imageName: 'shankar-quantum-scan.png',
      title: 'Principles of Quantum Mechanics',
      author: 'Ramamurti Shankar',
      publisher: 'Springer',
      isbn: '978-0306447907',
      predictedSubject: 'Quantum Theory & Wave Mechanics',
      predictedCategory: 'Physics',
      confidenceScore: 95.8,
      fieldConfidence: {
        title: 97.9,
        author: 94.2,
        publisher: 95.5,
        isbn: 98.4,
        classification: 93.0,
      },
      rawOcrLines: [
        'PRINCIPLES OF QUANTUM MECHANICS',
        'Second Edition',
        'R. Shankar (Yale University)',
        'Springer Science+Business Media',
        'ISBN 978-0-306-44790-7',
      ],
    },
  },
  {
    id: 'preset-fluid',
    label: 'Fluid Mechanics Fundamentals',
    imageName: 'fluid-mechanics-cover.png',
    candidate: {
      imageUrl: createAcademicCoverSvg({
        title: 'Fluid Mechanics: Fundamentals and Applications',
        author: 'Yunus A. Cengel',
        publisher: 'McGraw-Hill Education',
        category: 'Mechanical Engineering',
        primaryColor: '#1E293B',
        accentColor: '#60A5FA',
        edition: '4th Edition',
      }),
      imageName: 'fluid-mechanics-cover.png',
      title: 'Fluid Mechanics: Fundamentals and Applications',
      author: 'Yunus A. Cengel, John M. Cimbala',
      publisher: 'McGraw-Hill Education',
      isbn: '978-1259696534',
      predictedSubject: 'Fluid Dynamics & Thermodynamics',
      predictedCategory: 'Mechanical Engineering',
      confidenceScore: 94.6,
      fieldConfidence: {
        title: 96.1,
        author: 93.8,
        publisher: 95.0,
        isbn: 97.9,
        classification: 90.2,
      },
      rawOcrLines: [
        'FLUID MECHANICS',
        'Fundamentals and Applications • Fourth Edition',
        'Yunus A. Cengel | John M. Cimbala',
        'McGraw-Hill Education',
        'ISBN 978-1-259-69653-4',
      ],
    },
  },
  {
    id: 'preset-vlsi',
    label: 'CMOS VLSI Design: A Circuits Perspective',
    imageName: 'cmos-vlsi-scan.png',
    candidate: {
      imageUrl: createAcademicCoverSvg({
        title: 'CMOS VLSI Design: A Circuits and Systems Perspective',
        author: 'Neil H. E. Weste',
        publisher: 'Pearson Education',
        category: 'Electronics',
        primaryColor: '#1E1B4B',
        accentColor: '#818CF8',
        edition: '4th Edition',
      }),
      imageName: 'cmos-vlsi-scan.png',
      title: 'CMOS VLSI Design: A Circuits and Systems Perspective',
      author: 'Neil H. E. Weste, David Money Harris',
      publisher: 'Pearson Education',
      isbn: '978-0321547743',
      predictedSubject: 'VLSI & Semiconductor Architecture',
      predictedCategory: 'Electronics',
      confidenceScore: 96.2,
      fieldConfidence: {
        title: 97.0,
        author: 95.8,
        publisher: 96.2,
        isbn: 98.7,
        classification: 93.4,
      },
      rawOcrLines: [
        'CMOS VLSI DESIGN',
        'A Circuits and Systems Perspective',
        '4th Edition | Neil H. E. Weste & David Money Harris',
        'Pearson Education International',
        'ISBN-13: 978-0-321-54774-3',
      ],
    },
  },
];

export const DEFAULT_SETTINGS: SystemSettings = {
  operatorName: 'Dr. Elena Vance',
  operatorEmail: 'e.vance@university.edu',
  institutionName: 'Metropolitan Institute of Technology — Central Library',
  ocrEngine: 'SmartLib Vision v4.2 (Academic)',
  autoVerifyThreshold: 92,
  enableIsbnLookup: true,
  enableAutoClassification: true,
  defaultCopyCount: 3,
};

export function buildExtractedCandidateFromUploadedImage(
  imageUrl: string,
  fileName: string,
  categories: CategoryItem[]
): ExtractedBookCandidate {
  const cleanName = fileName
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  const lower = cleanName.toLowerCase();
  let predictedCategory = categories[0]?.name || 'Computer Science';
  let predictedSubject = 'General Academic Reference';

  if (lower.includes('math') || lower.includes('algebra') || lower.includes('calculus')) {
    predictedCategory = 'Mathematics';
    predictedSubject = 'Applied & Pure Mathematics';
  } else if (lower.includes('phys') || lower.includes('quantum') || lower.includes('optic')) {
    predictedCategory = 'Physics';
    predictedSubject = 'Theoretical & Applied Physics';
  } else if (lower.includes('chem') || lower.includes('organic')) {
    predictedCategory = 'Chemistry';
    predictedSubject = 'Chemical Sciences';
  } else if (lower.includes('circuit') || lower.includes('vlsi') || lower.includes('signal') || lower.includes('elec')) {
    predictedCategory = 'Electronics';
    predictedSubject = 'Electronic Systems & Circuits';
  } else if (lower.includes('mech') || lower.includes('thermo') || lower.includes('fluid')) {
    predictedCategory = 'Mechanical Engineering';
    predictedSubject = 'Thermal & Mechanical Systems';
  } else if (lower.includes('civil') || lower.includes('struct') || lower.includes('concrete')) {
    predictedCategory = 'Civil Engineering';
    predictedSubject = 'Structural & Civil Systems';
  } else if (lower.includes('ai') || lower.includes('ml') || lower.includes('neural') || lower.includes('data')) {
    predictedCategory = 'Data Science & AI';
    predictedSubject = 'Machine Learning & Data Analytics';
  } else if (lower.includes('algo') || lower.includes('code') || lower.includes('system') || lower.includes('comp')) {
    predictedCategory = 'Computer Science';
    predictedSubject = 'Computing & Software Systems';
  }

  const formattedTitle =
    cleanName.length > 3
      ? cleanName.replace(/\b\w/g, (c) => c.toUpperCase())
      : 'University Academic Textbook (Scanned Capture)';

  return {
    imageUrl,
    imageName: fileName,
    title: formattedTitle,
    author: 'Detected Author (Verify Cover Text)',
    publisher: 'Academic University Press',
    isbn: '978-0134685991',
    predictedSubject,
    predictedCategory,
    confidenceScore: 89.4,
    fieldConfidence: {
      title: 91.2,
      author: 84.5,
      publisher: 88.0,
      isbn: 94.1,
      classification: 89.2,
    },
    rawOcrLines: [
      formattedTitle.toUpperCase(),
      'UNIVERSITY TEXTBOOK SERIES',
      'Extracted via SmartLib Vision OCR',
      'ISBN-13: 978-0-13-468599-1',
    ],
    processingTimeMs: 1640,
  };
}
