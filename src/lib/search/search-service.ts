import type { GlobalSearchResultItemDto, GlobalSearchResponseDto } from '@/lib/api-types';
import { initialStudySets } from '@/lib/study-sets-data';
import { loadCarePlansCatalogue } from '@/lib/content/care-plans-service';
import { getPublishedLectureCatalogue } from '@/lib/lectures/nurvia-lectures-data';
import { loadStudyGuidesCatalogue } from '@/lib/content/study-guides-service';
import { communityStore } from '@/lib/community/community-store';
import { groupsStore } from '@/lib/groups/groups-store';
import { mentorsStore } from '@/lib/mentors/mentors-store';
import { matchesNormalizedQuery, normalizeSearchText } from '@/lib/search/search-normalization';
import { getPublicQuestions } from '@/lib/content/public-questions-repository';
import { STUDY_GUIDE_CATALOGUE } from '@/lib/content/study-guides-repository';

const PUBLIC_PATHWAY_DESTINATIONS = [
  {
    id: 'pathway-qbank',
    title: 'Nursing Q-Bank (RN, LPN & Exit Exams)',
    excerpt: 'Central nursing question bank hub with RN, LPN, and exit exam practice resources.',
    category: 'Pathway · Q-Bank',
    url: '/nursing-qbank',
    badge: 'Pillar Hub',
    tags: ['Q-Bank', 'RN', 'LPN', 'Exit Exams', 'NCK', 'NCLEX'],
  },
  {
    id: 'pathway-rn',
    title: 'RN Nursing Practice Exams & Clinical Judgment',
    excerpt: 'Registered Nurse (RN) exam preparation, CJMM framework, and study resources.',
    category: 'Pathway · RN',
    url: '/nursing-exams/rn',
    badge: 'RN Pathway',
    tags: ['RN', 'Registered Nurse', 'CJMM', 'Med-Surg', 'Pharmacology'],
  },
  {
    id: 'pathway-lpn',
    title: 'LPN Nursing Practice Exams & Scope Hub',
    excerpt: 'Practical & Vocational Nurse (LPN/LVN) exam preparation and scope-of-practice guides.',
    category: 'Pathway · LPN',
    url: '/nursing-exams/lpn',
    badge: 'LPN Pathway',
    tags: ['LPN', 'LVN', 'PN', 'Practical Nurse', 'Fundamentals'],
  },
  {
    id: 'pathway-rn-exit',
    title: 'RN Exit Exams (ATI & HESI Predictor Prep)',
    excerpt: 'Comprehensive RN exit examination preparation across ATI and HESI styles.',
    category: 'Pathway · RN Exit',
    url: '/nursing-exams/rn-exit',
    badge: 'RN Exit',
    tags: ['RN Exit', 'ATI Predictor', 'HESI Exit'],
  },
  {
    id: 'pathway-lpn-exit',
    title: 'LPN Exit Exams (ATI & HESI PN Exit Prep)',
    excerpt: 'Comprehensive LPN/PN exit examination preparation across ATI and HESI styles.',
    category: 'Pathway · LPN Exit',
    url: '/nursing-exams/lpn-exit',
    badge: 'LPN Exit',
    tags: ['LPN Exit', 'PN Exit', 'ATI PN', 'HESI PN'],
  },
];

