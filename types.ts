export enum MessageSender {
  BOT = 'BOT',
  USER = 'USER',
}

export interface Message {
  id: string;
  text: string;
  sender: MessageSender;
  timestamp: Date;
  isError?: boolean;
}

export interface UserProfile {
  name: string;
  email: string;
  mobile: string;
}

export interface BookPreferences {
  genre: string;
  theme: string;
  audience: string;
  tone: string;
  language: string;
  specialRequests: string;
}

export interface ChapterOutline {
  chapterNumber: number;
  title: string;
  summary: string;
}

export interface BookStructure {
  title: string;
  subtitle: string;
  description: string; // Back cover
  chapters: ChapterOutline[];
}

export interface FullBookContent extends BookStructure {
  content: Record<number, string>; // chapterNumber -> markdown content
}

export enum AppState {
  LANDING = 'LANDING',
  CHATTING_DETAILS = 'CHATTING_DETAILS', // Collecting User Info
  CHATTING_PREFS = 'CHATTING_PREFS', // Collecting Book Info
  GENERATING_OUTLINE = 'GENERATING_OUTLINE',
  REVIEW_OUTLINE = 'REVIEW_OUTLINE',
  GENERATING_BOOK = 'GENERATING_BOOK',
  BOOK_COMPLETE = 'BOOK_COMPLETE',
}

export enum ChatStep {
  NAME = 0,
  EMAIL = 1,
  PHONE = 2,
  GENRE = 3,
  THEME = 4,
  AUDIENCE = 5,
  TONE = 6,
  LANGUAGE = 7,
  SPECIAL = 8,
  CONFIRM_OUTLINE = 9,
  FINISHED = 10,
}