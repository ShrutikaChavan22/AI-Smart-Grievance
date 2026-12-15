
import { useState, useEffect } from "react";
import "./Dashboard.css";

const API_URL = "http://localhost:5000";

function Dashboard() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    location: ""
  });

  const [image, setImage] = useState(null);
  const [gps, setGps] = useState({
    latitude: "",
    longitude: ""
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [grievances, setGrievances] = useState([]);
  const [expandedGrievanceId, setExpandedGrievanceId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Fetch previously submitted grievances
  const fetchGrievances = async () => {
    try {
      if (!user.id) return;

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/grievances/user/${user.id}`,
        {
          headers: token
            ? { Authorization: `Bearer ${token}` }
            : {}
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to fetch grievances"
        );
      }

      if (!Array.isArray(data)) {
        throw new Error("Unexpected grievance history response.");
      }

      setGrievances(data);
    } catch (error) {
      console.error("Error fetching grievances:", error);
      setMessage(error.message || "Could not load grievance history.");
    }
  };

  useEffect(() => {
    fetchGrievances();
  }, [user.id]);

  // Refresh grievance history
  const refreshGrievances = async () => {
    setMessage("");
    await fetchGrievances();
  };

  // Handle text input changes
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  // Capture GPS coordinates
  const captureLocation = () => {
    setMessage("");

    if (!navigator.geolocation) {
      setMessage("GPS location is not supported by this browser.");
      return;
    }

    setLocationLoading(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps({
          latitude: String(position.coords.latitude),
          longitude: String(position.coords.longitude)
        });

        setLocationLoading(false);
        setMessage("GPS coordinates captured successfully.");
      },
      (error) => {
        let errorMessage = "Could not get your location.";

        if (error.code === error.PERMISSION_DENIED) {
          errorMessage =
            "Location permission denied. Allow location access in browser settings.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          errorMessage = "Your current location is unavailable.";
        } else if (error.code === error.TIMEOUT) {
          errorMessage = "Location request timed out. Please try again.";
        }

        setLocationLoading(false);
        setMessage(errorMessage);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  };

  // Submit grievance with photo and GPS
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!user.id) {
      setMessage("Please log in again before submitting a grievance.");
      return;
    }

    if (!formData.title.trim()) {
      setMessage("Please enter the grievance title.");
      return;
    }

    if (!formData.description.trim()) {
      setMessage("Please enter the grievance description.");
      return;
    }

    if (!formData.location.trim()) {
      setMessage("Please enter the grievance address.");
      return;
    }

    if (!image) {
      setMessage("Please upload a complaint photo.");
      return;
    }

    if (!gps.latitude || !gps.longitude) {
      setMessage("Please capture your current GPS location before submitting.");
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(image.type)) {
      setMessage("Please select a JPG, PNG or WEBP image.");
      return;
    }

    if (image.size > 5 * 1024 * 1024) {
      setMessage("Image size must be 5 MB or smaller.");
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem("token");
      const payload = new FormData();

      payload.append("user_id", String(user.id));
      payload.append("title", formData.title.trim());
      payload.append("description", formData.description.trim());
      payload.append("location", formData.location.trim());
      payload.append("image", image);
      payload.append("latitude", gps.latitude);
      payload.append("longitude", gps.longitude);

      const response = await fetch(`${API_URL}/api/grievances`, {
        method: "POST",
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {},
        body: payload
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Grievance submission failed."
        );
      }

      setMessage(
        `Grievance submitted successfully! ${
          data.category ? `AI category: ${data.category}` : ""
        }`
      );

      await fetchGrievances();

      setFormData({
        title: "",
        description: "",
        location: ""
      });

      setImage(null);
      setGps({
        latitude: "",
        longitude: ""
      });

      const fileInput = document.getElementById("grievance-image");
      if (fileInput) fileInput.value = "";
    } catch (error) {
      setMessage(error.message || "Could not submit grievance.");
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.reload();
  };

  // Dashboard statistics
  const resolvedCount = grievances.filter(
    (item) => item.status?.toLowerCase() === "resolved"
  ).length;

  const pendingCount = grievances.length - resolvedCount;
  // Search and filter citizen grievances
const filteredGrievances = grievances.filter((item) => {
  const search = searchTerm.toLowerCase();

  const matchesSearch =
    (item.title || "").toLowerCase().includes(search) ||
    (item.description || "").toLowerCase().includes(search) ||
    String(item.id).includes(search);

  const status = (item.status || "submitted").toLowerCase();

  const matchesStatus =
    statusFilter === "all" || status === statusFilter;

  return matchesSearch && matchesStatus;
});
  return (
    <div className="dashboard">
      <aside className="sidebar">
        <h2>SmartGrievance</h2>

        <nav>
          <a href="#overview">Dashboard</a>
          <a href="#submit">Submit Grievance</a>
          <a href="#history">My Grievances</a>
        </nav>

        <button className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1>Citizen Dashboard</h1>
            <p>Welcome back, {user.name || "Citizen"}!</p>
          </div>

          <div className="user-avatar">
            {(user.name || "C").charAt(0).toUpperCase()}
          </div>
        </header>

        {/* Dashboard statistics */}
        <section className="dashboard-stats" id="overview">
          <div className="stat-card">
            <span>Total Grievances</span>
            <h2>{grievances.length}</h2>
          </div>

          <div className="stat-card">
            <span>Under Review</span>
            <h2>{pendingCount}</h2>
          </div>

          <div className="stat-card">
            <span>Resolved</span>
            <h2>{resolvedCount}</h2>
          </div>
        </section>

        {/* Submit grievance form */}
        <section className="dashboard-panel" id="submit">
          <h2>Submit a Grievance</h2>
          <p>Describe your issue and attach a photo and GPS location.</p>

          <form onSubmit={handleSubmit} className="grievance-form">
            <label htmlFor="grievance-title">Grievance Title</label>
            <input
              id="grievance-title"
              type="text"
              name="title"
              placeholder="Enter complaint title"
              value={formData.title}
              onChange={handleChange}
              required
            />

            <label htmlFor="grievance-description">Description</label>
            <textarea
              id="grievance-description"
              name="description"
              placeholder="Describe your problem"
              value={formData.description}
              onChange={handleChange}
              rows="4"
              required
            />

            <label htmlFor="grievance-location">Location / Address</label>
            <input
              id="grievance-location"
              type="text"
              name="location"
              placeholder="Enter area, street or landmark"
              value={formData.location}
              onChange={handleChange}
              required
            />

            <label htmlFor="grievance-image">Complaint Photo</label>
            <input
              id="grievance-image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setImage(e.target.files?.[0] || null)}
              required
            />

            <small>Allowed: JPG, PNG or WEBP. Maximum size: 5 MB.</small>

            {image && (
              <div className="selected-image">
                <p>Selected photo: {image.name}</p>
                <img
                  src={URL.createObjectURL(image)}
                  alt="Selected grievance"
                  style={{
                    maxWidth: "220px",
                    maxHeight: "180px",
                    objectFit: "cover",
                    borderRadius: "8px"
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setImage(null);
                    const input = document.getElementById("grievance-image");
                    if (input) input.value = "";
                  }}
                >
                  Remove Photo
                </button>
              </div>
            )}

            {/* GPS Location Section */}
            <div className="gps-section">
              <label>GPS Location</label>

              <button
                type="button"
                onClick={captureLocation}
                disabled={locationLoading}
              >
                {locationLoading
                  ? "Getting Location..."
                  : "Capture Required GPS Location"}
              </button>

              {gps.latitude !== "" && gps.longitude !== "" && (
                <div className="gps-location-card">
                  <div className="gps-location-header">
                    <div className="gps-location-icon">📍</div>

                    <div>
                      <strong>Location Captured</strong>
                      <span>Your GPS coordinates are ready</span>
                    </div>
                  </div>

                  <div className="gps-coordinates">
                    <div className="gps-coordinate-box">
                      <span>LATITUDE</span>
                      <strong>{Number(gps.latitude).toFixed(6)}</strong>
                    </div>

                    <div className="gps-coordinate-box">
                      <span>LONGITUDE</span>
                      <strong>{Number(gps.longitude).toFixed(6)}</strong>
                    </div>
                  </div>

                  <a
                    className="gps-map-link"
                    href={`https://www.google.com/maps?q=${gps.latitude},${gps.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    📍 View Location on Map ↗
                  </a>

                  <button
                    type="button"
                    className="gps-clear-btn"
                    onClick={() => setGps({ latitude: "", longitude: "" })}
                  >
                    Remove Location
                  </button>
                </div>
              )}
            </div>

            {message && (
              <p className="dashboard-message" role="status">
                {message}
              </p>
            )}

            <button type="submit" disabled={loading}>
              {loading ? "Submitting..." : "Submit Grievance"}
            </button>
          </form>
        </section>

        {/* Previously submitted grievances */}
        <section className="dashboard-panel" id="history">
          <div className="grievance-history-header">
            <h2>My Grievances</h2>

            <button type="button" onClick={refreshGrievances}>
              Refresh Status
            </button>
          </div>
          {/* Grievance Search and Filter */}
<div className="citizen-filter-controls">
  <input
    type="text"
    placeholder="Search by title, description or ID..."
    value={searchTerm}
    onChange={(e) => setSearchTerm(e.target.value)}
  />

  <select
    value={statusFilter}
    onChange={(e) => setStatusFilter(e.target.value)}
  >
    <option value="all">All Statuses</option>
    <option value="submitted">Submitted</option>
    <option value="in_progress">In Progress</option>
    <option value="resolved">Resolved</option>
  </select>
</div>

<p className="citizen-filter-count">
  Showing {filteredGrievances.length} of {grievances.length} grievances
</p>
          {grievances.length === 0 ? (
          <p className="empty-message">
            No grievances submitted yet.
          </p>
        ) : filteredGrievances.length === 0 ? (
          <p className="empty-message">
            No matching grievances found.
          </p>
        ) : (
          <div className="grievance-list">
            {filteredGrievances.map((item) => {
                const status = (item.status || "submitted").toLowerCase();

                return (
                  <div className="grievance-item" key={item.id}>
                    <div className="grievance-details">
                      <h3>{item.title}</h3>

                      <p>{item.description}</p>

                      <p className="grievance-category-row">
                        <strong>AI-Predicted Category:</strong>{" "}
                        <span className="grievance-category">
                          {item.category || "Not classified"}
                        </span>
                      </p>

                      <p className="grievance-priority-row">
                        <strong>AI-Predicted Priority:</strong>{" "}
                        <span
                          className={`grievance-priority ${(
                            item.priority || "low"
                          ).toLowerCase()}`}
                        >
                          {(item.priority || "low").toUpperCase()}
                        </span>
                      </p>

                      <p>
                        <strong>Location:</strong>{" "}
                        {item.location || "Not provided"}
                      </p>

                      <small>Complaint ID: {item.id}</small>
                      
                      {item.image_url && (
                        <div>
                          <p>Attached Photo:</p>
                          <a
                            href={`${API_URL}${item.image_url}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={`${API_URL}${item.image_url}`}
                              alt="Grievance evidence"
                              loading="lazy"
                              style={{
                                maxWidth: "220px",
                                maxHeight: "180px",
                                objectFit: "cover",
                                borderRadius: "8px"
                              }}
                            />
                          </a>
                        </div>
                      )}

                      {/* Stylish GPS details in grievance history */}
                      {item.latitude != null && item.longitude != null && (
                        <div className="gps-location-card">
                          <div className="gps-location-header">
                            <div className="gps-location-icon">📍</div>

                            <div>
                              <strong>GPS Location</strong>
                              <span>Saved complaint coordinates</span>
                            </div>
                          </div>

                          <div className="gps-coordinates">
                            <div className="gps-coordinate-box">
                              <span>LATITUDE</span>
                              <strong>
                                {Number(item.latitude).toFixed(6)}
                              </strong>
                            </div>

                            <div className="gps-coordinate-box">
                              <span>LONGITUDE</span>
                              <strong>
                                {Number(item.longitude).toFixed(6)}
                              </strong>
                            </div>
                          </div>

                          <a
                            className="gps-map-link"
                            href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            📍 View Location on Map ↗
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="grievance-progress">
  <span className={`grievance-status status-${status}`}>
    {{
      submitted: "Submitted",
      in_progress: "In Progress",
      resolved: "Resolved"
    }[status] || item.status || "Submitted"}
  </span>

  <div className="status-timeline">
    {[
      { key: "submitted", label: "Submitted" },
      { key: "in_progress", label: "In Progress" },
      { key: "resolved", label: "Resolved" }
    ].map((step, index) => {
      const statusOrder = {
        submitted: 0,
        in_progress: 1,
        resolved: 2
      };

      const currentStep = statusOrder[status] ?? 0;
      const completed = index <= currentStep;
      const active = index === currentStep;

      return (
        <div
          className={`timeline-step
            ${completed ? "completed" : ""}
            ${active ? "active" : ""}`}
          key={step.key}
        >
          <div className="timeline-marker">
            {completed ? "✓" : index + 1}
          </div>

          <span>{step.label}</span>
        </div>
      );
    })}
  </div>
</div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default Dashboard;
