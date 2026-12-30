import { api } from "@/api/axiosInstance/axiosInstance";

export type WorkshopEnrollment = {
  orderId: string;
  workshop: string;
  workshopSlug: string;
  ageGroup: "6-12" | "13-19";
  planId: string;
  sessions?: number;
  childName: string;
  slotDate?: string;
  slotTime?: string;
  status: "PENDING" | "SUCCESS" | "FAILURE" | "ABORTED" | "INVALID";
  startsAt?: string;
  expiresAt?: string;
};

export type LearningVideo = {
  title: string;
  description: string;
  url: string;
  durationMinutes: number;
  durationSeconds: number;
};

export type LearningChapter = {
  chapterNumber: number;
  title: string;
  description: string;
  videoUrl: string;
  durationMinutes: number;
  durationSeconds: number;
};

export type LearningModule = {
  moduleNumber: number;
  title: string;
  description: string;
  chapters: LearningChapter[];
  conclusion?: LearningVideo | null;
  activities: string[];
  materials: string[];
  homework: string;
};

export type LearningContent = {
  enrollment: WorkshopEnrollment;
  workshop: {
    name: string;
    subtitle: string;
    logo: string;
    introVideo?: LearningVideo;
    kit?: {
      number: number;
      heading: string;
      title: string;
      category: string;
      inclusions: string[];
    } | null;
    ageGroup: {
      ageRange: "6-12" | "13-19";
      image: string;
      tagline: string;
      taglineDescription: string;
      about: string[];
      tags: string[];
      modules: LearningModule[];
    } | null;
  };
};

const BASE = "/workshop";

type AgeGroup = WorkshopEnrollment["ageGroup"];

export const fetchLearningContent = async (
  workshop: string,
  ageGroup?: AgeGroup,
): Promise<LearningContent> => {
  const res = await api.get(`${BASE}/learn/${encodeURIComponent(workshop)}`, {
    params: ageGroup ? { ageGroup } : undefined,
  });
  return res.data;
};

export const checkWorkshopAccess = async (
  workshop: string,
  ageGroup?: AgeGroup,
): Promise<{ hasAccess: boolean; enrollment: WorkshopEnrollment | null }> => {
  const res = await api.get(`${BASE}/check/${encodeURIComponent(workshop)}`, {
    params: ageGroup ? { ageGroup } : undefined,
  });
  return {
    hasAccess: !!res.data?.hasAccess,
    enrollment: res.data?.enrollment ?? null,
  };
};

export const fetchWorkshopOrder = async (
  orderId: string,
): Promise<WorkshopEnrollment | null> => {
  const res = await api.get(`${BASE}/order/${encodeURIComponent(orderId)}`);
  return res.data?.enrollment ?? null;
};

export const fetchMyWorkshops = async (): Promise<WorkshopEnrollment[]> => {
  const res = await api.get(`${BASE}/mine`);
  return res.data?.enrollments ?? [];
};