export async function searchGlobalContent(
  query: string,
  typeFilter?: string
): Promise<GlobalSearchResponseDto> {
  const q = normalizeSearchText(query);
  if (!q) {
    return {
      query: '',
      totalCount: 0,
      items: [],
      facets: [],
    };
  }

  const results: GlobalSearchResultItemDto[] = [];
  const seenResultIds = new Set<string>();

  // 1a. Search Live Authorized RN & LPN Exam Catalog when available
  try {
    const { getAuthorizedStudyLibraryIndex } = await import('@/lib/lexmacasto/study-library-index');
    const index = await getAuthorizedStudyLibraryIndex();
    for (const ex of index.allAuthorizedExams) {
      const id = String(ex.guidId ?? ex.id ?? '').trim();
      const title = String(ex.title ?? ex.name ?? '').trim();
      const code = String(ex.code ?? ex.examCode ?? '').trim();
      const desc = String(ex.description ?? '').trim();
      const subjectName = String(ex.subjectName ?? ex.subject ?? '').trim();
      const courseName = String(ex.courseName ?? ex.course ?? '').trim();
      const programName = String(ex.programName ?? ex.program ?? '').trim();
      if (!id && !title) continue;

      if (matchesNormalizedQuery([title, code, id, desc, subjectName, courseName, programName], q)) {
        const resultId = `set-${id || title}`;
        if (seenResultIds.has(resultId)) continue;
        seenResultIds.add(resultId);
        results.push({
          id: resultId,
          type: 'study_set',
          title: code && !title.toLowerCase().includes(code.toLowerCase()) ? `${code} · ${title}` : (title || code),
          excerpt: desc || `${programName || 'Nursing'} · ${subjectName || 'Practice Exam'}`,
          category: [programName, subjectName].filter(Boolean).join(' · ') || 'Practice Exam',
          url: id ? `/exam-session?examId=${encodeURIComponent(id)}` : `/exams?q=${encodeURIComponent(code || title)}`,
          badge: code || 'Exam',
          tags: [programName, courseName, subjectName].filter(Boolean),
        });
      }
    }
  } catch {
    // Graceful fallback to static study sets if live catalog is unavailable
  }

  // 1b. Search Study Sets & Exam Banks (RN & LPN/PN only; exclude NCLEX/PrepFord)
  for (const set of initialStudySets) {
    if (set.examTrack === 'NCLEX' || /nclex/i.test(set.category) || /nclex/i.test(set.title)) {
      continue;
    }
    if (
      matchesNormalizedQuery([set.id, set.title, set.description, set.category, set.pathway, set.subject], q)
    ) {
      const resultId = `set-${set.id}`;
      if (seenResultIds.has(resultId)) continue;
      seenResultIds.add(resultId);
      results.push({
        id: resultId,
        type: 'study_set',
        title: set.title,
        excerpt: set.description,
        category: `${set.pathway} · ${set.category}`,
        url: `/exam-session?examId=${encodeURIComponent(set.id)}`,
        badge: set.badge,
        tags: [set.pathway, set.category, 'Practice Set'],
      });
    }
  }

  // 1c. Search Approved Public Questions
  for (const pq of getPublicQuestions()) {
    if (
      matchesNormalizedQuery(
        [pq.h1Question, pq.stem, pq.subject, pq.examFocus, pq.directAnswer, ...pq.relatedConcepts],
        q
      )
    ) {
      const resultId = `pq-${pq.id}`;
      if (!seenResultIds.has(resultId)) {
        seenResultIds.add(resultId);
        results.push({
          id: resultId,
          type: 'public_question',
          title: pq.h1Question,
          excerpt: pq.directAnswer,
          category: `Practice Question · ${pq.subject}`,
          url: `/questions/${pq.slug}`,
          badge: pq.pathway === 'Both' ? 'RN & LPN' : pq.pathway,
          tags: pq.relatedConcepts.slice(0, 3),
        });
      }
    }
  }

  // 1d. Search Public Subject & Topic Hubs
  for (const subject of STUDY_GUIDE_CATALOGUE) {
    if (matchesNormalizedQuery([subject.title, subject.description, subject.slug], q)) {
      const resultId = `subj-${subject.slug}`;
      if (!seenResultIds.has(resultId)) {
        seenResultIds.add(resultId);
        results.push({
          id: resultId,
          type: 'subject',
          title: subject.title,
          excerpt: subject.description,
          category: 'Subject Hub',
          url: `/study-guides/${subject.slug}`,
          badge: `${subject.topics.length} Topics`,
          tags: [subject.title, 'Study Hub'],
        });
      }
    }
    for (const topic of subject.topics) {
      if (
        matchesNormalizedQuery(
          [topic.title, topic.summary, topic.subjectTitle, ...topic.keyConcepts],
          q
        )
      ) {
        const resultId = `topic-${topic.id}`;
        if (!seenResultIds.has(resultId)) {
          seenResultIds.add(resultId);
          results.push({
            id: resultId,
            type: 'topic',
            title: topic.title,
            excerpt: topic.summary,
            category: `Topic Hub · ${subject.title}`,
            url: `/study-guides/${subject.slug}/${topic.slug}`,
            badge: `${topic.nclexYield} Yield`,
            tags: topic.keyConcepts.slice(0, 2),
          });
        }
      }
    }
  }

  // 1e. Search Nursing Exam Pathways
  for (const pw of PUBLIC_PATHWAY_DESTINATIONS) {
    if (matchesNormalizedQuery([pw.title, pw.excerpt, pw.category, ...pw.tags], q)) {
      if (!seenResultIds.has(pw.id)) {
        seenResultIds.add(pw.id);
        results.push({
          id: pw.id,
          type: 'pathway',
          title: pw.title,
          excerpt: pw.excerpt,
          category: pw.category,
          url: pw.url,
          badge: pw.badge,
          tags: pw.tags.slice(0, 3),
        });
      }
    }
  }

  // 2. Search Care Plans
  const { plans } = await loadCarePlansCatalogue();
  for (const plan of plans) {
    if (
      plan.title.toLowerCase().includes(q) ||
      plan.shortSummary.toLowerCase().includes(q) ||
      plan.bodySystem.toLowerCase().includes(q) ||
      plan.searchKeywords.some((k) => k.toLowerCase().includes(q))
    ) {
      results.push({
        id: `cp-${plan.id}`,
        type: 'care_plan',
        title: plan.title,
        excerpt: plan.shortSummary,
        category: `Care Plan · ${plan.bodySystem}`,
        url: `/care-plans/${plan.slug}`,
        badge: 'Clinical Care Plan',
        tags: [plan.bodySystem, ...plan.relatedConditions.slice(0, 2)],
      });
    }
  }

  // 3. Search Mark K. Lectures
  const lectures = getPublishedLectureCatalogue(true);
  for (const lec of lectures) {
    if (
      lec.title.toLowerCase().includes(q) ||
      lec.summary.toLowerCase().includes(q) ||
      lec.highYieldConcepts.some((c) => c.toLowerCase().includes(q))
    ) {
      results.push({
        id: `lec-${lec.id}`,
        type: 'lecture',
        title: `Lecture ${lec.number}: ${lec.title}`,
        excerpt: lec.summary,
        category: 'Mark K. Notes',
        url: `/mark-k/${lec.slug}`,
        badge: 'Lecture Notes',
        tags: lec.highYieldConcepts.slice(0, 3),
      });
    }
  }

  // 4. Search Study Guides
  const { guides } = await loadStudyGuidesCatalogue();
  for (const guide of guides) {
    if (
      guide.title.toLowerCase().includes(q) ||
      guide.summary.toLowerCase().includes(q) ||
      guide.subject.toLowerCase().includes(q) ||
      guide.keyConcepts.some((k) => k.toLowerCase().includes(q))
    ) {
      results.push({
        id: `guide-${guide.id}`,
        type: 'study_guide',
        title: guide.title,
        excerpt: guide.summary,
        category: `Study Guide · ${guide.subject}`,
        url: `/learner/guides`,
        badge: `${guide.readingMinutes} min read`,
        tags: guide.keyConcepts.slice(0, 2),
      });
    }
  }

  // 5. Search Community Threads
  const communityPosts = communityStore.getPosts({ search: q, pageSize: 50 });
  for (const post of communityPosts.items) {
    results.push({
      id: `comm-${post.id}`,
      type: 'community_post',
      title: post.title,
      excerpt: post.content.slice(0, 160) + '...',
      category: post.channelName,
      url: `/forum?postId=${post.id}`,
      badge: post.postType,
      tags: post.tags,
    });
  }

  // 6. Search Study Groups
  const groups = groupsStore.getGroups({ search: q });
  for (const group of groups) {
    results.push({
      id: `grp-${group.id}`,
      type: 'group',
      title: group.title,
      excerpt: group.description,
      category: `Study Group · ${group.examTrack}`,
      url: `/groups/${group.id}`,
      badge: `${group.currentMembers}/${group.maxMembers} members`,
      tags: [group.examTrack, group.meetingCadence],
    });
  }

  // 7. Search Mentors
  const mentors = mentorsStore.getMentors({ search: q });
  for (const mentor of mentors) {
    results.push({
      id: `mentor-${mentor.id}`,
      type: 'mentor',
      title: `${mentor.name} (${mentor.qualification})`,
      excerpt: mentor.bio,
      category: 'Nurse Mentor',
      url: `/mentors`,
      badge: `${mentor.rating} ★ (${mentor.reviewCount})`,
      tags: mentor.specialties.slice(0, 3),
    });
  }

  // Filter by requested type if specified
  const filtered = typeFilter && typeFilter !== 'all'
    ? results.filter((r) => r.type === typeFilter)
    : results;

  // Compute facet counts
  const facetMap = new Map<string, number>();
  for (const item of results) {
    facetMap.set(item.type, (facetMap.get(item.type) || 0) + 1);
  }

  const TYPE_LABELS: Record<string, string> = {
    public_question: 'Practice Questions',
    subject: 'Subjects',
    topic: 'Topics',
    pathway: 'Exam Pathways',
    study_set: 'Study Sets',
    care_plan: 'Care Plans',
    lecture: 'Mark K. Lectures',
    study_guide: 'Study Guides',
    community_post: 'Discussions',
    group: 'Study Groups',
    mentor: 'Mentors',
  };

  const facets = [
    { type: 'all', label: 'All Results', count: results.length },
    ...Array.from(facetMap.entries()).map(([type, count]) => ({
      type,
      label: TYPE_LABELS[type] || type,
      count,
    })),
  ];

  return {
    query,
    totalCount: filtered.length,
    items: filtered,
    facets,
  };
}
