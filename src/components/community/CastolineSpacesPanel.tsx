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
  Clock,
  Lock,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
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
  } = useCastolineForum();

  const [showMembers, setShowMembers] = React.useState(false);

  const spacesOutcome = contextData?.castoForumSpaces;
  const meOutcome = contextData?.castoForumMe;
  const spaces: CastoForumSpaceSummary[] =
    spacesOutcome?.ok && Array.isArray(spacesOutcome.data) ? spacesOutcome.data : [];

  const activeSpaceSummary: CastoForumSpaceSummary | null =
    (spaceDetail.data && spaceDetail.data.guid === selectedSpaceGuid ? spaceDetail.data : null) ??
    spaces.find((s) => s.guid === selectedSpaceGuid) ??
    null;

  return (
    <div className="space-y-4" data-testid="castoline-spaces-panel">
      {/* Context & Identity Header */}
      <Card className="p-4 sm:p-5 border border-border bg-surface space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal" className="gap-1">
              <ShieldCheck className="w-3 h-3" />
              CastoLine Spaces (Read-Only)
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

                <div className="flex items-center gap-2 shrink-0">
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
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${spaceMessages.loading ? 'animate-spin' : ''}`}
                    />
                  </Button>
                </div>
              </div>
            )}

            {/* Space Detail Error (if detail endpoint failed independently) */}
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

            {/* Space Messages (Read-Only) */}
            <div className="space-y-3" data-testid="castoline-messages-section">
              <div className="flex items-center justify-between text-xs text-foreground-muted">
                <span className="font-semibold uppercase tracking-wider">
                  Space Discussions (Read-Only)
                </span>
                <span>Writes disabled pending contract verification</span>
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
                  <p>CastoLine returned 0 messages for this space.</p>
                </Card>
              ) : (
                <div className="space-y-3">
                  {spaceMessages.data.map((msg) => (
                    <Card
                      key={msg.id}
                      className="p-4 sm:p-5 border border-border bg-surface space-y-2.5"
                      data-testid="castoline-message-card"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-foreground-muted">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground">{msg.authorName}</span>
                          {msg.channelName && (
                            <>
                              <span>·</span>
                              <span className="text-brand-teal font-semibold">
                                {msg.channelName}
                              </span>
                            </>
                          )}
                        </div>
                        {formatDateSafe(msg.createdAtUtc) && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDateSafe(msg.createdAtUtc)}
                          </span>
                        )}
                      </div>

                      {msg.title && (
                        <h4 className="font-brand text-sm sm:text-base font-bold text-foreground">
                          {msg.title}
                        </h4>
                      )}

                      <p className="text-xs sm:text-sm text-foreground-secondary leading-relaxed whitespace-pre-line">
                        {msg.content}
                      </p>

                      {(msg.replyCount > 0 || (msg.replies && msg.replies.length > 0)) && (
                        <div className="pt-2 border-t border-border/50 space-y-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground-muted">
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>{msg.replyCount} Replies</span>
                          </div>
                          {msg.replies && msg.replies.length > 0 && (
                            <div className="space-y-2 pl-3 border-l-2 border-border/70">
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
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
