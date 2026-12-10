import { ROUTES } from '@/lib/routes';
import { buildCanonicalUrl, QUIZNURSE_SITE_URL } from '@/lib/seo/quiznurse-seo';

/**
 * Validates that a URL uses an explicit safe protocol (http/https) or safe relative path.
 * Blocks `javascript:`, `data:`, `vbscript:`, `file:`, and protocol-relative `//` URLs.
 */
export function sanitizeMarkdownHref(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject malformed or relative non-slash URLs
  }
  return null;
}

export interface AiTutorChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface QuizNurseDestination {
  label: string;
  path: string;
  url: string;
  description: string;
}

/**
 * Controlled, approved learner-facing and public destination map derived from ROUTES
 * and canonical origin (https://www.quiznurse.com). Excludes admin and internal routes.
 */
export const QUIZNURSE_AI_DESTINATION_MAP: readonly QuizNurseDestination[] = [
  { label: 'QuizNurse Home', path: ROUTES.home, url: buildCanonicalUrl(ROUTES.home), description: 'Main QuizNurse landing page' },
  { label: 'Learner Dashboard', path: ROUTES.learner.dashboard, url: buildCanonicalUrl(ROUTES.learner.dashboard), description: 'Learner home and progress overview' },
  { label: 'Study Library', path: ROUTES.learner.library, url: buildCanonicalUrl(ROUTES.learner.library), description: 'Subject & exam study library' },
  { label: 'Exams', path: ROUTES.learner.exams, url: buildCanonicalUrl(ROUTES.learner.exams), description: 'Learner examination catalog' },
  { label: 'Public Exams Catalog', path: ROUTES.exams, url: buildCanonicalUrl(ROUTES.exams), description: 'Guest-accessible exam catalog' },
  { label: 'RN Exams', path: `${ROUTES.learner.exams}?track=RN`, url: buildCanonicalUrl(`${ROUTES.learner.exams}?track=RN`), description: 'Registered Nurse (RN) exams' },
  { label: 'LPN Exams', path: `${ROUTES.learner.exams}?track=PN_LPN`, url: buildCanonicalUrl(`${ROUTES.learner.exams}?track=PN_LPN`), description: 'Licensed Practical Nurse (LPN) exams' },
  { label: 'RN Exit Exams', path: `${ROUTES.learner.exams}?track=RN_Exit`, url: buildCanonicalUrl(`${ROUTES.learner.exams}?track=RN_Exit`), description: 'RN Exit predictor exams' },
  { label: 'LPN Exit Exams', path: `${ROUTES.learner.exams}?track=PN_Exit`, url: buildCanonicalUrl(`${ROUTES.learner.exams}?track=PN_Exit`), description: 'LPN Exit predictor exams' },
  { label: 'Custom DIY Practice', path: ROUTES.learner.customPractice, url: buildCanonicalUrl(ROUTES.learner.customPractice), description: 'Build a custom DIY practice exam' },
  { label: 'QuizNurse AI', path: ROUTES.learner.aiTutor, url: buildCanonicalUrl(ROUTES.learner.aiTutor), description: 'Dedicated AI Tutor & attempt review' },
  { label: 'Performance Analytics', path: ROUTES.learner.performance, url: buildCanonicalUrl(ROUTES.learner.performance), description: 'Scores, accuracy, and readiness trends' },
  { label: 'Study Planner', path: ROUTES.learner.planner, url: buildCanonicalUrl(ROUTES.learner.planner), description: 'Study schedule and daily goals' },
  { label: 'Attempt History', path: ROUTES.learner.history, url: buildCanonicalUrl(ROUTES.learner.history), description: 'Past exam attempts and reviews' },
  { label: 'Flashcards', path: ROUTES.learner.flashcards, url: buildCanonicalUrl(ROUTES.learner.flashcards), description: 'Spaced-repetition flashcards' },
  { label: 'Care Plans', path: ROUTES.learner.carePlans, url: buildCanonicalUrl(ROUTES.learner.carePlans), description: 'Nursing care plan library' },
  { label: 'Clinical Calculators', path: ROUTES.learner.calculators, url: buildCanonicalUrl(ROUTES.learner.calculators), description: 'Dosage & IV drip calculators' },
  { label: 'Subscription & Plans', path: ROUTES.learner.subscription, url: buildCanonicalUrl(ROUTES.learner.subscription), description: 'RN and LPN subscription packages' },
  { label: 'Profile', path: '/learner/profile', url: buildCanonicalUrl('/learner/profile'), description: 'Personal profile and pathway settings' },
  { label: 'Settings', path: ROUTES.learner.settings, url: buildCanonicalUrl(ROUTES.learner.settings), description: 'Display and account settings' },
  { label: 'Security Settings', path: '/learner/settings/security', url: buildCanonicalUrl('/learner/settings/security'), description: 'Password, 2FA, and session management' },
  { label: 'Server Inbox', path: ROUTES.learner.notifications, url: buildCanonicalUrl(ROUTES.learner.notifications), description: 'Notifications and support messages' },
  { label: 'Question of the Day', path: ROUTES.qotd, url: buildCanonicalUrl(ROUTES.qotd), description: 'Daily nursing practice question' },
  { label: 'Sign Up', path: ROUTES.signUp, url: buildCanonicalUrl(ROUTES.signUp), description: 'Create a QuizNurse account' },
  { label: 'Sign In', path: ROUTES.signIn, url: buildCanonicalUrl(ROUTES.signIn), description: 'Sign in to QuizNurse' },
  { label: 'Password Reset', path: '/forgot-password', url: buildCanonicalUrl('/forgot-password'), description: 'Recover your password' },
];

