import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "@clerk/clerk-react";
import DynamicTable from "@/components/admin/dynamicTable";
import DeleteConfirmationModal from "@/components/admin/modal/deleteConfirmation";
import AdminWorkshopViewModal from "@/components/admin/modal/workshop/AdminWorkshopViewModal";
import {
  AgeGroupDetails,
  WorkshopCategory,
  WorkshopPlan,
} from "@/types/workshop";

interface Pagination {
  totalDocuments: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

interface ApiResponse {
  success: boolean;
  message: string;
  data: WorkshopCategory[];
}

const toComparable = (value: unknown): string | number => {
  if (Array.isArray(value)) return value.length;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number") return value;
  return String(value ?? "").toLowerCase();
};

const AllWorkshops: React.FC = () => {
  const [workshops, setWorkshops] = useState<WorkshopCategory[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [sortField, setSortField] =
    useState<keyof WorkshopCategory>("displayOrder");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState<number>(1);
  const [limit] = useState<number>(10);
  const { getToken } = useAuth();
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [workshopToDelete, setWorkshopToDelete] =
    useState<WorkshopCategory | null>(null);
  const [workshopViewModalOpen, setWorkshopViewModalOpen] =
    useState<boolean>(false);
  const [workshopViewData, setWorkshopViewData] =
    useState<WorkshopCategory | null>(null);
  const navigate = useNavigate();
  const API_BASE_URL = import.meta.env.VITE_PROD_URL;

  useEffect(() => {
    const fetchWorkshops = async () => {
      try {
        setLoading(true);
        const token = await getToken();
        // Admin list includes inactive and coming soon workshops
        const response = await axios.get<ApiResponse>(
          `${API_BASE_URL}/workshop/admin/all`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (!response.data.success) {
          throw new Error(response.data.message || "Error fetching workshops");
        }

        setWorkshops(response.data.data ?? []);
      } catch (error) {
        console.error("Error fetching workshops:", error);
        setWorkshops([]);
      } finally {
        setLoading(false);
      }
    };

    fetchWorkshops();
  }, [API_BASE_URL, getToken]);

  // Search + sort in the browser (the API returns the full list)
  const filteredWorkshops = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const filtered = term
      ? workshops.filter(
          (workshop) =>
            workshop.name.toLowerCase().includes(term) ||
            workshop.subtitle.toLowerCase().includes(term),
        )
      : workshops;

    return [...filtered].sort((a, b) => {
      const first = toComparable(a[sortField]);
      const second = toComparable(b[sortField]);
      if (first < second) return sortOrder === "asc" ? -1 : 1;
      if (first > second) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [workshops, searchTerm, sortField, sortOrder]);

  const pagination: Pagination = useMemo(() => {
    const totalDocuments = filteredWorkshops.length;
    const totalPages = Math.max(1, Math.ceil(totalDocuments / limit));
    const currentPage = Math.min(page, totalPages);
    return {
      totalDocuments,
      currentPage,
      totalPages,
      pageSize: Math.min(limit, totalDocuments - (currentPage - 1) * limit),
      hasNextPage: currentPage < totalPages,
      hasPrevPage: currentPage > 1,
    };
  }, [filteredWorkshops, page, limit]);

  const pagedWorkshops = useMemo(() => {
    const start = (pagination.currentPage - 1) * limit;
    return filteredWorkshops.slice(start, start + limit);
  }, [filteredWorkshops, pagination.currentPage, limit]);

  const handleSearchChange = (term: string) => {
    setSearchTerm(term);
    setPage(1);
  };

  const handleSort = (field: string) => {
    const typedField = field as keyof WorkshopCategory;
    setSortOrder((prev) =>
      prev === "asc" && typedField === sortField ? "desc" : "asc",
    );
    setSortField(typedField);
    setPage(1);
  };

  const handleEdit = (item: WorkshopCategory) => {
    navigate(`/admin/add-workshop?workshopId=${item._id}`);
  };

  const handleDelete = (item: WorkshopCategory) => {
    setWorkshopToDelete(item);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (workshopToDelete) {
      try {
        const token = await getToken();
        const response = await axios.delete(
          `${API_BASE_URL}/workshop/${workshopToDelete._id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (response.status !== 200) {
          throw new Error("Failed to delete workshop");
        }

        setWorkshops((prev) =>
          prev.filter((workshop) => workshop._id !== workshopToDelete._id),
        );
        if (pagedWorkshops.length === 1 && page > 1) {
          setPage((prev) => prev - 1);
        }
      } catch (error) {
        console.error("Error deleting workshop:", error);
      }
    }
    setIsDeleteModalOpen(false);
    setWorkshopToDelete(null);
  };

  const handleAdd = () => {
    navigate("/admin/add-workshop");
  };

  const handleView = (workshop: WorkshopCategory) => {
    setWorkshopViewData(workshop);
    setWorkshopViewModalOpen(true);
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= pagination.totalPages) {
      setPage(newPage);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const formatCell = (value: any, key: string): React.ReactNode => {
    if (key === "logo") {
      return value ? (
        <img
          src={value}
          alt="Workshop logo"
          className="w-10 h-10 rounded-lg object-cover border border-gray-200"
        />
      ) : (
        "None"
      );
    }
    if (key === "status") {
      const live = value !== "coming_soon";
      return (
        <span
          className={`px-2 py-1 rounded-full text-xs font-semibold ${
            live ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700"
          }`}
        >
          {live ? "Live" : "Coming soon"}
        </span>
      );
    }
    if (key === "isActive") {
      return (
        <span
          className={`px-2 py-1 rounded-full text-xs font-semibold ${
            value ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-600"
          }`}
        >
          {value ? "Active" : "Inactive"}
        </span>
      );
    }
    if (key === "plans") {
      return (
        ((value ?? []) as WorkshopPlan[])
          .map(
            (plan) =>
              `${plan.durationMonths}M ₹${Number(plan.price).toLocaleString(
                "en-IN",
              )}`,
          )
          .join(", ") || "None"
      );
    }
    if (key === "ageGroups") {
      return (
        ((value ?? []) as AgeGroupDetails[])
          .map((group) => {
            const count = group.modules?.length ?? 0;
            return `${group.ageRange} (${count} ${count === 1 ? "module" : "modules"})`;
          })
          .join(", ") || "None"
      );
    }
    if (key === "createdAt") {
      return new Date(value).toLocaleDateString();
    }
    return String(value ?? "");
  };

  const formatHeader = (key: string): string => {
    const headers: Record<string, string> = {
      logo: "Logo",
      name: "Workshop Name",
      subtitle: "Subtitle",
      status: "Website Status",
      displayOrder: "Order",
      isActive: "Visibility",
      plans: "Plans",
      ageGroups: "Age Groups",
      createdAt: "Created At",
    };
    return (
      headers[key] ||
      key.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase())
    );
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">All Workshops</h1>
      <DynamicTable<WorkshopCategory>
        onView={handleView}
        data={pagedWorkshops}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onAdd={handleAdd}
        searchTerm={searchTerm}
        onSearch={handleSearchChange}
        sortField={String(sortField)}
        sortOrder={sortOrder}
        onSort={handleSort}
        excludeColumns={["_id", "__v", "updatedAt", "introVideo"]}
        maxCellLength={50}
        formatCell={formatCell}
        formatHeader={formatHeader}
        idKey="_id"
        isLoading={loading}
        itemType="workshop"
      />
      {pagination.totalDocuments > 0 && (
        <div className="mt-4 flex justify-between items-center">
          <div className="text-sm text-gray-500">
            Showing {pagination.pageSize} of {pagination.totalDocuments}{" "}
            workshops
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => handlePageChange(page - 1)}
              disabled={!pagination.hasPrevPage}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded disabled:opacity-50"
            >
              Previous
            </button>
            <span className="px-4 py-2 text-sm">
              Page {pagination.currentPage} of {pagination.totalPages}
            </span>
            <button
              onClick={() => handlePageChange(page + 1)}
              disabled={!pagination.hasNextPage}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        itemName={workshopToDelete ? workshopToDelete.name : ""}
      />
      {workshopViewModalOpen && workshopViewData && (
        <AdminWorkshopViewModal
          onClose={() => setWorkshopViewModalOpen(false)}
          data={workshopViewData}
        />
      )}
    </div>
  );
};

export default AllWorkshops;
