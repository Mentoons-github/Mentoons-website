import {
  Formik,
  Field,
  ErrorMessage,
  Form,
  FieldArray,
  FormikHelpers,
  FormikProps,
  FieldArrayRenderProps,
  getIn,
  useFormikContext,
} from "formik";
import { PlusIcon } from "@heroicons/react/24/outline";
import { FaTrash, FaArrowUp, FaArrowDown } from "react-icons/fa";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useAuth } from "@clerk/clerk-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import axios, { AxiosError } from "axios";
import { uploadFile } from "@/redux/fileUploadSlice";
import { AppDispatch } from "@/redux/store";
import { useSubmissionModal } from "@/context/adda/commonModalContext";
import {
  AddWorkshopFormConfig,
  AGE_RANGES,
  MAX_MODULES,
  STATUS_OPTIONS,
  emptyAgeGroup,
  emptyChapter,
  emptyModule,
  emptyVideo,
  toFormValues,
} from "@/utils/formik/admin/addWorkshopForm";
import {
  AgeGroupDetails,
  AgeRange,
  WorkshopFormValues,
  WorkshopModule,
  WorkshopPlan,
  WorkshopVideo,
} from "@/types/workshop";

const inputClass =
  "w-full px-3 sm:px-4 py-2 sm:py-3 text-base rounded-xl bg-white border-2 border-gray-200 text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 hover:border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed";
const labelClass = "block text-base sm:text-lg font-semibold text-gray-900";
const subLabelClass = "block text-sm font-medium text-gray-700";
const hintClass = "text-sm text-gray-500";
const errorClass = "text-red-500 text-sm font-medium";
const addBtnClass =
  "w-full sm:w-auto px-4 sm:px-6 py-2 sm:py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl hover:from-green-600 hover:to-emerald-600 transition-all duration-200 flex items-center justify-center gap-2 font-medium shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed";
const removeBtnClass =
  "px-4 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-all duration-200 flex items-center justify-center gap-2 font-medium shadow disabled:opacity-50 disabled:cursor-not-allowed";
const moveBtnClass =
  "p-2 rounded-lg border-2 border-gray-200 bg-white text-gray-700 hover:border-green-400 disabled:opacity-40 disabled:cursor-not-allowed";

type SetFieldValue = (field: string, value: unknown) => void;

/* ---------------------------------- helpers --------------------------------- */

const planPreview = (plans: WorkshopPlan[], plan: WorkshopPlan): string => {
  const price = Number(plan.price);
  if (!price) return "Leave empty if this plan isn't offered";
  const perMonth = Math.round(price / plan.durationMonths);
  const base = Number(plans.find((p) => p.durationMonths === 1)?.price);
  const save =
    base && plan.durationMonths > 1
      ? Math.max(0, Math.round((1 - perMonth / base) * 100))
      : 0;
  const parts: string[] = [];
  if (plan.durationMonths > 1)
    parts.push(`₹${perMonth.toLocaleString("en-IN")} a month`);
  if (save > 0) parts.push(`Save ${save}%`);
  return parts.join(", ");
};

const toMinutes = (value: number | string): number =>
  Math.max(0, Number(value) || 0);

const cleanList = (list: string[]) =>
  list.map((item) => item.trim()).filter(Boolean);

const cleanVideo = (video: WorkshopVideo) => ({
  title: video.title.trim(),
  description: video.description.trim(),
  url: video.url.trim(),
  durationMinutes: toMinutes(video.durationMinutes),
});

const cleanModule = (module: WorkshopModule) => ({
  title: module.title.trim(),
  description: module.description.trim(),
  chapters: module.chapters.map((chapter) => ({
    title: chapter.title.trim(),
    description: chapter.description.trim(),
    videoUrl: chapter.videoUrl.trim(),
    durationMinutes: toMinutes(chapter.durationMinutes),
  })),
  conclusion: module.conclusion ? cleanVideo(module.conclusion) : null,
  activities: cleanList(module.activities),
  materials: cleanList(module.materials),
  homework: module.homework.trim(),
});

