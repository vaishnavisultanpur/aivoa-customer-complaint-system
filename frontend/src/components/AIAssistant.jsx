import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Sparkles, UploadCloud, FileText, Send, Bot } from "lucide-react";
import {
  extractFromFile,
  extractFromText,
  sendChatMessage,
  setExtractionProgress,
} from "../store/complaintSlice";

const STAGES = [
  { at: 15, label: "Analyzing document content and extracting key details..." },
  { at: 45, label: "Running completeness and risk assessment..." },
  { at: 75, label: "Checking for duplicate complaints..." },
  { at: 95, label: "Finalizing AI summary..." },
];

export default function AIAssistant() {
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [chatMessage, setChatMessage] = useState("");

  const { extractionInProgress, extractionProgress, aiCopilot, chatLog, chatLoading, error, fields } =
    useSelector((s) => s.complaint);

  const simulateProgress = () => {
    let i = 0;
    const interval = setInterval(() => {
      if (i >= STAGES.length) {
        clearInterval(interval);
        return;
      }
      dispatch(setExtractionProgress({ progress: STAGES[i].at, stage: STAGES[i].label }));
      i += 1;
    }, 500);
    return interval;
  };

  const runExtraction = (thunk) => {
    dispatch(setExtractionProgress({ progress: 10, stage: "Analyzing document content and extracting key details..." }));
    const interval = simulateProgress();
    dispatch(thunk).finally(() => clearInterval(interval));
  };

  const handleFile = (file) => {
    if (!file) return;
    runExtraction(extractFromFile(file));
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const onPasteSubmit = () => {
    if (!pasteText.trim()) return;
    runExtraction(extractFromText(pasteText));
    setPasteMode(false);
  };

  const onChatSend = () => {
    if (!chatMessage.trim()) return;
    dispatch(sendChatMessage({ message: chatMessage, context: fields }));
    setChatMessage("");
  };

  const riskClass = (aiCopilot?.risk_classification || "").toLowerCase();

  return (
    <div className="panel">
      <div className="panel-header">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Sparkles size={18} color="#4f46e5" />
          <h2 className="panel-title" style={{ fontSize: 17 }}>
            AI Complaint Intake Assistant
          </h2>
        </div>
        <span className="badge beta">BETA</span>
      </div>

      <div
        className={`dropzone ${dragOver ? "dragover" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <UploadCloud size={22} style={{ marginBottom: 6 }} />
        <div>Drag &amp; drop complaint document here</div>
        <div>
          or <a onClick={(e) => e.stopPropagation()}>click to browse</a>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt,.eml"
          hidden
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      <div className="or-divider">OR</div>

      {pasteMode ? (
        <div className="paste-box">
          <textarea
            rows={5}
            placeholder="Paste complaint email or text here..."
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #d9dbe1" }}
          />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button className="btn primary" onClick={onPasteSubmit}>
              Extract
            </button>
            <button className="btn" onClick={() => setPasteMode(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="dropzone" onClick={() => setPasteMode(true)} style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8 }}>
          <FileText size={16} /> Paste Complaint Text / Email
        </div>
      )}

      <div className="hint-box">
        <span>ⓘ</span>
        <span>
          Supported formats: PDF, DOCX, TXT, EML
          <br />
          Max file size: 10MB
        </span>
      </div>

      {(extractionInProgress || extractionProgress > 0) && (
        <>
          <div className="progress-row" style={{ marginTop: 18 }}>
            <span>EXTRACTION PROGRESS</span>
            <span>{extractionProgress}%</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${extractionProgress}%` }} />
          </div>
          {extractionInProgress && (
            <p className="status-text">
              Analyzing document content and extracting key details...
              <br />
              Please wait, this may take a few moments.
            </p>
          )}
        </>
      )}

      {error && <div className="error-banner">{error}</div>}

      <p className="section-label" style={{ marginTop: 20 }}>
        AI ASSISTANT
      </p>

      {!aiCopilot && !extractionInProgress && (
        <div className="assistant-message">
          <div className="avatar">
            <Bot size={14} color="#fff" />
          </div>
          <div>
            Upload a complaint document or paste text above. I will automatically extract the
            details and populate the form for you.
          </div>
        </div>
      )}

      {aiCopilot && (
        <div className="risk-card">
          <div className="risk-row">
            <span className="risk-label">Completeness</span>
            <strong>{aiCopilot.completeness_score}%</strong>
          </div>
          {aiCopilot.missing_fields?.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              {aiCopilot.missing_fields.map((f) => (
                <span className="missing-pill" key={f}>
                  {f.replaceAll("_", " ")}
                </span>
              ))}
            </div>
          )}
          <div className="risk-row">
            <span className="risk-label">Risk Classification</span>
            <span className={`badge ${riskClass}`}>{aiCopilot.risk_classification}</span>
          </div>
          <p className="status-text">{aiCopilot.risk_rationale}</p>
          <hr className="divider" style={{ margin: "10px 0" }} />
          <p className="risk-label" style={{ marginBottom: 4 }}>
            AI Summary
          </p>
          <p className="status-text">{aiCopilot.ai_summary}</p>
          {aiCopilot.possible_duplicate_id && (
            <div className="error-banner" style={{ marginTop: 10 }}>
              Possible duplicate: {aiCopilot.possible_duplicate_reason}
            </div>
          )}
        </div>
      )}

      {chatLog.length > 0 && (
        <div className="chat-log">
          {chatLog.map((m, i) => (
            <div key={i} className={`chat-bubble ${m.role}`}>
              {m.text}
            </div>
          ))}
          {chatLoading && <div className="chat-bubble assistant">Thinking...</div>}
        </div>
      )}

      <div className="chat-input-row">
        <input
          placeholder="Ask me anything about this complaint..."
          value={chatMessage}
          onChange={(e) => setChatMessage(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onChatSend()}
        />
        <button className="chat-send" onClick={onChatSend}>
          <Send size={15} />
        </button>
      </div>
      <p className="chat-disclaimer">AI responses may contain errors. Please verify information.</p>
    </div>
  );
}
