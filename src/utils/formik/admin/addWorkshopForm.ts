import * as Yup from "yup";
import {
  AgeGroupDetails,
  AgeRange,
  WorkshopChapter,
  WorkshopFormValues,
  WorkshopModule,
  WorkshopPlan,
  WorkshopStatus,
  WorkshopVideo,
} from "@/types/workshop";

export const AGE_RANGES: AgeRange[] = ["6-12", "13-19"];
export const PLAN_MONTHS: WorkshopPlan["durationMonths"][] = [1, 3, 6];
export const MAX_MODULES = 24;

export const STATUS_OPTIONS: {
  value: WorkshopStatus;
  label: string;
  hint: string;
}[] = [
  {
    value: "live",
    label: "Live",
    hint: "Shows the full workshop with its modules and videos",
  },
  {
    value: "coming_soon",
    label: "Coming soon",
    hint: "Shows a coming soon card with an enquiry form",
  },
];

/* ---------------------------------- blanks --------------------------------- */

export const emptyVideo = (): WorkshopVideo => ({
  title: "",
  description: "",
  url: "",
  durationMinutes: "",
});

export const emptyChapter = (): WorkshopChapter => ({
  title: "",
  description: "",
  videoUrl: "",
  durationMinutes: "",
});

export const emptyModule = (): WorkshopModule => ({
  title: "",
  description: "",
  chapters: [emptyChapter()],
  conclusion: null,
  activities: [],
  materials: [],
  homework: "",
});

export const emptyAgeGroup = (ageRange: AgeRange): AgeGroupDetails => ({
  ageRange,
  image: null,
  tagline: "",
  taglineDescription: "",
  about: [""],
  tags: [],
  modules: [],
});

const emptyPlans = (): WorkshopPlan[] =>
  PLAN_MONTHS.map((durationMonths) => ({ durationMonths, price: "" }));

export const initialWorkshopValues: WorkshopFormValues = {
  name: "",
  subtitle: "",
  logo: null,
  status: "live",
  displayOrder: 100,
  isActive: true,
  introVideo: emptyVideo(),
  plans: emptyPlans(),
  ageGroups: [],
};

/* -------------------------------- validation ------------------------------- */

const blankToUndefined = (value: unknown, original: unknown) =>
  original === "" || original === null || original === undefined
    ? undefined
    : value;

const minutesField = Yup.number()
  .transform(blankToUndefined)
  .typeError("Enter minutes as a number")
  .min(0, "Minutes can't be negative")
  .optional();

const linkField = Yup.string()
  .trim()
  .url("Paste a full link starting with https://");

const videoShape = {
  title: Yup.string().trim().max(150, "Keep the title under 150 characters"),
  description: Yup.string()
    .trim()
    .max(600, "Keep the description under 600 characters"),
  url: linkField,
  durationMinutes: minutesField,
};

const conclusionSchema = Yup.object({
  ...videoShape,
  title: Yup.string()
    .trim()
    .required("Conclusion title is required")
    .max(150, "Keep the title under 150 characters"),
})
  .nullable()
  .default(null);

const chapterSchema = Yup.object({
  title: Yup.string()
    .trim()
    .required("Chapter title is required")
    .max(150, "Keep the title under 150 characters"),
  description: Yup.string()
    .trim()
    .max(600, "Keep the intro under 600 characters"),
  videoUrl: linkField,
  durationMinutes: minutesField,
});

const moduleSchema = Yup.object({
  title: Yup.string()
    .trim()
    .required("Module title is required")
    .max(150, "Keep the title under 150 characters"),
  description: Yup.string()
    .trim()
    .max(1000, "Keep the description under 1000 characters"),
  chapters: Yup.array().of(chapterSchema).min(1, "Add at least one chapter"),
  conclusion: conclusionSchema,
  activities: Yup.array().of(Yup.string().trim().max(200)),
  materials: Yup.array().of(Yup.string().trim().max(200)),
  homework: Yup.string().trim().max(600, "Keep homework under 600 characters"),
});

const ageGroupSchema = (live: boolean) =>
  Yup.object({
    ageRange: Yup.string().oneOf(AGE_RANGES).required(),
    image: live
      ? Yup.string()
          .nullable()
          .required("Image is required for a live workshop")
      : Yup.string().nullable(),
    tagline: live
      ? Yup.string().trim().required("Tagline is required").max(120)
      : Yup.string().trim().max(120),
    taglineDescription: live
      ? Yup.string().trim().required("Tagline description is required").max(300)
      : Yup.string().trim().max(300),
    about: Yup.array().of(Yup.string().trim().max(1500)),
    tags: Yup.array().of(Yup.string().trim().max(40)),
    modules: Yup.array()
      .of(moduleSchema)
      .max(MAX_MODULES, `You can add up to ${MAX_MODULES} modules`),
  });

