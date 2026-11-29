"use client";

import React from "react";

export function getMemberInitials(fullName?: string | null, email?: string | null): string {
  const source = (fullName || "").trim() || (email || "").split("@")[0] || "M";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function getMemberFirstName(fullName?: string | null, email?: string | null): string {
  const source = (fullName || "").trim();
  if (source) {
    return source.split(/\s+/)[0];
  }
  const emailName = (email || "").split("@")[0];
  return emailName || "Member";
}

interface MemberAvatarProps {
  fullName?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  sizeClass?: string;
  textClass?: string;
}

export const MemberAvatar: React.FC<MemberAvatarProps> = ({
  fullName,
  email,
  avatarUrl,
  sizeClass = "w-9 h-9",
  textClass = "text-xs"
}) => {
  const initials = getMemberInitials(fullName, email);

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={fullName || "Member profile"}
        className={`${sizeClass} rounded-full object-cover border border-[#28DACC]/50 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center font-bold text-white ${textClass} shrink-0 bg-gradient-to-br from-[#673DE6] to-[#28DACC] shadow-sm`}
    >
      {initials}
    </div>
  );
};
