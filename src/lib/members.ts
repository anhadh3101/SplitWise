export function formatMemberLabel(userId: string, currentUserId: string): string {
  if (userId === currentUserId) return "You";

  const short = userId.includes("|") ? userId.split("|").pop()! : userId;
  return short.length > 12 ? `${short.slice(0, 8)}…` : short;
}
