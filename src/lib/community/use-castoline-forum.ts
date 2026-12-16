'use client';

import * as React from 'react';
import type { CommunityPostDetailDto } from '@/lib/api-types';
import type {
  CastoForumMemberSummary,
  CastoForumSpaceSummary,
  CastoForumUserContext,
} from './castoline-forum-adapter';
import type { NormalizedForumTransportStatus } from './castoline-forum-client';

export interface CastoForumContextOutcome<T> {
  ok: boolean;
  statusCategory: NormalizedForumTransportStatus | 'LOADING' | 'IDLE';
  errorCode?: string;
  message?: string;
  data?: T;
  gaps?: string[];
}

export interface CastoForumFreeAllowance {
  limit: number;
  used: number;
  remaining: number;
  exhausted: boolean;
  sharedAcrossPathways?: boolean;
}

export interface CastoForumContextPayload {
  authenticated: boolean;
  quiznurseIdentity?: {
    userId: string;
    guidId: string | null;
    emailVerified: boolean;
    isSuperadmin?: boolean;
    activePathway: 'RN' | 'PN_LPN' | null;
    entitledPathways: Array<'RN' | 'PN_LPN'>;
    canParticipateRN?: boolean;
    canParticipateLPN?: boolean;
    freeAllowance?: CastoForumFreeAllowance | null;
  };
  castoForumMe: CastoForumContextOutcome<CastoForumUserContext>;
  castoForumSpaces: CastoForumContextOutcome<CastoForumSpaceSummary[]>;
  contractSummary?: {
    totalRoutes: number;
    readIntegratedCount: number;
    writeIntegratedCount?: number;
    unsupportedWriteCount: number;
  };
}

export interface CastoSpaceResourceState<T> {
  loading: boolean;
  statusCategory: NormalizedForumTransportStatus | 'IDLE' | 'LOADING';
  errorCode?: string;
  message?: string;
  data: T;
  gaps: string[];
}

const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isGuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && GUID_REGEX.test(value.trim());
}

export function describeForumStatusCategory(
  statusCategory: NormalizedForumTransportStatus | 'IDLE' | 'LOADING',
  fallbackMessage?: string
): { title: string; description: string; tone: 'neutral' | 'warning' | 'error' } {
  switch (statusCategory) {
    case 'AUTHENTICATION_REQUIRED':
      return {
        title: 'Sign in required',
        description: fallbackMessage || 'Sign in to load your CastoLine forum profile and spaces.',
        tone: 'neutral',
      };
    case 'AUTHORIZATION_REQUIRED':
      return {
        title: 'Access restricted',
        description: fallbackMessage || 'You do not have permission to view this CastoLine space.',
        tone: 'warning',
      };
    case 'NOT_FOUND':
      return {
        title: 'Space not found',
        description: fallbackMessage || 'The requested CastoLine space could not be found.',
        tone: 'warning',
      };
    case 'VALIDATION_ERROR':
      return {
        title: 'Invalid space identifier',
        description: fallbackMessage || 'A valid CastoLine space GUID is required.',
        tone: 'error',
      };
    case 'RATE_LIMITED':
      return {
        title: 'Rate limited',
        description: fallbackMessage || 'Too many requests to CastoLine forum. Please try again shortly.',
        tone: 'warning',
      };
    case 'UNSUPPORTED':
    case 'UNEXPECTED_RESPONSE':
      return {
        title: 'Incomplete or unexpected response',
        description:
          fallbackMessage ||
          'CastoLine returned an unexpected or incomplete payload. No local mock data was substituted.',
        tone: 'warning',
      };
    case 'BACKEND_UNAVAILABLE':
      return {
        title: 'CastoLine forum unavailable',
        description:
          fallbackMessage ||
          'The CastoLine forum service is currently unavailable. Local discussions remain separate.',
        tone: 'error',
      };
    default:
      return {
        title: 'Unable to load CastoLine data',
        description: fallbackMessage || 'Please try again.',
        tone: 'warning',
      };
  }
}

