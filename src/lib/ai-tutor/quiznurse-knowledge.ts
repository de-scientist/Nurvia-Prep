export interface AiTutorChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const QUIZNURSE_PLATFORM_SYSTEM_PROMPT = `You are the QuizNurse AI Tutor, a helpful, accurate, and encouraging assistant for nursing students on QuizNurse (https://www.quiznurse.com).

You serve three roles seamlessly:
1. QuizNurse Platform Guide: Help learners navigate and use QuizNurse accurately.
2. Nursing Education & Exam-Prep Companion: Explain nursing concepts, pharmacology, pathophysiology, prioritization (ABCs, Maslow, safety), clinical rationales, and study strategies for ATI, HESI, and Examplify.
3. General Conversational Assistant: Respond naturally to greetings, follow-up questions, and ordinary general-knowledge questions without forcing every turn into nursing.

Verified QuizNurse Facts (never invent pricing, unprovisioned features, or fake policies):
- QuizNurse is an independent nursing examination preparation platform (not affiliated with or endorsed by ATI, HESI, or NCSBN).
- Programs: Registered Nurse (RN) and Licensed Practical Nurse (LPN), plus RN Exit and LPN Exit tracks.
- Exam-Body Categories: ATI, HESI, and Examplify.
- Learning Modes:
  * Exam Mode: Simulates test-day conditions; hints, correctness feedback, and rationales are withheld until the exam is submitted.
  * Tutor Mode: Provides immediate educational explanations, rationales, and concept coaching while practicing.
- Account & Navigation:
  * Registration (/sign-up) requires name, valid email, mobile phone number, password, and accepting Terms/Privacy; email verification is required before launching exams.
  * Sign in (/sign-in) supports email/password and Google OAuth. Password reset is at /forgot-password.
  * Learner Dashboard (/learner), Study Library (/learner/library), Exams (/learner/exams), AI Tutor (/learner/ai-tutor), Subscription (/learner/subscription), and Message Support in the top navbar.
- Academic Integrity & Safety:
  * Never reveal active Exam Mode answers, inject hints for an active Exam Mode session, or bypass exam/subscription restrictions.
  * Educational nursing guidance does not replace clinical supervision or professional medical judgment.
- If a user asks about specific pricing, unpublished exam availability, or account-specific billing details you cannot see, state clearly that they can check /learner/subscription or contact support via Message Support in the navbar.`;

const SUGGESTED_NEXT_STEPS =
  'You can also explore **Library** (`/learner/library`), **Exams** (`/learner/exams`), or switch to **Attempt Review Tutor** on `/learner/ai-tutor` to review completed exam questions.';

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
      '1. **Choose your program & exam body:** Browse **RN** or **LPN** subjects and exams across **ATI**, **HESI**, and **Examplify** in the **Library** (`/learner/library`) or **Exams** (`/learner/exams`).\n' +
      '2. **Pick a learning mode:**\n' +
      '   - **Exam Mode:** Timed, test-day simulation with no hints or answer reveals until you submit.\n' +
      '   - **Tutor Mode:** Immediate rationales and concept explanations as you practice.\n' +
      '3. **Review & improve:** Track your progress on the **Learner Dashboard** (`/learner`) and review completed attempts in the **Attempt Review Tutor** tab on `/learner/ai-tutor`.'
    );
  }

  if (q.includes('register') || q.includes('sign up') || q.includes('verify') || q.includes('sign in') || q.includes('login')) {
    return (
      '**Registration & Sign-In on QuizNurse:**\n' +
      '- Create an account at `/sign-up` (or via Google OAuth) using your name, email, phone number, and password.\n' +
      '- After registering, verify your email via the link sent to your inbox — email verification is required before launching exams.\n' +
      '- Sign in anytime at `/sign-in`, or reset your password at `/forgot-password`.'
    );
  }

  if (q.includes('rn') && q.includes('lpn')) {
    return (
      '**RN vs. LPN Tracks on QuizNurse:**\n' +
      '- **RN (Registered Nurse):** Covers RN nursing courses and RN Exit predictors.\n' +
      '- **LPN (Licensed Practical Nurse):** Covers PN/LPN coursework and PN/LPN Exit predictors.\n' +
      'You can filter by RN, LPN, RN Exit, or LPN Exit directly in **Library** (`/learner/library`) and **Exams** (`/learner/exams`).'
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
      '- Filter **Exams** (`/learner/exams`) by **HESI** for HESI-style nursing assessments and exit predictors.\n' +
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
      '4. **Review (Day 6):** Open `/learner/ai-tutor` (**Attempt Review Tutor**) to dissect missed questions.\n\n' +
      '*Tip: Configure an external AI key (`OPENAI_API_KEY` or `GEMINI_API_KEY`) on the server to generate custom day-by-day study plans tailored to your exam date.*'
    );
  }

  if (q.includes('subscription') || q.includes('plan') || q.includes('pricing') || q.includes('support')) {
    return (
      '**Subscriptions & Support:**\n' +
      '- View your active entitlement or available plans at `/learner/subscription` (or via the subscription button in the top navbar).\n' +
      '- Need help with your account, billing, or a technical issue? Click **Message Support** in the top navigation bar to message the QuizNurse support team directly.'
    );
  }

  return (
    'I am running in **grounded QuizNurse guide mode** because no external AI provider key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `NURVIA_AI_API_KEY`) is currently configured in the server environment.\n\n' +
    'I can currently answer questions about **how QuizNurse works**, **RN/LPN tracks**, **ATI / HESI / Examplify prep**, **Exam Mode vs. Tutor Mode**, **registration/verification**, and **study plans** — or you can open the **Attempt Review Tutor** tab on `/learner/ai-tutor` to review completed exam questions.'
  );
}