const buildSchema = (live: boolean) =>
  Yup.object({
    name: Yup.string()
      .trim()
      .required("Workshop name is required")
      .max(80, "Keep the name under 80 characters"),
    subtitle: Yup.string()
      .trim()
      .required("Subtitle is required")
      .max(120, "Keep the subtitle under 120 characters"),
    logo: live
      ? Yup.string().nullable().required("Logo is required for a live workshop")
      : Yup.string().nullable(),
    status: Yup.string().oneOf(["live", "coming_soon"]).required(),
    displayOrder: Yup.number()
      .typeError("Enter a number")
      .integer("Use a whole number")
      .min(0, "Use 0 or more")
      .required("Display order is required"),
    isActive: Yup.boolean(),
    introVideo: Yup.object(videoShape),
    plans: Yup.array().of(
      Yup.object({
        durationMonths: Yup.number().oneOf(PLAN_MONTHS),
        price: Yup.number()
          .transform(blankToUndefined)
          .typeError("Enter a price in ₹")
          .min(1, "Price must be at least ₹1")
          .optional(),
      }),
    ),
    ageGroups: live
      ? Yup.array()
          .of(ageGroupSchema(true))
          .min(1, "Select at least one age group")
      : Yup.array().of(ageGroupSchema(false)),
  });

// Coming soon workshops only need a name and subtitle
export const workshopValidationSchema = Yup.lazy((values: WorkshopFormValues) =>
  buildSchema(values?.status !== "coming_soon"),
);

export const AddWorkshopFormConfig = () => ({
  initialValues: initialWorkshopValues,
  validationSchema: workshopValidationSchema,
});

/* ----------------------- API document -> form values ----------------------- */

/* eslint-disable @typescript-eslint/no-explicit-any */
const toVideo = (video: any): WorkshopVideo => ({
  title: video?.title ?? "",
  description: video?.description ?? "",
  url: video?.url ?? "",
  durationMinutes: video?.durationMinutes ? video.durationMinutes : "",
});

const toModules = (group: any): WorkshopModule[] => {
  if (Array.isArray(group?.modules) && group.modules.length > 0) {
    return [...group.modules]
      .sort((a, b) => (a.moduleNumber ?? 0) - (b.moduleNumber ?? 0))
      .map((module: any) => ({
        title: module?.title ?? "",
        description: module?.description ?? "",
        chapters: [...(module?.chapters ?? [])]
          .sort((a, b) => (a.chapterNumber ?? 0) - (b.chapterNumber ?? 0))
          .map((chapter: any) => ({
            title: chapter?.title ?? "",
            description: chapter?.description ?? "",
            videoUrl: chapter?.videoUrl ?? "",
            durationMinutes: chapter?.durationMinutes
              ? chapter.durationMinutes
              : "",
          })),
        conclusion:
          module?.conclusion &&
          (module.conclusion.title || module.conclusion.url)
            ? toVideo(module.conclusion)
            : null,
        activities: module?.activities ?? [],
        materials: module?.materials ?? [],
        homework: module?.homework ?? "",
      }));
  }

  // Legacy documents: each week becomes a module, its videos become chapters
  return [...(group?.weeks ?? [])]
    .sort((a, b) => (a.weekNumber ?? 0) - (b.weekNumber ?? 0))
    .map((week: any) => ({
      title: week?.title ?? "",
      description: week?.goal ?? "",
      chapters: (week?.videos ?? []).map((video: any) => ({
        title: video?.title ?? "",
        description: "",
        videoUrl: video?.url ?? "",
        durationMinutes: video?.durationMinutes ? video.durationMinutes : "",
      })),
      conclusion: null,
      activities: week?.activities ?? [],
      materials: week?.materials ?? [],
      homework: week?.homework ?? "",
    }));
};

export const toFormValues = (workshop: any): WorkshopFormValues => ({
  name: workshop?.name ?? "",
  subtitle: workshop?.subtitle ?? "",
  logo: workshop?.logo || null,
  status: workshop?.status === "coming_soon" ? "coming_soon" : "live",
  displayOrder: workshop?.displayOrder ?? 100,
  isActive: workshop?.isActive !== false,
  introVideo: toVideo(workshop?.introVideo),
  plans: PLAN_MONTHS.map((durationMonths) => {
    const plan = (workshop?.plans ?? []).find(
      (p: any) => p.durationMonths === durationMonths,
    );
    return { durationMonths, price: plan?.price ?? "" };
  }),
  ageGroups: (workshop?.ageGroups ?? [])
    .filter((group: any) => AGE_RANGES.includes(group?.ageRange))
    .map((group: any) => ({
      ageRange: group.ageRange as AgeRange,
      image: group.image || null,
      tagline: group.tagline ?? "",
      taglineDescription: group.taglineDescription ?? "",
      about: group.about?.length ? group.about : [""],
      tags: group.tags ?? [],
      modules: toModules(group),
    })),
});
/* eslint-enable @typescript-eslint/no-explicit-any */
