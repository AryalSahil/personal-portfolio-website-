import type {
  Profile,
  Experience,
  Project,
  Skill,
  CommunityActivity,
  BlogCategory,
  BlogPost,
  WebsiteSettings,
} from './types.ts';

export const GENERATED_ASSETS = {
  avatar: '/src/assets/images/avatar_aryal_sahil_1797760869751.jpg',
  heroWorkspace: '/src/assets/images/hero_workspace_editorial_1797760869025.jpg',
  projectPlatform: '/src/assets/images/project_dev_platform_1797760869625.jpg',
  projectCloud: '/src/assets/images/project_cloud_lab_1797760867576.jpg',
  communityWorkshop: '/src/assets/images/project_community_hub_1797760870686.jpg',
  blogArchitecture: '/src/assets/images/blog_architecture_cover_1797760871857.jpg',
};

export const INITIAL_PROFILE: Profile = {
  id: 'primary',
  fullName: 'Aryal Sahil',
  tagline: 'Aspiring software developer and technology community contributor',
  shortBio:
    'BCA student at Pragjyotish College (Autonomous), Guwahati, Assam, building full-stack web applications and contributing to developer communities as a Microsoft Student Ambassador and Google Product Expert.',
  aboutIntro:
    'I am Aryal Sahil, an undergraduate pursuing a Bachelor of Computer Applications (BCA) at Pragjyotish College (Autonomous) in Guwahati, Assam, India. I focus on building clean, maintainable web applications while deepening my foundation in software engineering, databases, and cloud technologies.\n\nOutside of coursework, I actively contribute to student and product technology communities — helping peers learn, troubleshoot real technical questions, and explore modern developer ecosystems.',
  educationInstitution: 'Pragjyotish College (Autonomous), Guwahati',
  educationDegree: 'Bachelor of Computer Applications (BCA)',
  expectedGraduation: '2029',
  location: 'Guwahati, Assam, India',
  avatarUrl: GENERATED_ASSETS.avatar,
  heroImageUrl: GENERATED_ASSETS.heroWorkspace,
  resumeUrl: '',
  careerObjectives:
    'To grow into a well-rounded software engineer focused on reliable web platforms, thoughtful system architecture, and accessible developer tools — contributing meaningfully to both production engineering teams and open technology communities.',
  technicalInterests: [
    'Full-Stack Web Development',
    'Backend APIs & Security',
    'Cloud Platforms & Databases',
    'Developer Experience',
    'Technical Communities',
    'Web Performance & SEO',
  ],
  currentRoles: [
    'Microsoft Student Ambassador',
    'Google Product Expert',
    'BCA Undergraduate (Class of 2029)',
  ],
  socialLinks: {
    github: '',
    linkedin: '',
    x: '',
    email: 'sahil265064@gmail.com',
    website: '',
  },
};

export const INITIAL_SETTINGS: WebsiteSettings = {
  id: 'site',
  siteTitle: 'Aryal Sahil — Software Developer & Community Contributor',
  siteSubtitle: 'Portfolio & Technical Journal',
  metaDescription:
    'Personal portfolio of Aryal Sahil, BCA student at Pragjyotish College (Autonomous), Guwahati, aspiring software developer, Microsoft Student Ambassador, and Google Product Expert.',
  ogImageUrl: GENERATED_ASSETS.heroWorkspace,
  canonicalUrl: '',
  contactEmail: 'sahil265064@gmail.com',
  showBlog: true,
  showCertifications: true,
  showCommunity: true,
  footerNote: 'Guwahati, Assam, India',
};

