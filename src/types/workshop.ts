export type AgeRange = "6-12" | "13-19";
export type WorkshopStatus = "live" | "coming_soon";

/** Intro video or a module's conclusion video. Empty url = "Video coming soon". */
export interface WorkshopVideo {
  title: string;
  description: string;
  url: string;
  durationMinutes: number | string;
}

/** A chapter inside a module: title, short intro and its video */
export interface WorkshopChapter {
  chapterNumber?: number;
  title: string;
  description: string;
  videoUrl: string;
  durationMinutes: number | string;
}

/** A module replaces the old "week" */
export interface WorkshopModule {
  moduleNumber?: number;
  title: string;
  description: string;
  chapters: WorkshopChapter[];
  conclusion: WorkshopVideo | null;
  activities: string[];
  materials: string[];
  homework: string;
}

export interface AgeGroupDetails {
  ageRange: AgeRange;
  image: string | null;
  tagline: string;
  taglineDescription: string;
  about: string[];
  tags: string[];
  modules: WorkshopModule[];
}

export interface WorkshopPlan {
  durationMonths: 1 | 3 | 6;
  price: number | string;
}

export interface WorkshopFormValues {
  name: string;
  subtitle: string;
  logo: string | null;
  status: WorkshopStatus;
  displayOrder: number | string;
  isActive: boolean;
  introVideo: WorkshopVideo;
  plans: WorkshopPlan[];
  ageGroups: AgeGroupDetails[];
}

/** A workshop document as the API returns it */
export interface WorkshopCategory {
  _id: string;
  name: string;
  subtitle: string;
  logo: string;
  status: WorkshopStatus;
  displayOrder: number;
  isActive: boolean;
  introVideo?: WorkshopVideo | null;
  plans: WorkshopPlan[];
  ageGroups: AgeGroupDetails[];
  createdAt?: string;
  updatedAt?: string;
}

/** Enquiry sent from a "coming soon" card */
export interface WorkshopEnquiry {
  _id: string;
  workshop: string;
  name: string;
  email: string;
  phone: string;
  ageGroup: AgeRange | "";
  message: string;
  status: "new" | "contacted" | "closed";
  createdAt: string;
}
