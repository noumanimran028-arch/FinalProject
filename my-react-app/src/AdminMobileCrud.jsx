import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import {
    adminLogin, getDepartments, getStudents, getTeachers, getCourses,
    addDepartment, addStudent, addTeacher, addCourse, assignTeacher,
    updateStudent, deleteStudent, updateTeacher, deleteTeacher,
    updateCourse, deleteCourse
} from "./lmsApi";
import DashboardForms from "./DashboardForms";
import DashboardRoster from "./DashboardRoster";
import Spinner from "./Spinner";
import "./AdminMobileCrud.css";

const EMPTY_DEPT = { id: "", name: "" };
const EMPTY_STUDENT = { departmentId: "", semesterId: "", studentId: "", name: "", role: "Student", uid: "" };
const EMPTY_TEACHER = { departmentId: "", semesterId: "", teacherId: "", name: "", uid: "" };
const EMPTY_COURSE = { departmentId: "", semesterId: "", courseId: "", name: "" };
const EMPTY_ASSIGN = { departmentId: "", semesterId: "", courseId: "", teacherId: "" };

const TAB_MAP = {
    department: { formTab: "department", dataTab: null, title: "Department", showRoster: false },
    student: { formTab: "student", dataTab: "students", title: "Student", showRoster: true },
    teacher: { formTab: "teacher", dataTab: "teachers", title: "Teacher", showRoster: true },
    course: { formTab: "course", dataTab: "courses", title: "Course", showRoster: true },
    assign: { formTab: "assign", dataTab: null, title: "Assign Faculty", showRoster: false }
};

const SCOPE_KEY = "nx_mobile_crud_scope_v1";
const DATA_CACHE_PREFIX = "nx_admin_data_v1_";

function readScopeState() {
    try {
        return JSON.parse(sessionStorage.getItem(SCOPE_KEY) || "{}");
    } catch {
        return {};
    }
}

