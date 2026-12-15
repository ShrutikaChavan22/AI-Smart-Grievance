import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./AdminDashboard.css";

const API_URL = "http://localhost:5000";

// Department list
const DEPARTMENTS = [
  { id: 1, name: "Water" },
  { id: 2, name: "Electricity" },
  { id: 3, name: "Roads" },
  { id: 4, name: "Sanitation" },
  { id: 5, name: "Public Infrastructure" },
];

const CATEGORY_TO_DEPARTMENT = {
  water: "Water",
  electricity: "Electricity",
  roads: "Roads",
  sanitation: "Sanitation",
  "public infrastructure": "Public Infrastructure",
};

const DEPARTMENT_ID_TO_NAME = {
  1: "Water",
  2: "Electricity",
  3: "Roads",
  4: "Sanitation",
  5: "Public Infrastructure",
};

// Leaflet marker icon
const grievanceIcon = L.icon({
  iconUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

// Automatically fit map to all grievance locations
function MapAutoFit({ locations }) {
  const map = useMap();

  useEffect(() => {
    if (locations.length === 0) return;

    const bounds = L.latLngBounds(
      locations.map((item) => [
        Number(item.latitude),
        Number(item.longitude),
      ])
    );

    map.fitBounds(bounds, {
      padding: [40, 40],
      maxZoom: 14,
    });
  }, [locations, map]);

  return null;
}

function AdminDashboard() {
  const [grievances, setGrievances] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // Department filter
  const [selectedDepartment, setSelectedDepartment] =
    useState("All");

  // Date range filter for Daily Complaint Trend only
  const [selectedDateRange, setSelectedDateRange] =
    useState("all");
  // Grievance table filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [sortOrder, setSortOrder] = useState("newest");
  // Load grievances from backend
  async function loadGrievances() {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/grievances`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not load grievances."
        );
      }

      setGrievances(
        Array.isArray(data)
          ? data
          : data.grievances || []
      );
    } catch (err) {
      setError(
        err.message || "Could not connect to the server."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGrievances();
  }, []);

  // Normalize status
  const getStatus = (item) =>
    (item.status || "submitted").toLowerCase();

  // Get department name from grievance
  function getDepartment(item) {
    // First check backend department name
    if (item.department_name) {
      return item.department_name;
    }

    // Check department ID
    if (item.department_id) {
      const department =
        DEPARTMENT_ID_TO_NAME[item.department_id];

      if (department) return department;
    }

    // Fallback: determine from category
    const category = (item.category || "")
      .trim()
      .toLowerCase();

    return (
      CATEGORY_TO_DEPARTMENT[category] ||
      "Other / Unassigned"
    );
  }

  // Filter grievances by department
  const filteredGrievances = useMemo(() => {
    if (
      selectedDepartment === "All" ||
      selectedDepartment === "All Departments"
    ) {
      return grievances;
    }

    return grievances.filter(
      (item) => getDepartment(item) === selectedDepartment
    );
  }, [grievances, selectedDepartment]);

  // Search, status filter, and sorting for grievance table
const tableGrievances = useMemo(() => {
  let result = [...filteredGrievances];

  // Search complaints
  if (searchTerm.trim()) {
    const search = searchTerm.toLowerCase().trim();

    result = result.filter((item) =>
      [
        item.id,
        item.title,
        item.description,
        item.location,
        item.citizen_name,
        item.citizen_email,
        getDepartment(item),
        item.category,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(search)
        )
    );
  }

  // Filter by status
  if (selectedStatus !== "All") {
    result = result.filter(
      (item) => getStatus(item) === selectedStatus
    );
  }

  // Sort complaints
  result.sort((a, b) => {
    const dateA = new Date(a.created_at || 0).getTime();
    const dateB = new Date(b.created_at || 0).getTime();

    return sortOrder === "newest"
      ? dateB - dateA
      : dateA - dateB;
  });

  return result;
}, [
  filteredGrievances,
  searchTerm,
  selectedStatus,
  sortOrder,
]);
  // Calculate statistics for selected department
  const statistics = useMemo(() => {
    return {
      total: filteredGrievances.length,

      pending: filteredGrievances.filter(
        (item) => getStatus(item) === "submitted"
      ).length,

      inProgress: filteredGrievances.filter(
        (item) => getStatus(item) === "in_progress"
      ).length,

      resolved: filteredGrievances.filter(
        (item) => getStatus(item) === "resolved"
      ).length,

      highPriority: filteredGrievances.filter(
        (item) =>
          (item.priority || "").toLowerCase() === "high"
      ).length,
    };
  }, [filteredGrievances]);

  // Department-wise statistics
  const departmentStatistics = useMemo(() => {
    const allDepartments = [
      ...DEPARTMENTS.map((department) => department.name),
      "Other / Unassigned",
    ];

    return allDepartments.map((departmentName) => {
      const departmentGrievances = grievances.filter(
        (item) => getDepartment(item) === departmentName
      );

      return {
        name: departmentName,

        total: departmentGrievances.length,

        pending: departmentGrievances.filter(
          (item) => getStatus(item) === "submitted"
        ).length,

        inProgress: departmentGrievances.filter(
          (item) => getStatus(item) === "in_progress"
        ).length,

        resolved: departmentGrievances.filter(
          (item) => getStatus(item) === "resolved"
        ).length,
      };
    });
  }, [grievances]);

  const maxDepartmentCount = Math.max(
    1,
    ...departmentStatistics.map((item) => item.total)
  );

  // Department performance statistics
  const departmentPerformance = useMemo(() => {
    return departmentStatistics.map((department) => {
      const resolutionRate =
        department.total > 0
          ? (department.resolved / department.total) * 100
          : 0;

      let performanceLabel = "No Complaints";

      if (department.total > 0) {
        if (resolutionRate >= 75) {
          performanceLabel = "Excellent";
        } else if (resolutionRate >= 50) {
          performanceLabel = "Good";
        } else if (resolutionRate > 0) {
          performanceLabel = "Average";
        } else {
          performanceLabel = "Needs Attention";
        }
      }

      return {
        ...department,
        resolutionRate,
        performanceLabel,
      };
    });
  }, [departmentStatistics]);

  // Category-wise statistics for selected department
  const categoryCounts = useMemo(() => {
    return filteredGrievances.reduce((counts, item) => {
      const category = item.category || "Other";

      counts[category] = (counts[category] || 0) + 1;

      return counts;
    }, {});
  }, [filteredGrievances]);

  const categoryEntries = Object.entries(categoryCounts).sort(
    (a, b) => b[1] - a[1]
  );

  // Date-wise complaint statistics
  // Date filter affects ONLY the Daily Complaint Trend chart
  const dateWiseStatistics = useMemo(() => {
    const dateCounts = {};

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    filteredGrievances.forEach((item) => {
      if (!item.created_at) return;

      const date = new Date(item.created_at);

      if (Number.isNaN(date.getTime())) return;

      date.setHours(0, 0, 0, 0);

      // Apply selected date range
      if (selectedDateRange !== "all") {
        const days = Number(selectedDateRange);

        const startDate = new Date(today);
        startDate.setDate(today.getDate() - (days - 1));

        // Exclude dates outside selected range
        if (date < startDate || date > today) {
          return;
        }
      }

      const dateKey = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");

      dateCounts[dateKey] =
        (dateCounts[dateKey] || 0) + 1;
    });

    return Object.entries(dateCounts)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, count]) => ({
        date,

        label: new Date(
          Number(date.substring(0, 4)),
          Number(date.substring(5, 7)) - 1,
          Number(date.substring(8, 10))
        ).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),

        count,
      }));
  }, [filteredGrievances, selectedDateRange]);

  const maxDateCount = Math.max(
    1,
    ...dateWiseStatistics.map((item) => item.count)
  );

  const maxCategoryCount = Math.max(
    1,
    ...categoryEntries.map((entry) => entry[1])
  );

  // Filter grievances with valid GPS coordinates
  const mappedGrievances = useMemo(() => {
    return filteredGrievances.filter((item) => {
      return (
        item.latitude !== null &&
        item.latitude !== undefined &&
        item.longitude !== null &&
        item.longitude !== undefined &&
        String(item.latitude).trim() !== "" &&
        String(item.longitude).trim() !== "" &&
        Number.isFinite(Number(item.latitude)) &&
        Number.isFinite(Number(item.longitude)) &&
        Math.abs(Number(item.latitude)) <= 90 &&
        Math.abs(Number(item.longitude)) <= 180
      );
    });
  }, [filteredGrievances]);

  // Update grievance status
  async function updateStatus(id, status) {
    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/grievances/${id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to update status."
        );
      }

      setGrievances((previous) =>
        previous.map((item) =>
          item.id === id
            ? {
                ...item,
                status: data.grievance.status,
              }
            : item
        )
      );

      setError("");
    } catch (err) {
      setError(
        err.message || "Failed to update status."
      );
    }
  }
  // Export filtered complaints to Excel-compatible CSV
function exportComplaintsToCSV() {
  if (tableGrievances.length === 0) {
    alert("No complaints available to export.");
    return;
  }

  const headers = [
    "Complaint ID",
    "Citizen Name",
    "Citizen Email",
    "Title",
    "Description",
    "Department",
    "AI Category",
    "AI Priority",
    "Address",
    "Latitude",
    "Longitude",
    "Status",
    "Submitted Date",
  ];

  const escapeCSV = (value) => {
    let text = String(value ?? "");

    // Prevent spreadsheet formula injection in text fields
    if (/^[=+@]/.test(text)) {
      text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
  };

  const rows = tableGrievances.map((item) => [
    item.id,
    item.citizen_name || "Citizen",
    item.citizen_email || "",
    item.title || "",
    item.description || "",
    getDepartment(item),
    item.category || "Not classified",
    (item.priority || "low").toUpperCase(),
    item.location || "",
    item.latitude ?? "",
    item.longitude ?? "",
    item.status || "submitted",
    item.created_at
      ? new Date(item.created_at).toLocaleString("en-IN")
      : "",
  ]);

  const csvContent = [
    headers.map(escapeCSV).join(","),
    ...rows.map((row) => row.map(escapeCSV).join(",")),
  ].join("\r\n");

  // UTF-8 BOM for proper Excel character display
  const blob = new Blob(
    ["\uFEFF" + csvContent],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  const date = new Date().toISOString().split("T")[0];

  link.href = url;
  link.download = `SmartGrievance_Complaints_${date}.csv`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
  // Logout
  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/";
  }

  return (
    <div className="admin-dashboard">

      {/* HEADER */}
      <header className="admin-header">
        <div>
          <h1>SmartGrievance Admin</h1>
          <p>Manage and monitor citizen complaints</p>
        </div>

        <button onClick={logout}>Logout</button>
      </header>

      <main className="admin-content">

        {/* PAGE TITLE */}
        <div className="admin-title-row">
          <h2>Admin Dashboard</h2>

          <button
            type="button"
            onClick={loadGrievances}
            disabled={loading}
          >
            {loading ? "Loading..." : "Refresh Complaints"}
          </button>
        </div>

        {error && (
          <p className="admin-error">{error}</p>
        )}

        {/* DEPARTMENT FILTER */}
        <section className="department-filter-section">
          <div className="department-filter-content">
            <div>
              <h2>Department Filter</h2>
              <p>
                Select a department to view its complaints
                and statistics.
              </p>
            </div>

            <select
              value={selectedDepartment}
              onChange={(e) =>
                setSelectedDepartment(e.target.value)
              }
              className="department-filter"
            >
              <option value="All">All Departments</option>

              {DEPARTMENTS.map((department) => (
                <option
                  key={department.id}
                  value={department.name}
                >
                  {department.name}
                </option>
              ))}

              <option value="Other / Unassigned">
                Other / Unassigned
              </option>
            </select>
          </div>
        </section>

        {/* ANALYTICS CARDS */}
        <section className="analytics-section">
          <h2>
            Grievance Overview
            {selectedDepartment !== "All" &&
              ` - ${selectedDepartment}`}
          </h2>

          <div className="analytics-grid">

            <div className="analytics-card total-card">
              <div className="analytics-icon">📋</div>
              <div>
                <p>Total Grievances</p>
                <h3>{statistics.total}</h3>
              </div>
            </div>

            <div className="analytics-card pending-card">
              <div className="analytics-icon">⏳</div>
              <div>
                <p>Pending</p>
                <h3>{statistics.pending}</h3>
              </div>
            </div>

            <div className="analytics-card progress-card">
              <div className="analytics-icon">🔄</div>
              <div>
                <p>In Progress</p>
                <h3>{statistics.inProgress}</h3>
              </div>
            </div>

            <div className="analytics-card resolved-card">
              <div className="analytics-icon">✅</div>
              <div>
                <p>Resolved</p>
                <h3>{statistics.resolved}</h3>
              </div>
            </div>

            <div className="analytics-card high-card">
              <div className="analytics-icon">🚨</div>
              <div>
                <p>High Priority</p>
                <h3>{statistics.highPriority}</h3>
              </div>
            </div>

          </div>
        </section>

        {/* DEPARTMENT-WISE ANALYTICS */}
        <section className="department-analytics-section">
          <h2>Department-wise Analytics</h2>

          <p className="chart-description">
            Overview of complaints received by each department.
            Click a department card to filter complaints.
          </p>

          <div className="department-analytics-grid">
            {departmentStatistics.map((department) => (
              <div
                key={department.name}
                className={`department-analytics-card ${
                  selectedDepartment === department.name
                    ? "department-selected"
                    : ""
                }`}
                onClick={() =>
                  setSelectedDepartment(department.name)
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    setSelectedDepartment(department.name);
                  }
                }}
              >
                <h3>{department.name}</h3>

                <div className="department-total">
                  {department.total}
                </div>

                <p>Total Complaints</p>

                <div className="department-status-summary">
                  <span className="department-pending">
                    Pending: {department.pending}
                  </span>

                  <span className="department-progress">
                    In Progress: {department.inProgress}
                  </span>

                  <span className="department-resolved">
                    Resolved: {department.resolved}
                  </span>
                </div>

                <div className="department-chart-track">
                  <div
                    className="department-chart-bar"
                    style={{
                      width: `${
                        (department.total /
                          maxDepartmentCount) *
                        100
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* DEPARTMENT STATUS COMPARISON */}
        <section className="department-comparison-section">
          <h2>Department Status Comparison</h2>

          <p className="chart-description">
            Compare pending, in-progress, and resolved complaints
            across departments.
          </p>

          <div className="department-comparison-list">
            {departmentStatistics.map((department) => {
              const total = department.total || 0;

              const pendingWidth =
                total > 0
                  ? (department.pending / total) * 100
                  : 0;

              const progressWidth =
                total > 0
                  ? (department.inProgress / total) * 100
                  : 0;

              const resolvedWidth =
                total > 0
                  ? (department.resolved / total) * 100
                  : 0;

              return (
                <div
                  key={department.name}
                  className="department-comparison-row"
                  onClick={() =>
                    setSelectedDepartment(department.name)
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setSelectedDepartment(department.name);
                    }
                  }}
                >
                  <div className="department-comparison-heading">
                    <strong>{department.name}</strong>

                    <span>Total: {total}</span>
                  </div>

                  <div className="department-stacked-bar">
                    <div
                      className="comparison-pending-bar"
                      style={{ width: `${pendingWidth}%` }}
                    />

                    <div
                      className="comparison-progress-bar"
                      style={{ width: `${progressWidth}%` }}
                    />

                    <div
                      className="comparison-resolved-bar"
                      style={{ width: `${resolvedWidth}%` }}
                    />
                  </div>

                  <div className="department-comparison-labels">
                    <span className="comparison-pending-label">
                      Pending: {department.pending}
                    </span>

                    <span className="comparison-progress-label">
                      In Progress: {department.inProgress}
                    </span>

                    <span className="comparison-resolved-label">
                      Resolved: {department.resolved}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* DEPARTMENT PERFORMANCE SUMMARY */}
        <section className="department-performance-section">
          <h2>Department Performance Summary</h2>

          <p className="chart-description">
            Monitor complaint resolution performance across departments.
          </p>

          <div className="department-performance-grid">
            {departmentPerformance.map((department) => (
              <div
                key={department.name}
                className="department-performance-card"
              >
                <h3>{department.name}</h3>

                <div className="performance-rate">
                  {department.resolutionRate.toFixed(1)}%
                </div>

                <p className="performance-rate-label">
                  Resolution Rate
                </p>

                <div className="performance-progress-track">
                  <div
                    className="performance-progress-fill"
                    style={{
                      width: `${department.resolutionRate}%`,
                    }}
                  />
                </div>

                <div className="performance-details">
                  <p>
                    Total: <strong>{department.total}</strong>
                  </p>

                  <p>
                    Resolved: <strong>{department.resolved}</strong>
                  </p>

                  <p>
                    Pending: <strong>{department.pending}</strong>
                  </p>

                  <p>
                    In Progress: <strong>{department.inProgress}</strong>
                  </p>
                </div>

                <div
                  className={`performance-badge ${
                    department.performanceLabel
                      .toLowerCase()
                      .replace(/\s+/g, "-")
                  }`}
                >
                  {department.performanceLabel}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* DATE-WISE COMPLAINT TREND */}
        <section className="date-trend-section">
          <h2>Daily Complaint Trend</h2>

          <p className="chart-description">
            Number of complaints received on each date.
          </p>

          {/* DATE RANGE FILTER */}
          <div className="date-filter-container">
            <label htmlFor="date-range-filter">
              Filter by date:
            </label>

            <select
              id="date-range-filter"
              value={selectedDateRange}
              onChange={(e) =>
                setSelectedDateRange(e.target.value)
              }
            >
              <option value="all">All Time</option>
              <option value="7">Last 7 Days</option>
              <option value="30">Last 30 Days</option>
              <option value="90">Last 90 Days</option>
            </select>
          </div>

          {dateWiseStatistics.length > 0 ? (
            <div className="date-trend-chart">
              {dateWiseStatistics.map((item) => (
                <div
                  className="date-trend-row"
                  key={item.date}
                >
                  <div className="date-trend-label">
                    <span>{item.label}</span>
                    <strong>{item.count}</strong>
                  </div>

                  <div className="date-trend-track">
                    <div
                      className="date-trend-bar"
                      style={{
                        width: `${
                          (item.count / maxDateCount) * 100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p>
              No complaints found for the selected date range.
            </p>
          )}
        </section>

        {/* CATEGORY-WISE CHART */}
        <section className="category-chart-section">
          <h2>Category-wise Grievances</h2>

          <p className="chart-description">
            Number of complaints received in each category.
          </p>

          {categoryEntries.length > 0 ? (
            <div className="category-chart">
              {categoryEntries.map(([category, count]) => (
                <div className="chart-row" key={category}>
                  <div className="chart-label">
                    <span>{category}</span>
                    <strong>{count}</strong>
                  </div>

                  <div className="chart-track">
                    <div
                      className="chart-bar"
                      style={{
                        width: `${
                          (count / maxCategoryCount) * 100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p>No category data available.</p>
          )}
        </section>

        {/* GPS MAP */}
        <section className="grievance-map-section">
          <div className="map-heading">
            <div>
              <h2>Grievance Location Map</h2>
              <p>
                View citizen complaints according to their GPS locations.
              </p>
            </div>

            <span className="map-count">
              {mappedGrievances.length} locations
            </span>
          </div>

          {mappedGrievances.length > 0 ? (
            <MapContainer
              center={[
                Number(mappedGrievances[0].latitude),
                Number(mappedGrievances[0].longitude),
              ]}
              zoom={12}
              scrollWheelZoom={true}
              className="grievance-map"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapAutoFit locations={mappedGrievances} />

              {mappedGrievances.map((item) => (
                <Marker
                  key={item.id}
                  position={[
                    Number(item.latitude),
                    Number(item.longitude),
                  ]}
                  icon={grievanceIcon}
                >
                  <Popup>
                    <div className="map-popup">
                      <h3>{item.title}</h3>

                      <p>
                        <strong>ID:</strong> {item.id}
                      </p>

                      <p>
                        <strong>Department:</strong>{" "}
                        {getDepartment(item)}
                      </p>

                      <p>
                        <strong>Category:</strong>{" "}
                        {item.category || "Not classified"}
                      </p>

                      <p>
                        <strong>Priority:</strong>{" "}
                        {(item.priority || "Low").toUpperCase()}
                      </p>

                      <p>
                        <strong>Status:</strong>{" "}
                        {item.status || "Submitted"}
                      </p>

                      <p>
                        <strong>Location:</strong>{" "}
                        {item.location || "Not provided"}
                      </p>

                      <p>
                        <strong>Description:</strong>{" "}
                        {item.description || "No description"}
                      </p>

                      <p>
                        <strong>GPS:</strong>{" "}
                        {item.latitude}, {item.longitude}
                      </p>

                      <a
                        href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open in Google Maps
                      </a>
                    </div>
                    
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          ) : (
            <div className="no-map-locations">
              {loading
                ? "Loading grievance locations..."
                : "No grievances with valid GPS coordinates found."}
            </div>
          )}
        </section>

        {/* GRIEVANCE TABLE */}
        <section className="grievance-list-section">
          <h2>
            All Grievances ({tableGrievances.length})
          </h2>
          {/* SEARCH AND FILTER CONTROLS */}
        <div className="grievance-filter-controls">
        {/* Clear Filters Button */}
        <button
          type="button"
          className="clear-filters-btn"
          onClick={() => {
            setSearchTerm("");
            setSelectedStatus("All");
            setSortOrder("newest");
            setSelectedDepartment("All Departments");
          }}
        >
          Clear Filters
        </button>
        {/* Export Complaints Button */}
        <button
          type="button"
          className="export-excel-btn"
          onClick={exportComplaintsToCSV}
          disabled={tableGrievances.length === 0}
        >
          📊 Export to Excel
        </button>
          {/* Search */}
          <input
            type="text"
            placeholder="Search grievances..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </select>

          {/* Sort */}
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>

        </div>
          {selectedDepartment !== "All" && (
            <p>
              Showing complaints for:{" "}
              <strong>{selectedDepartment}</strong>
            </p>
          )}

          {loading && <p>Loading grievances...</p>}

          {!loading &&
            !error &&
           tableGrievances.length === 0 && (
              <p>No grievances found for this department.</p>
            )}

          {!loading && filteredGrievances.length > 0 && (
            <div className="admin-table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Citizen Details</th>
                    <th>Complaint Details</th>
                    <th>Department</th>
                    <th>AI-Predicted Category</th>
                    <th>AI-Predicted Priority</th>
                    <th>Photo Evidence</th>
                    <th>GPS Location</th>
                    <th>Status</th>
                    <th>Update Status</th>
                  </tr>
                </thead>

                <tbody>
                  {tableGrievances.map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>

                      <td>
                        <strong>
                          {item.citizen_name || "Citizen"}
                        </strong>
                        <br />
                        <small>
                          {item.citizen_email ||
                            "Email unavailable"}
                        </small>
                      </td>

                      <td>
                        <strong>{item.title}</strong>

                        <p>
                          {item.description ||
                            "No description provided."}
                        </p>

                        <small>
                          Address:{" "}
                          {item.location || "Not provided"}
                        </small>

                        <br />

                        <small>
                          Submitted:{" "}
                          {item.created_at
                            ? new Date(
                                item.created_at
                              ).toLocaleString()
                            : "Unavailable"}
                        </small>
                      </td>

                      <td>
                        <span className="grievance-category">
                          {getDepartment(item)}
                        </span>
                      </td>

                      <td>
                        <span className="grievance-category">
                          {item.category || "Not classified"}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`grievance-priority ${(
                            item.priority || "low"
                          ).toLowerCase()}`}
                        >
                          {(item.priority || "low").toUpperCase()}
                        </span>
                      </td>

                      <td>
                        {item.image_url ? (
                          <a
                            href={`${API_URL}${item.image_url}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={`${API_URL}${item.image_url}`}
                              alt={`Complaint ${item.id}`}
                              loading="lazy"
                              style={{
                                width: "120px",
                                maxHeight: "100px",
                                objectFit: "cover",
                                borderRadius: "8px",
                              }}
                            />

                            <br />
                            View Full Photo
                          </a>
                        ) : (
                          <span>No photo attached</span>
                        )}
                      </td>

                      <td>
                        {item.latitude != null &&
                        item.longitude != null ? (
                          <>
                            <p>
                              <small>
                                Lat: {item.latitude}
                                <br />
                                Long: {item.longitude}
                              </small>
                            </p>

                            <a
                              href={`https://www.google.com/maps?q=${encodeURIComponent(
                                `${item.latitude},${item.longitude}`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              View on Google Maps
                            </a>
                          </>
                        ) : (
                          <span>GPS unavailable</span>
                        )}
                      </td>

                      <td>
                        <span
                          className={`admin-status status-${getStatus(
                            item
                          )}`}
                        >
                          {{
                            submitted: "Submitted",
                            in_progress: "In Progress",
                            resolved: "Resolved",
                          }[getStatus(item)] || item.status}
                        </span>
                      </td>

                      <td>
                        <select
                          aria-label={`Update status for complaint ${item.id}`}
                          value={getStatus(item)}
                          onChange={(e) =>
                            updateStatus(
                              item.id,
                              e.target.value
                            )
                          }
                        >
                          <option value="submitted">
                            Submitted
                          </option>

                          <option value="in_progress">
                            In Progress
                          </option>

                          <option value="resolved">
                            Resolved
                          </option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </main>
    </div>
  );
}

export default AdminDashboard;