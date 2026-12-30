import React, { useEffect } from "react";
import { WorkshopCategory } from "@/types/workshop";

interface AdminWorkshopViewModalProps {
  onClose: () => void;
  data: WorkshopCategory;
}

type VideoLike = {
  title?: string;
  description?: string;
  url?: string;
  durationMinutes?: number | string;
};

const VideoLine: React.FC<{ label: string; video: VideoLike }> = ({
  label,
  video,
}) => (
  <div className="rounded-lg border border-gray-200 bg-white p-3">
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">
        {label}
      </span>
      <span className="font-semibold text-gray-900">
        {video.title || "Untitled"}
      </span>
      {Number(video.durationMinutes) > 0 && (
        <span className="text-xs text-gray-500">
          {video.durationMinutes} min
        </span>
      )}
    </div>
    {video.description && (
      <p className="mt-1 text-sm text-gray-600">{video.description}</p>
    )}
    {video.url ? (
      <a
        href={video.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 inline-block break-all text-sm text-blue-600 underline"
      >
        Open video
      </a>
    ) : (
      <p className="mt-1 text-sm italic text-amber-600">
        No link yet (shows “Video coming soon”)
      </p>
    )}
  </div>
);

const AdminWorkshopViewModal: React.FC<AdminWorkshopViewModalProps> = ({
  onClose,
  data,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const live = data.status !== "coming_soon";
  const intro = data.introVideo;
  const hasIntro = !!intro && !!(intro.title || intro.url);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-workshop-view-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center gap-4 border-b bg-white p-5">
          {data.logo ? (
            <img
              src={data.logo}
              alt={`${data.name} logo`}
              className="h-14 w-14 rounded-lg border object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-lg border bg-gray-50 text-xs text-gray-400">
              No logo
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2
              id="admin-workshop-view-title"
              className="text-xl font-bold text-gray-900"
            >
              {data.name}
            </h2>
            <p className="text-sm text-gray-600">{data.subtitle}</p>
            <div className="mt-1 flex flex-wrap gap-2 text-xs font-semibold">
              <span
                className={`rounded-full px-2 py-0.5 ${
                  live
                    ? "bg-blue-100 text-blue-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {live ? "Live" : "Coming soon"}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 ${
                  data.isActive
                    ? "bg-green-100 text-green-700"
                    : "bg-gray-200 text-gray-600"
                }`}
              >
                {data.isActive ? "Active" : "Inactive"}
              </span>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-700">
                Order {data.displayOrder ?? "–"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg border px-3 py-1 text-xl font-bold text-gray-700 hover:bg-gray-50"
          >
            ×
          </button>
        </div>

        <div className="space-y-6 p-5">
          {hasIntro && intro && (
            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-gray-900">
                Intro video
              </h3>
              <VideoLine label="Intro" video={intro} />
            </section>
          )}

          <section className="space-y-2">
            <h3 className="text-lg font-semibold text-gray-900">Plans</h3>
            {data.plans?.length ? (
              <div className="flex flex-wrap gap-2">
                {data.plans.map((plan) => (
                  <span
                    key={plan.durationMonths}
                    className="rounded-lg border bg-gray-50 px-3 py-1 text-sm"
                  >
                    {plan.durationMonths}{" "}
                    {plan.durationMonths === 1 ? "month" : "months"}: ₹
                    {Number(plan.price).toLocaleString("en-IN")}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No plans added.</p>
            )}
          </section>

          {(data.ageGroups ?? []).map((group) => (
            <section
              key={group.ageRange}
              className="space-y-3 rounded-xl border-2 border-green-100 bg-green-50/40 p-4"
            >
              <h3 className="text-lg font-semibold text-gray-900">
                Ages {group.ageRange}
              </h3>
              {group.image && (
                <img
                  src={group.image}
                  alt={`${data.name} for ages ${group.ageRange}`}
                  className="h-40 w-full rounded-lg object-cover sm:w-64"
                />
              )}
              {group.tagline && (
                <p className="font-semibold text-gray-900">“{group.tagline}”</p>
              )}
              {group.taglineDescription && (
                <p className="text-sm text-gray-700">
                  {group.taglineDescription}
                </p>
              )}
              {group.about?.map((paragraph, i) => (
                <p key={i} className="text-sm text-gray-700">
                  {paragraph}
                </p>
              ))}
              {!!group.tags?.length && (
                <div className="flex flex-wrap gap-2">
                  {group.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-gray-700 border"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {(group.modules ?? []).length === 0 ? (
                <p className="text-sm text-gray-500">No modules yet.</p>
              ) : (
                <ol className="space-y-3">
                  {group.modules.map((module, mIndex) => (
                    <li
                      key={mIndex}
                      className="space-y-2 rounded-lg border bg-gray-50 p-3"
                    >
                      <p className="font-semibold text-gray-900">
                        Module {module.moduleNumber ?? mIndex + 1}:{" "}
                        {module.title}
                      </p>
                      {module.description && (
                        <p className="text-sm text-gray-600">
                          {module.description}
                        </p>
                      )}
                      {module.chapters.map((chapter, cIndex) => (
                        <VideoLine
                          key={cIndex}
                          label={`Chapter ${chapter.chapterNumber ?? cIndex + 1}`}
                          video={{
                            title: chapter.title,
                            description: chapter.description,
                            url: chapter.videoUrl,
                            durationMinutes: chapter.durationMinutes,
                          }}
                        />
                      ))}
                      {module.conclusion && (
                        <VideoLine
                          label="Conclusion"
                          video={module.conclusion}
                        />
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminWorkshopViewModal;