/**
 * Safe replacement for <ErrorMessage> on array / object level fields.
 * Only string errors are rendered; nested errors show on the child fields.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ArrayLevelError: React.FC<{ name: string }> = ({ name }) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { errors, touched, submitCount } = useFormikContext<any>();
  const error = getIn(errors, name);
  const isTouched = getIn(touched, name);

  if (typeof error !== "string") return null;
  if (!isTouched && submitCount === 0) return null;

  return <div className={errorClass}>{error}</div>;
};

/* ------------------------------ small components ---------------------------- */

interface StringListFieldProps {
  name: string;
  label: string;
  values: string[];
  placeholder: string;
  addLabel: string;
  multiline?: boolean;
  disabled: boolean;
}

const StringListField: React.FC<StringListFieldProps> = ({
  name,
  label,
  values,
  placeholder,
  addLabel,
  multiline = false,
  disabled,
}) => (
  <div className="space-y-3">
    <label className={labelClass}>{label}</label>
    <FieldArray name={name}>
      {({ push, remove }: FieldArrayRenderProps) => (
        <div className="space-y-3">
          {values.map((_, index) => (
            <div key={index} className="space-y-1">
              <div className="flex gap-2 items-start">
                <Field
                  name={`${name}[${index}]`}
                  as={multiline ? "textarea" : "input"}
                  rows={multiline ? 3 : undefined}
                  placeholder={`${placeholder} ${index + 1}`}
                  disabled={disabled}
                  className={`${inputClass} flex-1`}
                />
                <button
                  type="button"
                  onClick={() => remove(index)}
                  disabled={disabled}
                  className={removeBtnClass}
                  aria-label={`Remove ${placeholder} ${index + 1}`}
                >
                  <FaTrash className="w-4 h-4" />
                </button>
              </div>
              <ErrorMessage
                name={`${name}[${index}]`}
                component="div"
                className={errorClass}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => push("")}
            disabled={disabled}
            className={addBtnClass}
          >
            <PlusIcon className="w-5 h-5" />
            {addLabel}
          </button>
        </div>
      )}
    </FieldArray>
    <ArrayLevelError name={name} />
  </div>
);

interface ImagePickerProps {
  label: string;
  value: string | null;
  disabled: boolean;
  onSelect: (file: File) => void;
  onClear: () => void;
}

const ImagePicker: React.FC<ImagePickerProps> = ({
  label,
  value,
  disabled,
  onSelect,
  onClear,
}) => (
  <div className="space-y-3">
    <label className={labelClass}>{label}</label>
    <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-6">
      <div
        className={`relative flex items-center justify-center w-full sm:w-48 h-48 border-2 border-dashed border-gray-300 rounded-xl hover:border-green-400 bg-gray-50 hover:bg-green-50 group cursor-pointer ${
          disabled ? "opacity-50 cursor-not-allowed" : ""
        }`}
      >
        <input
          type="file"
          accept="image/*"
          disabled={disabled}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
            const file = event.target.files?.[0];
            if (file) onSelect(file);
            event.target.value = "";
          }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        />
        <div className="text-center">
          <PlusIcon className="w-10 h-10 text-gray-400 group-hover:text-green-500 mx-auto mb-2" />
          <p className="text-gray-600 font-medium text-sm">
            Click to upload image
          </p>
          <p className="text-xs text-gray-500 mt-1">PNG, JPG, GIF up to 10MB</p>
        </div>
      </div>
      {value && (
        <div className="relative group">
          <img
            src={value}
            alt={label}
            className="w-full sm:w-48 h-48 object-cover rounded-xl shadow-lg"
          />
          <button
            type="button"
            onClick={onClear}
            disabled={disabled}
            className="absolute -top-2 -right-2 p-2 bg-red-500 text-white rounded-full hover:bg-red-600 shadow-lg disabled:opacity-50"
            aria-label="Remove image"
          >
            <FaTrash className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  </div>
);

/** Title, minutes, short description and video link for one video */
const VideoFields: React.FC<{
  name: string;
  urlKey?: "url" | "videoUrl";
  disabled: boolean;
  titlePlaceholder: string;
  descriptionPlaceholder: string;
}> = ({
  name,
  urlKey = "url",
  disabled,
  titlePlaceholder,
  descriptionPlaceholder,
}) => (
  <div className="space-y-2">
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      <div className="sm:col-span-2 space-y-1">
        <label className={subLabelClass}>Title</label>
        <Field
          name={`${name}.title`}
          type="text"
          placeholder={titlePlaceholder}
          disabled={disabled}
          className={inputClass}
        />
        <ErrorMessage
          name={`${name}.title`}
          component="div"
          className={errorClass}
        />
      </div>
      <div className="space-y-1">
        <label className={subLabelClass}>Minutes (optional)</label>
        <Field
          name={`${name}.durationMinutes`}
          type="number"
          min={0}
          placeholder="12"
          disabled={disabled}
          className={inputClass}
        />
        <ErrorMessage
          name={`${name}.durationMinutes`}
          component="div"
          className={errorClass}
        />
      </div>
    </div>
    <div className="space-y-1">
      <label className={subLabelClass}>Short intro</label>
      <Field
        name={`${name}.description`}
        as="textarea"
        rows={2}
        placeholder={descriptionPlaceholder}
        disabled={disabled}
        className={inputClass}
      />
      <ErrorMessage
        name={`${name}.description`}
        component="div"
        className={errorClass}
      />
    </div>
    <div className="space-y-1">
      <label className={subLabelClass}>Video link</label>
      <Field
        name={`${name}.${urlKey}`}
        type="url"
        placeholder="https://drive.google.com/file/d/.../view (leave empty for 'Video coming soon')"
        disabled={disabled}
        className={inputClass}
      />
      <ErrorMessage
        name={`${name}.${urlKey}`}
        component="div"
        className={errorClass}
      />
    </div>
  </div>
);

/* --------------------------------- module block ------------------------------ */

interface ModuleSectionProps {
  base: string;
  module: WorkshopModule;
  index: number;
  total: number;
  disabled: boolean;
  setFieldValue: SetFieldValue;
  onRemove: () => void;
  onMove: (to: number) => void;
}

const ModuleSection: React.FC<ModuleSectionProps> = ({
  base,
  module,
  index,
  total,
  disabled,
  setFieldValue,
  onRemove,
  onMove,
}) => (
  <div className="border-2 border-gray-200 p-4 rounded-xl bg-white space-y-5">
    <div className="flex flex-wrap justify-between items-center gap-2">
      <h4 className="text-lg font-semibold text-gray-900">
        Module {index + 1}
        {module.title ? `: ${module.title}` : ""}
      </h4>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onMove(index - 1)}
          disabled={disabled || index === 0}
          className={moveBtnClass}
          aria-label={`Move module ${index + 1} up`}
        >
          <FaArrowUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onMove(index + 1)}
          disabled={disabled || index === total - 1}
          className={moveBtnClass}
          aria-label={`Move module ${index + 1} down`}
        >
          <FaArrowDown className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className={removeBtnClass}
        >
          <FaTrash className="w-4 h-4" />
          Remove Module
        </button>
      </div>
    </div>

    <div className="space-y-2">
      <label className={subLabelClass}>Module title</label>
      <Field
        name={`${base}.title`}
        type="text"
        placeholder="The Story of Music"
        disabled={disabled}
        className={inputClass}
      />
      <ErrorMessage
        name={`${base}.title`}
        component="div"
        className={errorClass}
      />
    </div>

    <div className="space-y-2">
      <label className={subLabelClass}>Module description</label>
      <Field
        name={`${base}.description`}
        as="textarea"
        rows={2}
        placeholder="What children will explore in this module"
        disabled={disabled}
        className={inputClass}
      />
      <ErrorMessage
        name={`${base}.description`}
        component="div"
        className={errorClass}
      />
    </div>

    {/* Chapters */}
    <div className="space-y-3">
      <div>
        <label className={labelClass}>Chapters</label>
        <p className={hintClass}>
          Chapters show in this order on the website. Google Drive videos must
          be shared as “Anyone with the link” to play.
        </p>
      </div>
      <FieldArray name={`${base}.chapters`}>
        {({ push, remove, move }: FieldArrayRenderProps) => (
          <div className="space-y-3">
            {module.chapters.map((_, chapterIndex) => (
              <div
                key={chapterIndex}
                className="border rounded-xl p-3 bg-gray-50 space-y-3"
              >
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <p className="font-semibold text-gray-900">
                    Chapter {chapterIndex + 1}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => move(chapterIndex, chapterIndex - 1)}
                      disabled={disabled || chapterIndex === 0}
                      className={moveBtnClass}
                      aria-label={`Move chapter ${chapterIndex + 1} up`}
                    >
                      <FaArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(chapterIndex, chapterIndex + 1)}
                      disabled={
                        disabled || chapterIndex === module.chapters.length - 1
                      }
                      className={moveBtnClass}
                      aria-label={`Move chapter ${chapterIndex + 1} down`}
                    >
                      <FaArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(chapterIndex)}
                      disabled={disabled}
                      className={removeBtnClass}
                      aria-label={`Remove chapter ${chapterIndex + 1}`}
                    >
                      <FaTrash className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <VideoFields
                  name={`${base}.chapters[${chapterIndex}]`}
                  urlKey="videoUrl"
                  disabled={disabled}
                  titlePlaceholder="What Is Music?"
                  descriptionPlaceholder="A line or two about what this chapter covers"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => push(emptyChapter())}
              disabled={disabled}
              className={addBtnClass}
            >
              <PlusIcon className="w-5 h-5" />
              Add Chapter {module.chapters.length + 1}
            </button>
          </div>
        )}
      </FieldArray>
      <ArrayLevelError name={`${base}.chapters`} />
    </div>

    {/* Conclusion */}
    <div className="space-y-3">
      <label className={labelClass}>Conclusion video</label>
      {module.conclusion ? (
        <div className="border rounded-xl p-3 bg-amber-50 space-y-3">
          <VideoFields
            name={`${base}.conclusion`}
            disabled={disabled}
            titlePlaceholder="Conclusion"
            descriptionPlaceholder="Wrap up what the module covered"
          />
          <button
            type="button"
            onClick={() => setFieldValue(`${base}.conclusion`, null)}
            disabled={disabled}
            className={removeBtnClass}
          >
            <FaTrash className="w-4 h-4" />
            Remove Conclusion
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() =>
            setFieldValue(`${base}.conclusion`, {
              ...emptyVideo(),
              title: "Conclusion",
            })
          }
          disabled={disabled}
          className={addBtnClass}
        >
          <PlusIcon className="w-5 h-5" />
          Add Conclusion Video
        </button>
      )}
    </div>

    <StringListField
      name={`${base}.activities`}
      label="What we will do (optional)"
      values={module.activities}
      placeholder="Activity"
      addLabel="Add Activity"
      disabled={disabled}
    />

    <StringListField
      name={`${base}.materials`}
      label="Keep these ready (optional)"
      values={module.materials}
      placeholder="Item"
      addLabel="Add Item"
      disabled={disabled}
    />

    <div className="space-y-2">
      <label className={subLabelClass}>Homework (optional)</label>
      <Field
        name={`${base}.homework`}
        as="textarea"
        rows={2}
        placeholder="Hum one song from each decade and tell a family member which you liked best."
        disabled={disabled}
        className={inputClass}
      />
      <ErrorMessage
        name={`${base}.homework`}
        component="div"
        className={errorClass}
      />
    </div>
  </div>
);

