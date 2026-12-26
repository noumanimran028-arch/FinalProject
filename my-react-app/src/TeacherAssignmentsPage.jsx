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
import "./TeacherAssignmentsPage.css";

const EMPTY_FORM = {
    departmentId: "",
    semesterId: "",
    assignmentId: "",
    courseId: "",
    title: "",
    description: "",
    dueDate: ""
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

const getSubmissionsList = (item) => {
    if (Array.isArray(item?.submissions)) return item.submissions;
    if (Array.isArray(item?.solutions)) return item.solutions;
    return [];
};

const getStudentRollNumber = (sub) => {
    const raw =
        sub?.rollNumber ??
        sub?.rollNo ??
        sub?.roll_number ??
        sub?.studentRollNumber ??
        sub?.studentId ??
        "";
    return String(raw).trim();
};

const itemKey = (item) => `${item.departmentId}-${item.semesterId}-${item.id}`;

export default function TeacherAssignmentsPage({
    user,
    departmentId = "",
    semesterId = "",
    courseId = "",
    courseName = "",
    departmentName = "",
    semesterName = "",
    onBackToDashboard
}) {
    const uid = user?.uid || "";
    const [profile, setProfile] = useState(null);
    const [courses, setCourses] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [items, setItems] = useState([]);

    const [selectedScope, setSelectedScope] = useState({
        departmentId: String(departmentId || ""),
        semesterId: String(semesterId || "")
    });

    const [form, setForm] = useState({
        ...EMPTY_FORM,
        departmentId: String(departmentId || ""),
        semesterId: String(semesterId || ""),
        courseId: String(courseId || "")
    });
    const [inputMode, setInputMode] = useState("text");
    const [uploadedFileName, setUploadedFileName] = useState("");
    const [editingAssignment, setEditingAssignment] = useState(null);
    const [selectedAssignmentKey, setSelectedAssignmentKey] = useState(null);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const loadAssignmentsData = useCallback(async () => {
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
            setItems(assignData.assignments || assignData.items || []);

            const deptList = deptData.departments || [];
            setDepartments(deptList);

            setSelectedScope((prev) => {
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
                const semIdStr = defaultSem ? String(defaultSem.id) : "";

                setForm((f) => ({
                    ...f,
                    departmentId: f.departmentId || deptIdStr,
                    semesterId: f.semesterId || semIdStr,
                    courseId: f.courseId || String(courseId || "")
                }));
                return { departmentId: deptIdStr, semesterId: semIdStr };
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [uid, departmentId, semesterId, courseId]);

    useEffect(() => { loadAssignmentsData(); }, [loadAssignmentsData]);

    const selectedDept = useMemo(
        () => departments.find((d) => String(d.id) === String(selectedScope.departmentId)),
        [departments, selectedScope.departmentId]
    );
    const semesters = useMemo(() => selectedDept?.semesters || [], [selectedDept]);
    const selectedSemester = useMemo(
        () => semesters.find((s) => String(s.id) === String(selectedScope.semesterId)),
        [semesters, selectedScope.semesterId]
    );

    const filteredCourses = useMemo(
        () => courses.filter(
            (c) =>
                (!selectedScope.departmentId || String(c.departmentId) === String(selectedScope.departmentId)) &&
                (!selectedScope.semesterId || String(c.semesterId) === String(selectedScope.semesterId)) &&
                (!courseId || String(c.id) === String(courseId))
        ),
        [courses, selectedScope.departmentId, selectedScope.semesterId, courseId]
    );

    // Single pass: assignment list + note count together.
    const { filteredAssignments, filteredNotesCount } = useMemo(() => {
        const list = [];
        let noteCount = 0;
        for (const it of items) {
            if (selectedScope.departmentId && String(it.departmentId) !== String(selectedScope.departmentId)) continue;
            if (selectedScope.semesterId && String(it.semesterId) !== String(selectedScope.semesterId)) continue;
            if (courseId && String(it.courseId) !== String(courseId)) continue;
            if (isNoteItem(it)) noteCount += 1;
            else list.push(it);
        }
        return { filteredAssignments: list, filteredNotesCount: noteCount };
    }, [items, selectedScope.departmentId, selectedScope.semesterId, courseId]);

    const selectedAssignment = useMemo(
        () => filteredAssignments.find((a) => itemKey(a) === selectedAssignmentKey) || null,
        [filteredAssignments, selectedAssignmentKey]
    );

    const displayCourseName = useMemo(() => {
        if (courseName) return courseName;
        const found = courses.find((c) => String(c.id) === String(form.courseId));
        return found?.name || "";
    }, [courseName, courses, form.courseId]);

    // Pre-parse card metadata once per filtered list, not per render.
    const assignmentCardsMeta = useMemo(() => {
        const map = new Map();
        for (const a of filteredAssignments) {
            map.set(itemKey(a), {
                subCount: getSubmissionsList(a).length,
                parsed: parseStoredAttachment(a.description || "", `assignment-${a.id}`)
            });
        }
        return map;
    }, [filteredAssignments]);

    const selectedDescParsed = useMemo(
        () => selectedAssignment
            ? parseStoredAttachment(selectedAssignment.description || "", `assignment-${selectedAssignment.id}`)
            : null,
        [selectedAssignment]
    );

    const selectedSubmissions = useMemo(() => {
        const list = getSubmissionsList(selectedAssignment);
        return list.map((sub, idx) => {
            const rollNumber = getStudentRollNumber(sub);
            const rawSolution = sub.solutionText || sub.solution || "";
            return {
                sub,
                rollNumber,
                rawSolution,
                parsed: parseStoredAttachment(rawSolution, `submission-${rollNumber || idx}`)
            };
        });
    }, [selectedAssignment]);

    function handleScopeDepartmentChange(newDeptId) {
        const nextDept = departments.find((d) => String(d.id) === String(newDeptId));
        const firstSemId = nextDept?.semesters?.[0]?.id ? String(nextDept.semesters[0].id) : "";
        setSelectedScope({ departmentId: newDeptId, semesterId: firstSemId });
        setEditingAssignment(null);
        setSelectedAssignmentKey(null);
        setUploadedFileName("");
        setInputMode("text");
        setForm({ ...EMPTY_FORM, departmentId: newDeptId, semesterId: firstSemId, courseId: String(courseId || "") });
    }

    function handleScopeSemesterChange(newSemId) {
        setSelectedScope((prev) => ({ ...prev, semesterId: newSemId }));
        setEditingAssignment(null);
        setSelectedAssignmentKey(null);
        setUploadedFileName("");
        setInputMode("text");
        setForm({ ...EMPTY_FORM, departmentId: selectedScope.departmentId, semesterId: newSemId, courseId: String(courseId || "") });
    }

    function handleOpenAssignmentCard(item) {
        setSelectedAssignmentKey(itemKey(item));
        setError("");
        setMessage("");
    }

    function handleEditAssignment(item) {
        const parsed = parseStoredAttachment(item.description || "", `assignment-${item.id}`);
        setEditingAssignment({
            id: item.id,
            departmentId: item.departmentId,
            semesterId: item.semesterId
        });
        setForm({
            departmentId: String(item.departmentId),
            semesterId: String(item.semesterId),
            assignmentId: String(item.id),
            courseId: String(item.courseId || ""),
            title: item.title || "",
            description: item.description || "",
            dueDate: item.dueDate || ""
        });
        setInputMode(parsed.isFile ? "file" : "text");
        setUploadedFileName(parsed.fileName || "");
        setSelectedAssignmentKey(null);
        setError("");
        setMessage("");
    }

    function handleCancelEdit() {
        setEditingAssignment(null);
        setUploadedFileName("");
        setInputMode("text");
        setForm({
            ...EMPTY_FORM,
            departmentId: selectedScope.departmentId,
            semesterId: selectedScope.semesterId,
            courseId: String(courseId || "")
        });
    }

    async function handleFileSelect(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            setError("");
            const encoded = await encodeFileToText(file);
            setForm((prev) => ({ ...prev, description: encoded }));
            setUploadedFileName(file.name);
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleDeleteAssignment(item) {
        setError("");
        setMessage("");
        try {
            setUploading(true);
            await deleteAssignment(uid, item.id, {
                departmentId: item.departmentId,
                semesterId: item.semesterId
            });
            if (editingAssignment?.id === item.id) handleCancelEdit();
            if (selectedAssignmentKey === itemKey(item)) {
                setSelectedAssignmentKey(null);
            }
            // Patch local state instead of full reload.
            setItems((prev) => prev.filter((x) => itemKey(x) !== itemKey(item)));
            setMessage("Assignment deleted.");
        } catch (err) {
            setError(err.message);
        } finally {
            setUploading(false);
        }
    }

    async function handleUploadAssignment(e) {
        e.preventDefault();
        e.stopPropagation();
        setError("");
        setMessage("");

        const payload = {
            departmentId: Number(selectedScope.departmentId || form.departmentId),
            semesterId: Number(selectedScope.semesterId || form.semesterId),
            assignmentId: Number(form.assignmentId),
            courseId: Number(form.courseId),
            title: form.title.trim(),
            description: form.description.trim(),
            notesText: "",
            dueDate: form.dueDate,
            entryType: "assignment"
        };

        try {
            setUploading(true);
            if (editingAssignment) {
                await updateAssignment(uid, editingAssignment.id, payload);
                setItems((prev) =>
                    prev.map((a) =>
                        a.id === editingAssignment.id &&
                        String(a.departmentId) === String(editingAssignment.departmentId) &&
                        String(a.semesterId) === String(editingAssignment.semesterId)
                            ? { ...a, ...payload }
                            : a
                    )
                );
                setMessage("Assignment updated.");
                setEditingAssignment(null);
            } else {
                await uploadAssignment(uid, payload);
                // Append optimistic entry; a background refresh is unnecessary.
                setItems((prev) => [
                    ...prev,
                    {
                        id: payload.assignmentId,
                        departmentId: payload.departmentId,
                        semesterId: payload.semesterId,
                        courseId: payload.courseId,
                        title: payload.title,
                        description: payload.description,
                        notesText: payload.notesText,
                        dueDate: payload.dueDate,
                        entryType: payload.entryType,
                        submissions: []
                    }
                ]);
                setMessage("Assignment uploaded.");
            }
            setUploadedFileName("");
            setInputMode("text");
            setForm({
                ...EMPTY_FORM,
                departmentId: selectedScope.departmentId,
                semesterId: selectedScope.semesterId,
                courseId: String(courseId || "")
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setUploading(false);
        }
    }

    if (!uid) {
        return (
            <div className="nx-auth-guard">
                <div className="nx-guard-card">
                    <span className="nx-badge">RESTRICTED ACCESS</span>
                    <h2>Teacher Sign In Required</h2>
                    <p>Sign in with your registered teacher account to manage assignments.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="nx-dashboard">
            <header className="nx-topbar">
                <div className="nx-brand">
                    <div className="nx-logo-mark">A</div>
                    <div>
                        <span className="nx-kicker">ASSIGNMENTS</span>
                        <h1>
                            {selectedAssignment
                                ? selectedAssignment.title || "Assignment Details"
                                : displayCourseName
                                    ? `${displayCourseName} — Assignments`
                                    : "My Assignments"}
                        </h1>
                    </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    {selectedAssignment ? (
                        <button
                            type="button"
                            className="nx-cancel-btn"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSelectedAssignmentKey(null); }}
                        >
                            ← Back to Assignments
                        </button>
                    ) : (
                        onBackToDashboard && (
                            <button
                                type="button"
                                className="nx-cancel-btn"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); onBackToDashboard(); }}
                            >
                                ← Back to Dashboard
                            </button>
                        )
                    )}
                    <div className="nx-admin-pill">
                        <span className="nx-status-dot" />
                        <div>
                            <strong>{profile?.name || user?.name || "Teacher"}</strong>
                        </div>
                    </div>
                </div>
            </header>

            {message && (
                <div className="nx-toast nx-toast-success">
                    <span>✓</span>
                    <p>{message}</p>
                </div>
            )}
            {error && (
                <div className="nx-toast nx-toast-error">
                    <span>!</span>
                    <p>{error}</p>
                </div>
            )}

            {loading ? (
                <div className="nx-empty-state">Loading assignments &amp; courses...</div>
            ) : selectedAssignment ? (
                <section className="nx-panel">
                    <div className="nx-panel-header">
                        <div>
                            <span className="nx-section-tag">
                                {selectedSubmissions.length} Submission{selectedSubmissions.length === 1 ? "" : "s"}
                            </span>
                            <h2>{selectedAssignment.title}</h2>
                            <p>
                                {displayCourseName || "Course"}
                                {selectedAssignment.dueDate ? ` • Due: ${selectedAssignment.dueDate}` : ""}
                            </p>
                        </div>
                        <div className="nx-card-actions">
                            <button
                                type="button"
                                className="nx-edit-btn"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleEditAssignment(selectedAssignment); }}
                                disabled={uploading}
                            >
                                Edit
                            </button>
                            <button
                                type="button"
                                className="nx-danger-btn"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDeleteAssignment(selectedAssignment); }}
                                disabled={uploading}
                            >
                                Delete
                            </button>
                        </div>
                    </div>

                    <div className="nx-record-card" style={{ flexDirection: "column", alignItems: "flex-start", marginBottom: "20px", gap: "8px" }}>
                        <h4>Instructions</h4>
                        {selectedDescParsed?.isFile ? (
                            <button
                                type="button"
                                className="nx-edit-btn"
                                onClick={() => downloadStoredAttachment(selectedAssignment.description, selectedDescParsed.fileName)}
                            >
                                Download File ({selectedDescParsed.fileName})
                            </button>
                        ) : (
                            <p style={{ whiteSpace: "pre-wrap", marginTop: "6px" }}>
                                {selectedAssignment.description || "No description provided."}
                            </p>
                        )}
                    </div>

                    <h3>Submitted Students ({selectedSubmissions.length})</h3>
                    {selectedSubmissions.length ? (
                        <div className="nx-roster-list">
                            {selectedSubmissions.map(({ sub, rollNumber, rawSolution, parsed }, idx) => (
                                <div
                                    key={rollNumber || sub.uid || idx}
                                    className="nx-record-card"
                                    style={{ flexDirection: "column", alignItems: "flex-start", gap: "6px" }}
                                >
                                    <div>
                                        <strong>{sub.studentName || sub.name || "Student"}</strong>
                                        {rollNumber && (
                                            <div style={{ fontSize: "0.875rem", color: "#4c1d95", fontWeight: 600 }}>
                                                Roll No: {rollNumber}
                                            </div>
                                        )}
                                    </div>
                                    {parsed.isFile ? (
                                        <button
                                            type="button"
                                            className="nx-edit-btn"
                                            onClick={() => downloadStoredAttachment(rawSolution, parsed.fileName)}
                                        >
                                            Download Submission ({parsed.fileName})
                                        </button>
                                    ) : (
                                        <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>
                                            {rawSolution || "—"}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="nx-empty-state">No submissions yet for this assignment.</div>
                    )}
                </section>
            ) : (
                <>
                    <section className="nx-kpi-strip" style={{ marginBottom: "20px" }}>
                        <div className="nx-kpi-card">
                            <span>Department</span>
                            <h3>{selectedDept?.name || departmentName || "—"}</h3>
                        </div>
                        <div className="nx-kpi-card">
                            <span>Semester</span>
                            <h3>{selectedSemester?.name || semesterName || "—"}</h3>
                        </div>
                        <div className="nx-kpi-card">
                            <span>Assigned Courses</span>
                            <h3>{filteredCourses.length}</h3>
                        </div>
                        <div className="nx-kpi-card">
                            <span>Uploaded Notes</span>
                            <h3>{filteredNotesCount}</h3>
                        </div>
                    </section>

                    <section className="nx-panel" style={{ marginBottom: "20px" }}>
                        <div className="nx-form-row">
                            <div className="nx-field">
                                <label>Department</label>
                                <select
                                    value={selectedScope.departmentId}
                                    onChange={(e) => handleScopeDepartmentChange(e.target.value)}
                                    disabled={Boolean(editingAssignment)}
                                >
                                    <option value="">Select Department</option>
                                    {departments.map((d) => (
                                        <option key={d.id} value={d.id}>{d.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="nx-field">
                                <label>Semester</label>
                                <select
                                    value={selectedScope.semesterId}
                                    onChange={(e) => handleScopeSemesterChange(e.target.value)}
                                    disabled={!selectedScope.departmentId || Boolean(editingAssignment)}
                                >
                                    <option value="">Select Semester</option>
                                    {semesters.map((s) => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </section>

                    <div className="nx-workspace-grid">
                        <section className="nx-panel">
                            <div className="nx-panel-header">
                                <div>
                                    <span className="nx-section-tag">UPLOAD</span>
                                    <h2>{editingAssignment ? "Edit Assignment" : "New Assignment"}</h2>
                                </div>
                                {editingAssignment && (
                                    <button
                                        type="button"
                                        className="nx-cancel-btn"
                                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleCancelEdit(); }}
                                    >
                                        Cancel Edit
                                    </button>
                                )}
                            </div>

                            <form className="nx-form" onSubmit={handleUploadAssignment} noValidate>
                                <div className="nx-form-row">
                                    <div className="nx-field">
                                        <label>Assignment Number</label>
                                        <input
                                            type="number"
                                            value={form.assignmentId}
                                            onChange={(e) => setForm({ ...form, assignmentId: e.target.value })}
                                            disabled={Boolean(editingAssignment)}
                                            required
                                        />
                                    </div>
                                    <div className="nx-field">
                                        <label>Course</label>
                                        <select
                                            value={form.courseId}
                                            onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                                            required
                                        >
                                            <option value="">Select Course</option>
                                            {filteredCourses.map((c) => (
                                                <option key={`${c.semesterId}-${c.id}`} value={c.id}>
                                                    {c.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div className="nx-form-row">
                                    <div className="nx-field">
                                        <label>Title</label>
                                        <input
                                            value={form.title}
                                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="nx-field">
                                        <label>Due Date</label>
                                        <input
                                            type="date"
                                            value={form.dueDate}
                                            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="nx-field">
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                        <label>Instructions / Description</label>
                                        <div style={{ display: "flex", gap: "6px" }}>
                                            <button type="button" className="nx-cancel-btn" onClick={() => setInputMode("text")}>
                                                Text
                                            </button>
                                            <button type="button" className="nx-cancel-btn" onClick={() => setInputMode("file")}>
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
                                        <input
                                            value={form.description}
                                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                                        />
                                    )}
                                </div>
                                <button className="nx-primary-btn" type="submit" disabled={uploading}>
                                    {uploading
                                        ? "Saving..."
                                        : editingAssignment
                                            ? "Save Changes"
                                            : "Upload Assignment"}
                                </button>
                            </form>
                        </section>

                        <section className="nx-panel">
                            <div className="nx-panel-header">
                                <div>
                                    <span className="nx-section-tag">ASSIGNMENT LIST</span>
                                    <h2>
                                        {filteredAssignments.length} Assignment{filteredAssignments.length === 1 ? "" : "s"}
                                    </h2>
                                </div>
                            </div>

                            {filteredAssignments.length ? (
                                <div className="nx-assignment-list" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                    {filteredAssignments.map((a) => {
                                        const meta = assignmentCardsMeta.get(itemKey(a));
                                        const subCount = meta?.subCount ?? 0;
                                        const parsed = meta?.parsed;
                                        return (
                                            <button
                                                type="button"
                                                key={`assign-card-${itemKey(a)}`}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    handleOpenAssignmentCard(a);
                                                }}
                                                className="nx-record-card"
                                                style={{
                                                    textAlign: "left",
                                                    width: "100%",
                                                    cursor: "pointer",
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    gap: "8px"
                                                }}
                                            >
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", width: "100%" }}>
                                                    <strong>{a.title || `Assignment ${a.id}`}</strong>
                                                    <span className="nx-id-pill">ID #{a.id}</span>
                                                </div>
                                                <small style={{ color: "#4c1d95", fontWeight: 600 }}>
                                                    {a.dueDate ? `Due: ${a.dueDate}` : "No due date"}
                                                    {parsed?.isFile ? ` • File: ${parsed.fileName}` : ""}
                                                </small>
                                                <span className="nx-uid-tag">
                                                    {subCount} submission{subCount === 1 ? "" : "s"}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="nx-empty-state">No assignments yet in this semester.</div>
                            )}
                        </section>

                    </div>
                </>
            )}
        </div>
    );
}