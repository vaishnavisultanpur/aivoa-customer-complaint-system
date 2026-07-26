import { useDispatch, useSelector } from "react-redux";
import { RotateCcw, Save } from "lucide-react";
import { updateField, resetForm, saveComplaint } from "../store/complaintSlice";

const SOURCE_OPTIONS = ["Email", "Phone Call", "Distributor Portal", "Letter", "In-Person"];
const COMPLAINT_TYPES = [
  "Physical Defect",
  "Discoloration",
  "Packaging",
  "Efficacy",
  "Contamination",
  "Labeling Error",
  "Other",
];
const SEVERITY_OPTIONS = ["Critical", "Major", "Minor"];
const PRIORITY_OPTIONS = ["High", "Medium", "Low"];

function Field({ label, name, fields, onChange, placeholder, type = "text", options, unit }) {
  const value = fields[name] ?? "";
  const isSelect = Boolean(options);

  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {isSelect ? (
        <select id={name} name={name} value={value} onChange={onChange}>
          <option value="">{placeholder || "Select..."}</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : unit ? (
        <div style={{ display: "flex", gap: 6 }}>
          <input
            id={name}
            name={name}
            type={type}
            value={value}
            placeholder={placeholder}
            onChange={onChange}
            style={{ flex: 1 }}
          />
          <span
            style={{
              alignSelf: "center",
              fontSize: 13,
              color: "#6b7280",
              padding: "0 6px",
            }}
          >
            {unit}
          </span>
        </div>
      ) : (
        <input id={name} name={name} type={type} value={value} placeholder={placeholder} onChange={onChange} />
      )}
    </div>
  );
}

export default function ComplaintForm() {
  const dispatch = useDispatch();
  const { fields, status, extractionInProgress, saveState } = useSelector((s) => s.complaint);

  const placeholder = extractionInProgress ? "Extracting..." : "Awaiting AI extraction...";

  const handleChange = (e) => {
    dispatch(updateField({ name: e.target.name, value: e.target.value }));
  };

  const statusClass =
    status === "Possible Duplicate" ? "critical" : status === "Pending Triage" ? "pending" : "minor";

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Log Customer Complaint</h2>
          <p className="panel-subtitle">API &amp; FDF Quality Assurance Module</p>
        </div>
        <span className={`badge ${statusClass}`}>{status}</span>
      </div>

      <hr className="divider" />

      <p className="section-label">1. ORIGIN &amp; CUSTOMER DETAILS</p>
      <div className="field-grid">
        <Field
          label="Complaint Source"
          name="complaint_source"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
          options={SOURCE_OPTIONS}
        />
        <Field
          label="Customer Name"
          name="customer_name"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
        />
      </div>

      <p className="section-label">2. PRODUCT &amp; BATCH IDENTIFICATION</p>
      <div className="field-grid">
        <Field
          label="Product Name"
          name="product_name"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
        />
        <Field
          label="Product Strength/Grade"
          name="product_strength_grade"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
        />
        <Field
          label="Batch/Lot Number"
          name="batch_lot_number"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
        />
        <Field
          label="Manufacturing Date"
          name="manufacturing_date"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
          type="date"
        />
        <Field
          label="Expiry Date"
          name="expiry_date"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
          type="date"
        />
        <Field
          label="Quantity Affected"
          name="quantity_affected"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
          type="number"
          unit="kg"
        />
      </div>

      <p className="section-label">3. COMPLAINT DETAILS</p>
      <div className="field-grid">
        <Field
          label="Complaint Type"
          name="complaint_type"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
          options={COMPLAINT_TYPES}
        />
        <Field
          label="Complaint Date"
          name="complaint_date"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
          type="date"
        />
        <div className="field full">
          <label htmlFor="detailed_description">Detailed Complaint Description</label>
          <textarea
            id="detailed_description"
            name="detailed_description"
            value={fields.detailed_description}
            placeholder={placeholder}
            onChange={handleChange}
          />
        </div>
      </div>

      <p className="section-label">4. INITIAL ASSESSMENT &amp; PRIORITY</p>
      <div className="field-grid" style={{ marginBottom: 8 }}>
        <Field
          label="Initial Severity"
          name="initial_severity"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
          options={SEVERITY_OPTIONS}
        />
        <Field
          label="Priority"
          name="priority"
          fields={fields}
          onChange={handleChange}
          placeholder={placeholder}
          options={PRIORITY_OPTIONS}
        />
      </div>

      <div className="form-actions">
        <button className="btn" onClick={() => dispatch(resetForm())}>
          <RotateCcw size={15} /> Reset Form
        </button>
        <button
          className="btn primary"
          disabled={saveState === "saving"}
          onClick={() => dispatch(saveComplaint(fields))}
        >
          <Save size={15} /> {saveState === "saving" ? "Saving..." : "Save Complaint"}
        </button>
      </div>
      {saveState === "saved" && (
        <p className="status-text" style={{ color: "#15803d" }}>
          Complaint saved successfully.
        </p>
      )}
    </div>
  );
}