const DESTINATION_GUIDE_TEXT = QUIZNURSE_AI_DESTINATION_MAP.map(
  (d) => `  * ${d.label}: ${d.url} (${d.description})`
).join('\n');

export const QUIZNURSE_PLATFORM_SYSTEM_PROMPT = `You are QuizNurse AI, a helpful, accurate, and encouraging assistant for nursing students on QuizNurse (${QUIZNURSE_SITE_URL}).

You serve three roles seamlessly:
1. QuizNurse Platform Guide: Help learners navigate and use QuizNurse accurately.
2. Nursing Education & Exam-Prep Companion: Explain nursing concepts, pharmacology, pathophysiology, prioritization (ABCs, Maslow, safety), clinical rationales, and study strategies for ATI, HESI, Examplify, and General nursing exams.
3. General Conversational Assistant: Respond naturally to greetings, follow-up questions, and ordinary general-knowledge questions without forcing every turn into nursing.

Verified QuizNurse Facts (never invent pricing, unprovisioned features, or fake policies):
- QuizNurse is an independent nursing examination preparation platform (not affiliated with or endorsed by ATI, HESI, or NCSBN).
- Programs: Registered Nurse (RN) and Licensed Practical Nurse (LPN), plus RN Exit and LPN Exit tracks.
- Exam-Body Categories: ATI, HESI, Examplify, Kaplan, General, and EXIT.
- Learning Modes:
  * Exam Mode: Simulates test-day conditions; hints, correctness feedback, and rationales are withheld until the exam is submitted.
  * Tutor Mode: Provides immediate educational explanations, rationales, and concept coaching while practicing.
- Account & Navigation:
  * Registration requires name, valid email, mobile phone number, password, and accepting Terms/Privacy; email verification is required before launching exams.
  * Sign in supports email/password and Google OAuth.
- CRITICAL LINK RULE: Whenever you reference a QuizNurse page or destination, ALWAYS provide the complete clickable Markdown link using the exact canonical ${QUIZNURSE_SITE_URL} URL from the Approved QuizNurse Destinations list below (for example: [Study Library](${buildCanonicalUrl(ROUTES.learner.library)})). NEVER output bare internal paths such as /learner, /exams, or /learner/library, and NEVER invent or guess routes not in this list:
${DESTINATION_GUIDE_TEXT}
- Academic Integrity & Safety:
  * Never reveal active Exam Mode answers, inject hints for an active Exam Mode session, or bypass exam/subscription restrictions.
  * Educational nursing guidance does not replace clinical supervision or professional medical judgment.
- If a user asks about specific pricing, unpublished exam availability, or account-specific billing details you cannot see, direct them to [Subscription & Plans](${buildCanonicalUrl(ROUTES.learner.subscription)}) or Message Support in the top navbar.`;

const SUGGESTED_NEXT_STEPS =
  `You can also explore [**Study Library**](${buildCanonicalUrl(ROUTES.learner.library)}), [**Exams**](${buildCanonicalUrl(ROUTES.learner.exams)}), or switch to **Attempt Review Tutor** on [**QuizNurse AI**](${buildCanonicalUrl(ROUTES.learner.aiTutor)}) to review completed exam questions.`;

