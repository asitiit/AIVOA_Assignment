import { useEffect, useRef, useState, useCallback } from "react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./App.css";

// ============================
// API Configuration
// ============================
const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

// ============================
// Constants
// ============================
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const UPLOAD_TIMEOUT = 60000;

const ALLOWED_EXTENSIONS = [
  ".pdf", ".docx", ".txt", ".eml", ".jpg", ".jpeg", ".png"
];

// ============================
// Helper: Get severity class
// ============================
const getSeverityClass = (severity) => {
  if (!severity) return "";
  const value = severity.toLowerCase().trim();
  if (value.includes("critical")) return "critical";
  if (value.includes("major")) return "major";
  if (value.includes("minor")) return "minor";
  if (value.includes("low")) return "low";
  return "";
};

// ============================
// Helper: Validate file
// ============================
const isValidFile = (file) => {
  const index = file.name.lastIndexOf(".");
  if (index === -1) return false;
  const ext = file.name.toLowerCase().substring(index);
  return ALLOWED_EXTENSIONS.includes(ext);
};

function App() {
  // ============================
  // Complaint Form State
  // ============================
  const [complaint, setComplaint] = useState({
    source: "",
    customer: "",
    product: "",
    batch: "",
    quantity: "",
    description: "",
    severity: "",
  });

  // ============================
  // AI Textarea State
  // ============================
  const [pastedText, setPastedText] = useState("");

  // ============================
  // Upload States
  // ============================
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const [complaintHistory, setComplaintHistory] = useState([]);
  const [backendOnline, setBackendOnline] = useState(true);

  const fileInputRef = useRef(null);

  // ============================
  // Backend Health Check
  // ============================
  const checkBackend = useCallback(async () => {
    try {
      const response = await fetch(`${API}/`);
      if (!response.ok) throw new Error("Backend not responding");
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
      toast.error("Backend server is not running.");
    }
  }, []);

  // ============================
  // Load Complaint History
  // ============================
  const fetchComplaintHistory = useCallback(async () => {
    try {
      const response = await fetch(`${API}/complaints`);
      if (!response.ok) throw new Error("Failed to fetch complaints");

      const text = await response.text();
      let data = text ? JSON.parse(text) : [];

      if (!Array.isArray(data)) {
        if (data.complaints && Array.isArray(data.complaints)) {
          data = data.complaints;
        } else {
          data = [];
        }
      }

      data.sort((a, b) => (b.id || 0) - (a.id || 0));
      setComplaintHistory(data);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load complaint history");
    }
  }, []);

  // ============================
  // Initial Load – Fixed (no backendOnline dependency)
  // ============================
  useEffect(() => {
    const loadData = async () => {
      await checkBackend();
      await fetchComplaintHistory();
    };
    loadData();
  }, [checkBackend, fetchComplaintHistory]);

  // ============================
  // Delete Complaint
  // ============================
  const deleteComplaint = async (id) => {
    if (!window.confirm("Are you sure you want to delete this complaint?")) return;

    try {
      const response = await fetch(`${API}/complaints/${id}`, { method: "DELETE" });

      if (response.status === 404) {
        toast.error("Complaint already deleted");
        await fetchComplaintHistory();
        return;
      }

      let data = {};
      try {
        const text = await response.text();
        data = text ? JSON.parse(text) : {};
      } catch {}

      if (!response.ok) throw new Error(data.detail || "Delete failed");

      toast.success("Complaint deleted successfully.");
      await fetchComplaintHistory();
    } catch (error) {
      console.error(error);
      toast.error(error.message);
    }
  };

  // ============================
  // Upload
  // ============================
  const handleUpload = async () => {
    const trimmedText = pastedText.trim();
    if (!file && !trimmedText) {
      toast.warning("Please upload a file or paste complaint text.");
      return;
    }

    setLoading(true);
    setProgress(10);

    const formData = new FormData();
    if (file) formData.append("file", file);
    else formData.append("text", trimmedText);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT);

    try {
      setProgress(30);
      const response = await fetch(`${API}/upload`, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      setProgress(70);

      let data = {};
      try {
        const text = await response.text();
        data = text ? JSON.parse(text) : {};
      } catch {
        throw new Error("Invalid server response.");
      }

      if (!response.ok) {
        let msg = "Extraction failed";
        if (typeof data.detail === "string") msg = data.detail;
        else if (Array.isArray(data.detail)) {
          msg = data.detail.map((e) => e.msg || e.message).join(", ");
        }
        throw new Error(msg);
      }

      setComplaint({
        source: data.source ?? "",
        customer: data.customer ?? "",
        product: data.product ?? "",
        batch: data.batch ?? "",
        quantity: data.quantity ?? "",
        description: data.description ?? data.summary ?? "",
        severity: data.severity ?? "",
      });

      setProgress(100);
      toast.success("Complaint data extracted successfully.");
    } catch (err) {
      if (err.name === "AbortError") {
        toast.error("Upload timed out. Please try again.");
      } else {
        console.error(err);
        toast.error(err.message || "Extraction failed.");
      }
      setProgress(0);
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
      setTimeout(() => setProgress(0), 800);
    }
  };

  // ============================
  // Drag & Drop
  // ============================
  const handleDragOver = (e) => { e.preventDefault(); setDragActive(true); };
  const handleDragLeave = () => setDragActive(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);

    if (!e.dataTransfer.files.length) return;
    const droppedFile = e.dataTransfer.files[0];

    if (!isValidFile(droppedFile)) {
      toast.error("Only PDF, DOCX, TXT, EML, JPG and PNG files are allowed.");
      return;
    }
    if (droppedFile.size > MAX_FILE_SIZE) {
      toast.error("File size should be less than 10 MB.");
      return;
    }
    setFile(droppedFile);
    toast.success("Complaint document selected.");
  };

  // ============================
  // Browse File
  // ============================
  const handleFileChange = (e) => {
    if (!e.target.files.length) return;
    const selected = e.target.files[0];
    if (!isValidFile(selected)) {
      toast.error("Only PDF, DOCX, TXT, EML, JPG and PNG files are allowed.");
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
      toast.error("File size should be less than 10 MB.");
      return;
    }
    setFile(selected);
    toast.success("Complaint document selected.");
  };

  // ============================
  // Form Changes
  // ============================
  const handleComplaintChange = (e) => {
    const { name, value } = e.target;
    setComplaint((prev) => ({ ...prev, [name]: value }));
  };

  // ============================
  // Save Complaint
  // ============================
  const saveComplaint = async () => {
    const customer = complaint.customer?.trim() || "";
    const product = complaint.product?.trim() || "";

    if (!customer || !product) {
      toast.warning("Please fill Customer and Product fields.");
      return;
    }

    try {
      const response = await fetch(`${API}/complaints`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...complaint, customer, product }),
      });

      if (!response.ok) {
        let errorMsg = "Save failed";
        try {
          const error = await response.json();
          errorMsg = error.detail || "Save failed";
        } catch {}
        throw new Error(errorMsg);
      }

      toast.success("Complaint saved successfully!");
      await fetchComplaintHistory();

      setComplaint({
        source: "",
        customer: "",
        product: "",
        batch: "",
        quantity: "",
        description: "",
        severity: "",
      });
      setFile(null);
      setPastedText("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      console.error(error);
      toast.error(error.message);
    }
  };

  // ============================
  // Drop Zone Click
  // ============================
  const handleDropZoneClick = (e) => {
    if (e.target.closest(".selected-file")) return;
    fileInputRef.current?.click();
  };

  return (
    <div className="container">
      <h1 className="title">Customer Complaint Management System</h1>
      <p className="subtitle">API & FDF Quality Assurance Module</p>

      {!backendOnline && (
        <div className="backend-offline-warning">
          ⚠️ Backend server is not running. Please start the server.
        </div>
      )}

      <div className="main-layout">
        {/* LEFT PANEL – Complaint Form */}
        <div className="complaint-panel">
          <h2 className="panel-title">Complaint Registration</h2>

          <h3>1. Origin & Customer Details</h3>
          <input
            type="text"
            name="source"
            value={complaint.source}
            onChange={handleComplaintChange}
            placeholder="Complaint Source"
            className="form-input"
          />
          <input
            type="text"
            name="customer"
            value={complaint.customer}
            onChange={handleComplaintChange}
            placeholder="Customer Name"
            className="form-input"
          />

          <h3>2. Product & Batch Identification</h3>
          <input
            type="text"
            name="product"
            value={complaint.product}
            onChange={handleComplaintChange}
            placeholder="Product Name"
            className="form-input"
          />
          <input
            type="text"
            name="batch"
            value={complaint.batch}
            onChange={handleComplaintChange}
            placeholder="Batch Number"
            className="form-input"
          />
          <input
            type="text"
            name="quantity"
            value={complaint.quantity}
            onChange={handleComplaintChange}
            placeholder="Quantity Affected"
            className="form-input"
          />

          <h3>3. Complaint Details</h3>
          <textarea
            name="description"
            value={complaint.description}
            onChange={handleComplaintChange}
            placeholder="Detailed Complaint Description"
            className="form-textarea"
            rows="5"
          />

          <h3>4. Initial Assessment</h3>
          <input
            type="text"
            name="severity"
            value={complaint.severity}
            onChange={handleComplaintChange}
            placeholder="Severity (e.g., Major, Minor)"
            className="form-input"
          />

          <button className="btn-save" onClick={saveComplaint}>
            💾 Save Complaint
          </button>
        </div>

        {/* RIGHT PANEL – AI Assistant */}
        <div className="ai-panel">
          <h2 className="panel-title">AI Complaint Analysis Assistant</h2>

          <div
            className={`drop-zone ${dragActive ? "active" : ""}`}
            onClick={handleDropZoneClick}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <p>Drag & Drop Complaint Document</p>
            <p>or click to browse</p>
            <p className="supported-text">
              Supported: PDF, DOCX, TXT, EML, JPG, PNG (Max 10 MB)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.eml,.jpg,.jpeg,.png"
              onChange={handleFileChange}
              style={{ display: "none" }}
            />
            {file && (
              <p className="selected-file">
                <strong>Selected Document:</strong> {file.name}
                <br />
                <span style={{ fontSize: "13px", fontWeight: "normal" }}>
                  Size: {(file.size / 1024 / 1024).toFixed(2)} MB
                </span>
              </p>
            )}
          </div>

          {/* ✅ Professional divider instead of <hr /> */}
          <div className="section-divider"></div>

          <textarea
            placeholder="Paste Complaint Text / Email"
            className="ai-textarea"
            rows="4"
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
          />

          {loading && (
            <div className="progress">
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="progress-text">
                {progress}% Complete — Analyzing complaint document
              </p>
            </div>
          )}

          <div className="assistant-box">
            <p>Upload a complaint document or paste text above.</p>
            <p>The AI assistant will extract key details and populate the complaint form.</p>
          </div>

          {/* ✅ No emoji – clean text */}
          <button
            className="btn-extract"
            onClick={handleUpload}
            disabled={(!file && !pastedText.trim()) || loading}
          >
            {loading ? "Analyzing..." : "Extract Complaint Data"}
          </button>
        </div>
      </div>

      {/* Complaint History Section */}
      {complaintHistory.length > 0 && (
        <div className="history-card">
          {/* ✅ Now also uses panel-title */}
          <h2 className="panel-title">Complaint History</h2>

          {complaintHistory.map((item) => (
            <div key={item.id} className="history-item history-row">
              <div className="history-content">
                <span className="complaint-id">ID: #{item.id}</span>
                <br />
                <strong>Customer:</strong> {item.customer || "—"}
                <br />
                <strong>Product:</strong> {item.product || "—"}
                <br />
                <strong>Batch:</strong> {item.batch || "—"}
                <br />
                <strong>Severity:</strong>{" "}
                <span className={`severity-badge ${getSeverityClass(item.severity)}`}>
                  {item.severity || "Not Assigned"}
                </span>
                <br /><br />
                <small>
                  <strong>Description:</strong> {item.description || "No description available"}
                </small>
              </div>

              <button
                className="action-btn danger"
                aria-label="Delete complaint"
                onClick={() => deleteComplaint(item.id)}
              >
                🗑 Delete
              </button>
            </div>
          ))}
        </div>
      )}

      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnHover
        draggable
        theme="colored"
      />
    </div>
  );
}

export default App;