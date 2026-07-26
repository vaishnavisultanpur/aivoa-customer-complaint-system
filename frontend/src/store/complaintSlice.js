import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../api/client";

const emptyFields = {
  complaint_source: "",
  customer_name: "",
  product_name: "",
  product_strength_grade: "",
  batch_lot_number: "",
  manufacturing_date: "",
  expiry_date: "",
  quantity_affected: "",
  complaint_type: "",
  complaint_date: "",
  detailed_description: "",
  initial_severity: "",
  priority: "",
};

export const extractFromFile = createAsyncThunk(
  "complaint/extractFromFile",
  async (file, { rejectWithValue }) => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post("/api/ai/extract", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.detail || "Extraction failed");
    }
  }
);

export const extractFromText = createAsyncThunk(
  "complaint/extractFromText",
  async (text, { rejectWithValue }) => {
    try {
      const { data } = await api.post("/api/ai/extract-text", { text });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.detail || "Extraction failed");
    }
  }
);

export const sendChatMessage = createAsyncThunk(
  "complaint/sendChatMessage",
  async ({ message, context }, { rejectWithValue }) => {
    try {
      const { data } = await api.post("/api/ai/chat", {
        message,
        complaint_context: context,
      });
      return { message, reply: data.reply };
    } catch (err) {
      return rejectWithValue(err.response?.data?.detail || "Chat failed");
    }
  }
);

export const saveComplaint = createAsyncThunk(
  "complaint/saveComplaint",
  async (fields, { rejectWithValue }) => {
    try {
      const payload = {
        ...fields,
        quantity_affected: fields.quantity_affected
          ? Number(fields.quantity_affected)
          : null,
      };
      const { data } = await api.post("/api/complaints", payload);
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.detail || "Save failed");
    }
  }
);

const initialState = {
  fields: emptyFields,
  status: "Pending Triage",
  extractionInProgress: false,
  extractionProgress: 0,
  extractionStage: "",
  aiCopilot: null, // { completeness_score, missing_fields, risk_classification, risk_rationale, ai_summary, possible_duplicate_* }
  chatLog: [],
  chatLoading: false,
  error: null,
  saveState: "idle",
};

const complaintSlice = createSlice({
  name: "complaint",
  initialState,
  reducers: {
    updateField(state, action) {
      const { name, value } = action.payload;
      state.fields[name] = value;
    },
    resetForm(state) {
      state.fields = emptyFields;
      state.aiCopilot = null;
      state.chatLog = [];
      state.error = null;
      state.status = "Pending Triage";
      state.saveState = "idle";
    },
    setExtractionProgress(state, action) {
      state.extractionProgress = action.payload.progress;
      state.extractionStage = action.payload.stage;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(extractFromFile.pending, (state) => {
        state.extractionInProgress = true;
        state.error = null;
      })
      .addCase(extractFromFile.fulfilled, (state, action) => {
        applyExtraction(state, action.payload);
      })
      .addCase(extractFromFile.rejected, (state, action) => {
        state.extractionInProgress = false;
        state.extractionProgress = 0;
        state.error = action.payload;
      })
      .addCase(extractFromText.pending, (state) => {
        state.extractionInProgress = true;
        state.error = null;
      })
      .addCase(extractFromText.fulfilled, (state, action) => {
        applyExtraction(state, action.payload);
      })
      .addCase(extractFromText.rejected, (state, action) => {
        state.extractionInProgress = false;
        state.extractionProgress = 0;
        state.error = action.payload;
      })
      .addCase(sendChatMessage.pending, (state) => {
        state.chatLoading = true;
      })
      .addCase(sendChatMessage.fulfilled, (state, action) => {
        state.chatLoading = false;
        state.chatLog.push({ role: "user", text: action.payload.message });
        state.chatLog.push({ role: "assistant", text: action.payload.reply });
      })
      .addCase(sendChatMessage.rejected, (state, action) => {
        state.chatLoading = false;
        state.error = action.payload;
      })
      .addCase(saveComplaint.pending, (state) => {
        state.saveState = "saving";
      })
      .addCase(saveComplaint.fulfilled, (state) => {
        state.saveState = "saved";
      })
      .addCase(saveComplaint.rejected, (state, action) => {
        state.saveState = "error";
        state.error = action.payload;
      });
  },
});

function applyExtraction(state, payload) {
  state.extractionInProgress = false;
  state.extractionProgress = 100;
  state.fields = {
    ...state.fields,
    ...Object.fromEntries(
      Object.entries(payload.fields).map(([k, v]) => [k, v ?? ""])
    ),
  };
  state.aiCopilot = {
    completeness_score: payload.completeness_score,
    missing_fields: payload.missing_fields,
    risk_classification: payload.risk_classification,
    risk_rationale: payload.risk_rationale,
    ai_summary: payload.ai_summary,
    possible_duplicate_id: payload.possible_duplicate_id,
    possible_duplicate_reason: payload.possible_duplicate_reason,
  };
  state.status =
    payload.possible_duplicate_id != null ? "Possible Duplicate" : "Pending Triage";
}

export const { updateField, resetForm, setExtractionProgress } = complaintSlice.actions;
export default complaintSlice.reducer;