export const INITIAL_EXPERIENCES: Omit<Experience, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: 'Microsoft Student Ambassador',
    organization: 'Microsoft',
    roleType: 'ambassador',
    location: 'Guwahati, Assam / Hybrid',
    startDate: 'Current',
    endDate: 'Present',
    isCurrent: true,
    description:
      'Representing the student developer community by learning, building with modern cloud and web technologies, and encouraging peers to explore hands-on software development.',
    highlights: [
      'Advocating student-led technical learning and peer collaboration',
      'Sharing resources on web engineering, developer tooling, and cloud fundamentals',
    ],
    verificationUrl: '',
    isFeatured: true,
    status: 'published',
    sortOrder: 1,
  },
  {
    title: 'Google Product Expert',
    organization: 'Google Product Experts Program',
    roleType: 'community',
    location: 'Online / Global Community',
    startDate: 'Current',
    endDate: 'Present',
    isCurrent: true,
    description:
      'Supporting users and community members by providing accurate guidance, troubleshooting solutions, and constructive product feedback across Google help communities.',
    highlights: [
      'Answering technical and product questions with clear, reproducible steps',
      'Helping maintain helpful, well-structured community knowledge threads',
    ],
    verificationUrl: '',
    isFeatured: true,
    status: 'published',
    sortOrder: 2,
  },
];

export const INITIAL_PROJECTS: Omit<Project, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: 'Aryal Sahil Portfolio & CMS Platform',
    slug: 'aryal-sahil-portfolio-cms',
    summary:
      'A dynamic, database-driven personal portfolio featuring role-based administration, validated media uploads, immutable audit logging, and dynamic SEO.',
    description:
      'Designed and built to grow alongside my software engineering career without requiring redeployment for content updates. The platform pairs a responsive, light/dark-mode React frontend with a security-hardened Express API server and Cloud Firestore backend.\n\nKey engineering components include strict schema validation shared between client and server, role-based access control using verified Google Sign-In tokens, an append-only audit trail for administrative actions, a central notification centre, and automated XML sitemap generation.',
    category: 'Full-Stack Web',
    techStack: ['React', 'TypeScript', 'Tailwind CSS', 'Express', 'Firebase Auth', 'Firestore', 'Zod'],
    coverImageUrl: GENERATED_ASSETS.projectPlatform,
    galleryUrls: [GENERATED_ASSETS.projectCloud],
    githubUrl: '',
    liveUrl: '/',
    isFeatured: true,
    status: 'published',
    sortOrder: 1,
  },
];

export const INITIAL_SKILLS: Omit<Skill, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>[] = [
  { name: 'TypeScript', category: 'languages', proficiency: 'proficient', description: 'Typed application logic and API contracts', status: 'published', sortOrder: 1 },
  { name: 'JavaScript', category: 'languages', proficiency: 'proficient', description: 'Modern ES modules and async programming', status: 'published', sortOrder: 2 },
  { name: 'C', category: 'languages', proficiency: 'core', description: 'Foundational programming and memory concepts', status: 'published', sortOrder: 3 },
  { name: 'HTML & CSS', category: 'frontend', proficiency: 'core', description: 'Semantic markup, responsive layouts, accessibility', status: 'published', sortOrder: 4 },
  { name: 'React', category: 'frontend', proficiency: 'proficient', description: 'Component architecture, hooks, SPA routing', status: 'published', sortOrder: 5 },
  { name: 'Tailwind CSS', category: 'frontend', proficiency: 'proficient', description: 'Design tokens and responsive dual-theme UI', status: 'published', sortOrder: 6 },
  { name: 'Node.js', category: 'backend', proficiency: 'proficient', description: 'Server-side JavaScript runtime', status: 'published', sortOrder: 7 },
  { name: 'Express', category: 'backend', proficiency: 'proficient', description: 'REST endpoints, middleware, validation, security headers', status: 'published', sortOrder: 8 },
  { name: 'Cloud Firestore', category: 'databases', proficiency: 'proficient', description: 'Document modeling and security rules', status: 'published', sortOrder: 9 },
  { name: 'SQL Fundamentals', category: 'databases', proficiency: 'familiar', description: 'Relational modeling, normalization, queries', status: 'published', sortOrder: 10 },
  { name: 'Firebase', category: 'cloud', proficiency: 'proficient', description: 'Authentication, database hosting, security rules', status: 'published', sortOrder: 11 },
  { name: 'Git & GitHub', category: 'tools', proficiency: 'proficient', description: 'Version control, branching, collaborative workflows', status: 'published', sortOrder: 12 },
];