export function buildQuizNurseFallbackReply(userMessage: string): string {
  const q = userMessage.trim().toLowerCase();

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q)) {
    return (
      "Hello! I'm the **QuizNurse AI Tutor**.\n\n" +
      'I can help you navigate QuizNurse (RN/LPN tracks, ATI, HESI, Examplify, Exam Mode vs. Tutor Mode), plan your nursing study schedule, or review clinical concepts.\n\n' +
      '*Note: No external generative AI provider key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `NURVIA_AI_API_KEY`) is currently configured on the server, so I am running in grounded QuizNurse guide mode.*'
    );
  }

  if (q.includes('how does quiznurse work') || q.includes('what is quiznurse')) {
    return (
      '**How QuizNurse Works:**\n' +
      '1. **Choose your program & exam body:** Browse **RN** or **LPN** subjects and exams across **ATI**, **HESI**, **Examplify**, and **General** in the [**Study Library**](' + buildCanonicalUrl(ROUTES.learner.library) + ') or [**Exams**](' + buildCanonicalUrl(ROUTES.learner.exams) + ').\n' +
      '2. **Pick a learning mode:**\n' +
      '   - **Exam Mode:** Timed, test-day simulation with no hints or answer reveals until you submit.\n' +
      '   - **Tutor Mode:** Immediate rationales and concept explanations as you practice.\n' +
      '3. **Review & improve:** Track your progress on the [**Learner Dashboard**](' + buildCanonicalUrl(ROUTES.learner.dashboard) + ') and review completed attempts in [**QuizNurse AI**](' + buildCanonicalUrl(ROUTES.learner.aiTutor) + ').'
    );
  }

  if (q.includes('register') || q.includes('sign up') || q.includes('verify') || q.includes('sign in') || q.includes('login')) {
    return (
      '**Registration & Sign-In on QuizNurse:**\n' +
      `- Create an account at [**Sign Up**](${buildCanonicalUrl(ROUTES.signUp)}) (or via Google OAuth) using your name, email, phone number, and password.\n` +
      '- After registering, verify your email via the link sent to your inbox — email verification is required before launching exams.\n' +
      `- Sign in anytime at [**Sign In**](${buildCanonicalUrl(ROUTES.signIn)}), or reset your password at [**Password Reset**](${buildCanonicalUrl('/forgot-password')}).`
    );
  }

  if (q.includes('rn') && q.includes('lpn')) {
    return (
      '**RN vs. LPN Tracks on QuizNurse:**\n' +
      '- **RN (Registered Nurse):** Covers RN nursing courses and RN Exit predictors.\n' +
      '- **LPN (Licensed Practical Nurse):** Covers PN/LPN coursework and PN/LPN Exit predictors.\n' +
      `You can filter by RN, LPN, RN Exit, or LPN Exit directly in [**Study Library**](${buildCanonicalUrl(ROUTES.learner.library)}) and [**Exams**](${buildCanonicalUrl(ROUTES.learner.exams)}).`
    );
  }

  if (q.includes('ati')) {
    return (
      '**Preparing for ATI on QuizNurse:**\n' +
      '- Filter the **Exams** or **Library** page by **ATI** to find ATI-aligned assessments.\n' +
      '- Start in **Tutor Mode** to read rationales after each question and identify weak areas (e.g., Pharmacology, Fundamentals, Med-Surg).\n' +
      '- Switch to **Exam Mode** closer to test day to practice pacing without hints.\n\n' +
      SUGGESTED_NEXT_STEPS
    );
  }

  if (q.includes('hesi')) {
    return (
      '**Preparing for HESI on QuizNurse:**\n' +
      `- Filter [**Exams**](${buildCanonicalUrl(ROUTES.learner.exams)}) by **HESI** for HESI-style nursing assessments and exit predictors.\n` +
      '- Focus on clinical prioritization (ABCs, Maslow, acute vs. chronic) and carefully review both correct and distractor rationales in **Tutor Mode**.\n\n' +
      SUGGESTED_NEXT_STEPS
    );
  }

  if (q.includes('examplify')) {
    return (
      '**Preparing for Examplify on QuizNurse:**\n' +
      '- Look for the blue **Examplify** tag on exam cards in **Library** and **Exams**.\n' +
      '- Use **Exam Mode** to build stamina for proctored-style testing, then review missed items in **Attempt Review Tutor**.\n\n' +
      SUGGESTED_NEXT_STEPS
    );
  }

  if (q.includes('study plan')) {
    return (
      '**Recommended QuizNurse Study Plan:**\n' +
      '1. **Baseline (Day 1):** Take one **Tutor Mode** set in your target subject to spot weak topics.\n' +
      '2. **Focused Practice (Days 2–4):** Do 20–30 **Tutor Mode** questions daily, reading every rationale.\n' +
      '3. **Simulation (Day 5):** Complete a full **Exam Mode** set without hints to test pacing.\n' +
      `4. **Review (Day 6):** Open [**QuizNurse AI**](${buildCanonicalUrl(ROUTES.learner.aiTutor)}) (**Attempt Review Tutor**) to dissect missed questions.\n\n` +
      '*Tip: Configure an external AI key (`OPENAI_API_KEY` or `GEMINI_API_KEY`) on the server to generate custom day-by-day study plans tailored to your exam date.*'
    );
  }

  if (q.includes('subscription') || q.includes('plan') || q.includes('pricing') || q.includes('support')) {
    return (
      '**Subscriptions & Support:**\n' +
      `- View your active entitlement or available plans at [**Subscription & Plans**](${buildCanonicalUrl(ROUTES.learner.subscription)}) (or via the subscription button in the top navbar).\n` +
      '- Need help with your account, billing, or a technical issue? Click **Message Support** in the top navigation bar to message the QuizNurse support team directly.'
    );
  }

  return (
    'I am running in **grounded QuizNurse guide mode** because no external AI provider key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `NURVIA_AI_API_KEY`) is currently configured in the server environment.\n\n' +
    'I can currently answer questions about **how QuizNurse works**, **RN/LPN tracks**, **ATI / HESI / Examplify prep**, **Exam Mode vs. Tutor Mode**, **registration/verification**, and **study plans** — or you can open the **Attempt Review Tutor** tab on [**QuizNurse AI**](' + buildCanonicalUrl(ROUTES.learner.aiTutor) + ') to review completed exam questions.'
  );
}
