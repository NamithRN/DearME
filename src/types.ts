export interface Base {
  id: string;
  createdAt: number;
  updatedAt: number;
  accessedAt?: number;
}

export interface LabeledValue {
  id: string;
  label: string;
  value: string;
}

export interface Identity extends Base {
  fullName: string;
  preferredName: string;
  dob: string;
  location: string;
  occupation: string;
  bio: string;
  emails: LabeledValue[];
  phones: LabeledValue[];
  socials: LabeledValue[];
  custom: LabeledValue[];
}

export const VAULT_CATEGORIES = ["Personal", "Work", "Finance", "Social", "Development", "Shopping", "Other"] as const;

export interface VaultItem extends Base {
  title: string;
  username: string;
  password: string;
  url: string;
  category: string;
  notes: string;
  favorite: boolean;
  passwordChangedAt?: number;
}

export type ProjectStatus = "idea" | "active" | "paused" | "completed";

export interface Project extends Base {
  name: string;
  description: string;
  status: ProjectStatus;
  tech: string[];
  repoUrl: string;
  deployUrl: string;
  deadline: string;
  notes: string;
}

export interface Note extends Base {
  title: string;
  body: string;
  category: string;
  tags: string[];
  pinned: boolean;
  favorite: boolean;
}

export interface Bookmark extends Base {
  title: string;
  url: string;
  description: string;
  category: string;
  tags: string[];
  pinned: boolean;
  favorite: boolean;
}

export type Priority = "low" | "medium" | "high";

export interface Task extends Base {
  title: string;
  notes: string;
  priority: Priority;
  due: string;
  done: boolean;
  completedAt?: number;
}

export interface Goal extends Base {
  title: string;
  date: string; // YYYY-MM-DD
  done: boolean;
}

export interface Reminder extends Base {
  title: string;
  at: string; // datetime-local
  done: boolean;
}

export interface CalendarEvent extends Base {
  title: string;
  start: string; // datetime-local
  location: string;
  notes: string;
}

export interface Prefs extends Base {
  githubUsername: string;
}

export interface CollectionMap {
  identity: Identity;
  vault: VaultItem;
  projects: Project;
  notes: Note;
  bookmarks: Bookmark;
  tasks: Task;
  goals: Goal;
  reminders: Reminder;
  events: CalendarEvent;
  prefs: Prefs;
}

export type CollectionName = keyof CollectionMap;
export const COLLECTIONS: CollectionName[] = ["identity", "vault", "projects", "notes", "bookmarks", "tasks", "goals", "reminders", "events", "prefs"];