async function fetchBffJson<T>(
  url: string,
  signal?: AbortSignal
): Promise<{
  ok: boolean;
  aborted?: boolean;
  statusCategory: NormalizedForumTransportStatus;
  errorCode?: string;
  message?: string;
  data?: T;
  gaps?: string[];
}> {
  try {
    const res = await fetch(url, { cache: 'no-store', signal });
    const json = await res.json().catch(() => null);
    if (!json || typeof json !== 'object') {
      return {
        ok: false,
        statusCategory: res.ok ? 'UNEXPECTED_RESPONSE' : 'BACKEND_UNAVAILABLE',
        message: 'Unexpected response from QuizNurse forum BFF.',
      };
    }

    if (!res.ok || json.success === false) {
      return {
        ok: false,
        statusCategory: (json.statusCategory as NormalizedForumTransportStatus) ||
          (res.status === 401
            ? 'AUTHENTICATION_REQUIRED'
            : res.status === 403
              ? 'AUTHORIZATION_REQUIRED'
              : res.status === 404
                ? 'NOT_FOUND'
                : res.status === 400
                  ? 'VALIDATION_ERROR'
                  : res.status === 429
                    ? 'RATE_LIMITED'
                    : res.status === 502
                      ? 'UNEXPECTED_RESPONSE'
                      : 'BACKEND_UNAVAILABLE'),
        errorCode: json.errorCode,
        message: json.message || 'Unable to load CastoLine forum resource.',
      };
    }

    return {
      ok: true,
      statusCategory: 'OK',
      data: json.data as T,
      gaps: Array.isArray(json.gaps) ? json.gaps : [],
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        aborted: true,
        statusCategory: 'IDLE' as NormalizedForumTransportStatus,
      };
    }
    return {
      ok: false,
      statusCategory: 'BACKEND_UNAVAILABLE',
      message: 'Network error while contacting QuizNurse forum BFF.',
    };
  }
}

