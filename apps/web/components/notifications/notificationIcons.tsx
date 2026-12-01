import { Award, Bell, BookOpen, Flame, Gift, MessageSquare, Swords, Target, Trophy, Users } from "lucide-react";
import { FlameIcon, GiftIcon, LessonsIcon, MedalIcon, MissionsIcon, TrophyIcon } from "@/../components/GameIcons";

export const notificationIconByName: Record<string, React.ReactNode> = {
  Bell: <Bell size={18} />,
  Target: <MissionsIcon size={18} />,
  Trophy: <TrophyIcon size={18} />,
  Users: <Users size={18} />,
  Gift: <GiftIcon size={18} />,
  Award: <MedalIcon size={18} />,
  BookOpen: <LessonsIcon size={18} />,
  MessageSquare: <MessageSquare size={18} />,
  Flame: <FlameIcon size={18} />,
  Swords: <Swords size={18} />,
};

export function getNotificationIcon(name: string): React.ReactNode {
  return notificationIconByName[name] ?? notificationIconByName.Bell;
}
