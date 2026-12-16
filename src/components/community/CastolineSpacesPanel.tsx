'use client';

import * as React from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  describeForumStatusCategory,
  useCastolineForum,
} from '@/lib/community/use-castoline-forum';
import type { CastoForumSpaceSummary } from '@/lib/community/castoline-forum-adapter';
import {
  AlertCircle,
  CheckCheck,
  Clock,
  Flag,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  ThumbsUp,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';

interface CastolineSpacesPanelProps {
  /** Optional sign-in return path */
  returnTo?: string;
  /** Compact mode for tighter layouts */
  compact?: boolean;
}

function StatusNotice({
  statusCategory,
  message,
  returnTo,
  onRetry,
}: {
  statusCategory: Parameters<typeof describeForumStatusCategory>[0];
  message?: string;
  returnTo: string;
  onRetry?: () => void;
}) {
  const info = describeForumStatusCategory(statusCategory, message);
  const borderClass =
    info.tone === 'error'
      ? 'border-rose-300 bg-rose-50/80 text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200'
      : info.tone === 'warning'
        ? 'border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100'
        : 'border-border bg-surface-muted/60 text-foreground-secondary';

  return (
    <div
      role={info.tone === 'error' ? 'alert' : 'status'}
      data-testid="castoline-status-notice"
      data-status-category={statusCategory}
      className={`rounded-xl border p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${borderClass}`}
    >
      <div className="flex items-start gap-2.5">
        {statusCategory === 'AUTHENTICATION_REQUIRED' ? (
          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-brand-teal" />
        ) : (
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        )}
        <div className="space-y-0.5">
          <p className="font-semibold text-foreground">{info.title}</p>
          <p className="leading-relaxed">{info.description}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {statusCategory === 'AUTHENTICATION_REQUIRED' ? (
          <Link href={`/sign-in?returnTo=${encodeURIComponent(returnTo)}`}>
            <Button size="sm" className="text-xs h-8 bg-brand-teal text-white">
              Sign In
            </Button>
          </Link>
        ) : onRetry ? (
          <Button size="sm" variant="outline" onClick={onRetry} className="text-xs h-8 gap-1">
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function formatDateSafe(value?: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString();
}

function inferSpacePathway(space: CastoForumSpaceSummary | null): 'RN' | 'PN_LPN' | 'GENERAL' {
  if (!space) return 'GENERAL';
  const text = `${space.slug || ''} ${space.name || ''}`.toLowerCase();
  if (text.includes('lpn') || text.includes('nclex-pn') || /\bpn\b/.test(text)) return 'PN_LPN';
  if (text.includes('nclex-rn') || /\brn\b/.test(text)) return 'RN';
  return 'GENERAL';
}

export function CastolineSpacesPanel({
  returnTo = '/forum',
  compact = false,
}: CastolineSpacesPanelProps) {
  const {
    contextLoading,
    contextData,
    contextError,
    refreshContext,
    selectedSpaceGuid,
    selectSpace,
    refreshSpace,
    spaceDetail,
    spaceMessages,
    spaceMembers,
    actionPending,
    actionError,
    actionNotice,
    clearActionFeedback,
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
  } = useCastolineForum();

  const [showMembers, setShowMembers] = React.useState(false);
  const [showDirectory, setShowDirectory] = React.useState(false);
  const [showCreateSpace, setShowCreateSpace] = React.useState(false);
  const [newSpaceName, setNewSpaceName] = React.useState('');
  const [newSpaceDescription, setNewSpaceDescription] = React.useState('');

  const [newMsgTitle, setNewMsgTitle] = React.useState('');
  const [newMsgContent, setNewMsgContent] = React.useState('');

  const [replyOpenId, setReplyOpenId] = React.useState<string | null>(null);
  const [replyText, setReplyText] = React.useState('');

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editTitle, setEditTitle] = React.useState('');
  const [editContent, setEditContent] = React.useState('');

  const [flagOpenId, setFlagOpenId] = React.useState<string | null>(null);
  const [flagReason, setFlagReason] = React.useState('');

  const spacesOutcome = contextData?.castoForumSpaces;
  const meOutcome = contextData?.castoForumMe;
  const identity = contextData?.quiznurseIdentity;
  const isModerator = Boolean(identity?.isSuperadmin);
  const freeAllowance = identity?.freeAllowance ?? null;
  const entitledPathways = React.useMemo(
    () => identity?.entitledPathways ?? [],
    [identity?.entitledPathways]
  );

  const spaces: CastoForumSpaceSummary[] =
    spacesOutcome?.ok && Array.isArray(spacesOutcome.data) ? spacesOutcome.data : [];

  const activeSpaceSummary: CastoForumSpaceSummary | null =
    (spaceDetail.data && spaceDetail.data.guid === selectedSpaceGuid ? spaceDetail.data : null) ??
    spaces.find((s) => s.guid === selectedSpaceGuid) ??
    null;

  const activeSpacePathway = inferSpacePathway(activeSpaceSummary);
  const canParticipateInSpace = React.useMemo(() => {
    if (!contextData?.authenticated || !identity?.emailVerified) return false;
    if (isModerator) return true;
    if (entitledPathways.length > 0) {
      if (activeSpacePathway === 'RN') return entitledPathways.includes('RN');
      if (activeSpacePathway === 'PN_LPN') return entitledPathways.includes('PN_LPN');
      return true;
    }
    return (freeAllowance?.remaining ?? 0) > 0;
  }, [
    contextData?.authenticated,
    identity?.emailVerified,
    isModerator,
    entitledPathways,
    activeSpacePathway,
    freeAllowance?.remaining,
  ]);

  const handlePostMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpaceGuid || !newMsgContent.trim() || actionPending) return;
    const res = await postMessage(selectedSpaceGuid, {
      ...(newMsgTitle.trim() ? { title: newMsgTitle.trim() } : {}),
      content: newMsgContent.trim(),
      spaceName: activeSpaceSummary?.name,
    });
    if (res.ok) {
      setNewMsgTitle('');
      setNewMsgContent('');
    }
  };

  const handleReplySubmit = async (e: React.FormEvent, parentMessageGuid: string) => {
    e.preventDefault();
    if (!selectedSpaceGuid || !replyText.trim() || actionPending) return;
    const res = await postMessage(selectedSpaceGuid, {
      content: replyText.trim(),
      parentMessageGuid,
      spaceName: activeSpaceSummary?.name,
    });
    if (res.ok) {
      setReplyText('');
      setReplyOpenId(null);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent, messageGuid: string) => {
    e.preventDefault();
    if (!editContent.trim() || actionPending) return;
    const res = await editMessage(messageGuid, {
      ...(editTitle.trim() ? { title: editTitle.trim() } : {}),
      content: editContent.trim(),
    });
    if (res.ok) {
      setEditingId(null);
      setEditTitle('');
      setEditContent('');
    }
  };

  const handleFlagSubmit = async (e: React.FormEvent, messageGuid: string) => {
    e.preventDefault();
    if (actionPending) return;
    const res = await flagMessage(messageGuid, {
      reason: flagReason.trim() || 'Flagged for moderation review',
      spaceGuid: selectedSpaceGuid ?? undefined,
      spaceName: activeSpaceSummary?.name,
    });
    if (res.ok) {
      setFlagReason('');
      setFlagOpenId(null);
    }
  };

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSpaceName.trim() || actionPending) return;
    const res = await createSpace({
      name: newSpaceName.trim(),
      ...(newSpaceDescription.trim() ? { description: newSpaceDescription.trim() } : {}),
    });
    if (res.ok) {
      setNewSpaceName('');
      setNewSpaceDescription('');
      setShowCreateSpace(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="castoline-spaces-panel">
      <Card className="p-4 sm:p-5 border border-border bg-surface space-y-3">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal" className="gap-1">
              <ShieldCheck className="w-3 h-3" />
              CastoLine Spaces
            </Badge>
            {meOutcome?.ok && meOutcome.data ? (
              <span className="text-xs text-foreground-secondary" data-testid="castoline-me-identity">
                Signed in as{' '}
                <strong className="text-foreground">
                  {meOutcome.data.displayName || meOutcome.data.username || 'Forum Member'}
                </strong>
                {meOutcome.data.role ? ` (${meOutcome.data.role})` : ''}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {contextData?.authenticated && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const next = !showDirectory;
                  setShowDirectory(next);
                  if (next && forumUsers.statusCategory === 'IDLE') {
                    void loadUsers();
                  }
                }}
                className="h-7 px-2.5 text-xs gap-1"
                data-testid="castoline-toggle-users"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Direct Message
              </Button>
            )}
            {isModerator && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowCreateSpace((v) => !v)}
                className="h-7 px-2.5 text-xs gap-1"
                data-testid="castoline-toggle-create-space"
              >
                <Plus className="w-3.5 h-3.5" />
                New Space
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={contextLoading}
              onClick={() => void refreshContext()}
              className="h-7 px-2 text-xs gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${contextLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Free Allowance Status for Unsubscribed Learners */}
        {contextData?.authenticated && !isModerator && entitledPathways.length === 0 && freeAllowance && (
          <div
            data-testid="castoline-allowance-banner"
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
              freeAllowance.exhausted
                ? 'border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100'
                : 'border-border bg-surface-muted/50 text-foreground-secondary'
            }`}
          >
            <span>
              {freeAllowance.exhausted
                ? 'You have used all 10 free community interactions shared across RN and LPN Communities. Subscribe to continue posting or reacting (reporting remains available).'
                : `Free Community Allowance: ${freeAllowance.remaining} of ${freeAllowance.limit} interactions remaining (shared across RN & LPN).`}
            </span>
            {freeAllowance.exhausted && (
              <Link
                href="/learner/subscription"
                className="font-bold text-brand-teal underline underline-offset-2"
              >
                Upgrade Plan
              </Link>
            )}
          </div>
        )}

        {/* Action Feedback */}
        {actionError && (
          <div
            role="alert"
            data-testid="castoline-action-error"
            className="rounded-xl border border-rose-300 bg-rose-50/80 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200 flex items-center justify-between gap-2"
          >
            <span>{actionError}</span>
            <button type="button" onClick={clearActionFeedback} className="underline text-[11px]">
              Dismiss
            </button>
          </div>
        )}
        {actionNotice && (
          <div
            role="status"
            data-testid="castoline-action-notice"
            className="rounded-xl border border-emerald-300 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200 flex items-center justify-between gap-2"
          >
            <span>{actionNotice}</span>
            <button type="button" onClick={clearActionFeedback} className="underline text-[11px]">
              Dismiss
            </button>
          </div>
        )}

        {/* Moderator-only Create Space Form */}
        {isModerator && showCreateSpace && (
          <form
            onSubmit={handleCreateSpace}
            data-testid="castoline-create-space-form"
            className="rounded-xl border border-border bg-background p-3.5 space-y-2.5"
          >
            <div className="text-xs font-bold text-foreground">Create CastoLine Space (Staff)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={newSpaceName}
                onChange={(e) => setNewSpaceName(e.target.value)}
                placeholder="Space name (e.g. NCLEX-RN Study Hub)"
                aria-label="Space name"
                className="px-3 py-1.5 text-xs rounded-lg border border-border bg-surface text-foreground"
                required
              />
              <input
                type="text"
                value={newSpaceDescription}
                onChange={(e) => setNewSpaceDescription(e.target.value)}
                placeholder="Description (optional)"
                aria-label="Space description"
                className="px-3 py-1.5 text-xs rounded-lg border border-border bg-surface text-foreground"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setShowCreateSpace(false)}
                className="h-7 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={actionPending || !newSpaceName.trim()}
                className="h-7 text-xs bg-brand-teal text-white"
              >
                Create Space
              </Button>
            </div>
          </form>
        )}

        {/* Direct Message / Users Drawer */}
        {showDirectory && contextData?.authenticated && (
          <div
            data-testid="castoline-users-drawer"
            className="rounded-xl border border-border bg-background p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground-muted">
                Community Members — Start Direct Message
              </h4>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => void loadUsers()}
                disabled={forumUsers.loading}
                className="h-6 px-2 text-[11px]"
              >
                Refresh
              </Button>
            </div>
            {forumUsers.loading ? (
              <p className="text-xs text-foreground-secondary">Loading community users…</p>
            ) : forumUsers.statusCategory !== 'OK' ? (
              <StatusNotice
                statusCategory={forumUsers.statusCategory}
                message={forumUsers.message}
                returnTo={returnTo}
                onRetry={() => void loadUsers()}
              />
            ) : forumUsers.data.length === 0 ? (
              <p className="text-xs text-foreground-secondary">No users available for direct messaging.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {forumUsers.data.map((u) => (
                  <div
                    key={u.castoUserGuid}
                    className="rounded-lg border border-border/70 bg-surface px-3 py-2 text-xs flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-foreground truncate">
                      {u.displayName || u.username || 'Community Member'}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actionPending}
                      onClick={() => void openDirectMessage(u.castoUserGuid)}
                      className="h-6 px-2 text-[11px] shrink-0"
                    >
                      Message
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {contextLoading ? (
          <div className="py-4 text-xs text-foreground-secondary" aria-live="polite">
            Loading CastoLine forum context…
          </div>
        ) : contextError ? (
          <StatusNotice
            statusCategory="BACKEND_UNAVAILABLE"
            message={contextError}
            returnTo={returnTo}
            onRetry={() => void refreshContext()}
          />
        ) : !contextData?.authenticated ? (
          <StatusNotice
            statusCategory="AUTHENTICATION_REQUIRED"
            message={spacesOutcome?.message || 'Sign in to view your CastoLine community spaces.'}
            returnTo={returnTo}
          />
        ) : !spacesOutcome?.ok ? (
          <StatusNotice
            statusCategory={spacesOutcome?.statusCategory || 'BACKEND_UNAVAILABLE'}
            message={spacesOutcome?.message}
            returnTo={returnTo}
            onRetry={() => void refreshContext()}
          />
        ) : spaces.length === 0 ? (
          <div
            data-testid="castoline-spaces-empty"
            className="rounded-xl border border-border bg-background/60 p-6 text-center text-xs text-foreground-secondary space-y-1"
          >
            <p className="font-semibold text-foreground">No CastoLine spaces available</p>
            <p>CastoLine returned 0 spaces for your current forum profile.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Space Selector */}
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="CastoLine forum spaces">
              {spaces.map((space) => {
                const isSelected = space.guid === selectedSpaceGuid;
                return (
                  <Button
                    key={space.guid}
                    type="button"
                    size="sm"
                    role="tab"
                    aria-selected={isSelected}
                    variant={isSelected ? 'primary' : 'outline'}
                    onClick={() => selectSpace(space.guid)}
                    className="text-xs h-8 gap-1.5"
                    data-testid={`castoline-space-tab-${space.guid}`}
                  >
                    <span>{space.name}</span>
                    {typeof space.unreadCount === 'number' && space.unreadCount > 0 && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {space.unreadCount}
                      </Badge>
                    )}
                  </Button>
                );
              })}
            </div>

            {/* Selected Space Details */}
            {activeSpaceSummary && (
              <div className="rounded-xl border border-border/80 bg-background/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-brand text-sm font-bold text-foreground">
                      {activeSpaceSummary.name}
                    </h3>
                    {activeSpaceSummary.visibility && (
                      <Badge variant="outline" className="text-[10px]">
                        {activeSpaceSummary.visibility}
                      </Badge>
                    )}
                    {typeof activeSpaceSummary.isJoined === 'boolean' && (
                      <Badge variant="outline" className="text-[10px]">
                        {activeSpaceSummary.isJoined ? 'Joined' : 'Not Joined'}
                      </Badge>
                    )}
                  </div>
                  {activeSpaceSummary.description && (
                    <p className="text-xs text-foreground-secondary leading-relaxed">
                      {activeSpaceSummary.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {activeSpaceSummary.isJoined ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actionPending}
                      onClick={() => void leaveSpace(activeSpaceSummary.guid)}
                      className="h-7 px-2.5 text-xs gap-1"
                      data-testid="castoline-leave-space"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Leave
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actionPending}
                      onClick={() => void joinSpace(activeSpaceSummary.guid)}
                      className="h-7 px-2.5 text-xs gap-1"
                      data-testid="castoline-join-space"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Join
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={actionPending}
                    onClick={() =>
                      void markSpaceRead(
                        activeSpaceSummary.guid,
                        spaceMessages.data[0]?.id
                      )
                    }
                    className="h-7 px-2.5 text-xs gap-1"
                    data-testid="castoline-mark-read"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark Read
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowMembers((v) => !v)}
                    className="h-7 px-2.5 text-xs gap-1"
                    data-testid="castoline-toggle-members"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>
                      Members
                      {typeof activeSpaceSummary.memberCount === 'number'
                        ? ` (${activeSpaceSummary.memberCount})`
                        : spaceMembers.statusCategory === 'OK'
                          ? ` (${spaceMembers.data.length})`
                          : ''}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={spaceMessages.loading}
                    onClick={() => void refreshSpace()}
                    className="h-7 px-2 text-xs gap-1"
                    aria-label="Refresh space"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${spaceMessages.loading ? 'animate-spin' : ''}`}
                    />
                  </Button>
                </div>
              </div>
            )}

            {/* Space Detail Error */}
            {!spaceDetail.loading &&
              spaceDetail.statusCategory !== 'IDLE' &&
              spaceDetail.statusCategory !== 'OK' && (
                <StatusNotice
                  statusCategory={spaceDetail.statusCategory}
                  message={spaceDetail.message}
                  returnTo={returnTo}
                  onRetry={() => void refreshSpace()}
                />
              )}

            {/* Space Members Drawer */}
            {showMembers && (
              <div
                data-testid="castoline-members-panel"
                className="rounded-xl border border-border bg-background p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground-muted">
                    Space Members
                  </h4>
                  {spaceMembers.statusCategory === 'OK' && (
                    <span className="text-[11px] text-foreground-muted">
                      {spaceMembers.data.length} loaded
                    </span>
                  )}
                </div>

                {spaceMembers.loading ? (
                  <p className="text-xs text-foreground-secondary">Loading space members…</p>
                ) : spaceMembers.statusCategory !== 'OK' ? (
                  <StatusNotice
                    statusCategory={spaceMembers.statusCategory}
                    message={spaceMembers.message}
                    returnTo={returnTo}
                    onRetry={() => void refreshSpace()}
                  />
                ) : spaceMembers.data.length === 0 ? (
                  <p className="text-xs text-foreground-secondary">
                    No members returned for this space.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {spaceMembers.data.map((m) => (
                      <div
                        key={m.memberGuid}
                        className="rounded-lg border border-border/70 bg-surface px-3 py-2 text-xs flex items-center justify-between gap-2"
                      >
                        <span className="font-semibold text-foreground truncate">
                          {m.displayName || 'Forum Member'}
                        </span>
                        {m.role && (
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            {m.role}
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* New Message Composer */}
            {selectedSpaceGuid && (
              canParticipateInSpace ? (
                <form
                  onSubmit={handlePostMessage}
                  data-testid="castoline-message-composer"
                  className="rounded-xl border border-border bg-background p-3.5 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newMsgTitle}
                      onChange={(e) => setNewMsgTitle(e.target.value)}
                      placeholder="Discussion subject (optional)..."
                      aria-label="CastoLine message subject"
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-border bg-surface text-foreground placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-brand-teal"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={actionPending || !newMsgContent.trim()}
                      className="h-8 px-3 text-xs bg-brand-teal text-white gap-1 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {actionPending ? 'Posting...' : 'Post to Space'}
                    </Button>
                  </div>
                  <textarea
                    rows={2}
                    value={newMsgContent}
                    onChange={(e) => setNewMsgContent(e.target.value)}
                    placeholder="Share a clinical question, study tip, or peer update in this space..."
                    aria-label="CastoLine message content"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-surface text-foreground placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-brand-teal"
                  />
                </form>
              ) : (
                <div
                  data-testid="castoline-pathway-restricted"
                  className="rounded-xl border border-border bg-surface-muted/50 p-3 text-xs text-foreground-secondary"
                >
                  {!identity?.emailVerified
                    ? 'Verify your email address to post in CastoLine spaces.'
                    : entitledPathways.length > 0 && activeSpacePathway !== 'GENERAL'
                      ? `Your subscription does not cover ${activeSpacePathway === 'PN_LPN' ? 'LPN' : 'RN'} space participation.`
                      : 'Upgrade your plan or sign in to post in this CastoLine space.'}
                </div>
              )
            )}

            {/* Space Messages */}
            <div className="space-y-3" data-testid="castoline-messages-section">
              <div className="flex items-center justify-between text-xs text-foreground-muted">
                <span className="font-semibold uppercase tracking-wider">
                  Space Discussions
                </span>
                <span>{spaceMessages.data.length} loaded</span>
              </div>

              {spaceMessages.loading ? (
                <div className="py-8 text-center text-xs text-foreground-secondary" aria-live="polite">
                  Loading CastoLine space messages…
                </div>
              ) : spaceMessages.statusCategory !== 'OK' ? (
                <StatusNotice
                  statusCategory={spaceMessages.statusCategory}
                  message={spaceMessages.message}
                  returnTo={returnTo}
                  onRetry={() => void refreshSpace()}
                />
              ) : spaceMessages.data.length === 0 ? (
                <Card
                  data-testid="castoline-messages-empty"
                  className={`${compact ? 'p-6' : 'p-8'} text-center text-xs text-foreground-secondary space-y-1`}
                >
                  <p className="font-semibold text-foreground">No messages in this space yet</p>
                  <p>Be the first learner to start a discussion in this space.</p>
                </Card>
              ) : (
                <div className="space-y-3">
                  {spaceMessages.data.map((msg) => {
                    const isEditing = editingId === msg.id;
                    const isReplying = replyOpenId === msg.id;
                    const isFlagging = flagOpenId === msg.id;
                    const canManageMsg = Boolean(msg.isOwnedByCaller || isModerator);

                    return (
                      <Card
                        key={msg.id}
                        className="p-4 sm:p-5 border border-border bg-surface space-y-2.5"
                        data-testid="castoline-message-card"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-foreground-muted">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-foreground">{msg.authorName}</span>
                            {msg.channelName && (
                              <>
                                <span>·</span>
                                <span className="text-brand-teal font-semibold">
                                  {msg.channelName}
                                </span>
                              </>
                            )}
                            {msg.isPinned && (
                              <Badge variant="teal" className="text-[10px] px-1.5 py-0 gap-0.5">
                                <Pin className="w-2.5 h-2.5" />
                                Pinned
                              </Badge>
                            )}
                          </div>
                          {formatDateSafe(msg.createdAtUtc) && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDateSafe(msg.createdAtUtc)}
                            </span>
                          )}
                        </div>

                        {isEditing ? (
                          <form
                            onSubmit={(e) => void handleEditSubmit(e, msg.id)}
                            className="space-y-2 pt-1"
                          >
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              placeholder="Subject (optional)"
                              aria-label="Edit message subject"
                              className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground"
                            />
                            <textarea
                              rows={3}
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                              aria-label="Edit message content"
                              className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-background text-foreground"
                              required
                            />
                            <div className="flex justify-end gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingId(null)}
                                className="h-7 text-xs"
                              >
                                Cancel
                              </Button>
                              <Button
                                type="submit"
                                size="sm"
                                disabled={actionPending || !editContent.trim()}
                                className="h-7 text-xs bg-brand-teal text-white"
                              >
                                Save
                              </Button>
                            </div>
                          </form>
                        ) : (
                          <>
                            {msg.title && (
                              <h4 className="font-brand text-sm sm:text-base font-bold text-foreground">
                                {msg.title}
                              </h4>
                            )}
                            <p className="text-xs sm:text-sm text-foreground-secondary leading-relaxed whitespace-pre-line">
                              {msg.content}
                            </p>
                          </>
                        )}

                        {/* Message Actions Bar */}
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                          <Button
                            type="button"
                            size="sm"
                            variant={msg.likedByCaller ? 'primary' : 'ghost'}
                            disabled={actionPending || !canParticipateInSpace}
                            onClick={() =>
                              void reactMessage(msg.id, {
                                reaction: 'like',
                                spaceGuid: selectedSpaceGuid ?? undefined,
                                spaceName: activeSpaceSummary?.name,
                              })
                            }
                            className="h-7 px-2 text-xs gap-1"
                            aria-label="React to message"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span>{msg.likeCount ?? 0}</span>
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant={msg.isBookmarked ? 'primary' : 'ghost'}
                            disabled={actionPending || !identity?.emailVerified}
                            onClick={() => void starMessage(msg.id, !msg.isBookmarked)}
                            className="h-7 px-2 text-xs gap-1"
                            aria-label="Star message"
                          >
                            <Star className="w-3.5 h-3.5" />
                            <span>{msg.isBookmarked ? 'Starred' : 'Star'}</span>
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={!canParticipateInSpace}
                            onClick={() => setReplyOpenId(isReplying ? null : msg.id)}
                            className="h-7 px-2 text-xs gap-1"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Reply ({msg.replyCount})</span>
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={!identity?.emailVerified}
                            onClick={() => setFlagOpenId(isFlagging ? null : msg.id)}
                            className="h-7 px-2 text-xs gap-1 text-foreground-muted hover:text-amber-600"
                            aria-label="Report message"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>Report</span>
                          </Button>

                          {canManageMsg && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={actionPending}
                                onClick={() => {
                                  setEditingId(msg.id);
                                  setEditTitle(msg.title || '');
                                  setEditContent(msg.content);
                                }}
                                className="h-7 px-2 text-xs gap-1"
                                aria-label="Edit message"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={actionPending}
                                onClick={() => void deleteMessage(msg.id)}
                                className="h-7 px-2 text-xs gap-1 text-rose-600"
                                aria-label="Delete message"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </Button>
                            </>
                          )}

                          {isModerator && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={actionPending}
                              onClick={() => void pinMessage(msg.id, !msg.isPinned)}
                              className="h-7 px-2 text-xs gap-1"
                              data-testid={`castoline-pin-${msg.id}`}
                            >
                              <Pin className="w-3.5 h-3.5" />
                              <span>{msg.isPinned ? 'Unpin' : 'Pin'}</span>
                            </Button>
                          )}
                        </div>

                        {/* Inline Reply Form */}
                        {isReplying && (
                          <form
                            onSubmit={(e) => void handleReplySubmit(e, msg.id)}
                            className="flex gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="Write a reply..."
                              aria-label="Reply content"
                              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground"
                              required
                            />
                            <Button
                              type="submit"
                              size="sm"
                              disabled={actionPending || !replyText.trim()}
                              className="h-8 px-3 text-xs bg-brand-teal text-white"
                            >
                              Reply
                            </Button>
                          </form>
                        )}

                        {/* Inline Report / Flag Form */}
                        {isFlagging && (
                          <form
                            onSubmit={(e) => void handleFlagSubmit(e, msg.id)}
                            className="flex gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={flagReason}
                              onChange={(e) => setFlagReason(e.target.value)}
                              placeholder="Reason for reporting (e.g. PHI, exam question leak, spam)..."
                              aria-label="Report reason"
                              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground"
                            />
                            <Button
                              type="submit"
                              size="sm"
                              variant="outline"
                              disabled={actionPending}
                              className="h-8 px-3 text-xs"
                            >
                              Submit Report
                            </Button>
                          </form>
                        )}

                        {/* Nested Replies */}
                        {msg.replies && msg.replies.length > 0 && (
                          <div className="pt-2 border-t border-border/50 space-y-2 pl-3 border-l-2 border-border/70">
                            {msg.replies.map((rep) => (
                              <div key={rep.id} className="text-xs space-y-0.5">
                                <div className="flex items-center justify-between text-[11px] text-foreground-muted">
                                  <span className="font-semibold text-foreground">
                                    {rep.authorName}
                                  </span>
                                  {formatDateSafe(rep.createdAtUtc) && (
                                    <span>{formatDateSafe(rep.createdAtUtc)}</span>
                                  )}
                                </div>
                                <p className="text-foreground-secondary whitespace-pre-line">
                                  {rep.content}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
