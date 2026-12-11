"use client";

import * as React from "react";
import { LearnerShell } from "@/components/layout/learner-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/shared/avatar/UserAvatar";
import { useAuth } from "@/components/auth/auth-provider";
import { nurviaApi } from "@/lib/api-client";
import { UserProfileDto } from "@/lib/api-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, RefreshCw } from "lucide-react";
import { DetailSkeleton } from "@/components/shared/feedback";
import { countries } from "@/assets/data/countries";
import {
  mergeNameFieldsWithDisplayName,
  resolveCountryFromProfileFields,
} from "@/lib/utils/users/profileMapping";

function formatRegistrationDate(rawTimestamp?: string | null): string {
  if (!rawTimestamp || typeof rawTimestamp !== "string") return "Unavailable";
  const trimmed = rawTimestamp.trim();
  if (!trimmed) return "Unavailable";
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export default function ProfilePage() {
  const { user, status: authStatus, refresh } = useAuth();
  const [profile, setProfile] = React.useState<UserProfileDto | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [formData, setFormData] = React.useState({
    firstName: "",
    middleName: "",
    lastName: "",
    displayName: "",
    biography: "",
    phoneNumber: "",
    country: "",
    city: "",
    professionalTitle: "",
    organization: "",
    pathway: ""
  });
  const [avatarPreview, setAvatarPreview] = React.useState<string | null>(null);
  const [avatarFile, setAvatarFile] = React.useState<File | null>(null);
  const [isUploading, setIsUploading] = React.useState(false);
  const loadedForUserRef = React.useRef<string | null>(null);

  const loadProfile = React.useCallback(async (force = false) => {
    if (authStatus === "loading") return;
    if (authStatus !== "authenticated" || !user) {
      setIsLoading(false);
      if (authStatus === "unauthenticated") {
        setError("Please sign in to view your profile.");
      }
      return;
    }

    const userKey = user.guidId || user.id || user.email;
    if (!force && loadedForUserRef.current === userKey && profile) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const response = await nurviaApi.getProfile();
      if (response.success && response.data) {
        loadedForUserRef.current = userKey;
        setProfile(response.data);
        const mergedNames = mergeNameFieldsWithDisplayName({
          firstName: response.data.firstName,
          middleName: response.data.middleName,
          lastName: response.data.lastName,
          displayName: response.data.displayName,
        });
        const resolvedCountry = resolveCountryFromProfileFields(
          {
            country: response.data.country,
            countryCode: (response.data as UserProfileDto & { countryCode?: string }).countryCode,
          },
          countries
        );
        setFormData({
          firstName: mergedNames.firstName,
          middleName: mergedNames.middleName,
          lastName: mergedNames.lastName,
          displayName: response.data.displayName || "",
          biography: response.data.biography || "",
          phoneNumber: response.data.phoneNumber || "",
          country: resolvedCountry.country || response.data.country || "",
          city: response.data.city || "",
          professionalTitle: response.data.professionalTitle || "",
          organization: response.data.organization || "",
          pathway: response.data.pathway || ""
        });
      } else if (response.statusCode === 401) {
        loadedForUserRef.current = null;
        await refresh();
        setError("Your session expired or needs to be refreshed. Please retry or sign in again.");
      } else {
        setError(response.message || "Failed to load profile data");
      }
    } catch {
      setError("Failed to load profile data");
    } finally {
      setIsLoading(false);
    }
  }, [authStatus, user, profile, refresh]);

  React.useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    setMessage(null);
    setError(null);

    try {
      const response = await nurviaApi.updateProfileDetails({
        firstName: formData.firstName,
        middleName: formData.middleName,
        lastName: formData.lastName,
        displayName: formData.displayName,
        biography: formData.biography,
        phoneNumber: formData.phoneNumber,
        country: formData.country,
        city: formData.city,
        professionalTitle: formData.professionalTitle,
        organization: formData.organization,
        pathway: formData.pathway || undefined
      });

      if (response.success && response.data) {
        setProfile(response.data.profile);
        setMessage("Profile updated successfully!");
        // Refresh auth context to update user data
        await refresh();
      } else {
        setError(response.message || "Failed to update profile");
      }
    } catch {
      setError("Failed to update profile");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setAvatarFile(null);
      setAvatarPreview(null);
      e.target.value = "";
      setError("Please select a JPG, PNG, or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarFile(null);
      setAvatarPreview(null);
      e.target.value = "";
      setError("The avatar image must not exceed 5MB.");
      return;
    }

    setError(null);
    setAvatarFile(file);

    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === "string") {
        setAvatarPreview(event.target.result);
      }
    };
    reader.onerror = () => {
      setAvatarFile(null);
      setAvatarPreview(null);
      setError("Unable to preview the selected image.");
      e.target.value = "";
    };
    reader.readAsDataURL(file);
  };

  const handleUploadAvatar = async () => {
    if (!avatarFile || !user) return;

    setIsUploading(true);
    setMessage(null);
    setError(null);

    try {
      const response = await nurviaApi.uploadAvatar(avatarFile);
      if (response.success && response.data) {
        setMessage("Avatar uploaded successfully!");
        const storageKey = response.data.storageKey;

        setProfile(prev =>
          prev
            ? { ...prev, avatarStorageKey: storageKey }
            : prev
        );

        window.dispatchEvent(new Event("nurvia:avatar-updated"));
        setAvatarFile(null);
        setAvatarPreview(null);
        const fileInput = document.getElementById("avatar-upload") as HTMLInputElement | null;
        if (fileInput) fileInput.value = "";
      } else {
        setError(response.message || "Failed to upload avatar");
      }
    } catch {
      setError("Failed to upload avatar");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!user) return;

    setIsUploading(true);
    setMessage(null);
    setError(null);

    try {
      const response = await nurviaApi.removeAvatar();
      if (response.success) {
        setMessage("Avatar removed successfully!");

        setProfile(prev =>
          prev
            ? { ...prev, avatarStorageKey: undefined }
            : prev
        );

        window.dispatchEvent(new Event("nurvia:avatar-updated"));
        setAvatarFile(null);
        setAvatarPreview(null);
        const fileInput = document.getElementById("avatar-upload") as HTMLInputElement | null;
        if (fileInput) fileInput.value = "";
      } else {
        setError(response.message || "Failed to remove avatar");
      }
    } catch {
      setError("Failed to remove avatar");
    } finally {
      setIsUploading(false);
    }
  };
  if (isLoading) {
    return (
      <LearnerShell>
        <DetailSkeleton fields={6} />
      </LearnerShell>
    );
  }

  return (
    <LearnerShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="space-y-1">
          <h1 className="font-brand text-2xl font-bold text-foreground sm:text-3xl">My Profile</h1>
          <p className="text-sm text-foreground-secondary">Manage your personal profile information and avatar.</p>
        </div>

        {message && (
          <Alert variant="default">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive" className="flex flex-wrap items-center justify-between gap-3">
            <AlertDescription>{error}</AlertDescription>
            {authStatus === "authenticated" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadProfile(true)}
                className="shrink-0 gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            )}
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Profile Info Section */}
          <div className="lg:col-span-2 space-y-6">
            <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
              <h2 className="text-lg font-semibold text-foreground mb-4">Personal Information</h2>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="firstName">First Name *</Label>
                    <Input
                      id="firstName"
                      name="firstName"
                      value={formData.firstName}
                      onChange={handleChange}
                      required
                      maxLength={100}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="middleName">Middle Name</Label>
                    <Input
                      id="middleName"
                      name="middleName"
                      value={formData.middleName}
                      onChange={handleChange}
                      maxLength={100}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="lastName">Last Name *</Label>
                    <Input
                      id="lastName"
                      name="lastName"
                      value={formData.lastName}
                      onChange={handleChange}
                      required
                      maxLength={100}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="displayName">Display Name *</Label>
                    <Input
                      id="displayName"
                      name="displayName"
                      value={formData.displayName}
                      onChange={handleChange}
                      required
                      maxLength={200}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="biography">Biography</Label>
                  <Textarea
                    id="biography"
                    name="biography"
                    value={formData.biography}
                    onChange={handleChange}
                    maxLength={2000}
                    rows={4}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="phoneNumber">Phone Number</Label>
                    <Input
                      id="phoneNumber"
                      name="phoneNumber"
                      value={formData.phoneNumber}
                      onChange={handleChange}
                      maxLength={20}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="country">Country</Label>
                    <Input
                      id="country"
                      name="country"
                      value={formData.country}
                      onChange={handleChange}
                      maxLength={100}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="city">City</Label>
                    <Input
                      id="city"
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      maxLength={100}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="professionalTitle">Professional Title</Label>
                    <Input
                      id="professionalTitle"
                      name="professionalTitle"
                      value={formData.professionalTitle}
                      onChange={handleChange}
                      maxLength={200}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="organization">Organization</Label>
                    <Input
                      id="organization"
                      name="organization"
                      value={formData.organization}
                      onChange={handleChange}
                      maxLength={200}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="pathway">Nursing Pathway</Label>
                    <select
                      id="pathway"
                      name="pathway"
                      value={formData.pathway}
                      onChange={handleChange}
                      className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                    >
                      <option value="">Not declared yet</option>
                      <option value="RN">Registered Nurse (RN)</option>
                      <option value="PN_LPN">Practical / Licensed Practical Nurse (LPN)</option>
                    </select>
                    <p className="text-[11px] text-foreground-muted">
                      Declaring your pathway restricts your examination catalog to matching RN or LPN assessments.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" isLoading={isUpdating} disabled={isUpdating}>
                    {isUpdating ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </section>
          </div>

          {/* Avatar Section */}
          <div className="space-y-6">
            <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
              <h2 className="text-lg font-semibold text-foreground mb-4">Profile Photo</h2>

              <div className="flex flex-col items-center space-y-4">
                <UserAvatar
                  name={formData.displayName || user?.name}
                  avatarUrl={avatarPreview || (profile?.avatarStorageKey ? `/api/avatar/${profile.avatarStorageKey}` : null)}
                  size="lg"
                />

                <div className="w-full space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => document.getElementById('avatar-upload')?.click()}
                      disabled={isUploading}
                    >
                      {isUploading ? "Uploading..." : "Upload Photo"}
                    </Button>
                    <input
                      id="avatar-upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleAvatarChange}
                    />

                    {profile?.avatarStorageKey && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={handleRemoveAvatar}
                        disabled={isUploading}
                      >
                        Remove
                      </Button>
                    )}
                  </div>

                  {avatarPreview && (
                    <div className="mt-2">
                      <p className="text-sm text-foreground-secondary mb-2">Preview:</p>
                      <img
                        src={avatarPreview}
                        alt="Avatar preview"
                        className="w-24 h-24 rounded-full object-cover border border-border"
                      />
                    </div>
                  )}

                  <div className="flex justify-center">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleUploadAvatar}
                      disabled={!avatarFile || isUploading}
                      className="w-full"
                    >
                      {isUploading ? "Saving..." : "Save Avatar"}
                    </Button>
                  </div>

                  <p className="text-xs text-foreground-muted">
                    JPG, PNG, or WebP. Maximum file size 5MB.
                  </p>
                </div>
              </div>
            </section>

            {/* Profile Summary */}
            <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
              <h2 className="text-lg font-semibold text-foreground mb-4">Profile Summary</h2>

              <div className="space-y-3">
                <div>
                  <p className="text-sm text-foreground-secondary">Name</p>
                  <p className="font-medium">{profile?.displayName || user?.name}</p>
                </div>

                <div>
                  <p className="text-sm text-foreground-secondary">Email</p>
                  <p className="font-medium">{user?.email}</p>
                </div>

                <div>
                  <p className="text-sm text-foreground-secondary">Role</p>
                  <p className="font-medium">{user?.role}</p>
                </div>

                <div>
                  <p className="text-sm text-foreground-secondary">Member Since</p>
                  <p className="font-medium">{formatRegistrationDate(profile?.createdAtUtc)}</p>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </LearnerShell>
  );
}