export const INITIAL_COMMUNITY: Omit<CommunityActivity, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: 'Student Technology Community & Peer Learning',
    program: 'Microsoft Student Ambassador Program',
    role: 'Student Ambassador',
    activityDate: 'Ongoing',
    location: 'Guwahati, Assam',
    summary:
      'Encouraging fellow students to explore software development fundamentals, collaborative coding practices, and cloud learning pathways through peer discussion and shared resources.',
    impactNote: 'Edit or expand this entry from the Admin Dashboard as you host sessions or workshops.',
    coverImageUrl: GENERATED_ASSETS.communityWorkshop,
    externalUrl: '',
    isFeatured: true,
    status: 'published',
    sortOrder: 1,
  },
  {
    title: 'Product Support & Knowledge Sharing',
    program: 'Google Product Experts Program',
    role: 'Product Expert',
    activityDate: 'Ongoing',
    location: 'Online Community',
    summary:
      'Helping everyday users resolve issues accurately while documenting clear troubleshooting steps across community help forums.',
    impactNote: 'Add verified badges, milestone dates, or forum profile links anytime via Admin.',
    coverImageUrl: '',
    externalUrl: '',
    isFeatured: true,
    status: 'published',
    sortOrder: 2,
  },
];

export const INITIAL_BLOG_CATEGORIES: Omit<BlogCategory, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>[] = [
  { name: 'Engineering', slug: 'engineering', description: 'Software design, architecture, and practical coding notes' },
  { name: 'Web Development', slug: 'web-development', description: 'Frontend craftsmanship, accessibility, and API design' },
  { name: 'Cloud & Databases', slug: 'cloud-databases', description: 'Authentication, rules, and backend persistence' },
  { name: 'Community', slug: 'community', description: 'Reflections on student programs and open learning' },
];

export const INITIAL_BLOG_POSTS: Omit<BlogPost, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: 'Designing a Maintainable Personal Portfolio Without Hardcoded Content',
    slug: 'designing-maintainable-personal-portfolio',
    excerpt:
      'How separating presentation, shared validation schemas, security rules, and an administration dashboard turns a student portfolio into a lasting platform.',
    content:
      '## Moving Beyond Static Landing Pages\n\nWhen you first start building a personal portfolio, hardcoding your projects and bio directly inside React components feels fast. Over time, however, every small update — adding a new project, publishing a technical note, or correcting a typo — turns into a code commit and a fresh deployment.\n\n## Core Architectural Principles\n\nFor this portfolio, I focused on four foundations that remain useful as a project grows:\n\n1. **Shared Validation Contracts**: Using Zod schemas shared between the frontend forms and server endpoints ensures invalid URLs, oversized inputs, and malformed payloads are caught consistently.\n2. **Database-Level Access Rules**: Frontend route guards only improve user experience; real protection happens in database security rules and verified server tokens.\n3. **Strict PII Separation**: Public portfolio data stays readable for visitors and search engines, while contact submissions and audit logs remain strictly restricted to verified administrators.\n4. **Traceable Changes**: An append-only audit log and notification centre give clear visibility into content updates, uploads, and incoming inquiries.\n\n## Looking Ahead\n\nAs I continue my BCA journey at Pragjyotish College (Autonomous), this platform serves as both a living portfolio and a practical space to document engineering projects, verified credentials, and community work.',
    categoryId: '',
    categoryName: 'Engineering',
    tags: ['architecture', 'react', 'security', 'portfolio'],
    coverImageUrl: GENERATED_ASSETS.blogArchitecture,
    readTimeMinutes: 4,
    seoTitle: 'Designing a Maintainable Personal Portfolio — Aryal Sahil',
    seoDescription:
      'Architectural lessons on separating content management, shared validation, security rules, and SEO in a modern developer portfolio.',
    isFeatured: true,
    status: 'published',
    publishedAt: '2026-12-20',
  },
];
