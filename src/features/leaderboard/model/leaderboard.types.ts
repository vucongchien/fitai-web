export interface LeaderboardEntryVM {
  rank: number;
  userId: string;
  displayName: string;
  avatarUrl: string;
  xp: number;
  level: number | null;
  isCurrentUser: boolean;
}

export interface LeaderboardDataVM {
  topEntries: LeaderboardEntryVM[];
  podium: LeaderboardEntryVM[];
  rankedList: LeaderboardEntryVM[];
  myStanding: LeaderboardEntryVM | null;
}
