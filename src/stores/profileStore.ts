import { EMPTY_PROFILE, type Profile, ProfileSchema } from "@/domain/schemas";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistOptions } from "./persist";

interface ProfileState {
  profile: Profile;
  setProfile: (patch: Partial<Profile>) => void;
  reset: () => void;
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      profile: EMPTY_PROFILE,
      setProfile: (patch) =>
        set((s) => ({ profile: ProfileSchema.parse({ ...s.profile, ...patch }) })),
      reset: () => set({ profile: EMPTY_PROFILE }),
    }),
    {
      ...persistOptions<ProfileState, Pick<ProfileState, "profile">>("profile", 1, (s) => ({
        profile: s.profile,
      })),
      merge: (persisted, current) => {
        const parsed = ProfileSchema.safeParse(
          (persisted as { profile?: unknown } | undefined)?.profile,
        );
        return { ...current, profile: parsed.success ? parsed.data : EMPTY_PROFILE };
      },
    },
  ),
);

/** True when the profile has anything that makes condition-aware checks meaningful. */
export function hasProfileData(profile: Profile): boolean {
  return (
    profile.age !== null ||
    profile.sex !== "not-specified" ||
    profile.weightKg !== null ||
    profile.pregnancy !== "not-applicable" ||
    !["unknown", "normal"].includes(profile.kidney) ||
    !["unknown", "normal"].includes(profile.liver) ||
    profile.allergies.length > 0 ||
    profile.conditions.length > 0
  );
}
