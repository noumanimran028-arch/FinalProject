import { useEffect, useState, useCallback, useMemo, memo } from "react";
import {
    getStudentProfileData,
    getAssignments,
    submitAssignmentSolution
} from "./lmsApi";
import {
    encodeFileToText,
    parseStoredAttachment,
    downloadStoredAttachment
} from "./attachmentCodec";
import "./StudentDashboard.css";

const isNoteItem = (item) => {
    const rawType = String(item?.entryType || item?.type || "").trim().toLowerCase();
    if (rawType === "note" || rawType === "notes") return true;
    if (rawType === "assignment") return false;

    const desc = String(item?.description || "").trim().toLowerCase();
    if (desc === "lecture notes" || desc === "notes") return true;

    const hasNotes = Boolean(String(item?.notesText || "").trim());
    const hasDueDate = Boolean(String(item?.dueDate || "").trim());
    return hasNotes && !hasDueDate;
};

const itemKey = (item) => `${item.departmentId}-${item.semesterId}-${item.id}`;

export default function StudentDashboard({ user }) {
    const uid = user?.uid || "";
    const [profile, setProfile] = useState(null);
    const [courses, setCourses] = useState([]);
    const [assignments, setAssignments] = useState([]);

    const [viewMode, setViewMode] = useState("courses");
    const [selectedCourseId, setSelectedCourseId] = useState(null);
    const [readerItem, setReaderItem] = useState(null);

    const [solutions, setSolutions] = useState({});
    const [inputModes, setInputModes] = useState({});
    const [fileNames, setFileNames] = useState({});
    const [submittingId, setSubmittingId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const loadStudentData = useCallback(async () => {
        if (!uid) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const meData = await getStudentProfileData(uid);
            const student = meData.student;
            const courseList = meData.courses || [];
            setProfile(student);
            setCourses(courseList);

            const assignRes = await getAssignments(uid, {
                departmentId: student?.departmentId || "",
                semesterId: student?.semesterId || ""
            }).catch(() => ({ assignments: [] }));

            const list = assignRes.assignments || [];
            setAssignments(list);

            const initialSolutions = {};
            const initialModes = {};
            const initialNames = {};

            for (const a of list) {
                if (isNoteItem(a)) continue;
                const existing = (a.submissions || []).find(
                    (s) => s.uid === uid || Number(s.studentId) === Number(student?.id)
                );
                if (existing) {
                    initialSolutions[a.id] = existing.solutionText;
                    const parsed = parseStoredAttachment(existing.solutionText, `submission-${a.id}`);
                    if (parsed.isFile) {
                        initialModes[a.id] = "file";
                        initialNames[a.id] = parsed.fileName;
                    }
                }
            }
            // Reset cleanly on (re)load — do not merge stale previous-user data.
            setSolutions(initialSolutions);
            setInputModes(initialModes);
            setFileNames(initialNames);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [uid]);

    useEffect(() => {
        loadStudentData();
    }, [loadStudentData]);

    const { assignmentItems, notesItems } = useMemo(() => {
        const submittable = [];
        const notes = [];
        const noteKeys = new Set();

        for (const item of assignments) {
            const key = itemKey(item);
            if (isNoteItem(item)) {
                if (!noteKeys.has(key)) {
                    noteKeys.add(key);
                    notes.push(item);
                }
            } else {
                submittable.push(item);
            }
        }

        return {
            assignmentItems: submittable.filter((a) => !noteKeys.has(itemKey(a))),
            notesItems: notes
        };
    }, [assignments]);

    const selectedCourse = useMemo(
        () => courses.find((c) => Number(c.id) === Number(selectedCourseId)) || null,
        [courses, selectedCourseId]
    );

    const visibleAssignments = useMemo(() => {
        if (selectedCourseId == null) return [];
        return assignmentItems.filter((a) => Number(a.courseId) === Number(selectedCourseId));
    }, [assignmentItems, selectedCourseId]);

    const visibleNotes = useMemo(() => {
        if (selectedCourseId == null) return [];
        return notesItems.filter((n) => Number(n.courseId) === Number(selectedCourseId));
    }, [notesItems, selectedCourseId]);

    function handleOpenCoursePage(courseId) {
        setSelectedCourseId(Number(courseId));
        setReaderItem(null);
        setViewMode("courseDetail");
        setError("");
        setMessage("");
    }

    function handleBackToCourses() {
        setSelectedCourseId(null);
        setReaderItem(null);
        setViewMode("courses");
        setError("");
        setMessage("");
    }

    function handleBackToCourseDetail() {
        setReaderItem(null);
        setViewMode("courseDetail");
        setError("");
        setMessage("");
    }

    function handleOpenAssignmentReader(assignment) {
        setReaderItem(assignment);
        setViewMode("readAssignment");
        setError("");
        setMessage("");
    }

    function handleOpenNoteReader(note) {
        setReaderItem(note);
        setViewMode("readNote");
        setError("");
        setMessage("");
    }

    async function handleSolutionFileChange(e, assignmentId) {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            setError("");
            const encoded = await encodeFileToText(file);
            setSolutions((prev) => ({ ...prev, [assignmentId]: encoded }));
            setFileNames((prev) => ({ ...prev, [assignmentId]: file.name }));
            setInputModes((prev) => ({ ...prev, [assignmentId]: "file" }));
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleSolutionSubmit(e, assignment) {
        e.preventDefault();
        if (isNoteItem(assignment)) {
            setError("Notes read-only hain, inka solution submit nahi ho sakta.");
            return;
        }

        const text = (solutions[assignment.id] || "").trim();
        if (!text) {
            setError("Pehle text likhein ya file upload karein.");
            return;
        }

        try {
            setSubmittingId(assignment.id);
            setError("");
            setMessage("");

            await submitAssignmentSolution(uid, {
                departmentId: assignment.departmentId,
                semesterId: assignment.semesterId,
                assignmentId: assignment.id,
                solutionText: text
            });

            // Patch local state instead of refetching the entire dashboard.
            const submission = {
                uid,
                studentId: profile?.id,
                solutionText: text
            };
            setAssignments((prev) =>
                prev.map((a) =>
                    a.id === assignment.id
                        ? {
                              ...a,
                              submissions: [
                                  ...(a.submissions || []).filter(
                                      (s) => s.uid !== uid && Number(s.studentId) !== Number(profile?.id)
                                  ),
                                  submission
                              ]
                          }
                        : a
                )
            );

            setMessage(`Assignment #${assignment.id} (${assignment.title}) ka solution submit ho gaya!`);
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmittingId(null);
        }
    }

    function renderAttachmentOrText(rawText, fallbackName, emptyText = "") {
        const text = String(rawText || "").trim();
        if (!text) return emptyText ? <p className="sd-assign-desc">{emptyText}</p> : null;

        const parsed = parseStoredAttachment(text, fallbackName);
        if (parsed.isFile) {
            return (
                <div style={{ marginTop: "8px" }}>
                    <button
                        type="button"
                        className="sd-read-btn"
                        onClick={() => downloadStoredAttachment(text, parsed.fileName)}
                    >
                        Download File ({parsed.fileName})
                    </button>
                </div>
            );
        }
        return <p className="sd-assign-desc" style={{ whiteSpace: "pre-wrap" }}>{text}</p>;
    }

    function renderSubmissionEditor(assignmentId) {
        const mode = inputModes[assignmentId] || "text";
        const currentValue = solutions[assignmentId] ?? "";
        const displayFileName = fileNames[assignmentId] || "";

        // Only parse if we don't already know it's a file from state.
        const isStoredFile = mode === "file" && Boolean(currentValue);

        return (
            <div className="sd-field">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                    <label>Your Solution</label>
                    <div style={{ display: "flex", gap: "6px" }}>
                        <button
                            type="button"
                            className="sd-cancel-btn"
                            onClick={() => setInputModes((prev) => ({ ...prev, [assignmentId]: "text" }))}
                        >
                            Text
                        </button>
                        <button
                            type="button"
                            className="sd-cancel-btn"
                            onClick={() => setInputModes((prev) => ({ ...prev, [assignmentId]: "file" }))}
                        >
                            Upload File
                        </button>
                    </div>
                </div>

                {mode === "file" ? (
                    <div>
                        <input
                            type="file"
                            onChange={(e) => handleSolutionFileChange(e, assignmentId)}
                        />
                        {displayFileName && (
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px" }}>
                                <small>Attached: {displayFileName}</small>
                                {isStoredFile && (
                                    <button
                                        type="button"
                                        className="sd-cancel-btn"
                                        onClick={() => downloadStoredAttachment(currentValue, displayFileName)}
                                    >
                                        Download
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                ) : (
                    <textarea
                        className="sd-textarea"
                        placeholder="Apna solution yahan likhein..."
                        value={currentValue}
                        onChange={(e) =>
                            setSolutions((prev) => ({
                                ...prev,
                                [assignmentId]: e.target.value
                            }))
                        }
                        required
                    />
                )}
            </div>
        );
    }

    if (!uid) {
        return (
            <div className="sd-guard">
                <div className="sd-guard-card">
                    <span className="sd-badge">RESTRICTED ACCESS</span>
                    <h2>Student Sign In Required</h2>
                    <p>Sign in with your registered student UID to view your profile, courses, and assignments.</p>
                </div>
            </div>
        );
    }

    const isDetailView = viewMode === "courseDetail";
    const isReaderView = viewMode === "readAssignment" || viewMode === "readNote";

    const readerSubmitted =
        viewMode === "readAssignment" && readerItem
            ? (readerItem.submissions || []).find(
                  (s) => s.uid === uid || Number(s.studentId) === Number(profile?.id)
              )
            : null;

    return (
        <div className="sd-page">
            <header className="sd-topbar">
                <div className="sd-brand">
                    <div className="sd-logo">S</div>
                    <div>
                        <span className="sd-kicker">STUDENT PORTAL</span>
                        <h1>
                            {isReaderView
                                ? readerItem?.title || (viewMode === "readNote" ? "Notes Reader" : "Assignment Reader")
                                : isDetailView
                                ? selectedCourse?.name || "Course Details"
                                : "Student Dashboard"}
                        </h1>
                    </div>
                </div>

                <div className="sd-header-actions">
                    {isReaderView ? (
                        <button
                            type="button"
                            className="sd-cancel-btn"
                            onClick={handleBackToCourseDetail}
                        >
                            ← Back to Course
                        </button>
                    ) : isDetailView ? (
                        <button
                            type="button"
                            className="sd-cancel-btn"
                            onClick={handleBackToCourses}
                        >
                            ← Back
                        </button>
                    ) : null}
                    <div className="sd-pill">
                        <span className="sd-dot" />
                        <strong>{profile?.name || user?.name || "Student"}</strong>
                    </div>
                </div>
            </header>

            {message && (
                <div className="sd-toast sd-toast-success">
                    <span>✓</span>
                    <p>{message}</p>
                </div>
            )}

            {error && (
                <div className="sd-toast sd-toast-error">
                    <span>!</span>
                    <p>{error}</p>
                </div>
            )}

            {loading ? (
                <div className="sd-empty">Loading student record & courses...</div>
            ) : viewMode === "courses" ? (
                <section className="sd-panel">
                    <div className="sd-panel-header">
                        <div>
                            <span className="sd-section-tag">MY COURSES</span>
                            <h2>Select a Course</h2>
                        </div>
                    </div>

                    {courses.length ? (
                        <div className="sd-courses-grid">
                            {courses.map((c) => (
                                <button
                                    key={`${c.departmentId || ""}-${c.semesterId}-${c.id}`}
                                    type="button"
                                    onClick={() => handleOpenCoursePage(c.id)}
                                    className="sd-course-card"
                                >
                                    <div className="sd-avatar">
                                        {c.name?.charAt(0)?.toUpperCase() || "C"}
                                    </div>
                                    <div className="sd-course-info">
                                        <h4>{c.name}</h4>
                                        <p>{c.assignedTeacherName || "Unassigned"}</p>
                                    </div>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="sd-empty">
                            No courses found for your semester yet.
                        </div>
                    )}
                </section>
            ) : viewMode === "readAssignment" && readerItem ? (
                <div className="sd-reader">
                    <div className="sd-detail-toolbar">
                        <button
                            type="button"
                            className="sd-cancel-btn"
                            onClick={handleBackToCourseDetail}
                        >
                            ← Back to {selectedCourse?.name || "Course"}
                        </button>
                        <span className="sd-id-pill">
                            {readerSubmitted ? "Submitted ✓" : `Assignment #${readerItem.id}`}
                        </span>
                    </div>

                    <section className="sd-panel sd-reader-panel">
                        <div className="sd-panel-header">
                            <div>
                                <span className="sd-section-tag">ASSIGNMENT READ MODE</span>
                                <h2>{readerItem.title}</h2>
                            </div>
                        </div>

                        <div className="sd-reader-meta">
                            <span><strong>Course:</strong> #{readerItem.courseId}</span>
                            <span><strong>Teacher:</strong> {readerItem.teacherName || "—"}</span>
                            {readerItem.dueDate && (
                                <span><strong>Due:</strong> {readerItem.dueDate}</span>
                            )}
                        </div>

                        <div className="sd-reader-article">
                            {renderAttachmentOrText(
                                readerItem.description,
                                `assignment-${readerItem.id}`,
                                "No instructions provided."
                            )}
                        </div>

                        {readerItem.notesText && (
                            <>
                                <h3 className="sd-reader-section-title">Reference Notes</h3>
                                <div className="sd-reader-article">
                                    {renderAttachmentOrText(readerItem.notesText, `ref-note-${readerItem.id}`)}
                                </div>
                            </>
                        )}

                        <form
                            className="sd-reader-form"
                            onSubmit={(e) => handleSolutionSubmit(e, readerItem)}
                        >
                            {renderSubmissionEditor(readerItem.id)}
                            <button
                                type="submit"
                                className="sd-primary-btn"
                                disabled={submittingId === readerItem.id}
                            >
                                {submittingId === readerItem.id
                                    ? "Submitting..."
                                    : readerSubmitted
                                    ? "Update Solution"
                                    : "Submit Solution"}
                            </button>
                        </form>
                    </section>
                </div>
            ) : viewMode === "readNote" && readerItem ? (
                <div className="sd-reader">
                    <div className="sd-detail-toolbar">
                        <button
                            type="button"
                            className="sd-cancel-btn"
                            onClick={handleBackToCourseDetail}
                        >
                            ← Back to {selectedCourse?.name || "Course"}
                        </button>
                        <span className="sd-id-pill">Read-only</span>
                    </div>

                    <section className="sd-panel sd-reader-panel">
                        <div className="sd-panel-header">
                            <div>
                                <span className="sd-section-tag">NOTES READ MODE</span>
                                <h2>{readerItem.title}</h2>
                            </div>
                        </div>

                        <div className="sd-reader-meta">
                            <span><strong>Course:</strong> #{readerItem.courseId}</span>
                            <span><strong>Teacher:</strong> {readerItem.teacherName || "—"}</span>
                        </div>

                        <div className="sd-reader-article">
                            {renderAttachmentOrText(
                                readerItem.notesText || readerItem.description,
                                `note-${readerItem.id}`,
                                "Lecture handout"
                            )}
                        </div>
                    </section>
                </div>
            ) : (
                <>
                    <div className="sd-detail-toolbar">
                        <button
                            type="button"
                            className="sd-cancel-btn"
                            onClick={handleBackToCourses}
                        >
                            ← Back to Courses
                        </button>
                    </div>

                    <div className="sd-workspace">
                        <section className="sd-panel">
                            <div className="sd-panel-header">
                                <div>
                                    <span className="sd-section-tag">COURSE ASSIGNMENTS</span>
                                    <h2>{selectedCourse?.name || "Course"} — Assignments</h2>
                                </div>
                            </div>

                            {visibleAssignments.length ? (
                                <div className="sd-list">
                                    {visibleAssignments.map((a) => {
                                        const submitted = (a.submissions || []).find(
                                            (s) =>
                                                s.uid === uid ||
                                                Number(s.studentId) === Number(profile?.id)
                                        );

                                        return (
                                            <form
                                                key={itemKey(a)}
                                                className="sd-assign-card"
                                                onSubmit={(e) => handleSolutionSubmit(e, a)}
                                            >
                                                <div className="sd-assign-head">
                                                    <div>
                                                        <h4>{a.title} (Assignment #{a.id})</h4>
                                                        <p>
                                                            Course #{a.courseId} • Teacher: {a.teacherName || "—"}
                                                            {a.dueDate ? ` • Due: ${a.dueDate}` : ""}
                                                        </p>
                                                        {renderAttachmentOrText(a.description, `assignment-${a.id}`)}
                                                        {a.notesText && (
                                                            <div className="sd-assign-notes">
                                                                <strong>Reference Notes:</strong>
                                                                {renderAttachmentOrText(a.notesText, `ref-note-${a.id}`)}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="sd-assign-actions">
                                                        <button
                                                            type="button"
                                                            className="sd-read-btn"
                                                            onClick={() => handleOpenAssignmentReader(a)}
                                                        >
                                                            Read Mode
                                                        </button>
                                                        <span className="sd-id-pill">
                                                            {submitted ? "Submitted ✓" : "Pending"}
                                                        </span>
                                                    </div>
                                                </div>

                                                {renderSubmissionEditor(a.id)}

                                                <button
                                                    type="submit"
                                                    className="sd-primary-btn"
                                                    disabled={submittingId === a.id}
                                                >
                                                    {submittingId === a.id
                                                        ? "Submitting..."
                                                        : submitted
                                                        ? "Update Solution"
                                                        : "Submit Solution"}
                                                </button>
                                            </form>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="sd-empty">
                                    Is course ke liye abhi koi assignment upload nahi hui.
                                </div>
                            )}
                        </section>

                        <section className="sd-panel">
                            <div className="sd-panel-header">
                                <div>
                                    <span className="sd-section-tag">COURSE HANDOUTS</span>
                                    <h2>{selectedCourse?.name || "Course"} — Notes</h2>
                                </div>
                            </div>

                            {visibleNotes.length ? (
                                <div className="sd-list">
                                    {visibleNotes.map((n) => (
                                        <div
                                            className="sd-note-card"
                                            key={`note-${itemKey(n)}`}
                                        >
                                            <div className="sd-note-head">
                                                <h4>{n.title}</h4>
                                                <span className="sd-id-pill">Read-only</span>
                                            </div>
                                            <p className="sd-note-meta">
                                                Course #{n.courseId} • Teacher: {n.teacherName || "—"}
                                            </p>
                                            {renderAttachmentOrText(
                                                n.notesText || n.description,
                                                `note-${n.id}`,
                                                "Lecture handout"
                                            )}
                                            <div className="sd-assign-actions">
                                                <button
                                                    type="button"
                                                    className="sd-read-btn"
                                                    onClick={() => handleOpenNoteReader(n)}
                                                >
                                                    Read Mode
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="sd-empty">
                                    Is course ke liye abhi koi notes upload nahi hue.
                                </div>
                            )}
                        </section>
                    </div>
                </>
            )}
        </div>
    );
}