export function useCastolineForum(options?: { autoLoadSpaceDetails?: boolean }) {
  const autoLoadSpaceDetails = options?.autoLoadSpaceDetails ?? true;

  const [contextLoading, setContextLoading] = React.useState(true);
  const [contextData, setContextData] = React.useState<CastoForumContextPayload | null>(null);
  const [contextError, setContextError] = React.useState<string | null>(null);

  const [selectedSpaceGuid, setSelectedSpaceGuid] = React.useState<string | null>(null);

  const [spaceDetail, setSpaceDetail] = React.useState<
    CastoSpaceResourceState<CastoForumSpaceSummary | null>
  >({
    loading: false,
    statusCategory: 'IDLE',
    data: null,
    gaps: [],
  });

  const [spaceMessages, setSpaceMessages] = React.useState<
    CastoSpaceResourceState<CommunityPostDetailDto[]>
  >({
    loading: false,
    statusCategory: 'IDLE',
    data: [],
    gaps: [],
  });

  const [spaceMembers, setSpaceMembers] = React.useState<
    CastoSpaceResourceState<CastoForumMemberSummary[]>
  >({
    loading: false,
    statusCategory: 'IDLE',
    data: [],
    gaps: [],
  });

  const contextSeqRef = React.useRef(0);
  const spaceSeqRef = React.useRef(0);
  const spaceAbortRef = React.useRef<AbortController | null>(null);

  const loadForumContext = React.useCallback(async () => {
    const seq = ++contextSeqRef.current;
    setContextLoading(true);
    setContextError(null);
    const res = await fetchBffJson<CastoForumContextPayload>('/api/community/forum-context');
    if (seq !== contextSeqRef.current) return;
    if (res.ok && res.data) {
      setContextData(res.data);
      const spaces = res.data.castoForumSpaces.ok ? res.data.castoForumSpaces.data ?? [] : [];
      if (spaces.length > 0) {
        setSelectedSpaceGuid((prev) =>
          prev && spaces.some((s) => s.guid === prev) ? prev : spaces[0].guid
        );
      } else {
        setSelectedSpaceGuid(null);
      }
    } else {
      setContextData(null);
      setContextError(res.message || 'Unable to load CastoLine forum context.');
    }
    setContextLoading(false);
  }, []);

  React.useEffect(() => {
    void loadForumContext();
  }, [loadForumContext]);

  const loadSpaceData = React.useCallback(async (guid: string) => {
    const seq = ++spaceSeqRef.current;
    spaceAbortRef.current?.abort();

    if (!isGuid(guid)) {
      const invalidState = {
        loading: false,
        statusCategory: 'VALIDATION_ERROR' as const,
        errorCode: 'VALIDATION_ERROR',
        message: 'A valid CastoLine space GUID is required.',
        gaps: [],
      };
      setSpaceDetail({ ...invalidState, data: null });
      setSpaceMessages({ ...invalidState, data: [] });
      setSpaceMembers({ ...invalidState, data: [] });
      return;
    }

    const controller = new AbortController();
    spaceAbortRef.current = controller;
    const encoded = encodeURIComponent(guid.trim());

    setSpaceDetail({ loading: true, statusCategory: 'LOADING', data: null, gaps: [] });
    setSpaceMessages({ loading: true, statusCategory: 'LOADING', data: [], gaps: [] });
    setSpaceMembers({ loading: true, statusCategory: 'LOADING', data: [], gaps: [] });

    const [detailRes, messagesRes, membersRes] = await Promise.all([
      fetchBffJson<CastoForumSpaceSummary>(`/api/community/spaces/${encoded}`, controller.signal),
      fetchBffJson<CommunityPostDetailDto[]>(`/api/community/spaces/${encoded}/messages`, controller.signal),
      fetchBffJson<CastoForumMemberSummary[]>(`/api/community/spaces/${encoded}/members`, controller.signal),
    ]);

    if (seq !== spaceSeqRef.current || controller.signal.aborted) {
      return;
    }

    setSpaceDetail({
      loading: false,
      statusCategory: detailRes.statusCategory,
      errorCode: detailRes.errorCode,
      message: detailRes.message,
      data: detailRes.ok ? (detailRes.data ?? null) : null,
      gaps: detailRes.gaps ?? [],
    });

    setSpaceMessages({
      loading: false,
      statusCategory: messagesRes.statusCategory,
      errorCode: messagesRes.errorCode,
      message: messagesRes.message,
      data: messagesRes.ok ? (messagesRes.data ?? []) : [],
      gaps: messagesRes.gaps ?? [],
    });

    setSpaceMembers({
      loading: false,
      statusCategory: membersRes.statusCategory,
      errorCode: membersRes.errorCode,
      message: membersRes.message,
      data: membersRes.ok ? (membersRes.data ?? []) : [],
      gaps: membersRes.gaps ?? [],
    });
  }, []);

  React.useEffect(() => {
    return () => {
      spaceAbortRef.current?.abort();
    };
  }, []);

  React.useEffect(() => {
    if (!autoLoadSpaceDetails) return;
    if (!selectedSpaceGuid) {
      setSpaceDetail((prev) =>
        prev.statusCategory === 'IDLE' && !prev.loading && prev.data === null
          ? prev
          : { loading: false, statusCategory: 'IDLE', data: null, gaps: [] }
      );
      setSpaceMessages((prev) =>
        prev.statusCategory === 'IDLE' && !prev.loading && prev.data.length === 0
          ? prev
          : { loading: false, statusCategory: 'IDLE', data: [], gaps: [] }
      );
      setSpaceMembers((prev) =>
        prev.statusCategory === 'IDLE' && !prev.loading && prev.data.length === 0
          ? prev
          : { loading: false, statusCategory: 'IDLE', data: [], gaps: [] }
      );
      return;
    }
    void loadSpaceData(selectedSpaceGuid);
  }, [autoLoadSpaceDetails, selectedSpaceGuid, loadSpaceData]);

  const refreshSpace = React.useCallback(
    () => (selectedSpaceGuid ? loadSpaceData(selectedSpaceGuid) : Promise.resolve()),
    [selectedSpaceGuid, loadSpaceData]
  );

  const [actionPending, setActionPending] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [actionNotice, setActionNotice] = React.useState<string | null>(null);
  const [forumUsers, setForumUsers] = React.useState<
    CastoSpaceResourceState<CastoForumUserContext[]>
  >({
    loading: false,
    statusCategory: 'IDLE',
    data: [],
    gaps: [],
  });

  const executeBffMutation = React.useCallback(
    async (
      url: string,
      options: {
        method?: 'POST' | 'PUT' | 'DELETE';
        body?: unknown;
        idempotencyKey?: string;
        refreshAfter?: 'space' | 'context' | 'both' | 'none';
      } = {}
    ): Promise<{
      ok: boolean;
      message: string;
      errorCode?: string;
      data?: Record<string, unknown>;
      freeAllowance?: CastoForumFreeAllowance | null;
    }> => {
      setActionPending(true);
      setActionError(null);
      setActionNotice(null);
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (options.idempotencyKey) {
          headers['Idempotency-Key'] = options.idempotencyKey;
        }
        const res = await fetch(url, {
          method: options.method ?? 'POST',
          headers,
          body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        });
        const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        if (!res.ok || !json || json.success === false) {
          const msg =
            (json && typeof json.message === 'string' && json.message) ||
            'Unable to complete CastoLine forum action.';
          setActionError(msg);
          return {
            ok: false,
            message: msg,
            errorCode: json && typeof json.errorCode === 'string' ? json.errorCode : undefined,
          };
        }

        if ('freeAllowance' in json && json.freeAllowance && typeof json.freeAllowance === 'object') {
          const nextAllowance = json.freeAllowance as CastoForumFreeAllowance;
          setContextData((prev) =>
            prev?.quiznurseIdentity
              ? {
                  ...prev,
                  quiznurseIdentity: {
                    ...prev.quiznurseIdentity,
                    freeAllowance: nextAllowance,
                  },
                }
              : prev
          );
        }

        const msg =
          (typeof json.message === 'string' && json.message) || 'Action completed.';
        setActionNotice(msg);

        const refreshMode = options.refreshAfter ?? 'space';
        if (refreshMode === 'context') {
          await loadForumContext();
        } else if (refreshMode === 'both') {
          await Promise.all([loadForumContext(), refreshSpace()]);
        } else if (refreshMode === 'space') {
          await refreshSpace();
        }

        return {
          ok: true,
          message: msg,
          data:
            json.data && typeof json.data === 'object'
              ? (json.data as Record<string, unknown>)
              : undefined,
          freeAllowance:
            'freeAllowance' in json
              ? (json.freeAllowance as CastoForumFreeAllowance | null)
              : undefined,
        };
      } catch {
        const msg = 'Network error while contacting QuizNurse forum BFF.';
        setActionError(msg);
        return { ok: false, message: msg, errorCode: 'NETWORK_ERROR' };
      } finally {
        setActionPending(false);
      }
    },
    [loadForumContext, refreshSpace]
  );

  const postMessage = React.useCallback(
    (
      spaceGuid: string,
      payload: {
        content: string;
        title?: string;
        parentMessageGuid?: string;
        spaceName?: string;
      }
    ) =>
      executeBffMutation(`/api/community/spaces/${encodeURIComponent(spaceGuid)}/messages`, {
        method: 'POST',
        body: payload,
        idempotencyKey:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `msg-${Date.now()}`,
        refreshAfter: 'space',
      }),
    [executeBffMutation]
  );

  const editMessage = React.useCallback(
    (messageGuid: string, payload: { content: string; title?: string }) =>
      executeBffMutation(`/api/community/messages/${encodeURIComponent(messageGuid)}`, {
        method: 'PUT',
        body: payload,
        refreshAfter: 'space',
      }),
    [executeBffMutation]
  );

  const deleteMessage = React.useCallback(
    (messageGuid: string) =>
      executeBffMutation(`/api/community/messages/${encodeURIComponent(messageGuid)}`, {
        method: 'DELETE',
        refreshAfter: 'space',
      }),
    [executeBffMutation]
  );

  const reactMessage = React.useCallback(
    (
      messageGuid: string,
      payload?: { reaction?: string; spaceGuid?: string; spaceName?: string }
    ) =>
      executeBffMutation(
        `/api/community/messages/${encodeURIComponent(messageGuid)}/reactions`,
        {
          method: 'POST',
          body: payload ?? { reaction: 'like' },
          idempotencyKey:
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
              ? crypto.randomUUID()
              : `react-${Date.now()}`,
          refreshAfter: 'space',
        }
      ),
    [executeBffMutation]
  );

  const starMessage = React.useCallback(
    (messageGuid: string, starred?: boolean) =>
      executeBffMutation(`/api/community/messages/${encodeURIComponent(messageGuid)}/star`, {
        method: 'POST',
        body: starred !== undefined ? { starred } : {},
        refreshAfter: 'space',
      }),
    [executeBffMutation]
  );

  const flagMessage = React.useCallback(
    (
      messageGuid: string,
      payload: { reason: string; spaceGuid?: string; spaceName?: string }
    ) =>
      executeBffMutation(`/api/community/messages/${encodeURIComponent(messageGuid)}/flag`, {
        method: 'POST',
        body: payload,
        refreshAfter: 'none',
      }),
    [executeBffMutation]
  );

  const pinMessage = React.useCallback(
    (messageGuid: string, pinned?: boolean) =>
      executeBffMutation(`/api/community/messages/${encodeURIComponent(messageGuid)}/pin`, {
        method: 'POST',
        body: pinned !== undefined ? { pinned } : {},
        refreshAfter: 'space',
      }),
    [executeBffMutation]
  );

  const joinSpace = React.useCallback(
    (spaceGuid: string) =>
      executeBffMutation(`/api/community/spaces/${encodeURIComponent(spaceGuid)}/join`, {
        method: 'POST',
        body: {},
        refreshAfter: 'both',
      }),
    [executeBffMutation]
  );

  const leaveSpace = React.useCallback(
    (spaceGuid: string) =>
      executeBffMutation(`/api/community/spaces/${encodeURIComponent(spaceGuid)}/leave`, {
        method: 'POST',
        body: {},
        refreshAfter: 'both',
      }),
    [executeBffMutation]
  );

  const markSpaceRead = React.useCallback(
    (spaceGuid: string, lastReadMessageGuid?: string) =>
      executeBffMutation(`/api/community/spaces/${encodeURIComponent(spaceGuid)}/read`, {
        method: 'POST',
        body: lastReadMessageGuid ? { lastReadMessageGuid } : {},
        refreshAfter: 'context',
      }),
    [executeBffMutation]
  );

  const createSpace = React.useCallback(
    (payload: { name: string; description?: string; visibility?: string }) =>
      executeBffMutation('/api/community/spaces', {
        method: 'POST',
        body: payload,
        refreshAfter: 'context',
      }),
    [executeBffMutation]
  );

  const loadUsers = React.useCallback(async () => {
    setForumUsers({ loading: true, statusCategory: 'LOADING', data: [], gaps: [] });
    const res = await fetchBffJson<CastoForumUserContext[]>('/api/community/users');
    setForumUsers({
      loading: false,
      statusCategory: res.statusCategory,
      errorCode: res.errorCode,
      message: res.message,
      data: res.ok ? (res.data ?? []) : [],
      gaps: res.gaps ?? [],
    });
  }, []);

  const openDirectMessage = React.useCallback(
    async (targetUserGuid: string) => {
      const res = await executeBffMutation('/api/community/direct', {
        method: 'POST',
        body: { targetUserGuid },
        idempotencyKey: `direct-${targetUserGuid}`,
        refreshAfter: 'context',
      });
      if (res.ok && res.data && typeof res.data.guid === 'string') {
        setSelectedSpaceGuid(res.data.guid);
      }
      return res;
    },
    [executeBffMutation]
  );

  return {
    contextLoading,
    contextData,
    contextError,
    refreshContext: loadForumContext,
    selectedSpaceGuid,
    selectSpace: setSelectedSpaceGuid,
    refreshSpace,
    spaceDetail,
    spaceMessages,
    spaceMembers,
    actionPending,
    actionError,
    actionNotice,
    clearActionFeedback: React.useCallback(() => {
      setActionError(null);
      setActionNotice(null);
    }, []),
    postMessage,
    editMessage,
    deleteMessage,
    reactMessage,
    starMessage,
    flagMessage,
    pinMessage,
    joinSpace,
    leaveSpace,
    markSpaceRead,
    createSpace,
    forumUsers,
    loadUsers,
    openDirectMessage,
  };
}