/* ------------------------------- age group block ---------------------------- */

interface AgeGroupSectionProps {
  group: AgeGroupDetails;
  index: number;
  live: boolean;
  disabled: boolean;
  setFieldValue: SetFieldValue;
  onImageSelect: (file: File) => void;
  onImageClear: () => void;
}

const AgeGroupSection: React.FC<AgeGroupSectionProps> = ({
  group,
  index,
  live,
  disabled,
  setFieldValue,
  onImageSelect,
  onImageClear,
}) => {
  const base = `ageGroups[${index}]`;
  const optional = live ? "" : " (optional)";

  return (
    <div className="space-y-6 border-2 border-green-200 rounded-2xl p-4 sm:p-6 bg-green-50/40">
      <h3 className="text-xl font-semibold text-gray-900">
        Details for ages {group.ageRange}
      </h3>

      <ImagePicker
        label={`Workshop image for ages ${group.ageRange}${optional}`}
        value={group.image}
        disabled={disabled}
        onSelect={onImageSelect}
        onClear={onImageClear}
      />
      <ErrorMessage
        name={`${base}.image`}
        component="div"
        className={errorClass}
      />

      <div className="space-y-3">
        <label htmlFor={`${base}.tagline`} className={labelClass}>
          Tagline{optional}
        </label>
        <Field
          id={`${base}.tagline`}
          name={`${base}.tagline`}
          type="text"
          placeholder="Find your rhythm."
          disabled={disabled}
          className={inputClass}
        />
        <ErrorMessage
          name={`${base}.tagline`}
          component="div"
          className={errorClass}
        />
      </div>

      <div className="space-y-3">
        <label htmlFor={`${base}.taglineDescription`} className={labelClass}>
          Tagline description{optional}
        </label>
        <Field
          id={`${base}.taglineDescription`}
          name={`${base}.taglineDescription`}
          as="textarea"
          rows={3}
          placeholder="Sing, clap and explore sounds while discovering where music comes from."
          disabled={disabled}
          className={inputClass}
        />
        <ErrorMessage
          name={`${base}.taglineDescription`}
          component="div"
          className={errorClass}
        />
      </div>

      <StringListField
        name={`${base}.about`}
        label="What's it about? (paragraphs)"
        values={group.about}
        placeholder="Paragraph"
        addLabel="Add Paragraph"
        multiline
        disabled={disabled}
      />

      <StringListField
        name={`${base}.tags`}
        label="Tags"
        values={group.tags}
        placeholder="Tag"
        addLabel="Add Tag"
        disabled={disabled}
      />

      {/* Modules */}
      <div className="space-y-4">
        <div>
          <label className={labelClass}>Modules</label>
          <p className={hintClass}>
            Each module holds chapters (title, short intro and video) and an
            optional conclusion video. You can add more modules later by editing
            the workshop.
          </p>
        </div>
        <FieldArray name={`${base}.modules`}>
          {({ push, remove, move }: FieldArrayRenderProps) => (
            <div className="space-y-4">
              {group.modules.map((module, moduleIndex) => (
                <ModuleSection
                  key={moduleIndex}
                  base={`${base}.modules[${moduleIndex}]`}
                  module={module}
                  index={moduleIndex}
                  total={group.modules.length}
                  disabled={disabled}
                  setFieldValue={setFieldValue}
                  onRemove={() => remove(moduleIndex)}
                  onMove={(to) => move(moduleIndex, to)}
                />
              ))}

              {group.modules.length < MAX_MODULES && (
                <button
                  type="button"
                  onClick={() => push(emptyModule())}
                  disabled={disabled}
                  className={addBtnClass}
                >
                  <PlusIcon className="w-5 h-5" />
                  Add Module {group.modules.length + 1}
                </button>
              )}
            </div>
          )}
        </FieldArray>
        <ArrayLevelError name={`${base}.modules`} />
      </div>
    </div>
  );
};

