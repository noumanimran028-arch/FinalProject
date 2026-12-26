import { useEffect, useState, useCallback, useMemo } from "react";
import {
    getTeacherProfileData,
    getTeacherDepartments,
    uploadAssignment,
    updateAssignment,
    deleteAssignment,
    getAssignments
} from "./lmsApi";
import {
    encodeFileToText,
    parseStoredAttachment,
    downloadStoredAttachment
} from "./attachmentCodec";
import Spinner from "./Spinner";
import "./TeacherNotesPage.css";

const SUGGESTED_NOTE_NAMES = [
    "Lecture 01 Notes",
    "Lecture 02 Notes",
    "Lab Handout",
    "Midterm Revision Notes"
];

const EMPTY_NOTE_FORM = {
    departmentId: "",
    semesterId: "",
    noteId: "",
    courseId: "",
    title: "",
    notesText: ""
};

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

export default function TeacherNotesPage({
    user,
    onBackToDashboard,
    onLogout,
    departmentId = "",
    semesterId = "",
    courseId = "",
    courseName = "",
    departmentName = "",
    semesterName = ""
}) {
    const uid = user?.uid || "";

    const [profile, setProfile] = useState(null);
    const [courses, setCourses] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [notes, setNotes] = useState([]);

    const [form, setForm] = useState({
        ...EMPTY_NOTE_FORM,
        departmentId: String(departmentId || ""),
        semesterId: String(semesterId || ""),
        courseId: String(courseId || "")
    });
    const [inputMode, setInputMode] = useState("text"); // "text" | "file"
    const [uploadedFileName, setUploadedFileName] = useState("");
    const [editingNote, setEditingNote] = useState(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const loadNotesData = useCallback(async () => {
        if (!uid) { setLoading(false); return; }
        try {
            setLoading(true); setError("");
            const [meData, deptData, assignData] = await Promise.all([
                getTeacherProfileData(uid),
                getTeacherDepartments(uid),
                getAssignments(uid).catch(() => ({ assignments: [] }))
            ]);

            setProfile(meData.teacher);
            setCourses(meData.courses || []);

            const onlyNotes = (assignData.assignments || []).filter(isNoteItem);
            setNotes(onlyNotes);

            const deptList = deptData.departments || [];
            setDepartments(deptList);

            setForm((prev) => {
                const defaultDept =
                    deptList.find((d) => String(d.id) === String(prev.departmentId)) ||
                    deptList.find((d) => String(d.id) === String(departmentId)) ||
                    deptList.find((d) => String(d.id) === String(meData.teacher?.departmentId)) ||
                    deptList[0];
                const deptIdStr = defaultDept ? String(defaultDept.id) : "";
                const semList = defaultDept?.semesters || [];
                const defaultSem =
                    semList.find((s) => String(s.id) === String(prev.semesterId)) ||
                    semList.find((s) => String(s.id) === String(semesterId)) ||
                    semList.find((s) => String(s.id) === String(meData.teacher?.semesterId)) ||
                    semList[0];
                return {
                    ...prev,
                    departmentId: deptIdStr,
                    semesterId: defaultSem ? String(defaultSem.id) : "",
                    courseId: prev.courseId || String(courseId || "")
                };
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [uid, departmentId, semesterId, courseId]);

    useEffect(() => { loadNotesData(); }, [loadNotesData]);

    const selectedDept = useMemo(
        () => departments.find((d) => String(d.id) === String(form.departmentId)),
        [departments, form.departmentId]
    );
    const semesters = useMemo(() => selectedDept?.semesters || [], [selectedDept]);
    const selectedSemester = useMemo(
        () => semesters.find((s) => String(s.id) === String(form.semesterId)),
        [semesters, form.semesterId]
    );

    const filteredCourses = useMemo(
        () => courses.filter(
            (c) =>
                (!form.departmentId || String(c.departmentId) === String(form.departmentId)) &&
                (!form.semesterId || String(c.semesterId) === String(form.semesterId)) &&
                (!courseId || String(c.id) === String(courseId))
        ),
        [courses, form.departmentId, form.semesterId, courseId]
    );

    const filteredNotes = useMemo(
        () => notes.filter(
            (n) =>
                (!form.departmentId || String(n.departmentId) === String(form.departmentId)) &&
                (!form.semesterId || String(n.semesterId) === String(form.semesterId)) &&
                (!courseId || String(n.courseId) === String(courseId))
        ),
        [notes, form.departmentId, form.semesterId, courseId]
    );

    const displayCourseName = useMemo(() => {
        if (courseName) return courseName;
        const found = courses.find((c) => String(c.id) === String(form.courseId));
        return found?.name || "";
    }, [courseName, courses, form.courseId]);

    function handleDepartmentChange(newDeptId) {
        const nextDept = departments.find((d) => String(d.id) === String(newDeptId));
        const firstSemId = nextDept?.semesters?.[0]?.id ? String(nextDept.semesters[0].id) : "";
        setEditingNote(null);
        setUploadedFileName("");
        setInputMode("text");
        setForm((prev) => ({
            ...prev,
            departmentId: newDeptId,
            semesterId: firstSemId,
            courseId: String(courseId || "")
        }));
    }

    function startEdit(note) {
        const rawNotes = note.notesText || note.description || "";
        const parsed = parseStoredAttachment(rawNotes, `note-${note.id}`);
        setEditingNote({
            id: note.id,
            departmentId: note.departmentId,
            semesterId: note.semesterId
        });
        setForm({
            departmentId: String(note.departmentId),
            semesterId: String(note.semesterId),
            noteId: String(note.id),
            courseId: String(note.courseId || ""),
            title: note.title || "",
            notesText: rawNotes
        });
        setInputMode(parsed.isFile ? "file" : "text");
        setUploadedFileName(parsed.fileName || "");
        setError("");
        setMessage("");
    }

    function cancelEdit() {
        setEditingNote(null);
        setUploadedFileName("");
        setInputMode("text");
        setForm((prev) => ({
            ...EMPTY_NOTE_FORM,
            departmentId: prev.departmentId,
            semesterId: prev.semesterId,
            courseId: prev.courseId
        }));
    }

    async function handleFileSelect(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            setError("");
            const encoded = await encodeFileToText(file);
            setForm((prev) => ({ ...prev, notesText: encoded }));
            setUploadedFileName(file.name);
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleSubmit(e) {
        e.preventDefault();
        e.stopPropagation();
        setError("");
        setMessage("");

        const payload = {
            departmentId: Number(form.departmentId),
            semesterId: Number(form.semesterId),
            assignmentId: Number(form.noteId),
            courseId: Number(form.courseId),
            title: form.title.trim(),
            description: "Lecture Notes",
            notesText: form.notesText.trim(),
            dueDate: "",
            entryType: "note"
        };

        try {
            setSaving(true);
            if (editingNote) {
                await updateAssignment(uid, editingNote.id, payload);
                setMessage("Notes updated.");
                cancelEdit();
            } else {
                await uploadAssignment(uid, payload);
                setMessage("Notes uploaded.");
                setUploadedFileName("");
                setInputMode("text");
                setForm((prev) => ({
                    ...prev,
                    noteId: "",
                    courseId: String(courseId || ""),
                    title: "",
                    notesText: ""
                }));
            }
            await loadNotesData();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(note) {
        setError("");
        setMessage("");
        try {
            setSaving(true);
            await deleteAssignment(uid, note.id, {
                departmentId: note.departmentId,
                semesterId: note.semesterId
            });
            if (editingNote?.id === note.id) cancelEdit();
            setMessage("Note deleted.");
            await loadNotesData();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    if (!uid) {
        return (
            <div className="tn-guard">
                <div className="tn-guard-card">
                    <span className="tn-badge">RESTRICTED ACCESS</span>
                    <h2>Teacher Sign In Required</h2>
                    <p>Sign in with your registered teacher account to manage notes.</p>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="tn-page">
                <Spinner text="Loading notes..." />
            </div>
        );
    }

    return (
        <div className="tn-page">
            <header className="tn-topbar">
                <div className="tn-brand">
                    <div className="tn-logo">N</div>
                    <div>
                        <span className="tn-kicker">COURSE NOTES</span>
                        <h1>
                            {displayCourseName
                                ? `${displayCourseName} — Notes`
                                : "My Notes"}
                        </h1>
                    </div>
                </div>
                <div className="tn-header-actions">
                    {onBackToDashboard && (
                        <button
                            type="button"
                            className="tn-cancel-btn"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onBackToDashboard(); }}
                        >
                            ← Back to Dashboard
                        </button>
                    )}
                    <div className="tn-pill">
                        <span className="tn-dot" />
                        <strong>{profile?.name || user?.name || "Teacher"}</strong>
                    </div>
                    {onLogout && (
                        <button
                            type="button"
                            className="tn-cancel-btn"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onLogout?.(); }}
                        >
                            Logout
                        </button>
                    )}
                </div>
            </header>

            {message && (
                <div className="tn-toast tn-toast-success">
                    <span>✓</span>
                    <p>{message}</p>
                </div>
            )}
            {error && (
                <div className="tn-toast tn-toast-error">
                    <span>!</span>
                    <p>{error}</p>
                </div>
            )}

            <section className="tn-kpi-strip">
                <div className="tn-kpi-card">
                    <span>Department</span>
                    <h3>{selectedDept?.name || departmentName || "—"}</h3>
                </div>
                <div className="tn-kpi-card">
                    <span>Semester</span>
                    <h3>{selectedSemester?.name || semesterName || "—"}</h3>
                </div>
                <div className="tn-kpi-card">
                    <span>Assigned Courses</span>
                    <h3>{filteredCourses.length}</h3>
                </div>
                <div className="tn-kpi-card">
                    <span>Uploaded Notes</span>
                    <h3>{filteredNotes.length}</h3>
                </div>
            </section>

            <div className="tn-workspace">
                <section className="tn-panel">
                    <div className="tn-panel-header">
                        <div>
                            <span className="tn-section-tag">UPLOAD</span>
                            <h2>{editingNote ? "Edit Notes" : "New Notes"}</h2>
                        </div>
                        {editingNote && (
                            <button
                                type="button"
                                className="tn-cancel-btn"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); cancelEdit(); }}
                            >
                                Cancel Edit
                            </button>
                        )}
                    </div>

                    <form className="tn-form" onSubmit={handleSubmit} noValidate>
                        <div className="tn-form-row">
                            <div className="tn-field">
                                <label>Department</label>
                                <select
                                    value={form.departmentId}
                                    onChange={(e) => handleDepartmentChange(e.target.value)}
                                    disabled={Boolean(editingNote)}
                                    required
                                >
                                    <option value="">Select Department</option>
                                    {departments.map((d) => (
                                        <option key={d.id} value={d.id}>{d.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="tn-field">
                                <label>Semester</label>
                                <select
                                    value={form.semesterId}
                                    onChange={(e) =>
                                        setForm({ ...form, semesterId: e.target.value, courseId: String(courseId || "") })
                                    }
                                    disabled={!form.departmentId || Boolean(editingNote)}
                                    required
                                >
                                    <option value="">Select Semester</option>
                                    {semesters.map((s) => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="tn-form-row">
                            <div className="tn-field">
                                <label>Note Number</label>
                                <input
                                    type="number"
                                    placeholder="e.g. 201"
                                    value={form.noteId}
                                    onChange={(e) => setForm({ ...form, noteId: e.target.value })}
                                    disabled={Boolean(editingNote)}
                                    required
                                />
                            </div>

                            <div className="tn-field">
                                <label>Course</label>
                                <select
                                    value={form.courseId}
                                    onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                                    required
                                >
                                    <option value="">Select Course</option>
                                    {filteredCourses.map((c) => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="tn-field">
                            <label>Title</label>
                            <input
                                placeholder="e.g. Lecture 05 — OOP & Templates"
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                                required
                            />
                            <div className="tn-chips">
                                {SUGGESTED_NOTE_NAMES.map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        className="tn-chip"
                                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setForm({ ...form, title: preset }); }}
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="tn-field">
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                <label>Content (read-only for students)</label>
                                <div style={{ display: "flex", gap: "6px" }}>
                                    <button type="button" className="tn-cancel-btn" onClick={() => setInputMode("text")}>
                                        Text
                                    </button>
                                    <button type="button" className="tn-cancel-btn" onClick={() => setInputMode("file")}>
                                        Upload File
                                    </button>
                                </div>
                            </div>

                            {inputMode === "file" ? (
                                <div>
                                    <input type="file" onChange={handleFileSelect} />
                                    {uploadedFileName && (
                                        <small style={{ display: "block", marginTop: "6px", color: "#4c1d95" }}>
                                            Encoded: {uploadedFileName}
                                        </small>
                                    )}
                                </div>
                            ) : (
                                <textarea
                                    className="tn-textarea"
                                    rows={6}
                                    placeholder="Write lecture notes here..."
                                    value={form.notesText}
                                    onChange={(e) => setForm({ ...form, notesText: e.target.value })}
                                    required
                                />
                            )}
                        </div>

                        <button className="tn-primary-btn" type="submit" disabled={saving}>
                            {saving
                                ? "Saving..."
                                : editingNote
                                    ? "Save Changes"
                                    : "Upload Notes"}
                        </button>
                    </form>
                </section>

                <section className="tn-panel">
                    <div className="tn-panel-header">
                        <div>
                            <span className="tn-section-tag">NOTES ARCHIVE</span>
                            <h2>
                                {selectedDept?.name || departmentName || "Department"} —{" "}
                                {selectedSemester?.name || semesterName || "Semester"}
                            </h2>
                        </div>
                    </div>

                    {filteredNotes.length ? (
                        <div className="tn-list">
                            {filteredNotes.map((n) => {
                                const rawContent = n.notesText || n.description || "";
                                const parsed = parseStoredAttachment(rawContent, `note-${n.id}`);
                                return (
                                    <div
                                        className="tn-note-card"
                                        key={`note-${n.departmentId}-${n.semesterId}-${n.id}`}
                                    >
                                        <div className="tn-note-top">
                                            <div className="tn-note-title">
                                                <div className="tn-avatar">N</div>
                                                <div>
                                                    <h4>{n.title}</h4>
                                                    <p>
                                                        {n.departmentName || ""} • {n.semesterName || ""}
                                                        {n.courseName ? ` • ${n.courseName}` : ""}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="tn-id-pill">ID #{n.id}</span>
                                        </div>

                                        {parsed.isFile ? (
                                            <button
                                                type="button"
                                                className="tn-edit-btn"
                                                onClick={() => downloadStoredAttachment(rawContent, parsed.fileName)}
                                            >
                                                Download File ({parsed.fileName})
                                            </button>
                                        ) : (
                                            <p className="tn-note-body">{rawContent}</p>
                                        )}

                                        <div className="tn-note-actions">
                                            <button
                                                type="button"
                                                className="tn-edit-btn"
                                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); startEdit(n); }}
                                                disabled={saving}
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                className="tn-danger-btn"
                                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDelete(n); }}
                                                disabled={saving}
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="tn-empty">
                            No notes uploaded yet for this course.
                        </div>
                    )}
                </section>

            </div>
        </div>
    );
}