function readDataCache(uid) {
    if (!uid) return null;
    try {
        const raw = sessionStorage.getItem(`${DATA_CACHE_PREFIX}${uid}`);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function writeDataCache(uid, payload) {
    if (!uid) return;
    try {
        sessionStorage.setItem(`${DATA_CACHE_PREFIX}${uid}`, JSON.stringify(payload));
    } catch {
        // ignore storage quota errors
    }
}

export default function AdminMobileCrud({ user }) {
    const uid = user?.uid;
    const navigate = useNavigate();
    const location = useLocation();
    const { type } = useParams();
    const persisted = useMemo(() => readScopeState(), []);
    const initialCache = useMemo(() => readDataCache(uid), [uid]);

    const config = TAB_MAP[type] || TAB_MAP.department;

    const [departments, setDepartments] = useState(initialCache?.departments || []);
    const [students, setStudents] = useState(initialCache?.students || []);
    const [teachers, setTeachers] = useState(initialCache?.teachers || []);
    const [courses, setCourses] = useState(initialCache?.courses || []);

    const [selectedDepartmentId, setSelectedDepartmentId] = useState(persisted.deptId || "");
    const [selectedSemesterId, setSelectedSemesterId] = useState(persisted.semId || "");
    const [showAll, setShowAll] = useState(Boolean(persisted.showAll));
    const [editingRecord, setEditingRecord] = useState(null);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(Boolean(uid) && !initialCache);
    const [actionLoading, setActionLoading] = useState(false);

    const [department, setDepartment] = useState(EMPTY_DEPT);
    const [student, setStudent] = useState(EMPTY_STUDENT);
    const [teacher, setTeacher] = useState(EMPTY_TEACHER);
    const [course, setCourse] = useState(EMPTY_COURSE);
    const [assignment, setAssignment] = useState(EMPTY_ASSIGN);

    const activeFormTab = config.formTab;
    const activeDataTab = config.dataTab || "students";

    useEffect(() => {
        try {
            sessionStorage.setItem(SCOPE_KEY, JSON.stringify({
                deptId: selectedDepartmentId,
                semId: selectedSemesterId,
                showAll
            }));
        } catch {
            // ignore storage errors
        }
    }, [selectedDepartmentId, selectedSemesterId, showAll]);

    const loadData = useCallback(async () => {
        const [d, s, t, c] = await Promise.all([
            getDepartments(uid), getStudents(uid), getTeachers(uid), getCourses(uid)
        ]);
        const fresh = {
            departments: d.departments || [],
            students: s.students || [],
            teachers: t.teachers || [],
            courses: c.courses || []
        };
        setDepartments(fresh.departments);
        setStudents(fresh.students);
        setTeachers(fresh.teachers);
        setCourses(fresh.courses);
        writeDataCache(uid, fresh);
    }, [uid]);

    useEffect(() => {
        if (!uid) { setLoading(false); return; }
        let active = true;
        const cached = readDataCache(uid);
        if (cached) {
            setDepartments(cached.departments || []);
            setStudents(cached.students || []);
            setTeachers(cached.teachers || []);
            setCourses(cached.courses || []);
            setLoading(false);
        }
        (async () => {
            try {
                if (!cached) setLoading(true);
                const authKey = `nx_admin_auth_${uid}`;
                if (!sessionStorage.getItem(authKey)) {
                    await adminLogin(uid);
                    sessionStorage.setItem(authKey, "1");
                }
                if (!active) return;
                await loadData();
            } catch (err) {
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => { active = false; };
    }, [uid, loadData]);

    useEffect(() => {
        if (!departments.length) { setSelectedDepartmentId(""); return; }
        if (!departments.some((d) => String(d.id) === selectedDepartmentId)) {
            setSelectedDepartmentId(String(departments[0].id));
        }
    }, [departments, selectedDepartmentId]);

    const selectedDepartment = useMemo(
        () => departments.find((d) => String(d.id) === selectedDepartmentId),
        [departments, selectedDepartmentId]
    );
    const semesters = selectedDepartment?.semesters || [];

    useEffect(() => {
        if (!semesters.length) { setSelectedSemesterId(""); return; }
        if (!semesters.some((s) => String(s.id) === selectedSemesterId)) {
            setSelectedSemesterId(String(semesters[0].id));
        }
    }, [semesters, selectedSemesterId]);

    const selectedSemester = useMemo(
        () => semesters.find((s) => String(s.id) === selectedSemesterId),
        [semesters, selectedSemesterId]
    );

    const applyEditTarget = useCallback((recordType, target, meta) => {
        setEditingRecord(meta);
        if (target.departmentId != null) setSelectedDepartmentId(String(target.departmentId));
        if (target.semesterId != null) setSelectedSemesterId(String(target.semesterId));

        if (recordType === "student") {
            setStudent({
                departmentId: String(target.departmentId ?? ""),
                semesterId: String(target.semesterId ?? ""),
                studentId: String(target.id ?? ""),
                name: target.name || "",
                role: target.role || "Student",
                uid: target.uid || ""
            });
        } else if (recordType === "teacher") {
            setTeacher({
                departmentId: String(target.departmentId ?? ""),
                semesterId: String(target.semesterId ?? ""),
                teacherId: String(target.id ?? ""),
                name: target.name || "",
                uid: target.uid || ""
            });
        } else if (recordType === "course") {
            setCourse({
                departmentId: String(target.departmentId ?? ""),
                semesterId: String(target.semesterId ?? ""),
                courseId: String(target.id ?? ""),
                name: target.name || ""
            });
        }
    }, []);

    useEffect(() => {
        const editState = location.state?.editingRecord;
        const target = location.state?.item;
        if (!editState || !target || editState.type !== type) return;
        applyEditTarget(type, target, editState);
    }, [location.state, type, applyEditTarget]);

    const scope = useCallback(
        (items) => showAll
            ? items
            : items.filter(
                (i) => String(i.departmentId) === selectedDepartmentId &&
                       String(i.semesterId) === selectedSemesterId
            ),
        [showAll, selectedDepartmentId, selectedSemesterId]
    );

    const visibleStudents = useMemo(() => scope(students), [scope, students]);
    const visibleTeachers = useMemo(() => scope(teachers), [scope, teachers]);
    const visibleCourses = useMemo(() => scope(courses), [scope, courses]);

    async function runAction(action, reset, nextScope) {
        try {
            setActionLoading(true); setError(""); setMessage("");
            await action();
            await loadData();
            if (nextScope?.departmentId) setSelectedDepartmentId(String(nextScope.departmentId));
            if (nextScope?.semesterId) setSelectedSemesterId(String(nextScope.semesterId));
            reset?.();
            setEditingRecord(null);
            setMessage("Operation completed successfully!");
        } catch (err) { setError(err.message); }
        finally { setActionLoading(false); }
    }

    function handleEditRecord(recordType, item, index) {
        const list = recordType === "student" ? visibleStudents : recordType === "teacher" ? visibleTeachers : visibleCourses;
        const target = list[index] ?? item;
        applyEditTarget(recordType, target, { type: recordType, originalId: target.id, index });
    }

    function handleCancelEdit() {
        setEditingRecord(null);
        setStudent(EMPTY_STUDENT);
        setTeacher(EMPTY_TEACHER);
        setCourse(EMPTY_COURSE);
    }

    function handleDeleteRecord(recordType, item) {
        const params = { departmentId: item.departmentId, semesterId: item.semesterId };
        runAction(async () => {
            if (recordType === "student") await deleteStudent(uid, item.id, params);
            if (recordType === "teacher") await deleteTeacher(uid, item.id, params);
            if (recordType === "course") await deleteCourse(uid, item.id, params);
        });
    }

    const sharedFormProps = {
        departments, teachers, courses, loading: actionLoading, editingRecord,
        onCancelEdit: handleCancelEdit,
        department, setDepartment, student, setStudent,
        teacher, setTeacher, course, setCourse,
        assignment, setAssignment,
        onCreateDepartment: (e) => {
            e.preventDefault();
            runAction(
                () => addDepartment(uid, { id: Number(department.id), name: department.name }),
                () => setDepartment(EMPTY_DEPT),
                { departmentId: department.id }
            );
        },
        onEnrollStudent: (e) => {
            e.preventDefault();
            const payload = {
                departmentId: Number(student.departmentId),
                semesterId: Number(student.semesterId),
                studentId: Number(student.studentId),
                id: Number(student.studentId),
                name: student.name,
                role: student.role || "Student",
                uid: student.uid
            };
            const fn = editingRecord?.type === "student"
                ? () => updateStudent(uid, editingRecord.originalId, payload)
                : () => addStudent(uid, payload);
            runAction(fn, () => setStudent(EMPTY_STUDENT), { departmentId: student.departmentId, semesterId: student.semesterId });
        },
        onRegisterTeacher: (e) => {
            e.preventDefault();
            const payload = {
                departmentId: Number(teacher.departmentId),
                semesterId: Number(teacher.semesterId),
                teacherId: Number(teacher.teacherId),
                id: Number(teacher.teacherId),
                name: teacher.name,
                uid: teacher.uid
            };
            const fn = editingRecord?.type === "teacher"
                ? () => updateTeacher(uid, editingRecord.originalId, payload)
                : () => addTeacher(uid, payload);
            runAction(fn, () => setTeacher(EMPTY_TEACHER), { departmentId: teacher.departmentId, semesterId: teacher.semesterId });
        },
        onAddCourse: (e) => {
            e.preventDefault();
            const payload = {
                departmentId: Number(course.departmentId),
                semesterId: Number(course.semesterId),
                courseId: Number(course.courseId),
                id: Number(course.courseId),
                name: course.name
            };
            const fn = editingRecord?.type === "course"
                ? () => updateCourse(uid, editingRecord.originalId, payload)
                : () => addCourse(uid, payload);
            runAction(fn, () => setCourse(EMPTY_COURSE), { departmentId: course.departmentId, semesterId: course.semesterId });
        },
        onAssignTeacher: (e) => {
            e.preventDefault();
            const selectedTeacher = teachers.find(
                (t) => String(t.departmentId) === assignment.departmentId &&
                       String(t.semesterId) === assignment.semesterId &&
                       String(t.id) === assignment.teacherId
            );
            if (!selectedTeacher) { setError("Please select a valid teacher."); return; }
            runAction(
                () => assignTeacher(uid, {
                    departmentId: Number(assignment.departmentId),
                    semesterId: Number(assignment.semesterId),
                    courseId: Number(assignment.courseId),
                    teacherId: Number(assignment.teacherId),
                    teacherName: selectedTeacher.name
                }),
                () => setAssignment(EMPTY_ASSIGN),
                { departmentId: assignment.departmentId, semesterId: assignment.semesterId }
            );
        }
    };

    const sharedRosterProps = {
        showAll, selectedDepartment, selectedSemester,
        students: visibleStudents, teachers: visibleTeachers, courses: visibleCourses,
        onEditStudent: (item, idx) => handleEditRecord("student", item, idx),
        onDeleteStudent: (item) => handleDeleteRecord("student", item),
        onEditTeacher: (item, idx) => handleEditRecord("teacher", item, idx),
        onDeleteTeacher: (item) => handleDeleteRecord("teacher", item),
        onEditCourse: (item, idx) => handleEditRecord("course", item, idx),
        onDeleteCourse: (item) => handleDeleteRecord("course", item)
    };

    if (!uid) {
        return (
            <div className="amc-page">
                <div className="amc-panel" style={{ textAlign: "center", maxWidth: 480, margin: "80px auto" }}>
                    <span className="amc-kicker">RESTRICTED ACCESS</span>
                    <h2>Authentication Required</h2>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="amc-page">
                <Spinner text={`Loading ${config.title}...`} />
            </div>
        );
    }

    return (
        <div className="amc-page">
            <header className="amc-topbar">
                <button
                    type="button"
                    className="amc-back-btn"
                    onClick={() => navigate("/admin/mobile/operations")}
                >
                    ← Back
                </button>
                <div className="amc-pill">
                    <span className="amc-dot" />
                    <strong>{user?.name || "Administrator"}</strong>
                </div>
            </header>

            <div className="amc-header">
                <span className="amc-kicker">CRUD OPERATIONS</span>
                <h2>{config.title}</h2>
            </div>

            {message && (
                <div className="amc-toast success">
                    <span>✓</span><p style={{ margin: 0 }}>{message}</p>
                    <button type="button" onClick={() => setMessage("")}>×</button>
                </div>
            )}
            {error && (
                <div className="amc-toast error">
                    <span>!</span><p style={{ margin: 0 }}>{error}</p>
                    <button type="button" onClick={() => setError("")}>×</button>
                </div>
            )}

            <div className="amc-content">
                <DashboardForms
                    activeTab={activeFormTab}
                    setActiveTab={() => {}}
                    {...sharedFormProps}
                />

                {config.showRoster && (
                    <section className="amc-filter-card" aria-label="Filter Roster">
                        <div className="amc-filter-head">
                            <div>
                                <span className="amc-kicker">ROSTER SCOPE</span>
                                <h3>Department &amp; Semester</h3>
                            </div>
                            <button
                                type="button"
                                className="amc-scope-btn"
                                onClick={() => setShowAll((prev) => !prev)}
                            >
                                {showAll
                                    ? "Filter by Semester"
                                    : `View All (${students.length + teachers.length + courses.length})`}
                            </button>
                        </div>

                        {!showAll && (
                            <div className="amc-filter-grid">
                                <div className="amc-field">
                                    <label htmlFor="amc-dept">Department</label>
                                    <select
                                        id="amc-dept"
                                        value={selectedDepartmentId}
                                        onChange={(e) => {
                                            setSelectedDepartmentId(e.target.value);
                                            setSelectedSemesterId("");
                                        }}
                                    >
                                        <option value="">Select Department</option>
                                        {departments.map((d) => (
                                            <option key={d.id} value={d.id}>{d.name}</option>
                                        ))}
                                    </select>
                                </div>

                                {selectedDepartment && (
                                    <div className="amc-field">
                                        <label htmlFor="amc-sem">Semester</label>
                                        <select
                                            id="amc-sem"
                                            value={selectedSemesterId}
                                            onChange={(e) => setSelectedSemesterId(e.target.value)}
                                        >
                                            <option value="">Select Semester</option>
                                            {semesters.map((s) => (
                                                <option key={s.id} value={s.id}>{s.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>
                        )}

                        <DashboardRoster
                            activeTab={activeDataTab}
                            setActiveTab={() => {}}
                            {...sharedRosterProps}
                        />
                    </section>
                )}
            </div>
        </div>
    );
}