/* ------------------------------------ page ---------------------------------- */

const AddWorkshop: React.FC = () => {
  const [searchParams] = useSearchParams();
  const workshopId = searchParams.get("workshopId");
  const { initialValues, validationSchema } = AddWorkshopFormConfig();
  const dispatch = useDispatch<AppDispatch>();
  const { showModal, hideModal } = useSubmissionModal();
  const { getToken } = useAuth();

  // Keys: "logo" and "age-6-12" / "age-13-19"
  const [imageFiles, setImageFiles] = useState<Map<string, File>>(new Map());
  const [formInitialValues, setFormInitialValues] =
    useState<WorkshopFormValues>(initialValues);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchWorkshop = async () => {
      if (!workshopId) return;
      try {
        const token = await getToken();
        if (!token) throw new Error("Authentication token not found");

        const response = await axios.get(
          `${import.meta.env.VITE_PROD_URL}/workshop/workshop-data/${workshopId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          },
        );

        setFormInitialValues(toFormValues(response.data.workshop));
        setImageFiles(new Map());
      } catch (error) {
        console.error("Failed to fetch workshop:", error);
        toast.error("Failed to load workshop data. Please try again.");
      }
    };

    fetchWorkshop();
  }, [workshopId, getToken]);

  const selectImage =
    (key: string, path: string, setFieldValue: SetFieldValue) =>
    (file: File) => {
      setImageFiles((prev) => new Map(prev).set(key, file));
      const reader = new FileReader();
      reader.onload = (event) =>
        setFieldValue(path, event.target?.result as string);
      reader.readAsDataURL(file);
    };

  const clearImage =
    (key: string, path: string, setFieldValue: SetFieldValue) => () => {
      setImageFiles((prev) => {
        const next = new Map(prev);
        next.delete(key);
        return next;
      });
      setFieldValue(path, null);
    };

  const handleSubmit = async (
    values: WorkshopFormValues,
    { resetForm }: FormikHelpers<WorkshopFormValues>,
  ) => {
    const isLive = values.status === "live";
    try {
      setIsSubmitting(true);
      showModal({
        isSubmitting: true,
        currentStep: "uploading",
        message: "Getting authentication...",
      });

      const token = await getToken();
      if (!token) throw new Error("Authentication token not found");

      const upload = async (file: File, label: string): Promise<string> => {
        showModal({
          isSubmitting: true,
          currentStep: "uploading",
          message: `Uploading ${label}...`,
        });
        const result = await dispatch(
          uploadFile({ file, getToken: () => Promise.resolve(token) }),
        ).unwrap();
        return result.data.fileDetails.url;
      };

      // Logo (only required for live workshops)
      let logoUrl = values.logo;
      const logoFile = imageFiles.get("logo");
      if (logoFile) logoUrl = await upload(logoFile, "workshop logo");
      if (!logoUrl && isLive) throw new Error("Workshop logo is required");

      // One image per age group
      const ageGroups = await Promise.all(
        values.ageGroups.map(async (group) => {
          let imageUrl = group.image;
          const file = imageFiles.get(`age-${group.ageRange}`);
          if (file)
            imageUrl = await upload(file, `image for ${group.ageRange}`);
          if (!imageUrl && isLive) {
            throw new Error(
              `Image is required for age group ${group.ageRange}`,
            );
          }
          return {
            ageRange: group.ageRange,
            image: imageUrl ?? "",
            tagline: group.tagline.trim(),
            taglineDescription: group.taglineDescription.trim(),
            about: cleanList(group.about),
            tags: cleanList(group.tags),
            modules: group.modules.map(cleanModule),
          };
        }),
      );

      const payload = {
        name: values.name.trim(),
        subtitle: values.subtitle.trim(),
        logo: logoUrl ?? "",
        status: values.status,
        displayOrder: Number(values.displayOrder) || 0,
        isActive: values.isActive,
        introVideo: cleanVideo(values.introVideo),
        plans: values.plans
          .filter((plan) => Number(plan.price) > 0)
          .map((plan) => ({
            durationMonths: plan.durationMonths,
            price: Number(plan.price),
          })),
        ageGroups,
      };

      showModal({
        isSubmitting: true,
        currentStep: "saving",
        message: workshopId ? "Updating workshop..." : "Creating workshop...",
      });

      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      };

      if (workshopId) {
        await axios.put(
          `${import.meta.env.VITE_PROD_URL}/workshop/edit/${workshopId}`,
          payload,
          config,
        );
      } else {
        await axios.post(
          `${import.meta.env.VITE_PROD_URL}/workshop/add-workshop`,
          payload,
          config,
        );
      }

      const doneMessage = workshopId
        ? "Workshop updated successfully!"
        : "Workshop created successfully!";
      showModal({
        isSubmitting: false,
        currentStep: "success",
        message: doneMessage,
      });
      toast.success(doneMessage);

      setTimeout(() => {
        if (!workshopId) {
          resetForm();
          setImageFiles(new Map());
        }
        hideModal();
        setIsSubmitting(false);
      }, 2000);
    } catch (error: unknown) {
      console.error("Submission failed:", error);
      const reason =
        error instanceof AxiosError
          ? (error.response?.data?.message ?? error.response?.data?.error)
          : error instanceof Error
            ? error.message
            : "An unknown error occurred";
      showModal({
        isSubmitting: false,
        currentStep: "error",
        message: workshopId
          ? "Failed to update workshop"
          : "Failed to create workshop",
        error: reason,
      });
      toast.error(
        reason ||
          (workshopId
            ? "Failed to update workshop. Please try again."
            : "Failed to create workshop. Please try again."),
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-gray-100 p-2 sm:p-4 md:p-6 lg:p-8">
      <div className="mb-6 sm:mb-8 text-center sm:text-left">
        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          {workshopId ? "Edit" : "Add New"} Workshop
        </h1>
      </div>

      <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
        <div className="bg-gradient-to-r from-green-600 to-emerald-600 p-4 sm:p-6">
          <h2 className="text-xl sm:text-2xl font-semibold text-white">
            Workshop Details
          </h2>
          <p className="text-green-100 mt-1 text-sm sm:text-base">
            Fill in the information below to {workshopId ? "edit" : "create"}{" "}
            your workshop
          </p>
        </div>

        <div className="p-4 sm:p-6 md:p-8">
          <Formik
            initialValues={formInitialValues}
            validationSchema={validationSchema}
            enableReinitialize={true}
            onSubmit={handleSubmit}
          >
            {({ values, setFieldValue }: FormikProps<WorkshopFormValues>) => {
              const live = values.status === "live";
              const optional = live ? "" : " (optional)";
              return (
                <Form className="space-y-8">
                  {/* Basic details */}
                  <div className="space-y-3">
                    <label htmlFor="name" className={labelClass}>
                      Workshop Name
                    </label>
                    <Field
                      id="name"
                      name="name"
                      type="text"
                      placeholder="Swar"
                      disabled={isSubmitting}
                      className={inputClass}
                    />
                    <ErrorMessage
                      name="name"
                      component="div"
                      className={errorClass}
                    />
                  </div>

                  <div className="space-y-3">
                    <label htmlFor="subtitle" className={labelClass}>
                      Subtitle
                    </label>
                    <Field
                      id="subtitle"
                      name="subtitle"
                      type="text"
                      placeholder="Music Workshop"
                      disabled={isSubmitting}
                      className={inputClass}
                    />
                    <ErrorMessage
                      name="subtitle"
                      component="div"
                      className={errorClass}
                    />
                  </div>

                  {/* Status + order */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2 space-y-3">
                      <label className={labelClass}>
                        Status on the website
                      </label>
                      <div
                        role="radiogroup"
                        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                      >
                        {STATUS_OPTIONS.map((option) => (
                          <label
                            key={option.value}
                            className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer ${
                              values.status === option.value
                                ? "border-green-500 bg-green-50"
                                : "border-gray-200 bg-gray-50 hover:border-green-300"
                            } ${isSubmitting ? "opacity-50 cursor-not-allowed" : ""}`}
                          >
                            <Field
                              type="radio"
                              name="status"
                              value={option.value}
                              disabled={isSubmitting}
                              className="mt-1 w-4 h-4 text-green-600 focus:ring-green-500"
                            />
                            <span>
                              <span className="block font-semibold text-gray-900">
                                {option.label}
                              </span>
                              <span className="block text-sm text-gray-600">
                                {option.hint}
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-3">
                      <label htmlFor="displayOrder" className={labelClass}>
                        Display order
                      </label>
                      <Field
                        id="displayOrder"
                        name="displayOrder"
                        type="number"
                        min={0}
                        disabled={isSubmitting}
                        className={inputClass}
                      />
                      <p className={hintClass}>
                        Lower numbers show first. Swar is 1, Comic Making is 2.
                      </p>
                      <ErrorMessage
                        name="displayOrder"
                        component="div"
                        className={errorClass}
                      />
                    </div>
                  </div>

                  <div>
                    <ImagePicker
                      label={`Workshop Logo${optional}`}
                      value={values.logo}
                      disabled={isSubmitting}
                      onSelect={selectImage("logo", "logo", setFieldValue)}
                      onClear={clearImage("logo", "logo", setFieldValue)}
                    />
                    <ErrorMessage
                      name="logo"
                      component="div"
                      className={errorClass}
                    />
                  </div>

                  <label className="flex items-center gap-3 cursor-pointer">
                    <Field
                      type="checkbox"
                      name="isActive"
                      disabled={isSubmitting}
                      className="w-5 h-5 rounded text-green-600 border-2 border-gray-300 focus:ring-green-500"
                    />
                    <span className="text-gray-900 font-medium">
                      Active (visible on the website)
                    </span>
                  </label>

                  {/* Intro video */}
                  <div className="space-y-3 border-2 border-gray-200 rounded-2xl p-4 sm:p-6">
                    <div>
                      <label className={labelClass}>
                        Intro video (optional)
                      </label>
                      <p className={hintClass}>
                        Plays before Module 1, for every age group.
                      </p>
                    </div>
                    <VideoFields
                      name="introVideo"
                      disabled={isSubmitting}
                      titlePlaceholder="Welcome to Swar"
                      descriptionPlaceholder="What children will find in this workshop"
                    />
                  </div>

                  {/* Plans */}
                  <div className="space-y-3">
                    <label className={labelClass}>Plans (optional)</label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {values.plans.map((plan, planIndex) => (
                        <div
                          key={plan.durationMonths}
                          className="border-2 border-gray-200 rounded-xl p-4 bg-gray-50 space-y-2"
                        >
                          <p className="font-semibold text-gray-900">
                            {plan.durationMonths}{" "}
                            {plan.durationMonths === 1 ? "Month" : "Months"}
                          </p>
                          <Field
                            name={`plans[${planIndex}].price`}
                            type="number"
                            min={1}
                            placeholder="Price in ₹"
                            disabled={isSubmitting}
                            className={inputClass}
                          />
                          <ErrorMessage
                            name={`plans[${planIndex}].price`}
                            component="div"
                            className={errorClass}
                          />
                          <p className="text-sm text-gray-500 min-h-[1.25rem]">
                            {planPreview(values.plans, plan)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Age groups */}
                  <div className="space-y-3">
                    <label className={labelClass}>
                      Target Age Groups{optional}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      {AGE_RANGES.map((age: AgeRange) => (
                        <label
                          key={age}
                          className={`flex items-center gap-3 p-4 rounded-xl border-2 border-gray-200 hover:border-green-300 cursor-pointer bg-gray-50 hover:bg-green-50 ${
                            isSubmitting ? "opacity-50 cursor-not-allowed" : ""
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={values.ageGroups.some(
                              (g) => g.ageRange === age,
                            )}
                            disabled={isSubmitting}
                            onChange={(
                              event: React.ChangeEvent<HTMLInputElement>,
                            ) => {
                              if (event.target.checked) {
                                const next = [
                                  ...values.ageGroups,
                                  emptyAgeGroup(age),
                                ].sort(
                                  (a, b) =>
                                    AGE_RANGES.indexOf(a.ageRange) -
                                    AGE_RANGES.indexOf(b.ageRange),
                                );
                                setFieldValue("ageGroups", next);
                              } else {
                                setFieldValue(
                                  "ageGroups",
                                  values.ageGroups.filter(
                                    (g) => g.ageRange !== age,
                                  ),
                                );
                                setImageFiles((prev) => {
                                  const next = new Map(prev);
                                  next.delete(`age-${age}`);
                                  return next;
                                });
                              }
                            }}
                            className="w-5 h-5 rounded text-green-600 border-2 border-gray-300 focus:ring-green-500"
                          />
                          <span className="text-gray-900 font-medium">
                            {age} years old
                          </span>
                        </label>
                      ))}
                    </div>
                    <ArrayLevelError name="ageGroups" />
                  </div>

                  {values.ageGroups.map((group, index) => {
                    const imageKey = `age-${group.ageRange}`;
                    const imagePath = `ageGroups[${index}].image`;
                    return (
                      <AgeGroupSection
                        key={group.ageRange}
                        group={group}
                        index={index}
                        live={live}
                        disabled={isSubmitting}
                        setFieldValue={setFieldValue}
                        onImageSelect={selectImage(
                          imageKey,
                          imagePath,
                          setFieldValue,
                        )}
                        onImageClear={clearImage(
                          imageKey,
                          imagePath,
                          setFieldValue,
                        )}
                      />
                    );
                  })}

                  {/* Submit */}
                  <div className="pt-4 sm:pt-6">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 sm:py-4 text-lg sm:text-xl font-bold text-white bg-gradient-to-r from-green-600 to-emerald-600 rounded-xl transition-all duration-300 hover:from-green-700 hover:to-emerald-700 focus:outline-none focus:ring-4 focus:ring-green-500 focus:ring-opacity-50 shadow-xl hover:shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting
                        ? "Processing..."
                        : workshopId
                          ? "Update Workshop"
                          : "Create Workshop"}
                    </button>
                  </div>
                </Form>
              );
            }}
          </Formik>
        </div>
      </div>
    </div>
  );
};

export default AddWorkshop;
